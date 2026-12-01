"use client";

import { useActionState } from "react";

import type { FormState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
    <form action={formAction} className="grid gap-4" noValidate>
      {fields.map((f) => (
        <div key={f.name} className="grid gap-1.5">
          <Label htmlFor={f.name}>{f.label}</Label>
          <Input
            id={f.name}
            name={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            required
            defaultValue={f.name === "password" ? undefined : state?.[f.name]}
            aria-describedby={f.hint ? `${f.name}-hint` : undefined}
          />
          {f.hint && (
            <small id={`${f.name}-hint`} className="text-sm text-muted-foreground">
              {f.hint}
            </small>
          )}
        </div>
      ))}
      {state?.error && (
        <p className="m-0 border-l-[3px] border-mulberry pl-3" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
