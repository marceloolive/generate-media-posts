import { redirect } from "next/navigation";

import { getMessages } from "@/i18n/messages";
import { hasAnyUser, requireUser } from "@/lib/auth/session";
import { listAccounts } from "@/lib/queries";

import styles from "./page.module.css";

/** Opens the queue of the first account: a real one when there is one. */
export default async function Home() {
  if (!(await hasAnyUser())) redirect("/setup");
  await requireUser();
  const [first] = await listAccounts();
  if (first) redirect(`/accounts/${first.handle}/queue`);

  return (
    <main className={styles.empty}>
      <h1>{getMessages().appName}</h1>
      <p>{getMessages().home.noAccounts}</p>
    </main>
  );
}
