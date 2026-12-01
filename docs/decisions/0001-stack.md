# 1. Technical stack

Date: 2026-12-01
Status: accepted

## Context

The project is open source and self-hosted. Anyone should be able to install it with one command, read the code and contribute. It needs a web interface, a database, background jobs (generation, publishing, video rendering) and video processing for Reels.

## Decision

- **TypeScript** everywhere, so contributors work in one language.
- **Next.js (App Router)** for the interface and server logic.
- **PostgreSQL** as the only data store.
- **Drizzle ORM** for the schema and migrations. Migrations are plain SQL files committed to the repository, easy to review.
- **pg-boss** for background jobs, because it keeps its queue in PostgreSQL. No Redis to install or secure.
- **ffmpeg** for Reels: joining video, audio and captions.
- **Docker Compose** for installation.
- **pnpm** as the package manager.
- **Vitest** for unit tests.

## Consequences

- An installation needs only two containers: the app and PostgreSQL.
- Background jobs run in the same codebase and share the schema and types with the interface.
- Contributors who know Python or another language need to work in TypeScript.
