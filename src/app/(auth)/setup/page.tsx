import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { hasAnyUser } from "@/lib/auth/session";

import { createFirstAdmin } from "../actions";
import { AuthForm } from "../auth-form";
import styles from "../auth.module.css";

/** First run: create the admin account. Closed once anyone exists. */
async function SetupContent() {
  if (await hasAnyUser()) redirect("/login");

  const t = getMessages();
  return (
    <div className={styles.panel}>
      <h1 className={styles.title}>{t.auth.setupTitle}</h1>
      <p className={styles.lead}>{t.auth.setupLead}</p>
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
    <main className={styles.page}>
      <Suspense fallback={null}>
        <SetupContent />
      </Suspense>
    </main>
  );
}
