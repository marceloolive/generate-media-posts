"use client";

import { useState, useTransition } from "react";

import {
  planCalendar,
  retryGeneration,
  retryPublish,
  type PlanResult,
} from "@/app/accounts/[handle]/calendar/actions";
import { getMessages, type Locale } from "@/i18n/messages";

import styles from "./action-form.module.css";

function useRun(locale: Locale) {
  const t = getMessages(locale).generation;
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (task: () => Promise<PlanResult>, success: (r: Extract<PlanResult, { ok: true }>) => string) =>
    start(async () => {
      const result = await task();
      setMessage(
        result.ok ? { ok: true, text: success(result) } : { ok: false, text: t.planErrors[result.error] },
      );
    });
  return { t, pending, message, run };
}

/** Fills the empty slots of the calendar and queues their generation. */
export function PlanButton({ locale, handle }: { locale: Locale; handle: string }) {
  const { t, pending, message, run } = useRun(locale);
  return (
    <div className={styles.footer}>
      <button
        type="button"
        className={styles.primary}
        disabled={pending}
        onClick={() => run(() => planCalendar(handle), (r) => t.planned(r.created))}
      >
        {pending ? t.planning : t.plan}
      </button>
      {message && (
        <span role="status" className={message.ok ? styles.ok : styles.problem}>
          {message.text}
        </span>
      )}
    </div>
  );
}

export function RetryButton({
  locale,
  handle,
  postId,
  kind = "generation",
}: {
  locale: Locale;
  handle: string;
  postId: string;
  kind?: "generation" | "publish";
}) {
  const { t, pending, message, run } = useRun(locale);
  const publishing = getMessages(locale).publishing;
  return (
    <div className={styles.footer}>
      <button
        type="button"
        className={styles.secondary}
        disabled={pending || message?.ok}
        onClick={() =>
          kind === "publish"
            ? run(() => retryPublish(handle, postId), () => publishing.retrying)
            : run(() => retryGeneration(handle, postId), () => t.retrying)
        }
      >
        {kind === "publish" ? publishing.retry : t.retry}
      </button>
      {message && (
        <span role="status" className={message.ok ? styles.ok : styles.problem}>
          {message.text}
        </span>
      )}
    </div>
  );
}
