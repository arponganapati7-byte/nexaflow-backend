import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import type { Database } from "../../db/client.js";
import type { AppEnv } from "../../lib/app-env.js";
import { ErrorResponseSchema } from "../../lib/schemas.js";
import { requirePlatformRole } from "../../middleware/platform-guards.js";
import { listUsers } from "./admin.repository.js";

const AdminUserSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: z.string(),
    createdAt: z.string(),
  })
  .openapi("AdminUser");

const listUsersRoute = createRoute({
  method: "get",
  path: "/v1/admin/users",
  operationId: "listAdminUsers",
  tags: ["Platform admin"],
  summary: "List platform users",
  description: "Super admins only. Paginated with limit and offset, ordered by email.",
  security: [{ sessionCookie: [] }],
  request: {
    query: z.object({
      limit: z.coerce.number().int().min(1).max(100).default(50),
      offset: z.coerce.number().int().min(0).default(0),
    }),
  },
  responses: {
    200: {
      description: "A page of users",
      content: { "application/json": { schema: z.array(AdminUserSchema) } },
    },
    401: {
      description: "No valid session",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
    403: {
      description: "The user is not a super admin",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
  },
});

export function registerAdminRoutes(app: OpenAPIHono<AppEnv>, db: Database["db"]) {
  app.use("/v1/admin/users", requirePlatformRole("super_admin"));

  app.openapi(listUsersRoute, async (c) => {
    const page = c.req.valid("query");
    return c.json(await listUsers(db, page), 200);
  });
}
