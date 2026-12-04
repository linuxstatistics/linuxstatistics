import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { setUserRole, upsertUser, type Database } from "@linux-statistics/db";
import { adminFromEnv } from "../lib/admins.js";
import { currentUser } from "../lib/session.js";

const devLoginSchema = z.object({
  provider: z.enum(["github", "gitlab", "codeberg", "clerk"]).optional(),
  providerUserId: z.string(),
  username: z.string(),
  avatarUrl: z.string().nullable().optional(),
  accountCreatedAt: z.string().nullable().optional(),
  role: z.enum(["user", "admin"]).optional(),
});

export function registerAuthRoutes(app: FastifyInstance, db: Database): void {
  // Real sign-in is Clerk's, run in the browser; only the dev login is listed here.
  app.get("/api/auth/providers", async () => {
    const list: Array<{ slug: string; displayName: string }> = [];
    if (process.env.ALLOW_DEV_LOGIN === "1") list.push({ slug: "dev", displayName: "Dev login" });
    return list;
  });

  app.post("/api/auth/logout", async (req) => {
    req.session.delete();
    return { ok: true };
  });

  // Signed out is a normal state, not an error: 200 with null keeps browser consoles clean.
  app.get("/api/me", async (req) => {
    const user = await currentUser(db, req);
    if (!user) return null;
    return {
      id: user.id,
      provider: user.provider,
      username: user.username,
      avatarUrl: user.avatarUrl,
      role: user.role,
    };
  });

  if (process.env.ALLOW_DEV_LOGIN === "1") {
    app.post("/api/auth/dev-login", async (req) => {
      const b = devLoginSchema.parse(req.body);
      const user = await upsertUser(db, {
        provider: b.provider ?? "github",
        providerUserId: b.providerUserId,
        username: b.username,
        avatarUrl: b.avatarUrl ?? null,
        accountCreatedAt: b.accountCreatedAt ? new Date(b.accountCreatedAt) : new Date("2015-01-01"),
      });
      // Explicit role wins (tests); otherwise ADMIN_USERS applies, as at a real sign-in.
      const fromEnv = adminFromEnv(user);
      const role = b.role ?? (fromEnv === null ? null : fromEnv ? "admin" : "user");
      if (role && role !== user.role) await setUserRole(db, user.id, role);
      req.session.set("userId", user.id);
      return { ok: true, id: user.id };
    });
  }
}
