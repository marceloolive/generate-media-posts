import type { PostFormat } from "@/lib/queries";

import styles from "./post-cover.module.css";

/**
 * Stand-in for generated artwork until image generation exists.
 * Each account gets its own colors, because real content brings its own palette;
 * these never come from the interface tokens.
 */
const COVER_PALETTES = [
  { bg: "#c98f5a", fg: "#2b1a0c" },
  { bg: "#8fb4d4", fg: "#0d2236" },
  { bg: "#d9cdb4", fg: "#3a2f1c" },
  { bg: "#a7c4a0", fg: "#15301a" },
  { bg: "#d4a3b3", fg: "#3a1422" },
];

function paletteFor(seed: string) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COVER_PALETTES[hash % COVER_PALETTES.length];
}

export function PostCover({
  accountHandle,
  hook,
  format,
  size = "large",
  label,
}: {
  accountHandle: string;
  hook: string | null;
  format: PostFormat;
  size?: "large" | "tile";
  label?: string;
}) {
  const palette = paletteFor(accountHandle);
  return (
    <div
      className={styles.cover}
      data-size={size}
      data-format={format}
      style={{ background: palette.bg, color: palette.fg }}
      role="img"
      aria-label={label ?? hook ?? ""}
    >
      {size === "large" && hook && <p className={styles.hook}>{hook}</p>}
    </div>
  );
}
