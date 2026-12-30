import { createApp } from "./app.js";
import { createAuth } from "./auth/auth.js";
import type { Env } from "./config/env.js";
import { createDatabase } from "./db/client.js";
import type { Logger } from "./lib/logger.js";

export function buildApp(env: Env, logger: Logger) {
  const database = createDatabase(env.DATABASE_URL);
  const auth = createAuth({
    db: database.db,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: env.TRUSTED_ORIGINS,
  });
  const app = createApp({
    logger,
    readinessChecks: { database: database.ping },
    auth,
    db: database.db,
    trustedOrigins: env.TRUSTED_ORIGINS,
  });
  return { app, database };
}
