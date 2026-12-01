import type { PostFormat, PostStatus } from "@/lib/queries";
import { getMessages } from "@/i18n/messages";

import styles from "./marks.module.css";

export const FORMAT_GLYPH: Record<PostFormat, string> = {
  carousel: "▦",
  image: "■",
  reels: "▶",
};

/** Format is shown by shape, never by color. */
export function FormatGlyph({ format }: { format: PostFormat }) {
  const label = getMessages().format[format];
  return (
    <span className={styles.glyph} title={label}>
      <span aria-hidden="true">{FORMAT_GLYPH[format]}</span>
      <span className="visually-hidden">{label}</span>
    </span>
  );
}

/** The 4px status strip that sits under a thumbnail or slot. */
export function StatusStrip({ status }: { status: PostStatus | "empty" }) {
  return <span className={styles.strip} data-status={status} aria-hidden="true" />;
}

/** A small status dot with its label, for places where text sits next to status. */
export function StatusLabel({ status }: { status: PostStatus }) {
  return (
    <span className={styles.label}>
      <span className={styles.dot} data-status={status} aria-hidden="true" />
      {getMessages().status[status]}
    </span>
  );
}
