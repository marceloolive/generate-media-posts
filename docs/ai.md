# AI generation

Estúdio de Conteúdo writes posts with Claude, from Anthropic. Each installation uses its own API key, and usage is billed to that key's Anthropic account.

## Set it up

1. **Set an encryption key on the server.** The API key is stored encrypted, so the server needs `ENCRYPTION_KEY` first:

   ```bash
   openssl rand -base64 32
   ```

   Put the result in `.env` as `ENCRYPTION_KEY=...` and restart the app. Keep a copy somewhere safe: without it, saved keys cannot be read and must be entered again.

2. **Create an Anthropic API key** at [console.anthropic.com](https://console.anthropic.com/).

3. **Save it in the app.** Sign in as an admin, open **Integrações**, and in the **Claude (Anthropic)** card paste the key, choose a model and click **Salvar e testar**. The app checks the key before saving it. Afterwards only its last 4 characters are shown.

   You can also set `ANTHROPIC_API_KEY` in the environment instead. A key saved in the app takes precedence.

4. **Describe the account.** In **Contas → Perfil da conta**, fill in what the account is about, who it is for and its tone of voice, and add content lines with a short description. The more specific this is, the better the posts.

5. **Generate.** In **Calendário**, click **Gerar posts para as vagas vazias**. Every empty slot from now to the end of the 90-day window gets a post, and the posts appear in the queue as they are written.

Sample accounts in demo mode never call the AI. Create your own account in **Contas → Nova conta** to use it.

## Models

| Model | When to use it |
|---|---|
| Claude Opus 5.5 (default) | Best writing quality. |
| Claude Sonnet 5.5 | Lower cost, still strong for everyday posts. |
| Claude Haiku 5.5 | Lowest cost. Good for testing the flow. |

Filling a 90-day calendar is about 180 requests. Check current prices at [anthropic.com/pricing](https://www.anthropic.com/pricing).

## How a post is written

- The **system prompt** describes the account: name, niche, audience, tone, language and content lines. It is the same for every post of the account, so it is cached and costs less after the first request.
- The **request** names the date, the format (carousel, single image or Reels), the content line, and the hooks used recently, so new posts take a different angle.
- After a **rejection**, the new request also includes the rejected hook, the reason and the note.
- Claude answers in a fixed structure (hook, caption, hashtags, alt text, carousel slides or Reels script), enforced with structured outputs. The app checks it again before saving.
- The prompt asks Claude not to invent facts such as prices, dates, statistics or testimonials.

The prompt lives in `src/lib/ai/prompt.ts` and the request in `src/lib/ai/claude.ts`.

## Background jobs

Generation runs in the background, in the same server process, with [pg-boss](https://github.com/timgit/pg-boss). The queue is stored in PostgreSQL, so there is nothing else to install.

- Up to 3 posts are written at the same time.
- Temporary problems (rate limits, network errors, incomplete answers) are retried up to 3 times, with growing delays.
- Problems that a retry cannot fix (a rejected key, a model without access) are shown on the post, with a **Tentar de novo** button.
- After a rejection, the new version waits 20 seconds before it is written, so **Desfazer** still works.

## Images

Posts use visual templates: the text of the cover and slides set on the account's colors, chosen in the account profile. Exporting them as image files for Instagram arrives with publishing.

## Troubleshooting

**"Falta a variável ENCRYPTION_KEY no servidor."** Follow step 1 above.

**"A chave do provedor de IA foi recusada."** The key was revoked or mistyped. Save a new one in **Integrações**.

**Posts stay in "Gerando".** Check the server logs for lines starting with `[jobs]` or `[generate-post]`. The workers start with the server; if the database was unreachable at startup, restart the app.
