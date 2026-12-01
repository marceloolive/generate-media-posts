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

- **There is no login yet.** Anyone who can reach the app can see it. Run it only on your own machine or a private network, never on the public internet.
- The app does not connect to Instagram or to any AI provider yet, and it stores no tokens or keys. It holds only demo data.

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
- The app asks Meta only for the permissions it needs: reading the profile and publishing.
- Incoming Meta webhooks are verified with the `X-Hub-Signature-256` signature.
- The app provides the data deletion endpoint that Meta requires.

**Uploads are contained.**
- Uploaded audio and video files are checked for type and size.
- Files are stored outside the public folder and served through signed links that expire.

**Dependencies are watched.**
- Dependabot keeps dependencies and GitHub Actions up to date.
- GitHub Actions are pinned to full commit SHAs.
