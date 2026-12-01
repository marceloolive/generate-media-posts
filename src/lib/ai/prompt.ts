import { z } from "zod";

/**
 * What Claude returns for one post. Constrained with structured outputs, then
 * checked again by checkDraft() for the rules a schema cannot express.
 */
export const PostDraftSchema = z.object({
  hook: z.string().describe("The first line people read, on the cover. Short and specific."),
  caption: z.string().describe("The Instagram caption, ready to publish, without hashtags."),
  hashtags: z.array(z.string()).describe("3 to 8 hashtags, each starting with #."),
  alt_text: z.string().describe("Describes the cover for people using screen readers."),
  slides: z
    .array(z.object({ title: z.string(), body: z.string() }))
    .describe("Carousel only: 4 to 8 slides, the first one is the cover. Empty for other formats."),
  script: z
    .array(z.object({ at: z.string(), line: z.string() }))
    .describe('Reels only: what is said or shown, by time ("0:00"). Empty for other formats.'),
});

export type PostDraft = z.infer<typeof PostDraftSchema>;
export type Format = "carousel" | "image" | "reels";

export type AccountProfile = {
  displayName: string;
  handle: string;
  niche: string;
  audience: string;
  tone: string;
  language: string;
  contentLines: { name: string; description: string }[];
};

export type PostRequest = {
  scheduledAt: Date;
  format: Format;
  contentLine: { name: string; description: string } | null;
  /** Hooks used recently on this account, so the new one does not repeat them. */
  recentHooks: string[];
  /** Present when the previous version was rejected. */
  rejected?: { hook: string; caption: string; reason: string | null; note: string | null };
};

const FORMAT_GUIDE: Record<Format, string> = {
  carousel:
    "A carousel of 4 to 8 slides. Slide 1 is the cover and carries the hook. Each later slide makes one point in a short title and a body of at most 2 short sentences. The last slide tells people what to do next (save, share, comment, visit).",
  image:
    "A single image. The cover shows only the hook, so the caption carries the rest. Leave slides and script empty.",
  reels:
    "A Reels video of 20 to 45 seconds. Write the script as lines with timecodes, starting at 0:00, opening with the hook in the first 2 seconds. Leave slides empty.",
};

/**
 * The account part of the prompt. It is the same for every post of the account,
 * so it is sent first and cached.
 */
export function buildSystemPrompt(account: AccountProfile): string {
  const lines = account.contentLines
    .map((l) => `- ${l.name}${l.description ? `: ${l.description}` : ""}`)
    .join("\n");

  return `You write Instagram posts for one account. A person on the account's team reviews every post before it is published.

Account: ${account.displayName} (@${account.handle})
What it is about: ${account.niche || "not described yet; infer it from the name and the content lines"}
Audience: ${account.audience || "not described yet"}
Tone of voice: ${account.tone || "clear, warm and direct"}
Write every word of the post in this language: ${account.language}

Content lines (recurring themes the account posts about):
${lines || "- none defined"}

How the posts look: the cover and slides are text set on the account's colors, with no photos. The words have to carry the post.

What makes a good post here:
- The hook names something specific: a number, a concrete detail, a result, or a question the audience actually has. Avoid generic openers.
- Stay true to the account. Do not invent facts the team has not given you, such as prices, dates, addresses, statistics, testimonials or claims about results. When a post would need one, write it so it works without it.
- The caption expands on the hook in a few short paragraphs and ends with one clear invitation to act.
- Hashtags are relevant to the post and the niche, not generic popularity tags.`;
}

export function buildUserPrompt(request: PostRequest, locale = "pt-BR"): string {
  const date = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
  }).format(request.scheduledAt);

  const parts = [
    `Write the post scheduled for ${date}.`,
    `Format: ${FORMAT_GUIDE[request.format]}`,
    request.contentLine
      ? `Content line: ${request.contentLine.name}${
          request.contentLine.description ? ` (${request.contentLine.description})` : ""
        }`
      : "Content line: any that fits the account.",
  ];

  if (request.recentHooks.length > 0) {
    parts.push(
      `Recent hooks on this account. Take a different angle from all of them:\n${request.recentHooks
        .map((h) => `- ${h}`)
        .join("\n")}`,
    );
  }

  if (request.rejected) {
    const why = [request.rejected.reason, request.rejected.note].filter(Boolean).join(". ");
    parts.push(
      `The previous version of this post was rejected by the team.
Its hook: ${request.rejected.hook}
Why it was rejected: ${why || "no reason given"}
Write a new version that fixes this. Keep what was not criticized only if it still fits.`,
    );
  }

  return parts.join("\n\n");
}

/** Problems a schema cannot catch. An empty list means the draft can be saved. */
export function checkDraft(draft: PostDraft, format: Format): string[] {
  const problems: string[] = [];
  if (!draft.hook.trim()) problems.push("empty hook");
  if (!draft.caption.trim()) problems.push("empty caption");
  if (format === "carousel" && (draft.slides.length < 2 || draft.slides.length > 10)) {
    problems.push(`carousel with ${draft.slides.length} slides`);
  }
  if (format === "reels" && draft.script.length === 0) problems.push("Reels without a script");
  return problems;
}

/** Hashtags as one line, each with a single leading #. */
export function formatHashtags(tags: string[]) {
  return tags
    .map((t) => t.trim().replace(/^#+/, ""))
    .filter(Boolean)
    .map((t) => `#${t.replace(/\s+/g, "")}`)
    .join(" ");
}
