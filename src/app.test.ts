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
