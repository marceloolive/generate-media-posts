# 3. AI generation with Claude and visual templates

Date: 2026-12-01
Status: accepted

## Context

The studio needs to write posts in any niche and language, with a hook, a caption, hashtags, alt text, carousel slides and Reels scripts, and to rewrite a post from the team's rejection note. It also needs images for every post.

## Decision

- **Text:** Claude, through the official Anthropic SDK. Claude Opus 5.5 is the default; Claude Sonnet 5.5 and Claude Haiku 5.5 can be chosen in settings to lower costs.
  - Structured outputs (`output_config.format` with a Zod schema) fix the shape of the answer.
  - The account description goes in a cached system prompt, because it is the same for every post of the account.
  - Server-side refusal fallback is on for the models that support it.
  - Effort is `medium`: posts are short and do not need deep reasoning.
- **Images:** visual templates rendered by the app: the cover and slide text on the account's colors. No image model.
- **Jobs:** pg-boss in the server process, with 3 posts written at a time and retries for temporary errors.
- **Keys:** each installation brings its own key, stored encrypted with `ENCRYPTION_KEY`.

## Consequences

- One provider key is enough to fill a calendar. Costs are predictable: about 180 short requests for 90 days.
- Templates look consistent and cost nothing, but they are text-only. An image provider can be added later behind the same post data, without changing the queue.
- Exporting templates as image files is still needed for publishing to Instagram, which requires image URLs.
