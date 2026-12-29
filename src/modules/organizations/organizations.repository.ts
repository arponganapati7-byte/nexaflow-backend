import { and, eq } from "drizzle-orm";
import type { Database } from "../../db/client.js";
import { member, organization, user } from "../../db/schema/index.js";

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export interface MemberSummary {
  userId: string;
  name: string;
  email: string;
  role: string;
}

export async function findMembership(
  db: Database["db"],
  organizationId: string,
  userId: string,
): Promise<{ organizationId: string; role: string } | null> {
  const rows = await db
    .select({ organizationId: member.organizationId, role: member.role })
    .from(member)
    .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export function listOrganizationsForUser(
  db: Database["db"],
  userId: string,
): Promise<OrganizationSummary[]> {
  return db
    .select({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      role: member.role,
    })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .where(eq(member.userId, userId))
    .orderBy(organization.name);
}

export function listMembers(db: Database["db"], organizationId: string): Promise<MemberSummary[]> {
  return db
    .select({ userId: user.id, name: user.name, email: user.email, role: member.role })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, organizationId))
    .orderBy(user.email);
}
