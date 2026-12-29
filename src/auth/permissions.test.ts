import { describe, expect, it } from "vitest";
import { can } from "./permissions.js";

describe("can", () => {
  it.each([
    ["owner", "organization", "delete", true],
    ["owner", "member", "delete", true],
    ["admin", "organization", "update", true],
    ["admin", "organization", "delete", false],
    ["admin", "invitation", "create", true],
    ["member", "project", "create", true],
    ["member", "project", "delete", false],
    ["member", "member", "create", false],
    ["viewer", "project", "read", true],
    ["viewer", "project", "create", false],
    ["viewer", "invitation", "create", false],
  ] as const)("%s may %s:%s -> %s", (role, resource, action, expected) => {
    expect(can(role, resource, action)).toBe(expected);
  });

  it("combines several comma-separated roles", () => {
    expect(can("viewer,admin", "member", "update")).toBe(true);
  });

  it("grants nothing for unknown or empty roles", () => {
    expect(can("superuser", "project", "read")).toBe(false);
    expect(can("", "project", "read")).toBe(false);
  });

  it("grants nothing to platform role names used as organization roles", () => {
    expect(can("super_admin", "project", "read")).toBe(false);
    expect(can("editor", "project", "read")).toBe(false);
  });
});
