import { describe, expect, it, vi } from "vitest";

import { VoiceError, createVoiceClient } from "./client";
import { cuesFromAlignment, narrationText } from "./narration";

/** Fake alignment: every character takes 100 ms. */
function alignmentFor(text: string) {
  const characters = [...text];
  return {
    characters,
    character_start_times_seconds: characters.map((_, i) => i * 0.1),
    character_end_times_seconds: characters.map((_, i) => (i + 1) * 0.1),
  };
}

describe("narration", () => {
  const lines = ["Três cafés", "Um minuto"];

  it("joins the lines with a pause between them", () => {
    expect(narrationText([" Três cafés ", "", "Um minuto"])).toBe("Três cafés\n\nUm minuto");
  });

  it("starts each line when the voice starts saying it", () => {
    const text = narrationText(lines);
    const cues = cuesFromAlignment(lines, alignmentFor(text));
    // "Três cafés" is 10 characters, then 2 for the separator: line 2 starts at character 12.
    expect(cues.map((c) => [c.startMs, c.text])).toEqual([
      [0, "Três cafés"],
      [1200, "Um minuto"],
    ]);
    expect(cues[0].endMs).toBe(1200);
    // The last line stays until the voice ends (21 characters → 2.1 s) plus a short tail.
    expect(cues[1].endMs).toBe(3000);
  });

  it("lasts at least as long as the audio file", () => {
    const text = narrationText(lines);
    expect(cuesFromAlignment(lines, alignmentFor(text), 5000).at(-1)?.endMs).toBe(5000);
  });

  it("returns nothing when the alignment does not match the text", () => {
    expect(cuesFromAlignment(lines, alignmentFor("outro texto"))).toEqual([]);
  });
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("voice client", () => {
  it("sends the key and asks for MP3 with timestamps", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      jsonResponse({ audio_base64: Buffer.from("mp3").toString("base64"), alignment: null }),
    );
    const client = createVoiceClient("key-1", fetchFn);
    const result = await client.speak({ voiceId: "v1", text: "Olá", model: "eleven_flash_v2_5" });
    expect(result.audio.toString()).toBe("mp3");
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://api.elevenlabs.io/v1/text-to-speech/v1/with-timestamps?output_format=mp3_44100_128");
    expect(init.headers["xi-api-key"]).toBe("key-1");
    expect(JSON.parse(init.body)).toMatchObject({ model_id: "eleven_flash_v2_5", apply_text_normalization: "on" });
  });

  it("classifies a rejected key and a rate limit", async () => {
    const rejected = createVoiceClient("k", vi.fn().mockResolvedValue(jsonResponse({ detail: "invalid" }, 401)));
    await expect(rejected.subscription()).rejects.toMatchObject({ code: "key_rejected" });

    const limited = createVoiceClient("k", vi.fn().mockResolvedValue(jsonResponse({}, 429)));
    const error = await limited.voices().catch((e: VoiceError) => e);
    expect((error as VoiceError).retry).toBe(true);
  });

  it("lists voices", async () => {
    const client = createVoiceClient(
      "k",
      vi.fn().mockResolvedValue(
        jsonResponse({ voices: [{ voice_id: "a", name: "Ana", category: "premade", preview_url: null }] }),
      ),
    );
    expect(await client.voices()).toEqual([{ voiceId: "a", name: "Ana", category: "premade", previewUrl: null }]);
  });
});
