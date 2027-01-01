import { buildApp } from "../build-app.js";
import { parseEnv } from "../config/env.js";
import { createLogger } from "../lib/logger.js";

// Builds the real application with placeholder settings. Nothing is started or connected.
export async function buildOpenApiDocument(): Promise<unknown> {
  const env = parseEnv({
    DATABASE_URL: "postgres://placeholder:placeholder@127.0.0.1:1/placeholder",
    BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
    BETTER_AUTH_URL: "http://localhost:3000",
  });
  const { app, database } = buildApp(env, createLogger("silent"));
  try {
    const response = await app.request("/openapi.json");
    return await response.json();
  } finally {
    await database.close();
  }
}
