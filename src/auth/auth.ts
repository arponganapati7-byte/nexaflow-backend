import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, organization } from "better-auth/plugins";
import type { Database } from "../db/client.js";
import type { EmailSender } from "../lib/email.js";
import { passwordResetEmail, verificationEmail } from "./emails.js";
import { ac, roles } from "./permissions.js";
import { platformAc, platformRoles } from "./platform-permissions.js";

export interface AuthOptions {
  db: Database["db"];
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  emailSender: EmailSender;
  /** Always true in the real server. Only tests that do not exercise verification pass false. */
  requireEmailVerification?: boolean;
}

export function createAuth(options: AuthOptions) {
  return betterAuth({
    database: drizzleAdapter(options.db, { provider: "pg" }),
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    emailVerification: {
      // Emails are sent without waiting: awaiting would let response time reveal
      // whether an address has an account.
      sendVerificationEmail: ({ user, url }) => {
        void options.emailSender.send({ to: user.email, ...verificationEmail(user.name, url) });
        return Promise.resolve();
      },
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      requireEmailVerification: options.requireEmailVerification ?? true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: ({ user, url }) => {
        void options.emailSender.send({ to: user.email, ...passwordResetEmail(user.name, url) });
        return Promise.resolve();
      },
    },
    plugins: [
      organization({
        ac,
        roles,
        creatorRole: "owner",
        invitationExpiresIn: 60 * 60 * 48,
      }),
      admin({
        ac: platformAc,
        roles: platformRoles,
        defaultRole: "user",
        adminRoles: ["super_admin"],
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
