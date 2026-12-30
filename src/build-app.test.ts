import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "./build-app.js";
import { parseEnv } from "./config/env.js";
import { createLogger } from "./lib/logger.js";

const env = parseEnv({
  DATABASE_URL: "postgres://nobody:nothing@127.0.0.1:1/none",
  BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
  BETTER_AUTH_URL: "http://localhost:3000",
});

describe("buildApp", () => {
  const { app, database } = buildApp(env, createLogger("silent"));

  afterAll(async () => {
    await database.close();
  });

  it("registers the routes of every module", async () => {
    const response = await app.request("/openapi.json");
    const document = (await response.json()) as { paths: Record<string, unknown> };
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        "/health",
        "/ready",
        "/v1/me",
        "/v1/organizations",
        "/v1/organizations/{orgId}/members",
        "/v1/admin/users",
      ]),
    );
  });

  it("wires the database readiness check", async () => {
    const response = await app.request("/ready");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      status: "unavailable",
      checks: { database: "failed" },
    });
  });

  it("protects organization and admin routes before touching the database", async () => {
    expect((await app.request("/v1/organizations/any/members")).status).toBe(401);
    expect((await app.request("/v1/admin/users")).status).toBe(401);
  });
});
