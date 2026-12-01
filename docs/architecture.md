# Architecture

This page explains how the code is organized. It is meant for anyone who wants to change or extend the project.

## Overview

```
Browser ──► Next.js app (server components) ──► PostgreSQL
                     │                              ▲
                     └── background jobs (pg-boss) ─┘
                                 │
                                 ├──► Claude API (post generation)
                                 ├──► ElevenLabs API (Reels narration)
                                 └──► Instagram API (publishing)
                                          │
              signed image links ◄────────┘ (Instagram downloads /media/<token>.jpg)
```

- **Next.js (App Router)** renders every screen on the server. Pages read the database directly through `src/lib/queries.ts`. There is no separate API yet.
- **PostgreSQL** holds accounts, posts, versions, reviews and the Reels stages. The schema is defined with Drizzle ORM.
- **Background jobs** generate posts with Claude, render Reels videos with ffmpeg, and publish approved posts to Instagram on schedule. They use pg-boss, which keeps its queue in the same PostgreSQL database, and start with the server (`src/instrumentation.ts`), so there is nothing extra to install or run. See [ai.md](ai.md).

## Folders

| Path | What is there |
|---|---|
| `src/app/` | Routes. `accounts/[handle]/` holds the screens of one account: `queue`, `calendar`, `reels`, `settings`. |
| `src/components/` | Shared interface pieces: the app shell, status and format marks, the post cover. |
| `src/lib/queries.ts` | Every database read. Each one runs at request time. |
| `src/lib/ai/` | Post generation: the prompt and output schema (`prompt.ts`), the Claude request (`claude.ts`) and the provider settings (`settings.ts`). |
| `src/lib/jobs/` | Background jobs: the queue (`boss.ts`), the worker and the generation job. |
| `src/lib/instagram/` | Instagram: the API client (`graph.ts`), connections and token storage, the Meta app settings, signed image links, the JPEG renderer and Meta's signed requests. |
| `src/lib/jobs/publish-post.ts` | Publishing: picks due posts, publishes one safely, refreshes tokens. |
| `src/lib/elevenlabs/` | ElevenLabs: the API client, settings, and narration with captions timed from the voice. |
| `src/app/accounts/[handle]/integrations/` | The Integrações screen: Claude, Instagram and ElevenLabs. |
| `src/lib/reels/` | Reels: cue timing, rendering with ffmpeg, and the production stages. See [reels.md](reels.md). |
| `src/lib/storage.ts` | Files on disk under `STORAGE_DIR`: uploaded audio and rendered videos. |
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

- **instagram_connections:** the Instagram professional account connected to a studio account, with its encrypted token and expiry.
- **app_settings:** installation settings such as the AI provider. Secret values are encrypted.
- **users:** members of the installation, with a role: `admin`, `approver` or `editor`.
- **sessions:** login sessions. Only a hash of the cookie token is stored.
- **login_attempts:** used to pause login after repeated failures.

- **accounts:** one Instagram account. `is_demo` marks sample accounts, which never publish.
- **posts:** one slot in the calendar (date, time, format, content line) and its current status: `generating`, `waiting`, `approved`, `rejected` or `published`.
- **post_versions:** every generated version of a post. A rejection leads to a new version; old versions are kept.
- **reviews:** every approval and rejection, with author, reason and note. This is the audit record. Undoing a decision marks it with `undone_at`; the row is never deleted.
- **reels_stages:** the five production stages of a Reels, the status of each and the last automatic error.
- **reels_media:** a Reels' files (narration, music, silent and final video), with their paths under `STORAGE_DIR` and durations.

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

## Reels production

1. Writing a Reels sets its stages: script done, everything else pending.
2. Approval queues `render-reel` (silent). When it finishes, and ElevenLabs is set up with a voice for the account, it queues `narrate-reel`.
3. `narrate-reel` saves the narration and captions timed by the voice, marks the captions done and queues `render-reel` (final).
4. Publishing waits for the final video (`reels_not_ready`, retried every 10 minutes without using attempts).

## Publishing flow

1. Every minute, the `publish-due` job lists approved posts of real accounts whose time has come, and queues one `publish-post` job per post.
2. `publish-post` claims the post (`publish_started_at`), so two workers never publish it twice.
3. It signs a link for each image (`/media/<token>.jpg`, valid 2 hours), creates the Instagram containers (one per carousel slide, then the carousel), waits until Instagram has processed them, and publishes.
4. On success the post becomes `published`, with its Instagram ID and link. On failure the error is stored on the post. Temporary errors are retried up to 3 times, 10 minutes apart.
5. Every day, `refresh-tokens` refreshes Instagram tokens that expire within 20 days.

## Design system

Colors, type and spacing come from [design.md](design.md) and live as CSS variables in `src/app/globals.css`. Components use CSS Modules. Status colors (`--status-*`) are only for status marks.

## Interface text

All text lives in `src/i18n/messages.ts`. TypeScript checks that the English catalog has every key the Portuguese one has. The language comes from `APP_LOCALE`.
