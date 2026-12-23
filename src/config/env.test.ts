import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv } from "./env.js";

const base = { DATABASE_URL: "postgres://user:pass@localhost:5432/db" };

describe("parseEnv", () => {
  it("applies defaults when only required values are set", () => {
    expect(parseEnv(base)).toEqual({
      NODE_ENV: "development",
      PORT: 3000,
      LOG_LEVEL: "info",
      DATABASE_URL: base.DATABASE_URL,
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
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects a DATABASE_URL that is not a PostgreSQL URL", () => {
    expect(() => parseEnv({ DATABASE_URL: "mysql://user:pass@localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("never leaks the database password in the error message", () => {
    expect(() => parseEnv({ DATABASE_URL: "mysql://user:supersecret@localhost/db" })).not.toThrow(
      /supersecret/,
    );
  });
});
