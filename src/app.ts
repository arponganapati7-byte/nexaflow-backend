import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { Scalar } from "@scalar/hono-api-reference";
import { cors } from "hono/cors";
import type { Auth } from "./auth/auth.js";
import type { Database } from "./db/client.js";
import type { AppEnv } from "./lib/app-env.js";
import { errorPayload } from "./lib/errors.js";
import { createLogger, type Logger } from "./lib/logger.js";
import { ErrorResponseSchema } from "./lib/schemas.js";
import { requireOrgMembership } from "./middleware/org-guards.js";
import { requirePlatformRole } from "./middleware/platform-guards.js";
import { registerAdminRoutes } from "./modules/admin/admin.routes.js";
import { registerOrganizationRoutes } from "./modules/organizations/organizations.routes.js";

const HealthResponseSchema = z
  .object({
    status: z.literal("ok"),
    uptimeSeconds: z.number().int().nonnegative(),
  })
  .openapi("HealthResponse");

const healthRoute = createRoute({
  method: "get",
  path: "/health",
  operationId: "getHealth",
  tags: ["System"],
  summary: "Service health check",
  security: [],
  responses: {
    200: {
      description: "The service is running",
      content: { "application/json": { schema: HealthResponseSchema } },
    },
  },
});

const ReadyResponseSchema = z
  .object({
    status: z.enum(["ok", "unavailable"]),
    checks: z.record(z.string(), z.enum(["ok", "failed"])),
  })
  .openapi("ReadyResponse");

const readyRoute = createRoute({
  method: "get",
  path: "/ready",
  operationId: "getReadiness",
  tags: ["System"],
  summary: "Readiness check",
  description: "Returns 503 if a required dependency, such as the database, is unavailable.",
  security: [],
  responses: {
    200: {
      description: "All dependencies are available",
      content: { "application/json": { schema: ReadyResponseSchema } },
    },
    503: {
      description: "At least one dependency is unavailable",
      content: { "application/json": { schema: ReadyResponseSchema } },
    },
  },
});

const MeResponseSchema = z
  .object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    platformRole: z.string(),
  })
  .openapi("MeResponse");

const meRoute = createRoute({
  method: "get",
  path: "/v1/me",
  operationId: "getCurrentUser",
  tags: ["Account"],
  summary: "Current user",
  description:
    "Returns the signed-in user and their platform role (user, editor or super_admin). Requires a valid session cookie.",
  security: [{ sessionCookie: [] }],
  responses: {
    200: {
      description: "The signed-in user",
      content: { "application/json": { schema: MeResponseSchema } },
    },
    401: {
      description: "No valid session",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
  },
});

export interface AppOptions {
  logger?: Logger;
  readinessChecks?: Record<string, () => Promise<void>>;
  auth?: Auth;
  db?: Database["db"];
  trustedOrigins?: string[];
}

export function createApp(options: AppOptions = {}) {
  const logger = options.logger ?? createLogger("silent");
  const readinessChecks = options.readinessChecks ?? {};
  const trustedOrigins = options.trustedOrigins ?? [];
  const auth = options.auth;
  const db = options.db;
  const app = new OpenAPIHono<AppEnv>();

  app.use("*", async (c, next) => {
    const requestId = crypto.randomUUID();
    c.set("requestId", requestId);
    c.set("session", null);
    c.set("membership", null);
    c.header("X-Request-Id", requestId);
    const start = performance.now();
    await next();
    logger.info(
      {
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round(performance.now() - start),
      },
      "request completed",
    );
  });

  if (trustedOrigins.length > 0) {
    app.use("*", cors({ origin: trustedOrigins, credentials: true }));
  }

  app.use("/v1/*", async (c, next) => {
    const session = auth ? await auth.api.getSession({ headers: c.req.raw.headers }) : null;
    c.set("session", session);
    await next();
  });

  // Platform staff only. Individual admin routes narrow this further (ADR 0002).
  app.use("/v1/admin/*", requirePlatformRole("super_admin", "editor"));

  if (db) {
    // One guard for every organization-scoped route: tenant comes from the URL (ADR 0002).
    app.use("/v1/organizations/:orgId/*", requireOrgMembership(db));
  }

  if (auth) {
    app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  }

  app.notFound((c) =>
    c.json(errorPayload(c.get("requestId"), "not_found", "Route not found"), 404),
  );

  app.onError((error, c) => {
    const requestId = c.get("requestId");
    logger.error({ requestId, err: error }, "unhandled error");
    return c.json(errorPayload(requestId, "internal_error", "Internal server error"), 500);
  });

  app.openapi(healthRoute, (c) =>
    c.json({ status: "ok" as const, uptimeSeconds: Math.round(process.uptime()) }, 200),
  );

  app.openapi(readyRoute, async (c) => {
    const results = await Promise.all(
      Object.entries(readinessChecks).map(async ([name, check]) => {
        try {
          await check();
          return [name, "ok"] as const;
        } catch (error) {
          logger.error(
            { requestId: c.get("requestId"), check: name, err: error },
            "readiness check failed",
          );
          return [name, "failed"] as const;
        }
      }),
    );
    const checks = Object.fromEntries(results);
    if (results.every(([, status]) => status === "ok")) {
      return c.json({ status: "ok" as const, checks }, 200);
    }
    return c.json({ status: "unavailable" as const, checks }, 503);
  });

  app.openapi(meRoute, (c) => {
    const session = c.get("session");
    if (!session) {
      return c.json(
        errorPayload(c.get("requestId"), "unauthorized", "Authentication required"),
        401,
      );
    }
    return c.json(
      {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        platformRole: session.user.role ?? "user",
      },
      200,
    );
  });

  if (db) {
    registerOrganizationRoutes(app, db);
    registerAdminRoutes(app, db);
  }
  app.openAPIRegistry.registerComponent("securitySchemes", "sessionCookie", {
    type: "apiKey",
    in: "cookie",
    name: "better-auth.session_token",
    description:
      "Session cookie set by the sign-in endpoints. Over HTTPS the cookie name carries a __Secure- prefix.",
  });

  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: {
      title: "NexaFlow API",
      version: "0.1.0",
      description: "Backend API for the NexaFlow project management platform.",
    },
    servers: [{ url: "http://localhost:3000", description: "Local development" }],
  });

  app.get("/docs", Scalar({ url: "/openapi.json" }));

  return app;
}
