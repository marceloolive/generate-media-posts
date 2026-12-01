import type { PostFormat } from "@/lib/queries";

import styles from "./post-cover.module.css";

/**
 * The visual template for a post: text set on the account's own colors.
 * These colors come from the account profile, never from the interface tokens,
 * because real content brings its own palette.
 */
export type Palette = { background: string; text: string };

const FALLBACK: Palette = { background: "#d9cdb4", text: "#3a2f1c" };

export function PostCover({
  palette = FALLBACK,
  hook,
  format,
  size = "large",
  label,
}: {
  palette?: Palette;
  hook: string | null;
  format: PostFormat;
  size?: "large" | "tile";
  label?: string;
}) {
  return (
    <div
      className={styles.cover}
      data-size={size}
      data-format={format}
      style={{ background: palette.background, color: palette.text }}
      role="img"
      aria-label={label ?? hook ?? ""}
    >
      {size === "large" && hook && <p className={styles.hook}>{hook}</p>}
    </div>
  );
}

/** One carousel slide after the cover, in the same template. */
export function SlideCard({
  palette = FALLBACK,
  index,
  total,
  title,
  body,
}: {
  palette?: Palette;
  index: number;
  total: number;
  title: string;
  body: string;
}) {
  return (
    <div
      className={styles.slide}
      style={{ background: palette.background, color: palette.text }}
      role="img"
      aria-label={`${index} / ${total}: ${title}. ${body}`}
    >
      <span className={styles.slideNumber} aria-hidden="true">
        {index}/{total}
      </span>
      <p className={styles.slideTitle}>{title}</p>
      {body && <p className={styles.slideBody}>{body}</p>}
    </div>
  );
}

/** The account's palette, as stored in its profile. */
export function paletteOf(account: { colorBackground: string; colorText: string }): Palette {
  return { background: account.colorBackground, text: account.colorText };
}
