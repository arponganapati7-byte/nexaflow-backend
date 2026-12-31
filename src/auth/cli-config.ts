import { createDatabase } from "../db/client.js";
import { createMemoryEmailSender } from "../lib/email.js";
import { createAuth } from "./auth.js";

const { db } = createDatabase("postgres://placeholder:placeholder@localhost:5432/placeholder");

export const auth = createAuth({
  db,
  secret: "schema-generation-only-not-a-real-secret",
  baseURL: "http://localhost:3000",
  trustedOrigins: [],
  emailSender: createMemoryEmailSender().sender,
});
