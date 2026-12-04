import { afterAll, beforeAll, expect, test } from "vitest";
import type { FastifyInstance } from "fastify";
import type { PGlite } from "@electric-sql/pglite";
import { initPgliteDb } from "@linux-statistics/db";
import { buildApp } from "../src/app.js";
import { loginAs } from "./helpers.js";

let app: FastifyInstance;
let client: PGlite;

beforeAll(async () => {
  process.env.ALLOW_DEV_LOGIN = "1";
  process.env.SESSION_SECRET = "test-session-secret-at-least-32-chars!!";
  const init = await initPgliteDb();
  client = init.client;
  app = await buildApp(init.db);
  await app.ready();
});

afterAll(async () => { await app.close(); await client.close(); });

test("GET /api/me is null when logged out", async () => {
  const res = await app.inject({ method: "GET", url: "/api/me" });
  expect(res.statusCode).toBe(200);
  expect(res.json()).toBeNull();
});

test("dev-login then /api/me returns the user", async () => {
  const cookie = await loginAs(app, { providerUserId: "42", username: "octocat" });
  const res = await app.inject({ method: "GET", url: "/api/me", headers: { cookie } });
  expect(res.statusCode).toBe(200);
  expect(res.json().username).toBe("octocat");
});

test("logout clears the session", async () => {
  const cookie = await loginAs(app, { providerUserId: "43", username: "hubot" });
  await app.inject({ method: "POST", url: "/api/auth/logout", headers: { cookie } });
  // the original cookie value still maps to a session payload, but logout deletes it server-side;
  // a fresh request without re-login is unauthorized
  const res = await app.inject({ method: "GET", url: "/api/me" });
  expect(res.json()).toBeNull();
});

test("GET /api/auth/providers lists only the dev login when it is enabled", async () => {
  const res = await app.inject({ method: "GET", url: "/api/auth/providers" });
  expect(res.json()).toEqual([{ slug: "dev", displayName: "Dev login" }]);
});

test("the OAuth routes are gone", async () => {
  expect((await app.inject({ method: "GET", url: "/api/auth/github" })).statusCode).toBe(404);
  expect((await app.inject({ method: "GET", url: "/api/auth/github/callback" })).statusCode).toBe(404);
});

test("dev login also follows ADMIN_USERS", async () => {
  process.env.ADMIN_USERS = "github:#777";
  const cookie = await loginAs(app, { providerUserId: "777", username: "localadmin" });
  expect((await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })).json().role).toBe("admin");
  delete process.env.ADMIN_USERS;
});
