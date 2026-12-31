# nexaflow-backend

[![CI](https://github.com/arponganapati7-byte/nexaflow-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/arponganapati7-byte/nexaflow-backend/actions/workflows/ci.yml)

Backend for **NexaFlow**, an AI-powered multi-tenant project management platform. It is a modular monolith and the single source of truth for business logic. It generates the OpenAPI contract that the web and frontend repositories build their API clients from.

## Status

Early foundation (Phase 1). Working today:

- Environment validation with Zod (the app refuses to start on invalid config)
- Hono app with a typed `GET /health` endpoint
- OpenAPI 3.1 document at `/openapi.json` and interactive docs at `/docs`
- Strict TypeScript, ESLint, Prettier and tests with Vitest
- GitHub Actions CI, with `main` protected
- `GET /health` (liveness) and `GET /ready` (readiness, checks the database)
- Email verification and password reset

Planned next: PostgreSQL with Drizzle, Better Auth, organizations and roles. These are not implemented yet.

## Requirements

- Node.js 24 or newer
- pnpm (the exact version is pinned in `package.json`)

## Getting started

```powershell
pnpm install
pnpm dev
```

The server starts on `http://localhost:3000`. Interactive API docs are at `http://localhost:3000/docs`.

## Local services

Requires Docker Desktop.

```powershell
Copy-Item .env.example .env   # then set POSTGRES_PASSWORD in .env
pnpm db:up
```

`pnpm db:up` starts PostgreSQL and Mailpit. The Mailpit web inbox is at `http://localhost:8025`.
`pnpm db:down` stops the services and keeps the database data.

## Scripts

| Command             | What it does                              |
| ------------------- | ----------------------------------------- |
| `pnpm dev`          | Starts the server and restarts on changes |
| `pnpm test`         | Runs the tests once                       |
| `pnpm test:watch`   | Runs the tests in watch mode              |
| `pnpm typecheck`    | Type-checks with TypeScript               |
| `pnpm lint`         | Lints with ESLint                         |
| `pnpm format:check` | Checks formatting with Prettier           |
| `pnpm check`        | Typecheck, lint and format check          |

## Configuration

Copy `.env.example` to `.env` to override defaults. Real `.env` files are never committed.

| Variable     | Default                              | Description                                                    |
| ------------ | ------------------------------------ | -------------------------------------------------------------- |
| `NODE_ENV`   | `development`                        | `development`, `test` or `production`                          |
| `PORT`       | `3000`                               | Port to listen on                                              |
| `LOG_LEVEL`  | `info`                               | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` |
| `SMTP_HOST`  | `localhost`                          | SMTP server hostname                                           |
| `SMTP_PORT`  | `1025`                               | SMTP server port                                               |
| `EMAIL_FROM` | `NexaFlow <no-reply@nexaflow.local>` | Default sender address for transactional emails                |

## Project structure

```text
src/
  app.ts          Hono app factory and routes
  server.ts       Server entry point
  config/         Environment validation
```

## Workflow

Changes go through a feature branch and a pull request. `main` requires the CI check to pass. Commits follow [Conventional Commits](https://www.conventionalcommits.org/).

## License

To be decided.
