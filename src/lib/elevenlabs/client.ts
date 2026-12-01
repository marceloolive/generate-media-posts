/**
 * Client for the ElevenLabs API: voices and text-to-speech with timestamps.
 * Docs: https://elevenlabs.io/docs/api-reference
 *
 * `fetch` is injectable so the flow can be tested without the network.
 */
const BASE = "https://api.elevenlabs.io";

/** Models offered in settings. All of them speak Portuguese. */
export const VOICE_MODELS = ["eleven_multilingual_v2", "eleven_v4", "eleven_flash_v2_5"] as const;
export type VoiceModel = (typeof VOICE_MODELS)[number];
export const DEFAULT_VOICE_MODEL: VoiceModel = "eleven_multilingual_v2";

/** MP3 at 44.1 kHz, 128 kbps: available on every plan. */
const OUTPUT_FORMAT = "mp3_44100_128";

export type VoiceErrorCode = "key_rejected" | "quota" | "rate_limited" | "voice_not_found" | "bad_request" | "unreachable" | "unexpected";

export class VoiceError extends Error {
  constructor(
    readonly code: VoiceErrorCode,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }

  get retry() {
    return this.code === "rate_limited" || this.code === "unreachable" || this.code === "unexpected";
  }
}

export type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

export type Voice = { voiceId: string; name: string; category: string; previewUrl: string | null };

type Fetch = typeof fetch;

function detailText(body: unknown) {
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (detail && typeof detail === "object") return JSON.stringify(detail).slice(0, 300);
  }
  return undefined;
}

async function call<T>(fetchFn: Fetch, apiKey: string, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetchFn(`${BASE}${path}`, {
      ...init,
      cache: "no-store",
      headers: { "xi-api-key": apiKey, "content-type": "application/json", ...init?.headers },
    });
  } catch (error) {
    throw new VoiceError("unreachable", error instanceof Error ? error.message : undefined);
  }
  const body = (await response.json().catch(() => ({}))) as T;
  if (response.ok) return body;

  const detail = detailText(body);
  if (response.status === 401 || response.status === 403) throw new VoiceError("key_rejected", detail);
  if (response.status === 429) throw new VoiceError("rate_limited", detail);
  if (response.status === 404) throw new VoiceError("voice_not_found", detail);
  if (/quota|credits|character_limit/i.test(detail ?? "")) throw new VoiceError("quota", detail);
  if (response.status >= 500) throw new VoiceError("unreachable", detail);
  throw new VoiceError("bad_request", detail ?? `HTTP ${response.status}`);
}

export function createVoiceClient(apiKey: string, fetchFn: Fetch = fetch) {
  return {
    /** Characters left in the current period, to check a key and show usage. */
    async subscription() {
      const body = await call<{ character_count: number; character_limit: number; tier: string }>(
        fetchFn,
        apiKey,
        "/v1/user/subscription",
      );
      return { used: body.character_count, limit: body.character_limit, tier: body.tier };
    },

    /** The voices this key can use: premade ones and the account's own. */
    async voices(): Promise<Voice[]> {
      const body = await call<{
        voices: { voice_id: string; name?: string; category?: string; preview_url?: string | null }[];
      }>(fetchFn, apiKey, "/v2/voices?page_size=100&sort=name&sort_direction=asc");
      return body.voices.map((v) => ({
        voiceId: v.voice_id,
        name: v.name ?? v.voice_id,
        category: v.category ?? "",
        previewUrl: v.preview_url ?? null,
      }));
    },

    /** Speech for `text`, as MP3, with the start and end time of every character. */
    async speak(opts: { voiceId: string; text: string; model: VoiceModel }) {
      const body = await call<{ audio_base64: string; alignment: Alignment | null }>(
        fetchFn,
        apiKey,
        `/v1/text-to-speech/${encodeURIComponent(opts.voiceId)}/with-timestamps?output_format=${OUTPUT_FORMAT}`,
        {
          method: "POST",
          body: JSON.stringify({
            text: opts.text,
            model_id: opts.model,
            // Flash does not read numbers aloud correctly unless normalization is on.
            apply_text_normalization: opts.model === "eleven_flash_v2_5" ? "on" : "auto",
          }),
        },
      );
      if (!body.audio_base64) throw new VoiceError("unexpected", "no audio");
      return { audio: Buffer.from(body.audio_base64, "base64"), alignment: body.alignment };
    },
  };
}
