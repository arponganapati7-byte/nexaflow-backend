import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { Scalar } from "@scalar/hono-api-reference";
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

interface AppEnv {
  Variables: { requestId: string };
}

export interface AppOptions {
  logger?: Logger;
  readinessChecks?: Record<string, () => Promise<void>>;
}

export function createApp(options: AppOptions = {}) {
  const readinessChecks = options.readinessChecks ?? {};
  const logger = options.logger ?? createLogger("silent");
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
