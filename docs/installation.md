# Installation

Estúdio de Conteúdo runs on your own machine or server. A new installation opens in **demo mode**: three sample accounts from different niches, with 90 days of sample posts. Nothing is published.

> The project is in early development. Today you can sign in, create your accounts, generate posts with AI, review them in the queue (approve, reject, batch, undo), browse the calendar and the Reels pipeline, and connect Instagram and publish approved posts on schedule, including Reels narrated with ElevenLabs. All services are set up in **Integrações** ([integrations.md](integrations.md)). Guides: [ai.md](ai.md) for AI generation, [meta-instagram.md](meta-instagram.md) for Instagram, [reels.md](reels.md) for Reels.

## With Docker Compose (recommended)

You need [Docker](https://docs.docker.com/get-docker/) with Docker Compose.

```bash
git clone https://github.com/marceloolive/generate-media-posts.git
cd generate-media-posts
docker compose up --build
```

Open http://localhost:3000. The first visit asks you to create the admin account. After that, add your team in **Contas → Membros**.

On every start, the container:

1. applies the database migrations;
2. loads the demo data, but only if the database has no accounts yet;
3. starts the app.

### Settings

Create a `.env` file next to `docker-compose.yml` to change the defaults:

| Variable | Default | What it does |
|---|---|---|
| `POSTGRES_PASSWORD` | `estudio` | Database password. Change it on any server. |
| `APP_PORT` | `3000` | Port the app listens on, on your machine. |
| `APP_LOCALE` | `pt-BR` | Interface language: `pt-BR` or `en`. |
| `TZ` | `America/Sao_Paulo` | Time zone of the posting calendar. |
| `ENCRYPTION_KEY` | none | Required to save the AI provider key. Generate with `openssl rand -base64 32` and keep a copy. See [ai.md](ai.md). |
| `APP_URL` | none | The app's public `https` address. Needed to connect Instagram and publish. See [meta-instagram.md](meta-instagram.md). |
| `ELEVENLABS_API_KEY` | none | Optional. An ElevenLabs key for Reels narration, when none is saved in the app. |
| `STORAGE_DIR` | `./storage` | Where uploaded audio and rendered videos are kept. Docker uses the `app-storage` volume. |
| `META_APP_ID`, `META_APP_SECRET` | none | Optional. Your Meta app, when it is not saved in the app. |
| `ANTHROPIC_API_KEY` | none | Optional. An Anthropic key to use when none is saved in the app. |
| `INSECURE_COOKIES` | `false` | Set to `true` only to reach the app over plain `http` on a private network. Login cookies are `Secure` by default, and browsers only send them over `https` or `localhost`. |

The database is not exposed outside Docker. Only the app can reach it. Uploaded audio and rendered videos are kept in the `app-storage` volume.

### Refresh the demo data

The demo dates are fixed when they are loaded. To load them again, starting from today:

```bash
docker compose exec app node --import tsx scripts/seed-demo.ts
```

This replaces only the sample accounts. Accounts you connect yourself are never touched.

### Forgotten password

Any admin can add members. If someone forgets their password, including the only admin, set a new temporary one from the server:

```bash
docker compose exec app node --import tsx scripts/reset-password.ts person@example.com
```

It prints the new password once and signs the person out everywhere.

### Stop or remove

```bash
docker compose down
```

Add `-v` to also delete the database and storage volumes, with all their data.

## For development

You need Node.js 22 or later, [pnpm](https://pnpm.io/installation), PostgreSQL 15 or later, and `ffmpeg` for Reels (`brew install ffmpeg` or `apt install ffmpeg`).

```bash
pnpm install
cp .env.example .env        # then set DATABASE_URL to your database
pnpm db:setup               # migrations and demo data
pnpm dev
```

Open http://localhost:3000 and create the admin account.

### Useful commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the app with hot reload |
| `pnpm test` | Runs the unit tests |
| `pnpm lint` | Checks the code style |
| `pnpm typecheck` | Checks the TypeScript types |
| `pnpm build` | Builds for production. It does not need a database. |
| `pnpm db:generate` | Creates a migration after you change `src/db/schema.ts` |
| `pnpm db:migrate` | Applies the migrations |
| `pnpm db:seed` | Replaces the demo data, with dates starting today |
| `pnpm user:reset-password <email>` | Sets a new temporary password for a member |

## Troubleshooting

**"DATABASE_URL is not set."** Copy `.env.example` to `.env` and set `DATABASE_URL`. With Docker Compose this is set for you.

**The page says there are no accounts.** The demo data was not loaded. Run `pnpm db:setup`, or with Docker `docker compose exec app node --import tsx scripts/seed-demo.ts`.

**I sign in but end up on the login page again.** The browser is not keeping the login cookie, usually because the app is reached over plain `http` on an address other than `localhost`. Use `https`, or set `INSECURE_COOKIES=true` on a private network.

**In development, a page shows "This page couldn't load" right after a form is saved.** Next.js 16.4.6 has a bug in `next dev` only: after a server action, reading cookies can fail with "Received an underlying cookies object that does not match". The action itself is saved. Reload the page. It does not happen in production builds (`pnpm build && pnpm start`, or Docker).

**Port 3000 is already in use.** Set `APP_PORT` in `.env`, for example `APP_PORT=3100`, and start again.
