# ADR 0004: API contract flow

- Date: 2027-01-02
- Status: Accepted

## Context

The backend defines the API. Two frontends and public documentation need the same contract,
and must not drift from the code.

## Decision

- The backend is the only author of the OpenAPI document. It is generated from the route
  definitions, so code and contract cannot disagree.
- `pnpm openapi:export` writes the document without starting a server. The output is deterministic.
- The `nexaflow-api` repository stores validated, versioned snapshots of that output and the
  documentation built from them. Snapshots are never edited by hand.
- Frontends generate their clients from a snapshot pinned to a tag or commit, so their builds are
  reproducible. During development they can point the generator at a local backend instead.
- A contract change follows this order: backend change, export, snapshot pull request in
  `nexaflow-api`, then client regeneration in both frontends.

## Consequences

- A contract change touches up to four repositories. This is the accepted cost of the layout.
- Better Auth's own `/api/auth/*` endpoints are not part of this document yet. Frontends call them
  through the Better Auth client. Documenting them is a later decision.
- A drift check (the snapshot must equal a fresh export of the backend) will run in the
  `nexaflow-api` CI.
