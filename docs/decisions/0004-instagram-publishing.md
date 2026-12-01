# 4. Publishing to Instagram

Date: 2026-12-01
Status: accepted

## Context

Approved posts must reach Instagram at their scheduled time, for any installation, with no shared credentials. The Instagram API needs a public image URL in JPEG for every image, and it limits how many posts an account can publish per day.

## Decision

- **API:** the Instagram API with Instagram Login (`graph.instagram.com`, v27.0). It works with professional accounts directly, without a Facebook Page. Each installation brings its own Meta app.
- **Permissions:** only `instagram_business_basic` and `instagram_business_content_publish`.
- **Images:** rendered by the app from the account's template (Next.js `ImageResponse`, then `sharp` to JPEG at 1080 × 1350). They are served at `/media/<token>.jpg`, where the token is an HMAC-signed reference that expires after 2 hours. No image files are stored.
- **Scheduling:** a pg-boss cron job every minute queues due posts. Each post is claimed before publishing, so it is published once even if jobs overlap.
- **Late posts:** a post whose time passed more than 24 hours ago is not published automatically. A person decides.
- **Tokens:** long-lived tokens are encrypted and refreshed daily when they expire within 20 days.
- **Meta's callbacks** (deauthorize and data deletion) verify the signed request and delete the connection and token.

## Consequences

- Publishing needs `APP_URL` to be a public HTTPS address. Local development needs a tunnel.
- Images are rendered again on each download. That is cheap at this scale, and nothing needs cleaning up.
- Reels need video rendering and are published in a later step.
