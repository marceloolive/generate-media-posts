# Estúdio de Conteúdo

[Leia em português](README.pt-BR.md)

A self-hosted studio for producing Instagram content in volume, for any niche. It plans a 90-day calendar, generates posts, and puts them in an approval queue so you or your team can review them fast and in batches.

> **Status: early development.** The design is approved ([docs/design.md](docs/design.md)). The application code does not exist yet, so there is nothing to install. Watch or star the repository to follow progress.

## What it does

- **Connects Instagram accounts** through the Meta Graph API. Every installation uses its own Meta app.
- **Plans a 90-day calendar** with two posts a day. Each post has a format (carousel, single image or Reels), a hook, a content line and a status.
- **Generates posts** with an AI provider you choose, using your own API key.
- **Approval queue:** approve or reject posts one by one or in batches, from the keyboard or your phone. A rejected post goes back for a new version, together with your note.
- **Reels pipeline:** script, video without audio, audio upload, synced captions and final video.
- **Works for any niche:** content lines, rejection reasons, tone and posting times are set per account.
- **Demo mode:** a fresh installation opens with sample accounts and posts, so you can try everything before connecting Instagram.

## Who it's for

Creators, small businesses and social media managers who handle one or many accounts, in teams of one to five people.

## Planned stack

TypeScript, Next.js, PostgreSQL, pg-boss for background jobs, ffmpeg for Reels, and Docker Compose for installation. The decisions behind the stack will be recorded in `docs/decisions/`.

## Roadmap

1. Project foundation: repository, security policy, contribution guide. **In progress.**
2. Application skeleton with demo mode and sample data.
3. Approval queue and calendar.
4. Instagram connection and publishing.
5. AI generation and the rejection loop.
6. Reels pipeline.

## Documentation

| Document | What it covers |
|---|---|
| [docs/design.md](docs/design.md) | Approved design plan: palette, type, screens and principles |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |
| [SECURITY.md](SECURITY.md) | How to report a vulnerability, and how the project handles secrets |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Community standards |

Installation, Meta app setup, AI provider setup, deployment and architecture guides will be added as the code is written.

## Use it for your own project

Once the first release is out, you will be able to:

- **Install it:** run it with Docker Compose on your machine or server.
- **Fork it:** adapt it and send improvements back.
- **Start from the template:** use GitHub's "Use this template" button to create your own repository.

## License

[MIT](LICENSE)
