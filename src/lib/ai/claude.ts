import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

import {
  PostDraftSchema,
  buildSystemPrompt,
  buildUserPrompt,
  checkDraft,
  type AccountProfile,
  type PostDraft,
  type PostRequest,
} from "./prompt";
import { getAiSettings, getApiKey, type AiModel } from "./settings";

/** Why generation failed. The interface turns each code into a message (src/i18n/messages.ts). */
export const GENERATION_ERRORS = [
  "no_key",
  "key_rejected",
  "no_access",
  "model_not_found",
  "rate_limited",
  "bad_request",
  "unreachable",
  "refused",
  "incomplete",
  "invalid_draft",
  "unexpected",
] as const;
export type GenerationErrorCode = (typeof GENERATION_ERRORS)[number];

const RETRYABLE: GenerationErrorCode[] = ["rate_limited", "unreachable", "incomplete", "invalid_draft", "unexpected"];

/** A failure worth showing to the team. `retry` says whether trying again may help. */
export class GenerationError extends Error {
  readonly retry: boolean;
  constructor(
    readonly code: GenerationErrorCode,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.retry = RETRYABLE.includes(code);
  }
}

export async function getClient() {
  const apiKey = await getApiKey();
  if (!apiKey) {
    throw new GenerationError("no_key");
  }
  // The SDK already retries 429 and 5xx twice; the job queue retries on top.
  return new Anthropic({ apiKey });
}

function requestOptions(model: AiModel) {
  // Server-side fallback re-runs a request another model if this one declines it.
  // Claude Haiku 5.5 has no server-side fallback.
  return model === "claude-haiku-5-5"
    ? {}
    : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };
}

/** Writes one post. Throws GenerationError with a message for the team on failure. */
export async function generateDraft(
  account: AccountProfile,
  request: PostRequest,
): Promise<{ draft: PostDraft; model: string }> {
  const client = await getClient();
  const { model } = await getAiSettings();

  let response;
  try {
    response = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      ...requestOptions(model),
      output_config: { effort: "medium", format: betaZodOutputFormat(PostDraftSchema) },
      // The account part is identical for all posts of the account, so it is cached.
      system: [
        { type: "text", text: buildSystemPrompt(account), cache_control: { type: "ephemeral" } },
      ],
      messages: [{ role: "user", content: buildUserPrompt(request, account.language) }],
    });
  } catch (error) {
    throw toGenerationError(error);
  }

  if (response.stop_reason === "refusal") {
    throw new GenerationError("refused");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new GenerationError("incomplete");
  }

  const problems = checkDraft(response.parsed_output, request.format);
  if (problems.length > 0) {
    throw new GenerationError("invalid_draft", problems.join(", "));
  }
  return { draft: response.parsed_output, model: response.model };
}

function toGenerationError(error: unknown): GenerationError {
  if (error instanceof Anthropic.AuthenticationError) {
    return new GenerationError("key_rejected");
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return new GenerationError("no_access");
  }
  if (error instanceof Anthropic.NotFoundError) {
    return new GenerationError("model_not_found");
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new GenerationError("rate_limited");
  }
  if (error instanceof Anthropic.BadRequestError) {
    return new GenerationError("bad_request", error.message);
  }
  if (error instanceof Anthropic.APIError || error instanceof Anthropic.APIConnectionError) {
    return new GenerationError("unreachable");
  }
  return new GenerationError("unexpected", error instanceof Error ? error.message : undefined);
}

/** Checks that a key works and can see the model. Returns null when it does. */
export async function testKey(apiKey: string, model: AiModel): Promise<GenerationErrorCode | null> {
  try {
    await new Anthropic({ apiKey, maxRetries: 0 }).models.retrieve(model);
    return null;
  } catch (error) {
    return toGenerationError(error).code;
  }
}
