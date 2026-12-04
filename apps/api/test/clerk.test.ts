import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import type { PGlite } from "@electric-sql/pglite";
import { findUserByIdentity, initPgliteDb, type Database } from "@linux-statistics/db";
import { clerkUser, type ClerkDeps, type ClerkProfile } from "../src/lib/clerk.js";
import { currentUser, registerSession } from "../src/lib/session.js";
import { loginAs } from "./helpers.js";
import { buildApp } from "../src/app.js";

let db: Database;
let client: PGlite;
let app: FastifyInstance;
let probe: FastifyInstance;

const profile: ClerkProfile = {
  username: "tux",
  firstName: null,
  lastName: null,
  externalUsername: null,
  imageUrl: "https://img.example/tux.png",
  hasImage: true,
  createdAt: Date.UTC(2026, 5, 1),
};

function makeDeps(users: Record<string, string> = { goodtoken: "user_1" }) {
  const verify = vi.fn(async (token: string) => {
    const sub = users[token];
    if (!sub) throw new Error("bad token");
    return sub;
  });
  const fetchProfile = vi.fn(async () => profile);
  return { deps: { verify, fetchProfile } satisfies ClerkDeps, verify, fetchProfile };
}

const bearer = (token: string) => ({ headers: { authorization: `Bearer ${token}` } }) as never;

beforeAll(async () => {
  process.env.ALLOW_DEV_LOGIN = "1";
  process.env.SESSION_SECRET = "test-session-secret-at-least-32-chars!!";
  const init = await initPgliteDb();
  db = init.db;
  client = init.client;
  app = await buildApp(db);
  await app.ready();
  probe = Fastify({ logger: false });
  await registerSession(probe);
  probe.get("/who", async (req) => ({ username: (await currentUser(db, req, makeDeps().deps))?.username ?? null }));
  await probe.ready();
});

afterAll(async () => {
  await app.close();
  await probe.close();
  await client.close();
});

beforeEach(() => {
  process.env.CLERK_SECRET_KEY = "sk_test_x";
});

afterEach(() => {
  delete process.env.CLERK_SECRET_KEY;
  delete process.env.ADMIN_USERS;
});

test("no token gives null and never calls Clerk", async () => {
  const { deps, verify } = makeDeps();
  expect(await clerkUser(db, { headers: {} } as never, deps)).toBeNull();
  expect(verify).not.toHaveBeenCalled();
});

test("a bad token gives null", async () => {
  const { deps, fetchProfile } = makeDeps();
  expect(await clerkUser(db, bearer("nope"), deps)).toBeNull();
  expect(fetchProfile).not.toHaveBeenCalled();
});

test("a valid token for an unknown user creates a clerk account from the profile", async () => {
  const { deps } = makeDeps();
  const user = await clerkUser(db, bearer("goodtoken"), deps);
  expect(user).toMatchObject({ provider: "clerk", providerUserId: "user_1", username: "tux", avatarUrl: "https://img.example/tux.png", role: "user" });
  expect(user?.accountCreatedAt?.getTime()).toBe(profile.createdAt);
  expect(await findUserByIdentity(db, "clerk", "user_1")).toMatchObject({ username: "tux" });
});

test("a known user is reused without fetching the profile again", async () => {
  const first = makeDeps({ t2: "user_2" });
  const a = await clerkUser(db, bearer("t2"), first.deps);
  const second = makeDeps({ t2: "user_2" });
  const b = await clerkUser(db, bearer("t2"), second.deps);
  expect(first.fetchProfile).toHaveBeenCalledTimes(1);
  expect(second.fetchProfile).not.toHaveBeenCalled();
  expect(b?.id).toBe(a?.id);
});

test("ADMIN_USERS=clerk:#<id> makes that user admin", async () => {
  process.env.ADMIN_USERS = "clerk:#user_admin";
  const { deps } = makeDeps({ admintoken: "user_admin" });
  expect((await clerkUser(db, bearer("admintoken"), deps))?.role).toBe("admin");
  const other = makeDeps({ othertoken: "user_other" });
  expect((await clerkUser(db, bearer("othertoken"), other.deps))?.role).toBe("user");
});

test("with Clerk enabled the session cookie is ignored", async () => {
  delete process.env.CLERK_SECRET_KEY;
  const cookie = await loginAs(app, { providerUserId: "900", username: "cookieuser" });
  const who = (headers: Record<string, string>) => probe.inject({ method: "GET", url: "/who", headers });
  // Cookie from the app under test is signed with the same secret, so it is valid here too.
  expect((await who({ cookie })).json().username).toBe("cookieuser");
  process.env.CLERK_SECRET_KEY = "sk_test_x";
  expect((await who({ cookie })).json().username).toBeNull();
  expect((await who({ cookie, authorization: "Bearer goodtoken" })).json().username).toBe("tux");
});

test("ADMIN_USERS changes reach an existing account on its next request", async () => {
  const { deps } = makeDeps({ t5: "user_5" });
  expect((await clerkUser(db, bearer("t5"), deps))?.role).toBe("user");
  process.env.ADMIN_USERS = "clerk:#user_5";
  expect((await clerkUser(db, bearer("t5"), deps))?.role).toBe("admin");
  expect((await findUserByIdentity(db, "clerk", "user_5"))?.role).toBe("admin");
  process.env.ADMIN_USERS = "clerk:#someone_else";
  expect((await clerkUser(db, bearer("t5"), deps))?.role).toBe("user");
  expect((await findUserByIdentity(db, "clerk", "user_5"))?.role).toBe("user");
});

test("the site origin is the authorized party, without a trailing slash", async () => {
  process.env.WEB_ORIGIN = "https://example.test/";
  try {
    const { deps, verify } = makeDeps({ t6: "user_6" });
    await clerkUser(db, bearer("t6"), deps);
    expect(verify).toHaveBeenCalledWith("t6", { secretKey: "sk_test_x", authorizedParties: ["https://example.test"] });
  } finally {
    delete process.env.WEB_ORIGIN;
  }
});

test("production without WEB_ORIGIN accepts no token", async () => {
  const before = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const { deps, verify } = makeDeps({ t7: "user_7" });
    expect(await clerkUser(db, bearer("t7"), deps)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  } finally {
    process.env.NODE_ENV = before;
  }
});

test("a profile with no name gets a neutral handle, never the email", async () => {
  const { deps, fetchProfile } = makeDeps({ t8: "user_ABCD" });
  fetchProfile.mockResolvedValueOnce({ ...profile, username: null });
  const user = await clerkUser(db, bearer("t8"), deps);
  expect(user?.username).toBe("user-abcd");
});

const cookieReq = (method: string, cookie: string) => ({ method, headers: { cookie } }) as never;

test("a GET with Clerk's session cookie is authenticated; other cookies and bad values are not", async () => {
  const { deps } = makeDeps({ cookietok: "user_9" });
  expect((await clerkUser(db, cookieReq("GET", "a=b; __session=cookietok"), deps))?.providerUserId).toBe("user_9");
  expect((await clerkUser(db, cookieReq("GET", "__session_ab12=cookietok"), deps))?.providerUserId).toBe("user_9");
  expect((await clerkUser(db, cookieReq("GET", "__session=stale; __session_ab12=cookietok"), deps))?.providerUserId).toBe("user_9");
  expect((await clerkUser(db, cookieReq("HEAD", "__session=cookietok"), deps))?.providerUserId).toBe("user_9");
  expect(await clerkUser(db, cookieReq("GET", "__session=wrong"), deps)).toBeNull();
  expect(await clerkUser(db, cookieReq("GET", "session=cookietok; x__session=cookietok"), deps)).toBeNull();
});

test("the session cookie never authenticates a write", async () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const { deps, verify } = makeDeps({ cookietok: "user_9" });
    expect(await clerkUser(db, cookieReq(method, "__session=cookietok"), deps)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  }
});

test("an Authorization header wins over the cookie", async () => {
  const { deps } = makeDeps({ headertok: "user_10", cookietok: "user_9" });
  const req = { method: "GET", headers: { authorization: "Bearer headertok", cookie: "__session=cookietok" } } as never;
  expect((await clerkUser(db, req, deps))?.providerUserId).toBe("user_10");
});

test("cookie tokens get the same origin check, and production without WEB_ORIGIN refuses them", async () => {
  process.env.WEB_ORIGIN = "https://example.test";
  try {
    const { deps, verify } = makeDeps({ cookietok: "user_9" });
    await clerkUser(db, cookieReq("GET", "__session=cookietok"), deps);
    expect(verify).toHaveBeenCalledWith("cookietok", { secretKey: "sk_test_x", authorizedParties: ["https://example.test"] });
  } finally {
    delete process.env.WEB_ORIGIN;
  }
  const before = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const { deps, verify } = makeDeps({ cookietok: "user_9" });
    expect(await clerkUser(db, cookieReq("GET", "__session=cookietok"), deps)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  } finally {
    process.env.NODE_ENV = before;
  }
});
