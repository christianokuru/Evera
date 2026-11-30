import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { emails } from "@/lib/email";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/validation";

/** Every address the site is opened on (sign-in is refused from any other origin). */
function trustedOrigins(): string[] {
  const out = new Set<string>(["http://localhost:3000", "http://localhost:8787"]);
  for (const u of [process.env.NEXT_PUBLIC_APP_URL, process.env.BETTER_AUTH_URL]) {
    if (!u) continue;
    try {
      const { protocol, host } = new URL(u.trim());
      out.add(`${protocol}//${host}`);
      out.add(host.startsWith("www.") ? `${protocol}//${host.slice(4)}` : `${protocol}//www.${host}`);
    } catch {
      /* ignore malformed values */
    }
  }
  return [...out];
}

function createAuth() {
  const baseURL = process.env.BETTER_AUTH_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || undefined;
  const google =
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
      : undefined;

  return betterAuth({
    appName: "Evera",
    baseURL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "pg", schema, usePlural: false }),
    trustedOrigins: trustedOrigins(),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, url }) => {
        await emails.resetPassword(user.email, url);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: async ({ user, url }) => {
        await emails.verify(user.email, url);
      },
    },
    socialProviders: google,
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 300, max: 8 },
        "/sign-up/email": { window: 3600, max: 6 },
        "/request-password-reset": { window: 3600, max: 5 },
        "/reset-password": { window: 3600, max: 10 },
        "/send-verification-email": { window: 3600, max: 5 },
        "/change-password": { window: 3600, max: 10 },
      },
    },
    user: {
      changeEmail: { enabled: false },
      deleteUser: { enabled: false }, // our own action keeps orders and removes personal data
    },
    advanced: {
      useSecureCookies: (baseURL ?? "").startsWith("https://"),
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] },
    },
    plugins: [nextCookies()], // must stay last
  });
}

/** Per-request Better Auth instance (the DB client is per request on Workers). */
const perRequest = new WeakMap<object, ReturnType<typeof createAuth>>();
export function getAuth() {
  const key = getCloudflareContext().ctx as object;
  let auth = perRequest.get(key);
  if (!auth) {
    auth = createAuth();
    perRequest.set(key, auth);
  }
  return auth;
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
