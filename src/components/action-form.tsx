"use client";

import { useActionState } from "react";

import styles from "./action-form.module.css";

type State = { ok?: boolean; message?: string } | undefined;

/**
 * A form posting to a server action, with a pending state and the result
 * message under the button. Fields come in as children.
 */
export function ActionForm({
  action,
  submitLabel,
  children,
  className,
  variant = "primary",
}: {
  action: (state: State, form: FormData) => Promise<State>;
  submitLabel: string;
  children?: React.ReactNode;
  className?: string;
  variant?: "primary" | "secondary";
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className ?? styles.form}>
      {children}
      <div className={styles.footer}>
        <button type="submit" disabled={pending} className={styles[variant]}>
          {submitLabel}
        </button>
        {state?.message && (
          <span role="status" className={state.ok ? styles.ok : styles.problem}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
