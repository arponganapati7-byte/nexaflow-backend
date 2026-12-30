import { asc } from "drizzle-orm";
import type { Database } from "../../db/client.js";
import { user } from "../../db/schema/index.js";

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export async function listUsers(
  db: Database["db"],
  page: { limit: number; offset: number },
): Promise<AdminUserSummary[]> {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(asc(user.email))
    .limit(page.limit)
    .offset(page.offset);

  return rows.map((row) => ({
    ...row,
    role: row.role ?? "user",
    createdAt: row.createdAt.toISOString(),
  }));
}
