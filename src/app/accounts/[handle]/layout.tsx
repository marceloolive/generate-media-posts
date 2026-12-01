import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { getMessages } from "@/i18n/messages";
import { requireUser } from "@/lib/auth/session";
import { countWaiting, getAccount, listAccounts } from "@/lib/queries";

import styles from "./loading.module.css";

/**
 * The shell depends on live data (accounts, waiting count), so it streams in
 * behind a fallback instead of blocking navigation.
 */
export default function AccountLayout({
  params,
  children,
}: {
  params: Promise<{ handle: string }>;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<p className={styles.loading}>{getMessages().loading}</p>}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}

async function Shell({
  params,
  children,
}: {
  params: Promise<{ handle: string }>;
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const { handle } = await params;
  const account = await getAccount(handle);
  if (!account) notFound();

  const [accounts, waitingCount] = await Promise.all([
    listAccounts(),
    countWaiting(account.id),
  ]);

  return (
    <AppShell account={account} accounts={accounts} waitingCount={waitingCount} user={user}>
      {children}
    </AppShell>
  );
}
