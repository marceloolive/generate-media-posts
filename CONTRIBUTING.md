# Contributing

Thanks for your interest in Estúdio de Conteúdo. This guide explains how to propose changes.

The project is in early development. To run it locally, follow the "For development" section of [docs/installation.md](docs/installation.md). Read [docs/architecture.md](docs/architecture.md) to find your way around the code.

## Before you start

- **Bugs:** open an issue with the bug report template. Include steps to reproduce.
- **Features:** open an issue with the feature request template before writing code. This avoids work on something that does not fit the project.
- **Security problems:** do not open an issue. Follow [SECURITY.md](SECURITY.md).
- **Small fixes** (typos, broken links): open a pull request directly.

## What fits the project

- **It works for any niche.** Do not hard-code content, tone or rules for a specific business. Make it configurable per account instead.
- **It follows the design plan.** Read [docs/design.md](docs/design.md) before changing the interface. Changes to the palette, type or layout concept need an issue first.
- **It is safe by default.** Read the "How the project handles secrets" section of [SECURITY.md](SECURITY.md).

## Making a change

1. Fork the repository and create a branch from `main` with a short descriptive name, such as `fix-queue-undo` or `add-feed-view`.
2. Keep each pull request focused on one change.
3. Write commit messages in English, in the imperative ("Add batch approval", not "Added batch approval").
4. Add or update tests for the behavior you change. Before opening the pull request, run `pnpm lint`, `pnpm typecheck` and `pnpm test`.
5. If you change `src/db/schema.ts`, run `pnpm db:generate` and commit the new migration in `drizzle/`.
6. Update the documentation when behavior, configuration or setup changes.
7. Open the pull request and fill in the template.

## Rules for secrets and test data

- Never commit real keys, tokens, passwords or `.env` files.
- Use test Instagram accounts and test API keys for development.
- Sample data must be fictional. Do not use real people's names, photos or accounts.

## Interface text

The interface is available in Portuguese and English. When you add or change interface text:

- Add it in both languages, in `src/i18n/messages.ts`.
- Use plain words and sentence case.
- Name buttons by what they do ("Approve", "Reconnect"), and reuse the same word in the confirmation ("Approved").

## Code of conduct

Everyone taking part in this project follows the [code of conduct](CODE_OF_CONDUCT.md).
