"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { getMessages, type Locale } from "@/i18n/messages";

import { approvePosts, rejectPost, undoReviews, type DecisionResult } from "./actions";
import styles from "./queue.module.css";

export type QueueListItem = {
  id: string;
  format: "carousel" | "image" | "reels";
  slot: string;
  hook: string;
};

type Toast = {
  message: string;
  undo?: { reviewIds: string[]; postId: string };
  key: number;
};

const GLYPH = { carousel: "▦", image: "■", reels: "▶" } as const;
const TOAST_MS = 10_000;
const APPROVE_ANIMATION_MS = 320;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

export function QueueView({
  locale,
  handle,
  items,
  selectedId,
  hasSelectionParam,
  canDecide,
  reasons,
  preview,
  panel,
}: {
  locale: Locale;
  handle: string;
  items: QueueListItem[];
  selectedId: string | null;
  hasSelectionParam: boolean;
  canDecide: boolean;
  reasons: { id: string; label: string }[];
  preview: React.ReactNode;
  panel: React.ReactNode;
}) {
  const t = getMessages(locale).queue;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rawSelection, setSelection] = useState<Set<string>>(new Set());
  // Only posts still in the queue count as selected.
  const selection = useMemo(
    () => new Set([...rawSelection].filter((id) => items.some((i) => i.id === id))),
    [rawSelection, items],
  );
  // The reject form belongs to one post; moving to another post closes it.
  const [rejectingFor, setRejectingFor] = useState<string | null>(null);
  const rejecting = rejectingFor !== null && rejectingFor === selectedId;
  const setRejecting = (open: boolean) => setRejectingFor(open ? selectedId : null);
  const [approving, setApproving] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [reasonError, setReasonError] = useState(false);
  const rejectForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const go = useCallback(
    (id: string | undefined) => {
      router.replace(id ? `?post=${id}` : "?", { scroll: false });
    },
    [router],
  );

  /** The post to show after `done` leave the queue: the next one, or the previous. */
  const nextAfter = useCallback(
    (done: string[]) => {
      const index = items.findIndex((i) => i.id === selectedId);
      const remaining = items.filter((i) => !done.includes(i.id));
      return (
        remaining.find((i) => items.indexOf(i) > index) ?? remaining.at(-1) ?? undefined
      )?.id;
    },
    [items, selectedId],
  );

  const report = useCallback(
    (result: DecisionResult) => {
      if (result.ok) return true;
      setToast({
        message: result.error === "not_allowed" ? t.noPermission : t.saveFailed,
        key: Date.now(),
      });
      return false;
    },
    [t],
  );

  const approve = useCallback(
    (postIds: string[]) => {
      if (!canDecide || postIds.length === 0 || pending) return;
      const animate = postIds.includes(selectedId ?? "") && !reducedMotion();
      if (animate) setApproving(true);
      startTransition(async () => {
        const [result] = await Promise.all([
          approvePosts(handle, postIds),
          new Promise((r) => setTimeout(r, animate ? APPROVE_ANIMATION_MS : 0)),
        ]);
        setApproving(false);
        if (!report(result) || !result.ok) return;
        setSelection(new Set());
        setToast({
          message: t.approved(result.reviewIds.length),
          undo: { reviewIds: result.reviewIds, postId: postIds[0] },
          key: Date.now(),
        });
        go(nextAfter(postIds));
      });
    },
    [canDecide, pending, selectedId, handle, report, t, go, nextAfter],
  );

  const submitReject = (form: FormData) => {
    if (!selectedId) return;
    const reasonId = form.get("reason");
    if (typeof reasonId !== "string") {
      setReasonError(true);
      return;
    }
    const note = String(form.get("note") ?? "");
    const postId = selectedId;
    startTransition(async () => {
      const result = await rejectPost(handle, postId, reasonId, note);
      if (!report(result) || !result.ok) return;
      setRejecting(false);
      setToast({
        message: t.rejected,
        undo: { reviewIds: result.reviewIds, postId },
        key: Date.now(),
      });
      go(nextAfter([postId]));
    });
  };

  const undo = (target: NonNullable<Toast["undo"]>) => {
    startTransition(async () => {
      const result = await undoReviews(handle, target.reviewIds);
      if (!report(result)) return;
      setToast({ message: t.undone, key: Date.now() });
      go(target.postId);
    });
  };

  const openReject = useCallback(() => {
    if (!canDecide || !selectedId) return;
    setReasonError(false);
    setRejectingFor(selectedId);
    requestAnimationFrame(() =>
      rejectForm.current?.querySelector<HTMLInputElement>("input[name=reason]")?.focus(),
    );
  }, [canDecide, selectedId]);

  const toggle = useCallback((id: string) => {
    setSelection((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const index = items.findIndex((i) => i.id === selectedId);
      switch (event.key) {
        case "j":
        case "J":
          if (index < items.length - 1) go(items[index + 1].id);
          break;
        case "k":
        case "K":
          if (index > 0) go(items[index - 1].id);
          break;
        case "x":
        case "X":
          if (selectedId) toggle(selectedId);
          break;
        case "a":
          if (selectedId) approve([selectedId]);
          break;
        case "A":
          approve(selection.size > 0 ? [...selection] : selectedId ? [selectedId] : []);
          break;
        case "r":
        case "R":
          openReject();
          break;
        case "Escape":
          if (rejecting) setRejectingFor(null);
          else setSelection(new Set());
          break;
        default:
          return;
      }
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, selectedId, selection, rejecting, go, toggle, approve, openReject]);

  return (
    <main
      className={styles.queue}
      data-has-selection={hasSelectionParam ? "true" : "false"}
      data-approving={approving ? "true" : undefined}
      aria-busy={pending}
    >
      <h1 className="visually-hidden">{t.title}</h1>

      <section className={styles.list} aria-label={t.waitingCount(items.length)}>
        <p className={styles.listHeading}>{t.waitingCount(items.length)}</p>
        <ol>
          {items.map((item) => (
            <li key={item.id} className={styles.listRow}>
              <input
                type="checkbox"
                className={styles.check}
                checked={selection.has(item.id)}
                onChange={() => toggle(item.id)}
                aria-label={`${t.select}: ${item.hook}`}
              />
              <Link
                href={`?post=${item.id}`}
                className={styles.listItem}
                aria-current={item.id === selectedId ? "true" : undefined}
                scroll={false}
                replace
              >
                <span className={styles.listMeta}>
                  <span aria-hidden="true">{GLYPH[item.format]}</span>
                  <span>{item.slot}</span>
                </span>
                <span className={styles.listHook}>{item.hook}</span>
                <span className={styles.listStrip} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>

        {selection.size > 0 && (
          <div className={styles.batch}>
            <p>{t.selectedCount(selection.size)}</p>
            {canDecide && (
              <button type="button" onClick={() => approve([...selection])} disabled={pending}>
                {t.approveSelected(selection.size)} <kbd>⇧A</kbd>
              </button>
            )}
            <button type="button" className={styles.linkButton} onClick={() => setSelection(new Set())}>
              {t.clearSelection}
            </button>
          </div>
        )}
      </section>

      {preview}

      <section className={styles.panel}>
        {panel}

        {selectedId &&
          (canDecide ? (
            rejecting ? (
              <form
                ref={rejectForm}
                className={styles.rejectForm}
                action={submitReject}
                onKeyDown={(e) => e.key === "Escape" && setRejecting(false)}
              >
                <fieldset>
                  <legend>{t.reason}</legend>
                  <div className={styles.reasons}>
                    {reasons.map((r) => (
                      <label key={r.id}>
                        <input
                          type="radio"
                          name="reason"
                          value={r.id}
                          onChange={() => setReasonError(false)}
                        />
                        <span>{r.label}</span>
                      </label>
                    ))}
                  </div>
                  {reasonError && (
                    <p className={styles.fieldError} role="alert">
                      {t.reasonRequired}
                    </p>
                  )}
                </fieldset>
                <label className={styles.noteField}>
                  <span>{t.note}</span>
                  <textarea name="note" rows={3} maxLength={500} placeholder={t.notePlaceholder} />
                </label>
                <div className={styles.actions}>
                  <button type="submit" className={styles.danger} disabled={pending}>
                    {t.confirmReject}
                  </button>
                  <button type="button" className={styles.secondary} onClick={() => setRejecting(false)}>
                    {t.cancel}
                  </button>
                </div>
              </form>
            ) : (
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.primary}
                  onClick={() => approve([selectedId])}
                  disabled={pending}
                >
                  {t.approve} <kbd>A</kbd>
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={openReject}
                  disabled={pending}
                >
                  {t.reject} <kbd>R</kbd>
                </button>
              </div>
            )
          ) : (
            <p className={styles.actionsHint}>{t.noPermission}</p>
          ))}
        {canDecide && <p className={styles.shortcuts}>{t.shortcuts}</p>}
      </section>

      <div className={styles.toastRegion} aria-live="polite">
        {toast && (
          <div className={styles.toast} key={toast.key}>
            <span>{toast.message}</span>
            {toast.undo && (
              <button type="button" onClick={() => undo(toast.undo!)} disabled={pending}>
                {t.undo}
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
