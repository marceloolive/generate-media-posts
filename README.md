# Estúdio de Conteúdo

[Leia em português](README.pt-BR.md)

A self-hosted studio for producing Instagram content in volume, for any niche. It plans a 90-day calendar, generates posts, and puts them in an approval queue so you or your team can review them fast and in batches.

> **Status: early development.** You can install it, sign in with your team, generate posts with Claude, approve and reject them in batches, connect Instagram and publish approved posts on schedule, including Reels with your own narration.

## Try it

```bash
git clone https://github.com/marceloolive/generate-media-posts.git
cd generate-media-posts
docker compose up --build
```

Open http://localhost:3000 and create the admin account. It starts in demo mode, with three sample accounts. See [docs/installation.md](docs/installation.md) for settings and local development.

## What it does

- **Connects Instagram accounts** through the Meta Graph API. Every installation uses its own Meta app.
- **Plans a 90-day calendar** with two posts a day. Each post has a format (carousel, single image or Reels), a hook, a content line and a status.
- **Generates posts** with an AI provider you choose, using your own API key.
- **Approval queue:** approve or reject posts one by one or in batches, from the keyboard or your phone. A rejected post goes back for a new version, together with your note.
- **Reels pipeline:** script, video without audio, narration (generated with ElevenLabs or uploaded), synced captions and final video.
- **Works for any niche:** content lines, rejection reasons, tone and posting times are set per account.
- **Demo mode:** a fresh installation opens with sample accounts and posts, so you can try everything before connecting Instagram.

## Who it's for

Creators, small businesses and social media managers who handle one or many accounts, in teams of one to five people.

## Stack

TypeScript, Next.js, PostgreSQL with Drizzle ORM, pg-boss for background jobs, ffmpeg for Reels, and Docker Compose for installation. See [docs/decisions/0001-stack.md](docs/decisions/0001-stack.md) for why.

## Roadmap

1. Project foundation: repository, security policy, contribution guide. **Done.**
2. Application skeleton with demo mode and sample data. **Done.**
3. Login, approval queue and calendar. **Done.**
4. AI generation and the rejection loop. **Done.**
5. Instagram connection and publishing. **Done.**
6. Reels pipeline. **Done.**

## Documentation

| Document | What it covers |
|---|---|
| [docs/installation.md](docs/installation.md) | Install with Docker Compose, settings, local development |
| [docs/integrations.md](docs/integrations.md) | Claude, Instagram and ElevenLabs, all set up in Integrações |
| [docs/ai.md](docs/ai.md) | Set up AI generation: encryption key, API key, models, how posts are written |
| [docs/meta-instagram.md](docs/meta-instagram.md) | Create the Meta app, connect Instagram, how publishing works |
| [docs/reels.md](docs/reels.md) | The Reels stages: script, video, audio, captions, final video |
| [docs/architecture.md](docs/architecture.md) | How the code is organized, data model, rendering |
| [docs/design.md](docs/design.md) | Approved design plan: palette, type, screens and principles |
| [docs/decisions/](docs/decisions/) | Records of technical decisions |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |
| [SECURITY.md](SECURITY.md) | How to report a vulnerability, and how the project handles secrets |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Community standards |

A deployment guide will be added with the first release.

## Use it for your own project

- **Install it:** run it with Docker Compose on your machine or server.
- **Fork it:** adapt it and send improvements back.
- **Start from the template:** use GitHub's "Use this template" button to create your own repository.

## License

[MIT](LICENSE)
