import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv } from "./env.js";

const base = {
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
  BETTER_AUTH_URL: "http://localhost:3000",
};

function without(key: keyof typeof base): Record<string, string> {
  return Object.fromEntries(Object.entries(base).filter(([name]) => name !== key));
}

describe("parseEnv", () => {
  it("applies defaults when only required values are set", () => {
    expect(parseEnv(base)).toEqual({
      NODE_ENV: "development",
      PORT: 3000,
      LOG_LEVEL: "info",
      ...base,
      TRUSTED_ORIGINS: ["http://localhost:3001", "http://localhost:3002"],
      SMTP_HOST: "localhost",
      SMTP_PORT: 1025,
      EMAIL_FROM: "NexaFlow <no-reply@nexaflow.local>",
    });
  });

  it("converts PORT from a string to a number", () => {
    expect(parseEnv({ ...base, PORT: "4000" }).PORT).toBe(4000);
  });

  it("rejects a PORT outside the valid range", () => {
    expect(() => parseEnv({ ...base, PORT: "99999" })).toThrow(EnvValidationError);
  });

  it("rejects an unknown NODE_ENV", () => {
    expect(() => parseEnv({ ...base, NODE_ENV: "staging" })).toThrow(EnvValidationError);
  });

  it("never includes the rejected value in the error message", () => {
    expect(() => parseEnv({ ...base, NODE_ENV: "hunter2" })).toThrow(/NODE_ENV/);
    expect(() => parseEnv({ ...base, NODE_ENV: "hunter2" })).not.toThrow(/hunter2/);
  });

  it("requires DATABASE_URL", () => {
    expect(() => parseEnv(without("DATABASE_URL"))).toThrow(/DATABASE_URL/);
  });

  it("rejects a DATABASE_URL that is not a PostgreSQL URL", () => {
    expect(() => parseEnv({ ...base, DATABASE_URL: "mysql://user:pass@localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("never leaks the database password in the error message", () => {
    expect(() =>
      parseEnv({ ...base, DATABASE_URL: "mysql://user:supersecret@localhost/db" }),
    ).not.toThrow(/supersecret/);
  });

  it("requires BETTER_AUTH_SECRET", () => {
    expect(() => parseEnv(without("BETTER_AUTH_SECRET"))).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects a short BETTER_AUTH_SECRET without leaking it", () => {
    expect(() => parseEnv({ ...base, BETTER_AUTH_SECRET: "too-short-secret" })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
    expect(() => parseEnv({ ...base, BETTER_AUTH_SECRET: "too-short-secret" })).not.toThrow(
      /too-short-secret/,
    );
  });

  it("requires BETTER_AUTH_URL", () => {
    expect(() => parseEnv(without("BETTER_AUTH_URL"))).toThrow(/BETTER_AUTH_URL/);
  });

  it("parses TRUSTED_ORIGINS as a comma-separated list", () => {
    const env = parseEnv({
      ...base,
      TRUSTED_ORIGINS: "http://localhost:3001, https://app.example.com",
    });
    expect(env.TRUSTED_ORIGINS).toEqual(["http://localhost:3001", "https://app.example.com"]);
  });

  it("rejects a TRUSTED_ORIGINS entry that is not a URL", () => {
    expect(() => parseEnv({ ...base, TRUSTED_ORIGINS: "not-a-url" })).toThrow(/TRUSTED_ORIGINS/);
  });

  it("reads SMTP settings and converts the port", () => {
    const env = parseEnv({
      ...base,
      SMTP_HOST: "mail.internal",
      SMTP_PORT: "2525",
      EMAIL_FROM: "Team <team@example.com>",
    });
    expect(env.SMTP_HOST).toBe("mail.internal");
    expect(env.SMTP_PORT).toBe(2525);
    expect(env.EMAIL_FROM).toBe("Team <team@example.com>");
  });

  it("rejects an invalid SMTP_PORT", () => {
    expect(() => parseEnv({ ...base, SMTP_PORT: "not-a-port" })).toThrow(/SMTP_PORT/);
  });
});
