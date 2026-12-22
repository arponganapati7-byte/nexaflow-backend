import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { EnvValidationError, parseEnv } from "./config/env.js";
import { createLogger } from "./lib/logger.js";

try {
  const env = parseEnv(process.env);
  const logger = createLogger(env.LOG_LEVEL);
  const app = createApp({ logger });

  serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    logger.info({ port: info.port }, "server listening");
  });
} catch (error) {
  if (error instanceof EnvValidationError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
