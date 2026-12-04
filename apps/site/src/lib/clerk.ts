import { hasAuthHint } from "./auth-hint";

/** The slice of Clerk's browser object this site uses. */
interface ClerkLike {
  loaded?: boolean;
  session?: { id: string; getToken(): Promise<string | null> } | null;
  load(options?: Record<string, unknown>): Promise<void>;
  addListener(cb: (state: { session?: { id: string } | null }) => void): () => void;
  openSignIn(): void;
  signOut(): Promise<void>;
}

type ClerkWindow = Window & { Clerk?: ClerkLike; __internal_ClerkUICtor?: unknown };

/** Sign-in is on when the publishable key is set at build time. */
export const CLERK_ON = Boolean(import.meta.env.PUBLIC_CLERK_PUBLISHABLE_KEY);

const PENDING_KEY = "ls_auth_pending";

/**
 * True while a sign-in this visitor started is still in flight: the sign-in box was
 * opened in this tab, or the page was reached through Clerk's redirect back from a
 * provider (its `__clerk_*` query parameters). Such a page must load Clerk to finish.
 */
export function signInReturning(): boolean {
  if (!CLERK_ON || typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem(PENDING_KEY) === "1") return true;
  } catch {
    /* storage blocked: fall back to the address */
  }
  return [...new URLSearchParams(window.location.search).keys()].some((k) => k.startsWith("__clerk_"));
}

function markSignInPending(pending: boolean): void {
  try {
    if (pending) sessionStorage.setItem(PENDING_KEY, "1");
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* storage blocked */
  }
}

/** Drop Clerk's redirect parameters from the address once Clerk has read them. */
function stripClerkParams(): void {
  const url = new URL(window.location.href);
  const keys = [...url.searchParams.keys()].filter((k) => k.startsWith("__clerk_"));
  if (keys.length === 0) return;
  for (const k of keys) url.searchParams.delete(k);
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}

/** Whether this page should load Clerk without a click: signed in last time, or finishing a sign-in. */
export function shouldLoadClerk(): boolean {
  return hasAuthHint() || signInReturning();
}

let loading: Promise<ClerkLike | null> | null = null;
const sessionListeners = new Set<(sessionId: string | null) => void>();

/** The Clerk object when it has already been loaded, else null. Never loads anything. */
export function clerkIfLoaded(): ClerkLike | null {
  if (!CLERK_ON || typeof window === "undefined") return null;
  const clerk = (window as ClerkWindow).Clerk;
  return clerk?.loaded ? clerk : null;
}

/**
 * Load Clerk's browser scripts (a separate lazy chunk, then Clerk's own CDN) and
 * initialize it. Call only on a sign-in click or when the browser carries the
 * signed-in hint. Resolves to null when Clerk is off or fails to load.
 */
export function loadClerk(): Promise<ClerkLike | null> {
  if (!CLERK_ON || typeof window === "undefined") return Promise.resolve(null);
  loading ??= (async () => {
    const publishableKey = import.meta.env.PUBLIC_CLERK_PUBLISHABLE_KEY as string;
    const win = window as ClerkWindow;
    if (!win.Clerk?.loaded) {
      const { loadClerkJSScript, loadClerkUIScript } = await import("@clerk/shared/loadClerkJsScript");
      await Promise.all([loadClerkJSScript({ publishableKey }), loadClerkUIScript({ publishableKey })]);
      if (!win.Clerk) throw new Error("Clerk did not load");
      await win.Clerk.load({ ui: { ClerkUI: win.__internal_ClerkUICtor } });
      win.Clerk.addListener(({ session }) => {
        for (const cb of sessionListeners) cb(session?.id ?? null);
      });
    }
    markSignInPending(false);
    stripClerkParams();
    return win.Clerk ?? null;
  })().catch(() => {
    loading = null;
    return null;
  });
  return loading;
}

/** Be told whenever the Clerk session appears or goes away. Loads nothing. */
export function onClerkSession(cb: (sessionId: string | null) => void): () => void {
  sessionListeners.add(cb);
  return () => void sessionListeners.delete(cb);
}

/**
 * Start sign-in. Loads Clerk, then opens its sign-in box, unless Clerk already
 * holds a session (the hint was lost): then nothing opens and the caller refreshes the account.
 */
export async function openClerkSignIn(): Promise<"opened" | "already" | "unavailable"> {
  const clerk = await loadClerk();
  if (!clerk) return "unavailable";
  if (clerk.session) return "already";
  // A provider sign-in leaves the page and comes back: the next page must load Clerk to finish.
  markSignInPending(true);
  clerk.openSignIn();
  return "opened";
}

/** Sign out of Clerk; loads it first if it isn't loaded yet. */
export async function clerkSignOut(): Promise<void> {
  await (clerkIfLoaded() ?? (await loadClerk()))?.signOut();
}

/**
 * Authorization header with a fresh Clerk session token, or nothing. Visitors
 * without the signed-in hint and no sign-in in flight get `{}` at once, with no load.
 */
export async function authHeaders(): Promise<Record<string, string>> {
  if (!CLERK_ON) return {};
  const clerk = clerkIfLoaded() ?? (shouldLoadClerk() ? await loadClerk() : null);
  const token = await clerk?.session?.getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Ask Clerk for a current session token before a full page navigation to a page the
 * server protects. Fetching one also renews Clerk's session cookie, which is all a
 * navigation can carry.
 */
export async function refreshClerkSession(): Promise<void> {
  if (!CLERK_ON) return;
  try {
    await (clerkIfLoaded() ?? (await loadClerk()))?.session?.getToken();
  } catch {
    /* the navigation goes ahead; the server decides */
  }
}

const RETRY_KEY = "ls_admin_retry";
const RETRY_GAP_MS = 15_000;

/**
 * The server answers a protected page with the normal 404 when Clerk's short-lived
 * session cookie has lapsed (a reload, a bookmark, a tab left in the background).
 * For a visitor who was signed in, renew the session and load the page once more.
 * At most one retry per path every 15 seconds, so a real 404 stays a 404.
 * Returns true when a reload was started.
 */
export async function retryProtectedPage(path = window.location.pathname): Promise<boolean> {
  if (!CLERK_ON || !hasAuthHint() || !(path === "/admin" || path.startsWith("/admin/"))) return false;
  try {
    const last = JSON.parse(sessionStorage.getItem(RETRY_KEY) ?? "null") as { path: string; at: number } | null;
    if (last && last.path === path && Date.now() - last.at < RETRY_GAP_MS) return false;
    const clerk = clerkIfLoaded() ?? (await loadClerk());
    if (!(await clerk?.session?.getToken())) return false;
    sessionStorage.setItem(RETRY_KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
