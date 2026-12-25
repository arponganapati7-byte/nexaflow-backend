import { parseEnv } from "../config/env.js";
import { createDatabase } from "./client.js";
import { runMigrations } from "./migrate.js";

const env = parseEnv(process.env);
const database = createDatabase(env.DATABASE_URL);

try {
  await runMigrations(database.db);
  console.log("Migrations applied");
} finally {
  await database.close();
}
