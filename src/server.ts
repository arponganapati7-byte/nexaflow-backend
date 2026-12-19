import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { EnvValidationError, parseEnv } from "./config/env.js";

try {
  const env = parseEnv(process.env);
  const app = createApp();

  serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    console.log(`NexaFlow backend listening on http://localhost:${String(info.port)}`);
  });
} catch (error) {
  if (error instanceof EnvValidationError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
