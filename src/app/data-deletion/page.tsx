import { getMessages } from "@/i18n/messages";

import styles from "../page.module.css";

/** Public page Meta links to after a data deletion request. */
export default function DataDeletionPage() {
  const t = getMessages().dataDeletion;
  return (
    <main className={styles.empty}>
      <h1>{t.title}</h1>
      <p>{t.body}</p>
    </main>
  );
}
