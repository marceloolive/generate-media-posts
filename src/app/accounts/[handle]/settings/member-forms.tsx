"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { getMessages, type Locale } from "@/i18n/messages";
import type { Role } from "@/lib/auth/session";

import { addMember, changeRole } from "./actions";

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
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <NativeSelect name="role" defaultValue={role} aria-label={`${t.role}: ${label}`}>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {t.roles[r]}
          </option>
        ))}
      </NativeSelect>
      <Button type="submit" variant="outline" disabled={pending}>
        {t.changeRole}
      </Button>
      {state?.message && (
        <span role="status" className={state.ok ? "font-medium" : "border-l-[3px] border-mulberry pl-2.5"}>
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
    <form action={action} className="grid max-w-md gap-4 rounded-lg border bg-card p-5" key={state?.ok ? state.message : "form"}>
      <h3 className="m-0 text-base font-medium">{t.add}</h3>
      <p className="m-0 text-muted-foreground">{t.addLead}</p>
      <label className="grid gap-1.5 font-medium">
        <span>{all.auth.name}</span>
        <Input name="name" autoComplete="off" required defaultValue={keep?.name} />
      </label>
      <label className="grid gap-1.5 font-medium">
        <span>{all.auth.email}</span>
        <Input name="email" type="email" autoComplete="off" required defaultValue={keep?.email} />
      </label>
      <label className="grid gap-1.5 font-medium">
        <span>{t.role}</span>
        <NativeSelect name="role" defaultValue={keep?.role ?? "approver"}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t.roles[r]}: {t.roleHelp[r]}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="grid gap-1.5 font-medium">
        <span>{t.temporaryPassword}</span>
        <Input name="password" type="password" autoComplete="new-password" required />
        <small className="font-normal text-muted-foreground">{all.auth.passwordHint(minPassword)}</small>
      </label>
      {state?.message && (
        <p role="status" className={state.ok ? "font-medium" : "border-l-[3px] border-mulberry pl-2.5"}>
          {state.message}
        </p>
      )}
      <Button type="submit" className="justify-self-start" disabled={pending}>
        {t.add}
      </Button>
    </form>
  );
}
