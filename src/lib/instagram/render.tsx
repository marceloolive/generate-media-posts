import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import sharp from "sharp";

/**
 * Renders a post slide as a JPEG for Instagram: text on the account's colors,
 * 1080 × 1350 (4:5, the tallest ratio Instagram accepts for feed images).
 */
export const WIDTH = 1080;
export const HEIGHT = 1350;

type Palette = { background: string; text: string };
export type SlideContent =
  | { kind: "cover"; hook: string }
  | { kind: "slide"; title: string; body: string; index: number; total: number };

let fonts: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" }[]> | undefined;

function loadFonts() {
  fonts ??= (async () => {
    const dir = path.join(process.cwd(), "node_modules", "@fontsource", "archivo", "files");
    const files = [
      ["archivo-latin-400-normal.woff", 400],
      ["archivo-latin-700-normal.woff", 700],
      ["archivo-latin-ext-400-normal.woff", 400],
      ["archivo-latin-ext-700-normal.woff", 700],
    ] as const;
    return Promise.all(
      files.map(async ([file, weight]) => {
        const buffer = await readFile(path.join(dir, file));
        const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
        return { name: "Archivo", data, weight, style: "normal" as const };
      }),
    );
  })();
  return fonts;
}

/** Shrinks long text so it still fits the frame. */
function coverSize(text: string) {
  if (text.length <= 40) return 96;
  if (text.length <= 70) return 80;
  if (text.length <= 110) return 64;
  return 52;
}

function Slide({ content, palette }: { content: SlideContent; palette: Palette }) {
  const frame = {
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "flex-end",
    padding: 96,
    background: palette.background,
    color: palette.text,
    fontFamily: "Archivo",
  };

  if (content.kind === "cover") {
    return (
      <div style={frame}>
        <div style={{ fontSize: coverSize(content.hook), fontWeight: 700, lineHeight: 1.1, maxWidth: 860 }}>
          {content.hook}
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...frame, position: "relative" }}>
      <div style={{ position: "absolute", top: 72, right: 96, fontSize: 32, opacity: 0.7 }}>
        {`${content.index}/${content.total}`}
      </div>
      <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.12, maxWidth: 880 }}>{content.title}</div>
      {content.body ? (
        <div style={{ fontSize: 40, fontWeight: 400, lineHeight: 1.4, marginTop: 32, maxWidth: 880 }}>
          {content.body}
        </div>
      ) : null}
    </div>
  );
}

/** Reels are vertical: 1080 × 1920 (9:16). */
export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1920;

/** One frame of a Reels: the line of on-screen text, large, on the account's colors. */
function ReelFrame({ text, palette, handle }: { text: string; palette: Palette; handle: string }) {
  const size = text.length <= 40 ? 96 : text.length <= 90 ? 80 : text.length <= 150 ? 64 : 52;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 96,
        background: palette.background,
        color: palette.text,
        fontFamily: "Archivo",
        position: "relative",
      }}
    >
      <div style={{ fontSize: size, fontWeight: 700, lineHeight: 1.12, maxWidth: 880 }}>{text}</div>
      <div style={{ position: "absolute", bottom: 120, left: 96, fontSize: 34, opacity: 0.7 }}>
        {`@${handle}`}
      </div>
    </div>
  );
}

/** A PNG frame for the Reels video (lossless; ffmpeg encodes the video). */
export async function renderReelFrame(text: string, palette: Palette, handle: string): Promise<Buffer> {
  const png = await new ImageResponse(<ReelFrame text={text} palette={palette} handle={handle} />, {
    width: REEL_WIDTH,
    height: REEL_HEIGHT,
    fonts: await loadFonts(),
  }).arrayBuffer();
  return Buffer.from(png);
}

export async function renderSlide(content: SlideContent, palette: Palette): Promise<Buffer> {
  const png = await new ImageResponse(<Slide content={content} palette={palette} />, {
    width: WIDTH,
    height: HEIGHT,
    fonts: await loadFonts(),
  }).arrayBuffer();
  // Instagram accepts JPEG only, in sRGB, up to 8 MB.
  return sharp(Buffer.from(png)).jpeg({ quality: 90, mozjpeg: true }).toColorspace("srgb").toBuffer();
}

/** The slides to publish for a version: the cover, then each carousel slide after it. */
export function slidesOf(version: {
  hook: string;
  slides: { title: string; body: string }[] | null;
}): SlideContent[] {
  const cover: SlideContent = { kind: "cover", hook: version.hook };
  const rest = (version.slides ?? []).slice(1);
  return [
    cover,
    ...rest.map((s, i) => ({
      kind: "slide" as const,
      title: s.title,
      body: s.body,
      index: i + 2,
      total: rest.length + 1,
    })),
  ];
}
