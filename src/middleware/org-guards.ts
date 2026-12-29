import type { Context, MiddlewareHandler } from "hono";
import { can, type Resource } from "../auth/permissions.js";
import type { Database } from "../db/client.js";
import type { AppEnv } from "../lib/app-env.js";
import { errorPayload } from "../lib/errors.js";
import { findMembership } from "../modules/organizations/organizations.repository.js";

function reject(c: Context<AppEnv>, status: 401 | 403 | 404, code: string, message: string) {
  return c.json(errorPayload(c.get("requestId"), code, message), status);
}

export function requireOrgMembership(db: Database["db"]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const session = c.get("session");
    if (!session) {
      return reject(c, 401, "unauthorized", "Authentication required");
    }
    const organizationId = c.req.param("orgId");
    const membership = organizationId
      ? await findMembership(db, organizationId, session.user.id)
      : null;
    if (!membership) {
      return reject(c, 404, "not_found", "Organization not found");
    }
    c.set("membership", membership);
    await next();
  };
}

export function requirePermission(resource: Resource, action: string): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const membership = c.get("membership");
    if (!membership) {
      return reject(c, 404, "not_found", "Organization not found");
    }
    if (!can(membership.role, resource, action)) {
      return reject(c, 403, "forbidden", "You do not have permission to do this");
    }
    await next();
  };
}
