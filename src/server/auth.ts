import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import { sendPendingWelcomeEmail } from "./email";

function createAuth() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  return betterAuth({
    appName: "PL Academy",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    onAPIError: { errorURL: "/login" },
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
      transaction: true,
    }),
    advanced: { database: { generateId: () => nanoid() } },
    session: { cookieCache: { enabled: true, strategy: "jwt", maxAge: 300 } },
    user: {
      additionalFields: {
        role: { type: ["learner", "admin"], input: false, defaultValue: "learner" },
      },
    },
    databaseHooks: {
      user: {
        create: {
          async before(profile) {
            const isAdmin = profile.email.toLowerCase() === adminEmail;
            // Reserve the administrator address for a provider that verifies ownership.
            if (isAdmin && !profile.emailVerified) return false;
            // The name comes from the provider and appears on articles, comments and certificates.
            return { data: { name: [...profile.name].slice(0, 80).join(""), role: isAdmin ? "admin" : "learner" } };
          },
        },
      },
      session: {
        create: {
          async after({ userId }) {
            // A subsequent sign-in retries a delivery the provider did not accept.
            try {
              await sendPendingWelcomeEmail(userId);
            } catch {
              console.warn("PL Academy welcome email is pending.");
            }
          },
        },
      },
    },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      },
      github: {
        clientId: process.env.GITHUB_CLIENT_ID ?? "",
        clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      },
      facebook: {
        clientId: process.env.FACEBOOK_CLIENT_ID ?? "",
        clientSecret: process.env.FACEBOOK_CLIENT_SECRET ?? "",
      },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (auth ??= createAuth());
}
