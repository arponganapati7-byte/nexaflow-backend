import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import type { Database } from "../../db/client.js";
import type { AppEnv } from "../../lib/app-env.js";
import { errorPayload } from "../../lib/errors.js";
import { ErrorResponseSchema } from "../../lib/schemas.js";
import { listMembers, listOrganizationsForUser } from "./organizations.repository.js";

const OrganizationSchema = z
  .object({ id: z.string(), name: z.string(), slug: z.string(), role: z.string() })
  .openapi("Organization");

const MemberSchema = z
  .object({ userId: z.string(), name: z.string(), email: z.string(), role: z.string() })
  .openapi("Member");

const listOrganizationsRoute = createRoute({
  method: "get",
  path: "/v1/organizations",
  operationId: "listOrganizations",
  tags: ["Organizations"],
  summary: "List my organizations",
  security: [{ sessionCookie: [] }],
  responses: {
    200: {
      description: "Organizations the signed-in user belongs to",
      content: { "application/json": { schema: z.array(OrganizationSchema) } },
    },
    401: {
      description: "No valid session",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
  },
});

const listMembersRoute = createRoute({
  method: "get",
  path: "/v1/organizations/{orgId}/members",
  operationId: "listOrganizationMembers",
  tags: ["Organizations"],
  summary: "List the members of an organization",
  description: "Returns 404 when the user is not a member, exactly as for an unknown organization.",
  security: [{ sessionCookie: [] }],
  request: { params: z.object({ orgId: z.string() }) },
  responses: {
    200: {
      description: "Members of the organization",
      content: { "application/json": { schema: z.array(MemberSchema) } },
    },
    401: {
      description: "No valid session",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
    404: {
      description: "Organization not found, or the user is not a member",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
  },
});

export function registerOrganizationRoutes(app: OpenAPIHono<AppEnv>, db: Database["db"]) {
  app.openapi(listOrganizationsRoute, async (c) => {
    const session = c.get("session");
    if (!session) {
      return c.json(
        errorPayload(c.get("requestId"), "unauthorized", "Authentication required"),
        401,
      );
    }
    return c.json(await listOrganizationsForUser(db, session.user.id), 200);
  });

  app.openapi(listMembersRoute, async (c) => {
    const membership = c.get("membership");
    if (!membership) {
      return c.json(errorPayload(c.get("requestId"), "not_found", "Organization not found"), 404);
    }
    // Uses the organization the guard verified, never the raw URL value.
    return c.json(await listMembers(db, membership.organizationId), 200);
  });
}
