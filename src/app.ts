import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { Scalar } from "@scalar/hono-api-reference";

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

export function createApp() {
  const app = new OpenAPIHono();

  app.openapi(healthRoute, (c) =>
    c.json({ status: "ok" as const, uptimeSeconds: Math.round(process.uptime()) }, 200),
  );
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
