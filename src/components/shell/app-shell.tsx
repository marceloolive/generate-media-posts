import Link from "next/link";

import { logout } from "@/app/(auth)/actions";
import { getMessages } from "@/i18n/messages";
import type { CurrentUser } from "@/lib/auth/session";
import type { Account } from "@/lib/queries";

import { AccountSwitcher } from "./account-switcher";
import { NavLink } from "./nav-link";
import styles from "./shell.module.css";

export function AppShell({
  account,
  accounts,
  waitingCount,
  user,
  children,
}: {
  account: Account;
  accounts: Account[];
  waitingCount: number;
  user: CurrentUser;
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
          <Link className={styles.demoAction} href={`${base}/settings#nova-conta`}>
            {t.demo.connectReal}
          </Link>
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
          <NavLink href={`${base}/integrations`} className={styles.railItem}>
            <span>{t.nav.integrations}</span>
          </NavLink>
        </nav>
        <div className={styles.main}>
          <header className={styles.topbar}>
            <AccountSwitcher
              current={account.handle}
              label={t.account.switch}
              accounts={accounts.map((a) => ({ handle: a.handle, displayName: a.displayName }))}
            />
            <form action={logout} className={styles.user}>
              <Link href={`${base}/me`} className={styles.userLink} aria-label={`${t.me.title}: ${user.name}`}>
                {user.name}
                <span className={styles.userRole}>{t.members.roles[user.role]}</span>
              </Link>
              <button type="submit">{t.auth.signOut}</button>
            </form>
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
