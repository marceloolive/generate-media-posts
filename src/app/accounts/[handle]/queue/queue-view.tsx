"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getMessages, type Locale } from "@/i18n/messages";
import { cn } from "@/lib/utils";

import { approvePosts, rejectPost, undoReviews, type DecisionResult } from "./actions";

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

  const kbd = "ml-1 font-normal opacity-75";

  return (
    <main
      className="group/q grid min-h-0 flex-1 max-md:block min-[768px]:grid-cols-[minmax(13rem,16rem)_1fr] min-[1101px]:grid-cols-[minmax(14rem,18rem)_minmax(16rem,1fr)_minmax(18rem,24rem)]"
      data-has-selection={hasSelectionParam ? "true" : "false"}
      data-approving={approving ? "true" : undefined}
      aria-busy={pending}
    >
      <h1 className="sr-only">{t.title}</h1>

      <section
        className="overflow-y-auto border-r p-4 max-md:border-r-0 max-md:group-data-[has-selection=true]/q:hidden"
        aria-label={t.waitingCount(items.length)}
      >
        <p className="mb-3 px-1 font-medium">{t.waitingCount(items.length)}</p>
        <ol className="m-0 grid list-none gap-2 p-0">
          {items.map((item) => (
            <li key={item.id} className="relative">
              <Checkbox
                className="absolute top-3.5 right-3.5 z-1"
                checked={selection.has(item.id)}
                onCheckedChange={() => toggle(item.id)}
                aria-label={`${t.select}: ${item.hook}`}
              />
              <Link
                href={`?post=${item.id}`}
                className="grid gap-1.5 rounded-lg border border-transparent p-3.5 pr-10 no-underline hover:bg-accent aria-[current=true]:border-border aria-[current=true]:bg-card"
                aria-current={item.id === selectedId ? "true" : undefined}
                scroll={false}
                replace
              >
                <span className="flex gap-1.5 text-sm text-muted-foreground tabular-nums">
                  <span aria-hidden="true">{GLYPH[item.format]}</span>
                  <span>{item.slot}</span>
                </span>
                <span className="mb-1.5 line-clamp-2 leading-snug">{item.hook}</span>
                <span className="block h-1 rounded-[2px] bg-(--status-waiting)" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>

        {selection.size > 0 && (
          <div className="sticky bottom-0 mt-3 grid gap-1.5 rounded-lg border bg-card p-3">
            <p className="m-0 font-medium">{t.selectedCount(selection.size)}</p>
            {canDecide && (
              <Button type="button" onClick={() => approve([...selection])} disabled={pending}>
                {t.approveSelected(selection.size)} <kbd className={kbd}>⇧A</kbd>
              </Button>
            )}
            <Button type="button" variant="link" className="h-auto justify-self-start p-0 text-muted-foreground" onClick={() => setSelection(new Set())}>
              {t.clearSelection}
            </Button>
          </div>
        )}
      </section>

      {preview}

      <section className="overflow-y-auto border-l p-5 max-[1100px]:border-l-0 max-md:group-data-[has-selection=false]/q:hidden">
        {panel}

        {selectedId &&
          (canDecide ? (
            rejecting ? (
              <form
                ref={rejectForm}
                className="grid gap-3"
                action={submitReject}
                onKeyDown={(e) => e.key === "Escape" && setRejecting(false)}
              >
                <fieldset className="m-0 border-0 p-0">
                  <legend className="mb-1.5 font-medium">{t.reason}</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {reasons.map((r) => (
                      <label key={r.id} className="relative">
                        <input
                          type="radio"
                          name="reason"
                          value={r.id}
                          className="peer absolute opacity-0"
                          onChange={() => setReasonError(false)}
                        />
                        <span className="inline-block cursor-pointer rounded-full border px-2.5 py-1 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50">
                          {r.label}
                        </span>
                      </label>
                    ))}
                  </div>
                  {reasonError && (
                    <p className="mt-1.5 border-l-[3px] border-mulberry pl-2.5" role="alert">
                      {t.reasonRequired}
                    </p>
                  )}
                </fieldset>
                <div className="grid gap-1.5">
                  <Label htmlFor="reject-note">{t.note}</Label>
                  <Textarea id="reject-note" name="note" rows={3} maxLength={500} placeholder={t.notePlaceholder} />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={pending}>
                    {t.confirmReject}
                  </Button>
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setRejecting(false)}>
                    {t.cancel}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex gap-2">
                <Button type="button" className="flex-1" onClick={() => approve([selectedId])} disabled={pending}>
                  {t.approve} <kbd className={kbd}>A</kbd>
                </Button>
                <Button type="button" variant="outline" className="flex-1" onClick={openReject} disabled={pending}>
                  {t.reject} <kbd className={kbd}>R</kbd>
                </Button>
              </div>
            )
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">{t.noPermission}</p>
          ))}
        {canDecide && <p className="mt-3 text-sm text-muted-foreground">{t.shortcuts}</p>}
      </section>

      <div className="fixed bottom-5 left-1/2 z-20 -translate-x-1/2" aria-live="polite">
        {toast && (
          <div
            className={cn("flex items-center gap-4 rounded-lg bg-foreground py-2.5 pr-3.5 pl-4 text-background shadow-(--shadow-pop)")}
            key={toast.key}
          >
            <span>{toast.message}</span>
            {toast.undo && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-(--inverse-line) bg-transparent text-background hover:bg-background/15 hover:text-background"
                onClick={() => undo(toast.undo!)}
                disabled={pending}
              >
                {t.undo}
              </Button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
