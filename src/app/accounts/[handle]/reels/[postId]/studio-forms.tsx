"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { getMessages, type Locale } from "@/i18n/messages";
import type { Cue } from "@/lib/reels/cues";

import { generateNarration, rerenderSilent, saveCuesAndRender } from "./actions";
import styles from "./studio.module.css";

/** Uploads one audio file (narration or music) to the Reels. */
export function AudioUpload({
  locale,
  handle,
  postId,
  kind,
  label,
  hint,
}: {
  locale: Locale;
  handle: string;
  postId: string;
  kind: "narration" | "music";
  label: string;
  hint: string;
}) {
  const t = getMessages(locale).reelsStudio;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function upload(form: FormData) {
    setPending(true);
    setMessage(null);
    form.set("kind", kind);
    try {
      const response = await fetch(`/accounts/${handle}/reels/${postId}/audio`, { method: "POST", body: form });
      const result = (await response.json().catch(() => ({ ok: false, error: "failed" }))) as {
        ok: boolean;
        error?: string;
      };
      if (result.ok) {
        setMessage({ ok: true, text: t.uploaded });
        router.refresh();
      } else {
        setMessage({ ok: false, text: t.uploadErrors[result.error ?? "failed"] ?? t.uploadErrors.failed });
      }
    } catch {
      setMessage({ ok: false, text: t.uploadErrors.failed });
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={upload} className={styles.upload}>
      <label>
        <span className={styles.label}>{label}</span>
        <input type="file" name="file" accept="audio/*" required />
        <small className={styles.muted}>{hint}</small>
      </label>
      <div className={styles.row}>
        <button type="submit" className={styles.secondary} disabled={pending}>
          {pending ? t.uploading : t.upload}
        </button>
        {message && (
          <span role="status" className={message.ok ? styles.ok : styles.problem}>
            {message.text}
          </span>
        )}
      </div>
    </form>
  );
}

/** Edits when each line of text appears, then renders the final video. */
export function CueEditor({
  locale,
  handle,
  postId,
  initial,
  audioSrc,
}: {
  locale: Locale;
  handle: string;
  postId: string;
  initial: Cue[];
  audioSrc: string | null;
}) {
  const t = getMessages(locale).reelsStudio;
  const [cues, setCues] = useState(initial.map((c) => ({ start: (c.startMs / 1000).toFixed(1), text: c.text })));
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const update = (i: number, patch: Partial<{ start: string; text: string }>) =>
    setCues((list) => list.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  function save() {
    const parsed = cues.map((c) => ({ startMs: Math.round(Number(c.start.replace(",", ".")) * 1000), text: c.text }));
    if (parsed.some((c) => !Number.isFinite(c.startMs) || c.startMs < 0)) {
      setMessage({ ok: false, text: t.actionErrors.invalid });
      return;
    }
    // End times follow from the next start; the server fits the last one to the narration.
    const withEnds = parsed.map((c, i) => ({ ...c, endMs: parsed[i + 1]?.startMs ?? c.startMs + 3000 }));
    start(async () => {
      const result = await saveCuesAndRender(handle, postId, withEnds);
      setMessage(result.ok ? { ok: true, text: t.saved } : { ok: false, text: t.actionErrors[result.error] });
    });
  }

  return (
    <div className={styles.cues}>
      {audioSrc && <audio controls src={audioSrc} className={styles.player} preload="metadata" />}
      <table>
        <thead>
          <tr>
            <th scope="col">{t.start}</th>
            <th scope="col">{t.text}</th>
            <td />
          </tr>
        </thead>
        <tbody>
          {cues.map((cue, i) => (
            <tr key={i}>
              <td>
                <input
                  inputMode="decimal"
                  value={cue.start}
                  onChange={(e) => update(i, { start: e.target.value })}
                  aria-label={`${t.start} ${i + 1}`}
                  className={styles.time}
                />
              </td>
              <td>
                <input
                  value={cue.text}
                  maxLength={220}
                  onChange={(e) => update(i, { text: e.target.value })}
                  aria-label={`${t.text} ${i + 1}`}
                  className={styles.textInput}
                />
              </td>
              <td>
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => setCues((list) => list.filter((_, j) => j !== i))}
                  disabled={cues.length <= 1}
                >
                  {t.removeLine}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() =>
            setCues((list) => {
              const last = Number(list.at(-1)?.start ?? 0);
              return [...list, { start: (last + 3).toFixed(1), text: "" }];
            })
          }
        >
          {t.addLine}
        </button>
      </div>
      <div className={styles.row}>
        <button type="button" className={styles.primary} onClick={save} disabled={pending}>
          {t.saveAndRender}
        </button>
        {message && (
          <span role="status" className={message.ok ? styles.ok : styles.problem}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}

export function RenderAgain({
  locale,
  handle,
  postId,
  first = false,
}: {
  locale: Locale;
  handle: string;
  postId: string;
  /** No video yet, so the button makes the first one. */
  first?: boolean;
}) {
  const t = getMessages(locale).reelsStudio;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className={styles.row}>
      <button
        type="button"
        className={styles.secondary}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await rerenderSilent(handle, postId);
            setError(result.ok ? null : t.actionErrors[result.error]);
          })
        }
      >
        {first ? t.renderFirst : t.renderAgain}
      </button>
      {error && <span className={styles.problem}>{error}</span>}
    </div>
  );
}

/** Asks ElevenLabs for the narration in the account's voice. */
export function GenerateNarration({
  locale,
  handle,
  postId,
  working,
}: {
  locale: Locale;
  handle: string;
  postId: string;
  working: boolean;
}) {
  const t = getMessages(locale).reelsStudio;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className={styles.row}>
      <button
        type="button"
        className={styles.primary}
        disabled={pending || working}
        onClick={() =>
          start(async () => {
            const result = await generateNarration(handle, postId);
            setMessage(result.ok ? { ok: true, text: t.narrationQueued } : { ok: false, text: t.actionErrors[result.error] });
            if (result.ok) setTimeout(() => router.refresh(), 8000);
          })
        }
      >
        {working ? t.generating : t.generateNarration}
      </button>
      {message && (
        <span role="status" className={message.ok ? styles.ok : styles.problem}>
          {message.text}
        </span>
      )}
    </div>
  );
}
