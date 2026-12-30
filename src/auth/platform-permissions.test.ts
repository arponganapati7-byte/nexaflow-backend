import { describe, expect, it } from "vitest";
import { hasPlatformRole } from "./platform-permissions.js";

describe("hasPlatformRole", () => {
  it("accepts a listed platform role", () => {
    expect(hasPlatformRole("super_admin", ["super_admin"])).toBe(true);
  });

  it("rejects a platform role that is not listed", () => {
    expect(hasPlatformRole("editor", ["super_admin"])).toBe(false);
  });

  it("accepts any of several allowed roles", () => {
    expect(hasPlatformRole("editor", ["super_admin", "editor"])).toBe(true);
  });

  it("handles comma-separated roles", () => {
    expect(hasPlatformRole("user,editor", ["editor"])).toBe(true);
  });

  it("rejects the default role, null and undefined", () => {
    expect(hasPlatformRole("user", ["super_admin", "editor"])).toBe(false);
    expect(hasPlatformRole(null, ["super_admin", "editor"])).toBe(false);
    expect(hasPlatformRole(undefined, ["super_admin", "editor"])).toBe(false);
  });

  it("never treats organization role names as platform roles", () => {
    for (const role of ["owner", "admin", "member", "viewer"]) {
      expect(hasPlatformRole(role, ["super_admin", "editor"])).toBe(false);
    }
  });
});
