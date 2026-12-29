import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Database } from "../db/client.js";
import { organization } from "better-auth/plugins";
import { ac, roles } from "./permissions.js";

export interface AuthOptions {
  db: Database["db"];
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
}

export function createAuth(options: AuthOptions) {
  return betterAuth({
    database: drizzleAdapter(options.db, { provider: "pg" }),
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      // Email verification is switched on once Mailpit and the email templates exist.
    },
    plugins: [
      organization({
        ac,
        roles,
        creatorRole: "owner",
        invitationExpiresIn: 60 * 60 * 48,
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
