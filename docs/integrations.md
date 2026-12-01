# Integrations

All integrations are set up in **Integrações**, in the menu. Only admins can change them. Every key and secret is stored encrypted with `ENCRYPTION_KEY` and shown afterwards only by its last 4 characters.

| Integration | What it does | Guide |
|---|---|---|
| **Claude (Anthropic)** | Writes hooks, captions, carousel slides and Reels scripts. | [ai.md](ai.md) |
| **Instagram (Meta)** | Connects each account and publishes approved posts on schedule. | [meta-instagram.md](meta-instagram.md) |
| **ElevenLabs** | Records Reels narration in the voice chosen for each account, with captions timed to the voice. | [reels.md](reels.md#narration-with-elevenlabs) |

Each card shows its state:
- **Conectado:** ready to use.
- **Precisa de atenção:** something needs a person, for example an Instagram token that is about to expire or a voice list that could not be loaded.
- **Não configurado:** no key or app yet.

## Environment variables

Keys can also come from the environment. A key saved in **Integrações** takes precedence.

| Variable | Integration |
|---|---|
| `ANTHROPIC_API_KEY` | Claude |
| `META_APP_ID`, `META_APP_SECRET` | Instagram (also needs `APP_URL`) |
| `ELEVENLABS_API_KEY` | ElevenLabs |

## Adding an integration

Integrations follow the same pattern, so a new one fits in:

- **Client:** a small client in `src/lib/<service>/client.ts`. It takes an injectable `fetch`, has unit tests, and maps errors to codes the interface translates.
- **Settings:** `src/lib/<service>/settings.ts` stores the key with `encrypt()` in `app_settings` and never returns it to the browser.
- **Screen:** a card in `src/app/accounts/[handle]/integrations/page.tsx`, with its actions in `actions.ts`. Actions check `requireRole("admin")`.
- **Slow or external work:** it runs as a pg-boss job (`src/lib/jobs/`), not inside a request.
