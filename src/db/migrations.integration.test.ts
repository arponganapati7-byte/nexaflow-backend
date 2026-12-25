import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "./client.js";
import { runMigrations } from "./migrate.js";

describe("database migrations", () => {
  let container: StartedPostgreSqlContainer;
  let database: Database;

  beforeAll(async () => {
    container = await new PostgreSqlContainer("pgvector/pgvector:pg17").start();
    database = createDatabase(container.getConnectionUri());
    await runMigrations(database.db);
  });

  afterAll(async () => {
    await database.close();
    await container.stop();
  });

  it("enables the pgvector extension", async () => {
    const result = await database.db.execute(
      sql`select extname from pg_extension where extname = 'vector'`,
    );
    expect(result.rows).toHaveLength(1);
  });

  it("can compare vectors", async () => {
    const result = await database.db.execute(
      sql`select '[1,2,3]'::vector <-> '[1,2,4]'::vector as distance`,
    );
    expect(Number(result.rows[0]?.distance)).toBeCloseTo(1);
  });

  it("is safe to run twice", async () => {
    await expect(runMigrations(database.db)).resolves.toBeUndefined();
  });
});
