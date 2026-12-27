import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createDatabase, type Database } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { createAuth } from "./auth.js";

const origin = "http://localhost:3001";
const user = {
  name: "Test User",
  email: "test@example.com",
  password: "correct-horse-battery-staple",
};

describe("authentication", () => {
  let container: StartedPostgreSqlContainer;
  let database: Database;
  let app: ReturnType<typeof createApp>;

  function post(path: string, body: unknown, cookie?: string) {
    return app.request(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin,
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  function cookieFrom(response: Response): string {
    return response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0] ?? "")
      .join("; ");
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
    app = createApp({ auth, trustedOrigins: [origin] });
    const response = await post("/api/auth/sign-up/email", user);
    expect(response.status).toBe(200);
  });

  afterAll(async () => {
    await database.close();
    await container.stop();
  });

  it("signs up a new user and starts a session", async () => {
    const response = await post("/api/auth/sign-up/email", {
      name: "Second User",
      email: "second@example.com",
      password: "another-long-passphrase",
    });
    expect(response.status).toBe(200);
    expect(cookieFrom(response)).toContain("session_token");
  });

  it("rejects a password shorter than 12 characters", async () => {
    const response = await post("/api/auth/sign-up/email", {
      name: "Weak Password",
      email: "weak@example.com",
      password: "short",
    });
    expect(response.status).toBe(400);
  });

  it("signs in and returns the current user from /v1/me", async () => {
    const signIn = await post("/api/auth/sign-in/email", {
      email: user.email,
      password: user.password,
    });
    expect(signIn.status).toBe(200);

    const me = await app.request("/v1/me", { headers: { cookie: cookieFrom(signIn) } });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ email: user.email, name: user.name });
  });

  it("rejects a wrong password", async () => {
    const response = await post("/api/auth/sign-in/email", {
      email: user.email,
      password: "this-is-not-the-password",
    });
    expect(response.status).toBe(401);
  });

  it("returns 401 from /v1/me without a session cookie", async () => {
    const response = await app.request("/v1/me");
    expect(response.status).toBe(401);
  });

  it("ends the session on sign-out", async () => {
    const signIn = await post("/api/auth/sign-in/email", {
      email: user.email,
      password: user.password,
    });
    const cookie = cookieFrom(signIn);

    const signOut = await post("/api/auth/sign-out", {}, cookie);
    expect(signOut.status).toBe(200);

    const me = await app.request("/v1/me", { headers: { cookie } });
    expect(me.status).toBe(401);
  });

  it("never stores the password in plain text", async () => {
    const result = await database.db.execute(
      sql`select password from account where password is not null limit 1`,
    );
    const stored = result.rows[0]?.password;
    expect(typeof stored).toBe("string");
    expect(stored).not.toBe(user.password);
  });
});
