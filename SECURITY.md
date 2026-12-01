# Security policy

Estúdio de Conteúdo stores Instagram access tokens, AI provider keys and unpublished content. Please treat security issues seriously and report them privately.

## Reporting a vulnerability

**Do not open a public issue for a security problem.**

Report it through GitHub's private vulnerability reporting:

1. Open the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Describe the problem, how to reproduce it, and what an attacker could do with it.

What to expect:

- An acknowledgement within 7 days.
- An assessment and a plan, or a request for more details, within 14 days.
- Credit in the release notes when the fix ships, unless you prefer to stay anonymous.

Please give us a reasonable time to fix the problem before disclosing it publicly.

## Supported versions

The project has no release yet. Once releases start, only the latest minor version will receive security fixes.

## Current state

The rules below describe how the project is built. Some of them arrive together with the features they protect. Until the first release:

- Login, roles and the audit record of approvals are in place.
- The AI provider key is stored encrypted (AES-256-GCM) with `ENCRYPTION_KEY`, which lives only in the environment. Only admins can change it, and only its last 4 characters are ever shown.
- The ElevenLabs key is stored encrypted the same way, and only admins can change it.
- Instagram access tokens are stored encrypted the same way. Only admins connect or disconnect accounts, and the login uses a single-use `state` value checked against an `HttpOnly` cookie.
- Post images are served only through links signed with a key derived from `ENCRYPTION_KEY`, which expire after 2 hours.
- Meta's deauthorize and data deletion callbacks are verified with the app secret (HMAC-SHA256) before any data is deleted.
- Put the app behind `https` before reaching it from the internet. Login cookies are `Secure` by default.

## How login works

- Passwords are hashed with scrypt, with a random salt for each password. Plain passwords are never stored or logged.
- A session is a random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` in production. The database keeps only a SHA-256 hash of the token. Sessions last 30 days, and signing out deletes them.
- After 5 failed attempts for an email in 15 minutes, login for that email is paused for 15 minutes. Unknown emails take the same time to check as known ones.
- The first-run page that creates the admin closes as soon as any member exists.
- Every page and every server action checks the session and the role on the server. Hiding a button is never the only protection.
- Server actions are protected against CSRF by Next.js, which compares the request's `Origin` with its `Host`.
- If someone forgets their password, a person with access to the server can set a temporary one with `pnpm user:reset-password`.

## How the project handles secrets

These rules apply to every contribution. A pull request that breaks one of them will not be merged.

**Credentials belong to each installation.**
- Every installation uses its own Meta app and its own AI provider key.
- The repository never contains real keys, tokens or passwords. Configuration lives in environment variables, and `.env.example` lists them with no real values.
- Secret scanning runs on every push and pull request.

**Stored secrets are encrypted.**
- Instagram tokens and AI provider keys are encrypted at rest with AES-256-GCM. The encryption key comes from the environment and is never stored in the database.
- Secrets never appear in logs, error messages or API responses. The interface shows only the last 4 characters of a key.

**Access is limited.**
- Every page requires login.
- Roles limit what each person can do. Only approvers can approve or reject posts.
- Session cookies are `HttpOnly`, `Secure` and `SameSite`.
- Forms are protected against CSRF, and login attempts are rate-limited.
- Every approval and rejection is recorded with its author and time.

**Integrations are verified.**
- The app asks Meta only for the permissions it needs: reading the profile (`instagram_business_basic`) and publishing (`instagram_business_content_publish`).
- Requests from Meta (deauthorize, data deletion) are verified with the app's signature before they are acted on. Webhooks, if added later, must be verified with `X-Hub-Signature-256`.
- The app provides the data deletion endpoint that Meta requires.

**Uploads are contained.**
- Uploaded audio files are checked for type, size (50 MB) and length (3 minutes), and read with `ffprobe`. Files without readable audio are deleted.
- Files are stored under `STORAGE_DIR`, outside the public folder, with names the app generates. Paths are checked so they never leave that folder.
- Files are served only through signed links that expire after 2 hours.
- `ffmpeg` and `ffprobe` run with argument lists, never through a shell.

**Dependencies are watched.**
- Dependabot keeps dependencies and GitHub Actions up to date.
- GitHub Actions are pinned to full commit SHAs.
