import { describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "./document.js";

describe("buildOpenApiDocument", () => {
  it("describes every public route as OpenAPI 3.1", async () => {
    expect(await buildOpenApiDocument()).toMatchObject({
      openapi: "3.1.0",
      info: { title: "NexaFlow API" },
      paths: {
        "/health": {},
        "/ready": {},
        "/v1/me": {},
        "/v1/organizations": {},
        "/v1/organizations/{orgId}/members": {},
        "/v1/admin/users": {},
      },
    });
  });

  it("is deterministic", async () => {
    expect(await buildOpenApiDocument()).toEqual(await buildOpenApiDocument());
  });

  it("contains nothing from the placeholder configuration", async () => {
    const text = JSON.stringify(await buildOpenApiDocument());
    expect(text).not.toContain("placeholder");
    expect(text).not.toContain("0123456789abcdef");
  });
});
