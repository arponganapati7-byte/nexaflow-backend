import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createAuth } from "../../auth/auth.js";
import { createDatabase, type Database } from "../../db/client.js";
import { runMigrations } from "../../db/migrate.js";
import { user } from "../../db/schema/index.js";

const origin = "http://localhost:3001";
const password = "correct-horse-battery-staple";

interface TestUser {
  cookie: string;
  email: string;
}

describe("platform roles", () => {
  let container: StartedPostgreSqlContainer;
  let database: Database;
  let app: ReturnType<typeof createApp>;

  let root: TestUser;
  let editor: TestUser;
  let regular: TestUser;
  let orgOwner: TestUser;
  let orgId = "";

  function cookieFrom(response: Response): string {
    return response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0] ?? "")
      .join("; ");
  }

  function postJson(path: string, body: unknown, cookie?: string) {
    return app.request(path, {
      method: "POST",
      headers: { "content-type": "application/json", origin, ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    });
  }

  function get(path: string, cookie?: string) {
    return app.request(path, { headers: cookie ? { cookie } : {} });
  }

  async function signUp(name: string): Promise<TestUser> {
    const email = `${name.toLowerCase()}@example.com`;
    const response = await postJson("/api/auth/sign-up/email", { name, email, password });
    expect(response.status).toBe(200);
    return { cookie: cookieFrom(response), email };
  }

  async function setPlatformRole(email: string, role: string) {
    await database.db.update(user).set({ role }).where(eq(user.email, email));
  }

  beforeAll(async () => {
    container = await new PostgreSqlContainer("pgvector/pgvector:pg17").start();
    database = createDatabase(container.getConnectionUri());
    await runMigrations(database.db);
    const auth = createAuth({
      db: database.db,
      secret: "integration-test-secret-0123456789abcdef",
      baseURL: "http://localhost:3000",
      trustedOrigins: [origin],
    });
    app = createApp({ auth, db: database.db, trustedOrigins: [origin] });
    app.get("/v1/admin/_test/content", (c) => c.json({ ok: true }));

    root = await signUp("RootAdmin");
    editor = await signUp("EditorUser");
    regular = await signUp("RegularUser");
    orgOwner = await signUp("OrgOwner");

    await setPlatformRole(root.email, "super_admin");
    await setPlatformRole(editor.email, "editor");

    const created = await postJson(
      "/api/auth/organization/create",
      { name: "Owner Org", slug: "owner-org" },
      orgOwner.cookie,
    );
    expect(created.status).toBe(200);
    orgId = ((await created.json()) as { id: string }).id;
  });

  afterAll(async () => {
    await database.close();
    await container.stop();
  });

  it("gives new users the default platform role", async () => {
    const response = await get("/v1/me", regular.cookie);
    expect(await response.json()).toMatchObject({ platformRole: "user" });
  });

  it("rejects a role supplied at sign-up and creates no account", async () => {
    const response = await postJson("/api/auth/sign-up/email", {
      name: "SneakyUser",
      email: "sneakyuser@example.com",
      password,
      role: "super_admin",
    });
    expect(response.status).toBe(400);

    const rows = await database.db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, "sneakyuser@example.com"));
    expect(rows).toHaveLength(0);
  });

  it("returns 401 for anonymous requests to admin routes", async () => {
    expect((await get("/v1/admin/users")).status).toBe(401);
  });

  it("lets a super admin list users, exposing only safe fields", async () => {
    const response = await get("/v1/admin/users", root.cookie);
    expect(response.status).toBe(200);
    const users = (await response.json()) as { email: string; role: string }[];
    expect(users.map((entry) => entry.email)).toEqual(
      expect.arrayContaining([root.email, editor.email, regular.email]),
    );
    expect(Object.keys(users[0] ?? {}).sort()).toEqual([
      "createdAt",
      "email",
      "id",
      "name",
      "role",
    ]);
    expect(users.find((entry) => entry.email === root.email)?.role).toBe("super_admin");
  });

  it("keeps user management for super admins only", async () => {
    expect((await get("/v1/admin/users", editor.cookie)).status).toBe(403);
    expect((await get("/v1/admin/users", regular.cookie)).status).toBe(403);
  });
  it("paginates the user list", async () => {
    const response = await get("/v1/admin/users?limit=2", root.cookie);
    expect(response.status).toBe(200);
    expect(await response.json()).toHaveLength(2);
  });

  it("rejects an out-of-range page size", async () => {
    expect((await get("/v1/admin/users?limit=1000", root.cookie)).status).toBe(400);
  });

  it("lets an editor reach routes open to platform staff", async () => {
    expect((await get("/v1/admin/_test/content", editor.cookie)).status).toBe(200);
    expect((await get("/v1/admin/_test/content", root.cookie)).status).toBe(200);
    expect((await get("/v1/admin/_test/content", regular.cookie)).status).toBe(403);
  });

  it("does not let an organization owner into platform admin", async () => {
    expect((await get("/v1/admin/users", orgOwner.cookie)).status).toBe(403);
    expect((await get("/v1/admin/_test/content", orgOwner.cookie)).status).toBe(403);
  });

  it("does not let a super admin into an organization they do not belong to", async () => {
    const response = await get(`/v1/organizations/${orgId}/members`, root.cookie);
    expect(response.status).toBe(404);
  });
});
