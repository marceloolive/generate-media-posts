"use client";

import { useActionState } from "react";

import { getMessages, type Locale } from "@/i18n/messages";
import type { Role } from "@/lib/auth/session";

import { addMember, changeRole } from "./actions";
import styles from "./settings.module.css";

const ROLES: Role[] = ["admin", "approver", "editor"];

export function RoleForm({
  locale,
  userId,
  role,
  label,
}: {
  locale: Locale;
  userId: string;
  role: Role;
  label: string;
}) {
  const t = getMessages(locale).members;
  const [state, action, pending] = useActionState(changeRole, undefined);
  return (
    <form action={action} className={styles.roleForm}>
      <input type="hidden" name="userId" value={userId} />
      <select name="role" defaultValue={role} aria-label={`${t.role}: ${label}`}>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {t.roles[r]}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending}>
        {t.changeRole}
      </button>
      {state?.message && (
        <span role="status" className={state.ok ? styles.ok : styles.problem}>
          {state.message}
        </span>
      )}
    </form>
  );
}

export function AddMemberForm({ locale, minPassword }: { locale: Locale; minPassword: number }) {
  const all = getMessages(locale);
  const t = all.members;
  const [state, action, pending] = useActionState(addMember, undefined);
  // After a successful add the form starts empty again.
  const keep = state?.ok ? undefined : state;

  return (
    <form action={action} className={styles.addForm} key={state?.ok ? state.message : "form"}>
      <h3>{t.add}</h3>
      <p className={styles.muted}>{t.addLead}</p>
      <label>
        <span>{all.auth.name}</span>
        <input name="name" autoComplete="off" required defaultValue={keep?.name} />
      </label>
      <label>
        <span>{all.auth.email}</span>
        <input name="email" type="email" autoComplete="off" required defaultValue={keep?.email} />
      </label>
      <label>
        <span>{t.role}</span>
        <select name="role" defaultValue={keep?.role ?? "approver"}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t.roles[r]}: {t.roleHelp[r]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t.temporaryPassword}</span>
        <input name="password" type="password" autoComplete="new-password" required />
        <small className={styles.muted}>{all.auth.passwordHint(minPassword)}</small>
      </label>
      {state?.message && (
        <p role="status" className={state.ok ? styles.ok : styles.problem}>
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending}>
        {t.add}
      </button>
    </form>
  );
}
