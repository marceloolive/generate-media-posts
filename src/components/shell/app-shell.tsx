import { getMessages } from "@/i18n/messages";
import type { Account } from "@/lib/queries";

import { AccountSwitcher } from "./account-switcher";
import { NavLink } from "./nav-link";
import styles from "./shell.module.css";

export function AppShell({
  account,
  accounts,
  waitingCount,
  children,
}: {
  account: Account;
  accounts: Account[];
  waitingCount: number;
  children: React.ReactNode;
}) {
  const t = getMessages();
  const base = `/accounts/${account.handle}`;
  const demo = accounts.length > 0 && accounts.every((a) => a.isDemo);

  return (
    <div className={styles.frame}>
      {demo && (
        <div className={styles.demoBar} role="note">
          <p>{t.demo.banner}</p>
          <span className={styles.demoAction} title={t.demo.connectRealSoon}>
            {t.demo.connectReal}
          </span>
        </div>
      )}
      <div className={styles.body}>
        <nav className={styles.rail} aria-label={t.nav.main}>
          <NavLink href={`${base}/queue`} className={styles.railItem}>
            <span>{t.nav.queue}</span>
            {waitingCount > 0 && <span className={styles.railCount}>{waitingCount}</span>}
          </NavLink>
          <NavLink href={`${base}/calendar`} className={styles.railItem}>
            <span>{t.nav.calendar}</span>
          </NavLink>
          <NavLink href={`${base}/reels`} className={styles.railItem}>
            <span>{t.nav.reels}</span>
          </NavLink>
          <NavLink href={`${base}/settings`} className={styles.railItem}>
            <span>{t.nav.accounts}</span>
          </NavLink>
        </nav>
        <div className={styles.main}>
          <header className={styles.topbar}>
            <AccountSwitcher
              current={account.handle}
              label={t.account.switch}
              accounts={accounts.map((a) => ({ handle: a.handle, displayName: a.displayName }))}
            />
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
