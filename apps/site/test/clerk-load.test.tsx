import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const loadClerkJSScript = vi.fn();
const loadClerkUIScript = vi.fn();
vi.mock("@clerk/shared/loadClerkJsScript", () => ({ loadClerkJSScript, loadClerkUIScript }));

type Win = Window & { Clerk?: unknown; __internal_ClerkUICtor?: unknown };

function fakeClerk(session: { id: string; getToken(): Promise<string> } | null) {
  const clerk = {
    loaded: false,
    session,
    load: vi.fn(async () => {
      clerk.loaded = true;
    }),
    addListener: vi.fn(() => () => {}),
    openSignIn: vi.fn(),
    signOut: vi.fn(),
  };
  return clerk;
}

/** Fresh copy of the module under test, with a publishable key (or none) and a SDK that appears on load. */
async function setup(opts: { key?: string; session?: { id: string; getToken(): Promise<string> } | null } = {}) {
  vi.resetModules();
  vi.stubEnv("PUBLIC_CLERK_PUBLISHABLE_KEY", opts.key ?? "pk_test_placeholder");
  const clerk = fakeClerk(opts.session ?? null);
  const loadJs = async () => {
    (window as Win).Clerk = clerk;
    return null;
  };
  loadClerkJSScript.mockImplementation(loadJs);
  loadClerkUIScript.mockImplementation(async () => null);
  const mod = await import("../src/lib/clerk");
  return { mod, clerk };
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  delete (window as Win).Clerk;
  loadClerkJSScript.mockReset();
  loadClerkUIScript.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("without the hint, authHeaders is empty at once and loads nothing", async () => {
  const { mod } = await setup();
  expect(await mod.authHeaders()).toEqual({});
  expect(loadClerkJSScript).not.toHaveBeenCalled();
  expect(loadClerkUIScript).not.toHaveBeenCalled();
  expect(mod.clerkIfLoaded()).toBeNull();
});

test("with the hint, authHeaders loads Clerk and sends the session token", async () => {
  localStorage.setItem("ls_auth", "1");
  const { mod, clerk } = await setup({ session: { id: "s1", getToken: async () => "tok" } });
  expect(await mod.authHeaders()).toEqual({ Authorization: "Bearer tok" });
  expect(loadClerkJSScript).toHaveBeenCalledOnce();
  expect(clerk.load).toHaveBeenCalledOnce();
});

test("without a publishable key nothing ever loads", async () => {
  localStorage.setItem("ls_auth", "1");
  const { mod } = await setup({ key: "" });
  expect(await mod.authHeaders()).toEqual({});
  expect(await mod.loadClerk()).toBeNull();
  expect(await mod.openClerkSignIn()).toBe("unavailable");
  expect(loadClerkJSScript).not.toHaveBeenCalled();
});

test("clicking sign in loads Clerk once and opens the sign-in box", async () => {
  const { mod, clerk } = await setup();
  expect(await mod.openClerkSignIn()).toBe("opened");
  expect(clerk.openSignIn).toHaveBeenCalledOnce();
  await mod.openClerkSignIn();
  expect(loadClerkJSScript).toHaveBeenCalledOnce();
});

test("hint lost but a Clerk session exists: no sign-in box, the caller refreshes the account", async () => {
  const { mod, clerk } = await setup({ session: { id: "s1", getToken: async () => "tok" } });
  expect(await mod.openClerkSignIn()).toBe("already");
  expect(clerk.openSignIn).not.toHaveBeenCalled();
});

test("once Clerk is loaded, authHeaders uses it even before the hint is set (right after sign-in)", async () => {
  const { mod } = await setup({ session: { id: "s1", getToken: async () => "tok" } });
  await mod.loadClerk();
  expect(await mod.authHeaders()).toEqual({ Authorization: "Bearer tok" });
});

test("a failed load resolves to null and can be retried", async () => {
  const { mod } = await setup();
  loadClerkJSScript.mockRejectedValueOnce(new Error("offline"));
  expect(await mod.loadClerk()).toBeNull();
  expect(await mod.loadClerk()).not.toBeNull();
});

async function mountControl() {
  const { AuthControl } = await import("../src/components/AuthControl");
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <AuthControl />
    </QueryClientProvider>,
  );
}

function mockFetch() {
  global.fetch = vi.fn(async (input: RequestInfo | URL) =>
    String(input).includes("/api/me") ? new Response("null", { status: 200 }) : new Response("[]", { status: 200 }),
  ) as unknown as typeof fetch;
}

test("header control: a visitor without the hint loads no Clerk until they click Sign in", async () => {
  const { clerk } = await setup();
  mockFetch();
  await mountControl();
  const button = await screen.findByRole("button", { name: /sign in/i });
  await new Promise((r) => setTimeout(r, 50));
  expect(loadClerkJSScript).not.toHaveBeenCalled();
  button.click();
  await waitFor(() => expect(clerk.openSignIn).toHaveBeenCalledOnce());
  expect(loadClerkJSScript).toHaveBeenCalledOnce();
});

test("header control: with the hint, Clerk loads after mount to restore the session", async () => {
  localStorage.setItem("ls_auth", "1");
  await setup();
  mockFetch();
  await mountControl();
  await waitFor(() => expect(loadClerkJSScript).toHaveBeenCalled());
});

test("header control: Sign in with a session but no hint refreshes the account instead of opening the box", async () => {
  const { clerk } = await setup({ session: { id: "s1", getToken: async () => "tok" } });
  mockFetch();
  await mountControl();
  const button = await screen.findByRole("button", { name: /sign in/i });
  const before = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.filter((c) => String(c[0]).includes("/api/me")).length;
  button.click();
  await waitFor(() => expect(loadClerkJSScript).toHaveBeenCalled());
  await waitFor(() =>
    expect((global.fetch as ReturnType<typeof vi.fn>).mock.calls.filter((c) => String(c[0]).includes("/api/me")).length).toBeGreaterThan(before),
  );
  expect(clerk.openSignIn).not.toHaveBeenCalled();
});

test("signing out clears the hint", async () => {
  localStorage.setItem("ls_auth", "1");
  const { clerk } = await setup({ session: { id: "s1", getToken: async () => "tok" } });
  global.fetch = vi.fn(async (input: RequestInfo | URL) =>
    String(input).includes("/api/me")
      ? new Response(JSON.stringify({ id: 1, provider: "clerk", username: "tux", avatarUrl: null, role: "user" }), { status: 200 })
      : new Response("[]", { status: 200 }),
  ) as unknown as typeof fetch;
  await mountControl();
  (await screen.findByRole("button", { name: "Account menu for tux" })).click();
  (await screen.findByRole("menuitem", { name: "Sign out" })).click();
  await waitFor(() => expect(clerk.signOut).toHaveBeenCalled());
  await waitFor(() => expect(localStorage.getItem("ls_auth")).toBeNull());
});

test("a page reached through Clerk's redirect loads Clerk without the hint and cleans the address", async () => {
  window.history.replaceState(null, "", "/distro/mint/?__clerk_handshake=abc&tab=reviews#top");
  const { mod } = await setup({ session: { id: "s1", getToken: async () => "tok" } });
  expect(mod.signInReturning()).toBe(true);
  expect(await mod.authHeaders()).toEqual({ Authorization: "Bearer tok" });
  expect(loadClerkJSScript).toHaveBeenCalledOnce();
  expect(window.location.pathname + window.location.search + window.location.hash).toBe("/distro/mint/?tab=reviews#top");
  expect(mod.signInReturning()).toBe(false);
});

test("opening the sign-in box marks the tab so the next page finishes the sign-in, once", async () => {
  const first = await setup();
  expect(await first.mod.openClerkSignIn()).toBe("opened");
  expect(sessionStorage.getItem("ls_auth_pending")).toBe("1");

  // The provider sent the visitor back: a new page in the same tab, no hint yet.
  delete (window as Win).Clerk;
  loadClerkJSScript.mockReset();
  const next = await setup({ session: { id: "s1", getToken: async () => "tok" } });
  expect(next.mod.shouldLoadClerk()).toBe(true);
  expect(await next.mod.authHeaders()).toEqual({ Authorization: "Bearer tok" });
  expect(sessionStorage.getItem("ls_auth_pending")).toBeNull();
});

test("a lapsed admin page is retried once for a signed-in visitor, and never for anyone else", async () => {
  const reload = vi.fn();
  const realLocation = Object.getOwnPropertyDescriptor(window, "location")!;
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload, pathname: "/admin/ratings/", search: "", href: "http://localhost/admin/ratings/" } });
  try {
    // No hint: nothing loads, no reload.
    const anon = await setup({ session: { id: "s1", getToken: async () => "tok" } });
    expect(await anon.mod.retryProtectedPage("/admin/ratings/")).toBe(false);
    expect(loadClerkJSScript).not.toHaveBeenCalled();

    localStorage.setItem("ls_auth", "1");
    const admin = await setup({ session: { id: "s1", getToken: async () => "tok" } });
    expect(await admin.mod.retryProtectedPage("/distro/mint/")).toBe(false);
    expect(await admin.mod.retryProtectedPage("/admin/ratings/")).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    // Straight after, the same path is a real 404: no loop.
    expect(await admin.mod.retryProtectedPage("/admin/ratings/")).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    // Hint set but Clerk has no session: no reload.
    sessionStorage.clear();
    delete (window as Win).Clerk;
    const stale = await setup({ session: null });
    expect(await stale.mod.retryProtectedPage("/admin/ratings/")).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  } finally {
    Object.defineProperty(window, "location", realLocation);
    window.history.replaceState(null, "", "/");
  }
});
