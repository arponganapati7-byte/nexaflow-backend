import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

describe("GET /health", () => {
  it("returns 200 with status ok", async () => {
    const response = await createApp().request("/health");
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ status: "ok" });
  });

  it("returns JSON", async () => {
    const response = await createApp().request("/health");
    expect(response.headers.get("content-type")).toContain("application/json");
  });
});
describe("OpenAPI documentation", () => {
  it("serves an OpenAPI 3.1 document that includes /health", async () => {
    const response = await createApp().request("/openapi.json");
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      openapi: "3.1.0",
      info: { title: "NexaFlow API" },
      paths: { "/health": {} },
    });
  });

  it("serves the interactive docs page as HTML", async () => {
    const response = await createApp().request("/docs");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
  });
});
describe("request handling", () => {
  it("adds a unique X-Request-Id header to every response", async () => {
    const app = createApp();
    const first = await app.request("/health");
    const second = await app.request("/health");
    const firstId = first.headers.get("x-request-id");
    expect(firstId).toBeTruthy();
    expect(firstId).not.toBe(second.headers.get("x-request-id"));
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const response = await createApp().request("/nope");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("hides internal error details from clients", async () => {
    const app = createApp();
    app.get("/boom", () => {
      throw new Error("secret-db-password");
    });
    const response = await app.request("/boom");
    const text = await response.text();
    expect(response.status).toBe(500);
    expect(text).toContain("internal_error");
    expect(text).not.toContain("secret-db-password");
  });
});
describe("GET /ready", () => {
  it("returns 200 when every readiness check passes", async () => {
    const app = createApp({ readinessChecks: { database: () => Promise.resolve() } });
    const response = await app.request("/ready");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", checks: { database: "ok" } });
  });

  it("returns 503 when a check fails", async () => {
    const app = createApp({
      readinessChecks: { database: () => Promise.reject(new Error("secret-connection-string")) },
    });
    const response = await app.request("/ready");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      status: "unavailable",
      checks: { database: "failed" },
    });
  });

  it("never leaks the reason a check failed", async () => {
    const app = createApp({
      readinessChecks: { database: () => Promise.reject(new Error("secret-connection-string")) },
    });
    const response = await app.request("/ready");
    expect(await response.text()).not.toContain("secret-connection-string");
  });

  it("is documented in the OpenAPI document", async () => {
    const response = await createApp().request("/openapi.json");
    expect(await response.json()).toMatchObject({ paths: { "/ready": {} } });
  });
});
describe("GET /v1/me", () => {
  it("returns 401 JSON when there is no session", async () => {
    const response = await createApp().request("/v1/me");
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } });
  });

  it("is documented in the OpenAPI document", async () => {
    const response = await createApp().request("/openapi.json");
    expect(await response.json()).toMatchObject({ paths: { "/v1/me": {} } });
  });
});
