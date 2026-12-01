import Link from "next/link";
import { Suspense } from "react";

import { getLocale, getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { countPostsByAccount, listAccounts, listMembers } from "@/lib/queries";

import Loading from "../loading";
import { AddMemberForm, RoleForm } from "./member-forms";
import styles from "./settings.module.css";

async function SettingsPageContent() {
  const user = await requireUser();
  const t = getMessages();
  const locale = getLocale();
  const isAdmin = user.role === "admin";
  const [accounts, counts, members] = await Promise.all([
    listAccounts(),
    countPostsByAccount(),
    listMembers(),
  ]);

  return (
    <main className={styles.page}>
      <h1>{t.accounts.title}</h1>
      <ul className={styles.list}>
        {accounts.map((a) => (
          <li key={a.id}>
            <Link href={`/accounts/${a.handle}/queue`}>@{a.handle}</Link>
            <span>{a.displayName}</span>
            <span className={styles.muted}>
              {a.isDemo ? `${t.demo.sampleAccount}, ` : ""}
              {t.accounts.posts(counts.get(a.id) ?? 0)}
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.muted}>{t.demo.connectRealSoon}</p>

      <h2 className={styles.sectionTitle}>{t.members.title}</h2>
      <ul className={styles.members}>
        {members.map((m) => (
          <li key={m.id}>
            <span>
              <strong>{m.name}</strong>
              {m.id === user.id && <span className={styles.muted}> ({t.members.you})</span>}
            </span>
            <span className={styles.muted}>{m.email}</span>
            {isAdmin ? (
              <RoleForm locale={locale} userId={m.id} role={m.role} label={m.name} />
            ) : (
              <span>{t.members.roles[m.role]}</span>
            )}
          </li>
        ))}
      </ul>

      {isAdmin ? (
        <AddMemberForm locale={locale} minPassword={MIN_PASSWORD_LENGTH} />
      ) : (
        <p className={styles.muted}>{t.members.adminOnly}</p>
      )}
    </main>
  );
}

/** Data streams in behind the loading state, so navigation is never blocked. */
export default function SettingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsPageContent />
    </Suspense>
  );
}
