import { serve } from "@hono/node-server";
import { buildApp } from "./build-app.js";
import { EnvValidationError, parseEnv } from "./config/env.js";
import { createLogger } from "./lib/logger.js";

try {
  const env = parseEnv(process.env);
  const logger = createLogger(env.LOG_LEVEL);
  const { app, database } = buildApp(env, logger);

  const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    logger.info({ port: info.port }, "server listening");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "shutting down");
    server.close(() => {
      void database.close().finally(() => {
        process.exit(0);
      });
    });
  };
  process.on("SIGINT", () => {
    shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    shutdown("SIGTERM");
  });
} catch (error) {
  if (error instanceof EnvValidationError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
