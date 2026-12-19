import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";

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

  return app;
}
