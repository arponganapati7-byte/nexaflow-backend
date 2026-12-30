import type { MiddlewareHandler } from "hono";
import { hasPlatformRole, type PlatformRole } from "../auth/platform-permissions.js";
import type { AppEnv } from "../lib/app-env.js";
import { errorPayload } from "../lib/errors.js";

export function requirePlatformRole(...allowed: PlatformRole[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const session = c.get("session");
    if (!session) {
      return c.json(
        errorPayload(c.get("requestId"), "unauthorized", "Authentication required"),
        401,
      );
    }
    if (!hasPlatformRole(session.user.role, allowed)) {
      return c.json(
        errorPayload(c.get("requestId"), "forbidden", "You do not have permission to do this"),
        403,
      );
    }
    await next();
  };
}
