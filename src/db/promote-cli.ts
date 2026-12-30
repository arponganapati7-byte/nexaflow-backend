import { eq } from "drizzle-orm";
import { parseEnv } from "../config/env.js";
import { isPlatformRole } from "../auth/platform-permissions.js";
import { createDatabase } from "./client.js";
import { user } from "./schema/index.js";

const [email, role] = process.argv.slice(2);

if (!email || !role || !isPlatformRole(role)) {
  console.error("Usage: pnpm admin:promote <email> <super_admin|editor|user>");
  process.exit(1);
}

const env = parseEnv(process.env);
const database = createDatabase(env.DATABASE_URL);

try {
  const updated = await database.db
    .update(user)
    .set({ role })
    .where(eq(user.email, email.toLowerCase()))
    .returning({ id: user.id });

  if (updated.length === 0) {
    console.error("No user found with that email");
    process.exitCode = 1;
  } else {
    console.log(`Platform role of ${email} set to ${role}`);
  }
} finally {
  await database.close();
}
