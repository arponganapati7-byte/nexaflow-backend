import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { Scalar } from "@scalar/hono-api-reference";
import { cors } from "hono/cors";
import type { Auth } from "./auth/auth.js";
import { createLogger, type Logger } from "./lib/logger.js";

const HealthResponseSchema = z
  .object({
    status: z.literal("ok"),
    uptimeSeconds: z.number().int().nonnegative(),
  })
  .openapi("HealthResponse");

const healthRoute = createRoute({
  method: "get",
  path: "/health",
  tags: ["System"],
  summary: "Service health check",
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
  tags: ["System"],
  summary: "Readiness check",
  description: "Returns 503 if a required dependency, such as the database, is unavailable.",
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

const ErrorResponseSchema = z
  .object({
    error: z.object({
      code: z.string(),
      message: z.string(),
      requestId: z.string(),
    }),
  })
  .openapi("ErrorResponse");

const MeResponseSchema = z
  .object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
  })
  .openapi("MeResponse");

const meRoute = createRoute({
  method: "get",
  path: "/v1/me",
  tags: ["Account"],
  summary: "Current user",
  description: "Returns the signed-in user. Requires a valid session cookie.",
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

type SessionData = Auth["$Infer"]["Session"];

interface AppEnv {
  Variables: { requestId: string; session: SessionData | null };
}

export interface AppOptions {
  logger?: Logger;
  readinessChecks?: Record<string, () => Promise<void>>;
  auth?: Auth;
  trustedOrigins?: string[];
}

export function createApp(options: AppOptions = {}) {
  const logger = options.logger ?? createLogger("silent");
  const readinessChecks = options.readinessChecks ?? {};
  const trustedOrigins = options.trustedOrigins ?? [];
  const auth = options.auth;
  const app = new OpenAPIHono<AppEnv>();

  app.use("*", async (c, next) => {
    const requestId = crypto.randomUUID();
    c.set("requestId", requestId);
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

  if (auth) {
    app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  }

  app.notFound((c) =>
    c.json(
      { error: { code: "not_found", message: "Route not found", requestId: c.get("requestId") } },
      404,
    ),
  );

  app.onError((error, c) => {
    const requestId = c.get("requestId");
    logger.error({ requestId, err: error }, "unhandled error");
    return c.json(
      { error: { code: "internal_error", message: "Internal server error", requestId } },
      500,
    );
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
        {
          error: {
            code: "unauthorized",
            message: "Authentication required",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }
    return c.json({ id: session.user.id, email: session.user.email, name: session.user.name }, 200);
  });

  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: {
      title: "NexaFlow API",
      version: "0.1.0",
      description: "Backend API for the NexaFlow project management platform.",
    },
  });

  app.get("/docs", Scalar({ url: "/openapi.json" }));

  return app;
}
