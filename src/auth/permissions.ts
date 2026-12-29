import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";

const statement = {
  ...defaultStatements,
  project: ["create", "read", "update", "delete"],
} as const;

export const ac = createAccessControl(statement);

export type Resource = keyof typeof statement;
export type OrgRole = "owner" | "admin" | "member" | "viewer";

type Permissions = { [R in Resource]?: (typeof statement)[R][number][] };

export const rolePermissions: Record<OrgRole, Permissions> = {
  owner: {
    organization: ["update", "delete"],
    member: ["create", "update", "delete"],
    invitation: ["create", "cancel"],
    project: ["create", "read", "update", "delete"],
  },
  admin: {
    organization: ["update"],
    member: ["create", "update", "delete"],
    invitation: ["create", "cancel"],
    project: ["create", "read", "update", "delete"],
  },
  member: {
    project: ["create", "read", "update"],
  },
  viewer: {
    project: ["read"],
  },
};

export const roles = {
  owner: ac.newRole(rolePermissions.owner),
  admin: ac.newRole(rolePermissions.admin),
  member: ac.newRole(rolePermissions.member),
  viewer: ac.newRole(rolePermissions.viewer),
};

function isOrgRole(value: string): value is OrgRole {
  return Object.hasOwn(rolePermissions, value);
}

export function can(roleList: string, resource: Resource, action: string): boolean {
  return roleList
    .split(",")
    .map((name) => name.trim())
    .filter(isOrgRole)
    .some((role) => {
      const allowed: readonly string[] = rolePermissions[role][resource] ?? [];
      return allowed.includes(action);
    });
}
