import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createAuth } from "../../auth/auth.js";
import { createDatabase, type Database } from "../../db/client.js";
import { runMigrations } from "../../db/migrate.js";
import { requirePermission } from "../../middleware/org-guards.js";

const origin = "http://localhost:3001";
const password = "correct-horse-battery-staple";

interface TestUser {
  cookie: string;
  email: string;
}

describe("organizations and tenant isolation", () => {
  let container: StartedPostgreSqlContainer;
  let database: Database;
  let app: ReturnType<typeof createApp>;

  let ownerOne: TestUser;
  let ownerTwo: TestUser;
  let admin: TestUser;
  let member: TestUser;
  let viewer: TestUser;
  let orgOne = "";
  let orgTwo = "";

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

  async function readId(response: Response): Promise<string> {
    const body = (await response.json()) as { id?: unknown };
    if (typeof body.id !== "string") {
      throw new Error("response did not contain an id");
    }
    return body.id;
  }

  async function signUp(name: string): Promise<TestUser> {
    const email = `${name.toLowerCase()}@example.com`;
    const response = await postJson("/api/auth/sign-up/email", { name, email, password });
    expect(response.status).toBe(200);
    return { cookie: cookieFrom(response), email };
  }

  async function createOrganization(user: TestUser, name: string, slug: string) {
    const response = await postJson("/api/auth/organization/create", { name, slug }, user.cookie);
    expect(response.status).toBe(200);
    return readId(response);
  }

  async function join(organizationId: string, owner: TestUser, invitee: TestUser, role: string) {
    const invite = await postJson(
      "/api/auth/organization/invite-member",
      { email: invitee.email, role, organizationId },
      owner.cookie,
    );
    expect(invite.status).toBe(200);
    const accept = await postJson(
      "/api/auth/organization/accept-invitation",
      { invitationId: await readId(invite) },
      invitee.cookie,
    );
    expect(accept.status).toBe(200);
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
    app.post(
      "/v1/organizations/:orgId/_test/projects",
      requirePermission("project", "create"),
      (c) => c.json({ ok: true }),
    );

    ownerOne = await signUp("OwnerOne");
    ownerTwo = await signUp("OwnerTwo");
    admin = await signUp("AdminUser");
    member = await signUp("MemberUser");
    viewer = await signUp("ViewerUser");

    orgOne = await createOrganization(ownerOne, "Org One", "org-one");
    orgTwo = await createOrganization(ownerTwo, "Org Two", "org-two");
    await join(orgOne, ownerOne, admin, "admin");
    await join(orgOne, ownerOne, member, "member");
    await join(orgOne, ownerOne, viewer, "viewer");
  });

  afterAll(async () => {
    await database.close();
    await container.stop();
  });

  it("lists only the organizations the user belongs to", async () => {
    const one = await get("/v1/organizations", ownerOne.cookie);
    expect(one.status).toBe(200);
    expect(await one.json()).toEqual([
      { id: orgOne, name: "Org One", slug: "org-one", role: "owner" },
    ]);

    const two = await get("/v1/organizations", ownerTwo.cookie);
    expect(await two.json()).toEqual([
      { id: orgTwo, name: "Org Two", slug: "org-two", role: "owner" },
    ]);
  });

  it("lists the members of the user's own organization with their roles", async () => {
    const response = await get(`/v1/organizations/${orgOne}/members`, viewer.cookie);
    expect(response.status).toBe(200);
    const members = (await response.json()) as { email: string; role: string }[];
    expect(members.map((entry) => `${entry.email}:${entry.role}`).sort()).toEqual([
      "adminuser@example.com:admin",
      "memberuser@example.com:member",
      "ownerone@example.com:owner",
      "viewveruser@example.com:viewer".replace("viewveruser", "vieweruser"),
    ]);
  });

  it("requires a session", async () => {
    const response = await get(`/v1/organizations/${orgOne}/members`);
    expect(response.status).toBe(401);
  });

  it("hides another organization's members from non-members with a 404", async () => {
    expect((await get(`/v1/organizations/${orgTwo}/members`, ownerOne.cookie)).status).toBe(404);
    expect((await get(`/v1/organizations/${orgOne}/members`, ownerTwo.cookie)).status).toBe(404);
  });

  it("answers the same for a foreign organization and one that does not exist", async () => {
    const foreign = await get(`/v1/organizations/${orgTwo}/members`, ownerOne.cookie);
    const missing = await get("/v1/organizations/does-not-exist/members", ownerOne.cookie);
    expect(missing.status).toBe(foreign.status);
    const foreignBody = (await foreign.json()) as { error: { code: string; message: string } };
    const missingBody = (await missing.json()) as { error: { code: string; message: string } };
    expect(missingBody.error.code).toBe(foreignBody.error.code);
    expect(missingBody.error.message).toBe(foreignBody.error.message);
  });

  it("allows owner, admin and member to create projects", async () => {
    for (const user of [ownerOne, admin, member]) {
      const response = await postJson(
        `/v1/organizations/${orgOne}/_test/projects`,
        {},
        user.cookie,
      );
      expect(response.status).toBe(200);
    }
  });

  it("forbids a viewer from creating projects", async () => {
    const response = await postJson(
      `/v1/organizations/${orgOne}/_test/projects`,
      {},
      viewer.cookie,
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "forbidden" } });
  });

  it("treats an owner of another organization as a non-member", async () => {
    const response = await postJson(
      `/v1/organizations/${orgOne}/_test/projects`,
      {},
      ownerTwo.cookie,
    );
    expect(response.status).toBe(404);
  });
});
