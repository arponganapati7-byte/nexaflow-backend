import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv } from "./env.js";

describe("parseEnv", () => {
  it("applies defaults when nothing is set", () => {
    expect(parseEnv({})).toEqual({
      NODE_ENV: "development",
      PORT: 3000,
      LOG_LEVEL: "info",
    });
  });

  it("converts PORT from a string to a number", () => {
    expect(parseEnv({ PORT: "4000" }).PORT).toBe(4000);
  });

  it("rejects a PORT outside the valid range", () => {
    expect(() => parseEnv({ PORT: "99999" })).toThrow(EnvValidationError);
  });

  it("rejects an unknown NODE_ENV", () => {
    expect(() => parseEnv({ NODE_ENV: "staging" })).toThrow(EnvValidationError);
  });

  it("never includes the rejected value in the error message", () => {
    expect(() => parseEnv({ NODE_ENV: "hunter2" })).toThrow(/NODE_ENV/);
    expect(() => parseEnv({ NODE_ENV: "hunter2" })).not.toThrow(/hunter2/);
  });
});
