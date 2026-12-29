-- Custom SQL migration file, put your code below! --CREATE UNIQUE INDEX IF NOT EXISTS member_organization_user_unique ON "member" ("organization_id", "user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS member_user_idx ON "member" ("user_id");