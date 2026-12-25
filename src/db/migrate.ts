import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import type { Database } from "./client.js";

export async function runMigrations(db: Database["db"]): Promise<void> {
  await migrate(db, { migrationsFolder: path.join(import.meta.dirname, "migrations") });
}
