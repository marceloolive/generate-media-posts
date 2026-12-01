import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getMessages } from "@/i18n/messages";
import { getCurrentUser, hasAnyUser } from "@/lib/auth/session";

import { login } from "../actions";
import { AuthForm } from "../auth-form";
import styles from "../auth.module.css";

async function LoginContent() {
  if (!(await hasAnyUser())) redirect("/setup");
  if (await getCurrentUser()) redirect("/");

  const t = getMessages();
  return (
    <div className={styles.panel}>
      <h1 className={styles.title}>{t.appName}</h1>
      <p className={styles.lead}>{t.auth.loginLead}</p>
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
    <main className={styles.page}>
      <Suspense fallback={null}>
        <LoginContent />
      </Suspense>
    </main>
  );
}
