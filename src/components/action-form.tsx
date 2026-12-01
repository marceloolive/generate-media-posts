"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
    <form action={formAction} className={cn("grid gap-3", className)}>
      {children}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="submit" disabled={pending} variant={variant === "primary" ? "default" : "outline"}>
          {submitLabel}
        </Button>
        {state?.message && (
          <span role="status" className={state.ok ? "font-medium" : "border-l-[3px] border-mulberry pl-2.5"}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
