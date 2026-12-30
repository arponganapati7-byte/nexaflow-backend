import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, userAc } from "better-auth/plugins/admin/access";

export const platformAc = createAccessControl(defaultStatements);

export const platformRoles = {
  super_admin: platformAc.newRole({ ...adminAc.statements }),
  editor: platformAc.newRole({ ...userAc.statements }),
  user: platformAc.newRole({ ...userAc.statements }),
};

export type PlatformRole = keyof typeof platformRoles;

export function isPlatformRole(value: string): value is PlatformRole {
  return Object.hasOwn(platformRoles, value);
}

export function hasPlatformRole(
  roleList: string | null | undefined,
  allowed: readonly PlatformRole[],
): boolean {
  if (!roleList) {
    return false;
  }
  return roleList
    .split(",")
    .map((name) => name.trim())
    .filter(isPlatformRole)
    .some((role) => allowed.includes(role));
}
