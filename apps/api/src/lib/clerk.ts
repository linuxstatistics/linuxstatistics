import type { FastifyRequest } from "fastify";
import { createClerkClient, verifyToken } from "@clerk/backend";
import { findUserByIdentity, setUserRole, upsertUser, type Database, type UserRow } from "@linux-statistics/db";
import { adminFromEnv } from "./admins.js";

/** Clerk handles sign-in and sessions when its secret key is set. */
export const clerkEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => Boolean(env.CLERK_SECRET_KEY);

function bearer(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  return h?.startsWith("Bearer ") ? h.slice(7).trim() || null : null;
}

/**
 * Session tokens from Clerk's own `__session` cookie (plain or suffixed), which its
 * browser SDK keeps fresh while a signed-in page is open. Read only for GET and HEAD:
 * a page navigation can't send an Authorization header, and writes must not be
 * authenticated by a cookie the browser attaches on its own.
 */
function cookieTokens(req: FastifyRequest): string[] {
  if (req.method !== "GET" && req.method !== "HEAD") return [];
  const out: string[] = [];
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    const name = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (value && (name === "__session" || name.startsWith("__session_"))) out.push(value);
  }
  return out;
}

/** Profile fields read from Clerk the first time a user is seen. */
export interface ClerkProfile {
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  externalUsername: string | null;
  imageUrl: string | null;
  hasImage: boolean;
  createdAt: number;
}

/** Collaborators, injectable so tests skip the network. */
export interface ClerkDeps {
  /** Verify a session token and return the Clerk user id, or throw. */
  verify(token: string, opts: { secretKey: string; authorizedParties?: string[] }): Promise<string>;
  /** Read a user's profile from Clerk. */
  fetchProfile(secretKey: string, userId: string): Promise<ClerkProfile>;
}

export const defaultClerkDeps: ClerkDeps = {
  async verify(token, opts) {
    return (await verifyToken(token, opts)).sub;
  },
  async fetchProfile(secretKey, userId) {
    const u = await createClerkClient({ secretKey }).users.getUser(userId);
    return {
      username: u.username,
      firstName: u.firstName,
      lastName: u.lastName,
      externalUsername: u.externalAccounts.find((a) => a.username)?.username ?? null,
      imageUrl: u.imageUrl,
      hasImage: u.hasImage,
      createdAt: u.createdAt,
    };
  },
};

/**
 * The user behind a Clerk session token, or null. The token comes from the
 * Authorization header, or for GET and HEAD from Clerk's `__session` cookie, and is
 * checked on every request; the first time a Clerk user is seen, their profile is read from Clerk
 * and stored as a `clerk` account keyed by the Clerk user id.
 */
export async function clerkUser(
  db: Database,
  req: FastifyRequest,
  deps: ClerkDeps = defaultClerkDeps,
): Promise<UserRow | null> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  const header = bearer(req);
  const tokens = header ? [header] : cookieTokens(req);
  if (!secretKey || tokens.length === 0) return null;
  // Tokens are only accepted for this site's origin. Production without WEB_ORIGIN accepts none.
  const origin = process.env.WEB_ORIGIN?.replace(/\/+$/, "");
  if (!origin && process.env.NODE_ENV === "production") return null;
  let sub: string | null = null;
  for (const token of tokens) {
    try {
      sub = await deps.verify(token, { secretKey, ...(origin ? { authorizedParties: [origin] } : {}) });
      break;
    } catch {
      /* try the next candidate */
    }
  }
  if (!sub) return null;
  const known = await findUserByIdentity(db, "clerk", sub);
  if (known) return withAdminRole(db, known);

  const profile = await deps.fetchProfile(secretKey, sub);
  const username =
    profile.username ??
    profile.externalUsername ??
    // No name on the profile: a neutral handle, never part of the email address.
    ([profile.firstName, profile.lastName].filter(Boolean).join(" ") || `user-${sub.slice(-4).toLowerCase()}`);
  const user = await upsertUser(db, {
    provider: "clerk",
    providerUserId: sub,
    username,
    avatarUrl: profile.hasImage ? profile.imageUrl : null,
    accountCreatedAt: new Date(profile.createdAt),
  });
  return withAdminRole(db, user);
}

/**
 * Keep the role in step with ADMIN_USERS. Clerk has no server-side sign-in step,
 * so this runs on every authenticated request (a local check, no network).
 */
async function withAdminRole(db: Database, user: UserRow): Promise<UserRow> {
  const admin = adminFromEnv(user);
  if (admin === null || admin === (user.role === "admin")) return user;
  const role = admin ? "admin" : "user";
  await setUserRole(db, user.id, role);
  return { ...user, role };
}
