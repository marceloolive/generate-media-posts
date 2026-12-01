import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { hasAnyUser } from "@/lib/auth/session";

import { createFirstAdmin } from "../actions";
import { AuthForm } from "../auth-form";

/** First run: create the admin account. Closed once anyone exists. */
async function SetupContent() {
  if (await hasAnyUser()) redirect("/login");

  const t = getMessages();
  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="mb-1.5 text-[1.625rem] leading-tight font-medium">{t.auth.setupTitle}</h1>
      <p className="mb-6 max-w-[60ch] text-muted-foreground">{t.auth.setupLead}</p>
      <AuthForm
        action={createFirstAdmin}
        submitLabel={t.auth.createAccount}
        fields={[
          { name: "name", label: t.auth.name, type: "text", autoComplete: "name" },
          { name: "email", label: t.auth.email, type: "email", autoComplete: "username" },
          {
            name: "password",
            label: t.auth.password,
            type: "password",
            autoComplete: "new-password",
            hint: t.auth.passwordHint(MIN_PASSWORD_LENGTH),
          },
        ]}
      />
    </div>
  );
}

export default function SetupPage() {
  return (
    <main className="flex min-h-dvh items-center px-5 py-8">
      <Suspense fallback={null}>
        <SetupContent />
      </Suspense>
    </main>
  );
}
