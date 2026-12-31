import { createAuth } from "../auth/auth.js";
import type { Database } from "../db/client.js";
import { createMemoryEmailSender } from "../lib/email.js";

export function createTestAuth(
  db: Database["db"],
  options: { trustedOrigins?: string[]; requireEmailVerification?: boolean } = {},
) {
  const { sender, outbox } = createMemoryEmailSender();
  const auth = createAuth({
    db,
    secret: "integration-test-secret-0123456789abcdef",
    baseURL: "http://localhost:3000",
    trustedOrigins: options.trustedOrigins ?? [],
    emailSender: sender,
    requireEmailVerification: options.requireEmailVerification ?? false,
  });
  return { auth, outbox };
}
