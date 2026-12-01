import Link from "next/link";
import { Suspense } from "react";

import { getMessages } from "@/i18n/messages";
import { countPostsByAccount, listAccounts } from "@/lib/queries";

import Loading from "../loading";
import styles from "./settings.module.css";

async function SettingsPageContent() {
  const t = getMessages();
  const [accounts, counts] = await Promise.all([listAccounts(), countPostsByAccount()]);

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
