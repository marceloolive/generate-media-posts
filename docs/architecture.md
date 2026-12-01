# Architecture

This page explains how the code is organized. It is meant for anyone who wants to change or extend the project.

## Overview

```
Browser ──► Next.js app (server components) ──► PostgreSQL
                                     ▲
                 background jobs ────┘   (planned: pg-boss, ffmpeg)
```

- **Next.js (App Router)** renders every screen on the server. Pages read the database directly through `src/lib/queries.ts`. There is no separate API yet.
- **PostgreSQL** holds accounts, posts, versions, reviews and the Reels stages. The schema is defined with Drizzle ORM.
- **Background jobs** (planned) will generate posts, render Reels with ffmpeg and publish to Instagram. They will use pg-boss, which keeps its queue in the same PostgreSQL database, so there is nothing extra to install.

## Folders

| Path | What is there |
|---|---|
| `src/app/` | Routes. `accounts/[handle]/` holds the screens of one account: `queue`, `calendar`, `reels`, `settings`. |
| `src/components/` | Shared interface pieces: the app shell, status and format marks, the post cover. |
| `src/lib/queries.ts` | Every database read. Each one runs at request time. |
| `src/lib/` | Pure helpers (calendar layout, feed grid, date labels), with unit tests next to them. |
| `src/db/schema.ts` | The database schema. |
| `src/demo/` | Sample accounts and the generator for demo data. |
| `src/i18n/messages.ts` | All interface text, in Portuguese and English. |
| `drizzle/` | SQL migrations, generated from the schema. Committed to the repository. |
| `scripts/` | Command-line tasks: migrations and demo data. |
| `docs/` | Documentation. `design.md` is the design plan; `decisions/` records technical choices. |

## Data model

```
accounts ─┬─< content_lines
          ├─< rejection_reasons
          └─< posts ─┬─< post_versions ─< reviews
                     └─< reels_stages
```

- **accounts:** one Instagram account. `is_demo` marks sample accounts, which never publish.
- **posts:** one slot in the calendar (date, time, format, content line) and its current status: `generating`, `waiting`, `approved`, `rejected` or `published`.
- **post_versions:** every generated version of a post. A rejection leads to a new version; old versions are kept.
- **reviews:** every approval and rejection, with author, reason and note. This is the audit record.
- **reels_stages:** the five production stages of a Reels and the status of each.

## Rendering and data

The project uses Next.js with Cache Components enabled. Every screen depends on live data, so:

- every function in `src/lib/queries.ts` calls `connection()` first, which keeps database reads out of the build;
- every page wraps its data in `<Suspense>`, so navigation shows a loading state instead of waiting;
- the database connection opens on first use (`getDb()`), so `pnpm build` works without a database.

See [decisions/0002-request-time-rendering.md](decisions/0002-request-time-rendering.md) for the reasoning.

## Design system

Colors, type and spacing come from [design.md](design.md) and live as CSS variables in `src/app/globals.css`. Components use CSS Modules. Status colors (`--status-*`) are only for status marks.

## Interface text

All text lives in `src/i18n/messages.ts`. TypeScript checks that the English catalog has every key the Portuguese one has. The language comes from `APP_LOCALE`.
