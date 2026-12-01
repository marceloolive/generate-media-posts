import "server-only";

import { spawn } from "node:child_process";

/**
 * Runs ffmpeg and ffprobe with argument arrays (never through a shell), so file
 * names and text can never be read as commands.
 */
function run(command: string, args: string[], timeoutMs = 10 * 60_000) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-4000)));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error(`${command} exited with ${code}: ${stderr.trim().split("\n").slice(-3).join(" | ")}`));
    });
  });
}

export const ffmpeg = (args: string[]) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);

/** Duration in milliseconds and whether the file has an audio track. Null when it is not media. */
export async function probe(file: string): Promise<{ durationMs: number; hasAudio: boolean } | null> {
  try {
    const out = await run(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", file],
      30_000,
    );
    const data = JSON.parse(out) as {
      format?: { duration?: string };
      streams?: { codec_type?: string }[];
    };
    const seconds = Number(data.format?.duration);
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    return {
      durationMs: Math.round(seconds * 1000),
      hasAudio: (data.streams ?? []).some((s) => s.codec_type === "audio"),
    };
  } catch {
    return null;
  }
}
