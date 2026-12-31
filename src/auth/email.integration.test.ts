import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createDatabase, type Database } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import type { EmailMessage } from "../lib/email.js";
import { createTestAuth } from "../test-support/create-test-auth.js";

const origin = "http://localhost:3001";
const password = "correct-horse-battery-staple";
const newPassword = "an-entirely-different-passphrase";

describe("email verification and password reset", () => {
  let container: StartedPostgreSqlContainer;
  let database: Database;
  let app: ReturnType<typeof createApp>;
  let outbox: EmailMessage[];

  function postJson(path: string, body: unknown, cookie?: string) {
    return app.request(path, {
      method: "POST",
      headers: { "content-type": "application/json", origin, ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    });
  }

  function cookieFrom(response: Response): string {
    return response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0] ?? "")
      .join("; ");
  }

  function emailsTo(address: string): EmailMessage[] {
    return outbox.filter((message) => message.to === address);
  }

  function linkIn(message: EmailMessage | undefined): URL {
    const match = /https?:\/\/\S+/.exec(message?.text ?? "");
    if (!match) {
      throw new Error("the email contains no link");
    }
    return new URL(match[0]);
  }

  async function signUp(email: string) {
    const response = await postJson("/api/auth/sign-up/email", { name: "Test", email, password });
    expect(response.status).toBe(200);
    return response;
  }

  async function verify(email: string) {
    const link = linkIn(emailsTo(email).at(-1));
    const response = await app.request(link.pathname + link.search);
    expect(response.status).toBeLessThan(400);
  }

  beforeAll(async () => {
    container = await new PostgreSqlContainer("pgvector/pgvector:pg17").start();
    database = createDatabase(container.getConnectionUri());
    await runMigrations(database.db);
    const test = createTestAuth(database.db, {
      trustedOrigins: [origin],
      requireEmailVerification: true,
    });
    outbox = test.outbox;
    app = createApp({ auth: test.auth, db: database.db, trustedOrigins: [origin] });
  });

  afterAll(async () => {
    await database.close();
    await container.stop();
  });

  it("sends a verification email on sign-up and starts no session", async () => {
    const email = "verify@example.com";
    const response = await signUp(email);
    expect(cookieFrom(response)).not.toContain("session_token");
    const messages = emailsTo(email);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.subject).toMatch(/verify/i);
  });

  it("blocks sign-in until the address is verified", async () => {
    const email = "blocked@example.com";
    await signUp(email);

    const blocked = await postJson("/api/auth/sign-in/email", { email, password });
    expect(blocked.status).toBe(403);

    await verify(email);

    const allowed = await postJson("/api/auth/sign-in/email", { email, password });
    expect(allowed.status).toBe(200);
    const me = await app.request("/v1/me", { headers: { cookie: cookieFrom(allowed) } });
    expect(me.status).toBe(200);
  });

  it("answers a reset request for an unknown address the same way, without sending email", async () => {
    const response = await postJson("/api/auth/request-password-reset", {
      email: "nobody@example.com",
      redirectTo: `${origin}/reset-password`,
    });
    expect(response.status).toBe(200);
    expect(emailsTo("nobody@example.com")).toHaveLength(0);
  });

  it("resets a password through the emailed link, once", async () => {
    const email = "reset@example.com";
    await signUp(email);
    await verify(email);

    const request = await postJson("/api/auth/request-password-reset", {
      email,
      redirectTo: `${origin}/reset-password`,
    });
    expect(request.status).toBe(200);

    const link = linkIn(emailsTo(email).at(-1));
    const visit = await app.request(link.pathname + link.search);
    expect(visit.status).toBe(302);
    const token = new URL(visit.headers.get("location") ?? "").searchParams.get("token");
    expect(token).toBeTruthy();

    const reset = await postJson("/api/auth/reset-password", { newPassword, token });
    expect(reset.status).toBe(200);

    const oldPassword = await postJson("/api/auth/sign-in/email", { email, password });
    expect(oldPassword.status).toBe(401);
    const updated = await postJson("/api/auth/sign-in/email", { email, password: newPassword });
    expect(updated.status).toBe(200);

    const reuse = await postJson("/api/auth/reset-password", { newPassword: password, token });
    expect(reuse.status).toBeGreaterThanOrEqual(400);
  });

  it("never puts a password in an email", () => {
    expect(outbox.length).toBeGreaterThan(0);
    for (const message of outbox) {
      expect(message.text).not.toContain(password);
      expect(message.text).not.toContain(newPassword);
    }
  });
});
