import { Suspense } from "react";

import { ActionForm } from "@/components/action-form";
import { getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";

import Loading from "../loading";
import styles from "../settings/settings.module.css";
import { changePassword } from "./actions";

async function MeContent() {
  const user = await requireUser();
  const t = getMessages();
  return (
    <main className={styles.page}>
      <h1>{t.me.title}</h1>
      <p>
        <strong>{user.name}</strong> <span className={styles.muted}>{user.email}, {t.members.roles[user.role]}</span>
      </p>

      <h2 className={styles.sectionTitle}>{t.me.changePassword}</h2>
      <ActionForm action={changePassword} submitLabel={t.me.save} className={styles.profile}>
        <label className={styles.field}>
          <span>{t.me.current}</span>
          <input name="current" type="password" autoComplete="current-password" required />
        </label>
        <label className={styles.field}>
          <span>{t.me.next}</span>
          <input name="next" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} />
          <small className={styles.muted}>{t.auth.passwordHint(MIN_PASSWORD_LENGTH)}</small>
        </label>
        <label className={styles.field}>
          <span>{t.me.confirm}</span>
          <input name="confirm" type="password" autoComplete="new-password" required />
        </label>
      </ActionForm>
    </main>
  );
}

export default function MePage() {
  return (
    <Suspense fallback={<Loading />}>
      <MeContent />
    </Suspense>
  );
}
