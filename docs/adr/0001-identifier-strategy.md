# ADR 0001: Identifier strategy

- Date: 2026-12-27
- Status: Accepted

## Context

Better Auth owns the `user`, `session`, `account`, `verification` tables, and later the
`organization`, `member` and `invitation` tables. It generates text identifiers by default.
All other tables are ours to design.

## Decision

- Tables owned by Better Auth keep Better Auth's default text identifiers.
- Tables we own (projects, tasks, comments and so on) use UUID primary keys.
- Foreign keys from our tables to Better Auth tables are text columns.

## Consequences

- The generated Better Auth schema stays reproducible and library upgrades stay low-risk.
- Our own identifiers are not guessable or sequential.
- The schema has two identifier formats. This is intentional and documented here.
