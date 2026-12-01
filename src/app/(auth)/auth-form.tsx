"use client";

import { useActionState } from "react";

import type { FormState } from "./actions";
import styles from "./auth.module.css";

type Field = {
  name: "name" | "email" | "password";
  label: string;
  type: string;
  autoComplete: string;
  hint?: string;
};

export function AuthForm({
  action,
  fields,
  submitLabel,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  fields: Field[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className={styles.form} noValidate>
      {fields.map((f) => (
        <label key={f.name} className={styles.field}>
          <span>{f.label}</span>
          <input
            name={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            required
            defaultValue={f.name === "password" ? undefined : state?.[f.name]}
            aria-describedby={f.hint ? `${f.name}-hint` : undefined}
          />
          {f.hint && (
            <small id={`${f.name}-hint`} className={styles.hint}>
              {f.hint}
            </small>
          )}
        </label>
      ))}
      {state?.error && (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending}>
        {submitLabel}
      </button>
    </form>
  );
}
