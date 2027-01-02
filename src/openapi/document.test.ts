import { describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "./document.js";

interface Operation {
  operationId?: string;
  security?: unknown;
}

interface OpenApiDocument {
  servers?: { url: string; description?: string }[];
  paths: Record<string, Record<string, Operation>>;
  components?: { securitySchemes?: Record<string, unknown> };
}

async function load(): Promise<OpenApiDocument> {
  return (await buildOpenApiDocument()) as OpenApiDocument;
}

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
  it("declares the local development server", async () => {
    expect((await load()).servers).toEqual([
      { url: "http://localhost:3000", description: "Local development" },
    ]);
  });

  it("gives every operation a unique, readable operationId", async () => {
    const { paths } = await load();
    const ids = Object.values(paths).flatMap((methods) =>
      Object.values(methods).map((operation) => operation.operationId),
    );
    expect([...ids].sort()).toEqual([
      "getCurrentUser",
      "getHealth",
      "getReadiness",
      "listAdminUsers",
      "listOrganizationMembers",
      "listOrganizations",
    ]);
  });

  it("marks public routes as unauthenticated and every other route as cookie-authenticated", async () => {
    const { paths } = await load();
    const publicPaths = ["/health", "/ready"];
    for (const [path, methods] of Object.entries(paths)) {
      for (const operation of Object.values(methods)) {
        const expected = publicPaths.includes(path) ? [] : [{ sessionCookie: [] }];
        expect(operation.security, path).toEqual(expected);
      }
    }
  });

  it("defines the session cookie security scheme", async () => {
    expect((await load()).components?.securitySchemes?.sessionCookie).toMatchObject({
      type: "apiKey",
      in: "cookie",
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
