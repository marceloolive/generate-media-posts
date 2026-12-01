# Architecture

This page explains how the code is organized. It is meant for anyone who wants to change or extend the project.

## Overview

```
Browser ──► Next.js app (server components) ──► PostgreSQL
                     │                              ▲
                     └── background jobs (pg-boss) ─┘
                                 │
                                 └──► Claude API (post generation)
```

- **Next.js (App Router)** renders every screen on the server. Pages read the database directly through `src/lib/queries.ts`. There is no separate API yet.
- **PostgreSQL** holds accounts, posts, versions, reviews and the Reels stages. The schema is defined with Drizzle ORM.
- **Background jobs** generate posts with Claude today; rendering Reels with ffmpeg and publishing to Instagram will follow. They use pg-boss, which keeps its queue in the same PostgreSQL database, and start with the server (`src/instrumentation.ts`), so there is nothing extra to install or run. See [ai.md](ai.md).

## Folders

| Path | What is there |
|---|---|
| `src/app/` | Routes. `accounts/[handle]/` holds the screens of one account: `queue`, `calendar`, `reels`, `settings`. |
| `src/components/` | Shared interface pieces: the app shell, status and format marks, the post cover. |
| `src/lib/queries.ts` | Every database read. Each one runs at request time. |
| `src/lib/ai/` | Post generation: the prompt and output schema (`prompt.ts`), the Claude request (`claude.ts`) and the provider settings (`settings.ts`). |
| `src/lib/jobs/` | Background jobs: the queue (`boss.ts`), the worker and the generation job. |
| `src/lib/crypto.ts` | Encryption of secrets at rest. |
| `src/lib/planning.ts` | Picks the empty calendar slots to fill and rotates formats and content lines. |
| `src/lib/auth/` | Passwords, sessions and roles. `requireUser()` for pages, `requireRole()` for server actions. |
| `src/proxy.ts` | Sends requests without a session cookie to the login page. The real check happens in pages and actions. |
| `src/app/(auth)/` | Login and first-run setup pages, and their server actions. |
| `src/app/accounts/[handle]/queue/actions.ts` | Approve, reject and undo. |
| `src/lib/` | Pure helpers (calendar layout, feed grid, date labels), with unit tests next to them. |
| `src/db/schema.ts` | The database schema. |
| `src/demo/` | Sample accounts and the generator for demo data. |
| `src/i18n/messages.ts` | All interface text, in Portuguese and English. |
| `drizzle/` | SQL migrations, generated from the schema. Committed to the repository. |
| `scripts/` | Command-line tasks: migrations and demo data. |
| `docs/` | Documentation. `design.md` is the design plan; `decisions/` records technical choices. |

## Data model

```
users ─< sessions          login_attempts

accounts ─┬─< content_lines
          ├─< rejection_reasons
          └─< posts ─┬─< post_versions ─< reviews >─ users
                     └─< reels_stages
```

- **app_settings:** installation settings such as the AI provider. Secret values are encrypted.
- **users:** members of the installation, with a role: `admin`, `approver` or `editor`.
- **sessions:** login sessions. Only a hash of the cookie token is stored.
- **login_attempts:** used to pause login after repeated failures.

- **accounts:** one Instagram account. `is_demo` marks sample accounts, which never publish.
- **posts:** one slot in the calendar (date, time, format, content line) and its current status: `generating`, `waiting`, `approved`, `rejected` or `published`.
- **post_versions:** every generated version of a post. A rejection leads to a new version; old versions are kept.
- **reviews:** every approval and rejection, with author, reason and note. This is the audit record. Undoing a decision marks it with `undone_at`; the row is never deleted.
- **reels_stages:** the five production stages of a Reels and the status of each.

## Rendering and data

The project uses Next.js with Cache Components enabled. Every screen depends on live data, so:

- every function in `src/lib/queries.ts` calls `connection()` first, which keeps database reads out of the build;
- every page wraps its data in `<Suspense>`, so navigation shows a loading state instead of waiting;
- the database connection opens on first use (`getDb()`), so `pnpm build` works without a database.

See [decisions/0002-request-time-rendering.md](decisions/0002-request-time-rendering.md) for the reasoning.

## Approval flow

1. A post is `waiting` with its latest version.
2. **Approve** records a review and sets the post to `approved`. **Reject** records a review with a reason and an optional note, and sets the post to `rejected`.
3. For 10 seconds the interface offers **Undo**, which marks the review as undone and puts the post back in the queue.
4. A rejected post gets a new version. For real accounts, a generation job starts after 20 seconds (so undo still works) and sends Claude the rejected hook, the reason and the note. Sample accounts simulate it instead (`src/lib/demo-regeneration.ts`).

## Design system

Colors, type and spacing come from [design.md](design.md) and live as CSS variables in `src/app/globals.css`. Components use CSS Modules. Status colors (`--status-*`) are only for status marks.

## Interface text

All text lives in `src/i18n/messages.ts`. TypeScript checks that the English catalog has every key the Portuguese one has. The language comes from `APP_LOCALE`.
