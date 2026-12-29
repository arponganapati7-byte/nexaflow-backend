# ADR 0002: Authorization model

- Date: 2026-12-27
- Status: Accepted

## Context

NexaFlow has organization roles (Owner, Admin, Member, Viewer) and platform roles
(Super Admin, Editor). Mixing them would let an organization owner reach platform features.

## Decision

- Platform roles live on the `user` table, managed by Better Auth's `admin` plugin.
- Organization roles live on the `member` table, managed by the `organization` plugin.
- The two are checked by separate code paths and never combined in one check.
- The organization for a request comes from the URL (`/v1/organizations/{orgId}/...`).
  A middleware verifies membership and role on every request. The session's "active
  organization" is never used for authorization.
- Every tenant table carries `organization_id`. PostgreSQL row-level security is added later
  as defense in depth, not as the only protection.
- A user who is not a member of an organization receives `404 Not Found`, identical to the
  response for an organization that does not exist, so organization IDs are never confirmed.
- One middleware applies the membership check to every route under
  `/v1/organizations/{orgId}/`. Routes declare only the permission they need, and a route
  without a membership fails closed.

## Consequences

- API keys and browser sessions share the same explicit tenant model.
- The tenant of every request is visible in logs and tests.
- Every tenant endpoint needs the membership middleware. Missing it is a security bug, so
  tenant isolation tests are mandatory for each new endpoint.
