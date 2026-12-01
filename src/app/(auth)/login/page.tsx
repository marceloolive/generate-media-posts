import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getMessages } from "@/i18n/messages";
import { getCurrentUser, hasAnyUser } from "@/lib/auth/session";

import { login } from "../actions";
import { AuthForm } from "../auth-form";

async function LoginContent() {
  if (!(await hasAnyUser())) redirect("/setup");
  if (await getCurrentUser()) redirect("/");

  const t = getMessages();
  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="mb-1.5 text-[1.625rem] leading-tight font-medium">{t.appName}</h1>
      <p className="mb-6 max-w-[60ch] text-muted-foreground">{t.auth.loginLead}</p>
      <AuthForm
        action={login}
        submitLabel={t.auth.signIn}
        fields={[
          { name: "email", label: t.auth.email, type: "email", autoComplete: "username" },
          {
            name: "password",
            label: t.auth.password,
            type: "password",
            autoComplete: "current-password",
          },
        ]}
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center px-5 py-8">
      <Suspense fallback={null}>
        <LoginContent />
      </Suspense>
    </main>
  );
}
