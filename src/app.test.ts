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
