import {
  CalendarDaysIcon,
  CircleUserRoundIcon,
  ClapperboardIcon,
  InboxIcon,
  PlugIcon,
} from "lucide-react";
import Link from "next/link";

import { logout } from "@/app/(auth)/actions";
import { getMessages } from "@/i18n/messages";
import type { CurrentUser } from "@/lib/auth/session";
import type { Account } from "@/lib/queries";

import { Button } from "@/components/ui/button";

import { AccountSwitcher } from "./account-switcher";
import { NavLink } from "./nav-link";
import { SidebarToggle } from "./sidebar-toggle";
import { ThemeToggle } from "./theme-toggle";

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

  // Open: icon with its name on the right. Collapsed (desktop): icon only. Phones: icon over name.
  const item =
    "relative flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground md:flex-none md:flex-row md:gap-4 md:px-4 md:py-3 md:text-sm md:in-data-[sidebar=collapsed]:justify-center md:in-data-[sidebar=collapsed]:px-0 [&_svg]:size-5 [&_svg]:shrink-0";
  const itemActive = "bg-accent font-medium text-foreground";
  const label = "md:in-data-[sidebar=collapsed]:sr-only truncate";

  return (
    <div className="min-h-dvh">
      <nav
        aria-label={t.nav.main}
        className="fixed inset-x-0 bottom-0 z-30 flex flex-row justify-around gap-1 border-t bg-card p-2 md:inset-y-0 md:right-auto md:w-(--sidebar-w) md:flex-col md:justify-start md:gap-1.5 md:overflow-y-auto md:border-t-0 md:border-r md:p-4 md:transition-[width] md:duration-200 md:in-data-[sidebar=collapsed]:px-3"
      >
        <div className="mb-3 hidden items-center gap-2 md:flex md:in-data-[sidebar=collapsed]:justify-center">
          <SidebarToggle label={t.nav.sidebar} />
          <span className="truncate font-medium md:in-data-[sidebar=collapsed]:hidden">{t.appName}</span>
        </div>

        <NavLink href={`${base}/queue`} className={item} activeClassName={itemActive}>
          <InboxIcon />
          <span className={label}>{t.nav.queue}</span>
          {waitingCount > 0 && (
            <span className="absolute top-1 right-[22%] min-w-[1.25em] rounded-full bg-signal px-[0.3em] text-center text-xs leading-[1.35] font-bold text-(--on-signal) tabular-nums md:static md:ml-auto md:in-data-[sidebar=collapsed]:absolute md:in-data-[sidebar=collapsed]:top-1 md:in-data-[sidebar=collapsed]:right-1.5">
              {waitingCount}
            </span>
          )}
        </NavLink>
        <NavLink href={`${base}/calendar`} className={item} activeClassName={itemActive}>
          <CalendarDaysIcon />
          <span className={label}>{t.nav.calendar}</span>
        </NavLink>
        <NavLink href={`${base}/reels`} className={item} activeClassName={itemActive}>
          <ClapperboardIcon />
          <span className={label}>{t.nav.reels}</span>
        </NavLink>
        <NavLink href={`${base}/settings`} className={item} activeClassName={itemActive}>
          <CircleUserRoundIcon />
          <span className={label}>{t.nav.accounts}</span>
        </NavLink>
        <NavLink href={`${base}/integrations`} className={item} activeClassName={itemActive}>
          <PlugIcon />
          <span className={label}>{t.nav.integrations}</span>
        </NavLink>
      </nav>

      <div className="flex min-h-dvh min-w-0 flex-col pb-20 md:pb-0 md:pl-(--sidebar-w) md:transition-[padding] md:duration-200">
        {demo && (
          <div
            role="note"
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-foreground px-5 py-2.5 text-background"
          >
            <p className="m-0">{t.demo.banner}</p>
            <Link className="font-medium text-background underline underline-offset-4" href={`${base}/settings#nova-conta`}>
              {t.demo.connectReal}
            </Link>
          </div>
        )}
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b bg-background px-4 py-2.5 sm:gap-3 sm:px-5">
          <AccountSwitcher
            current={account.handle}
            label={t.account.switch}
            accounts={accounts.map((a) => ({ handle: a.handle, displayName: a.displayName }))}
          />
          <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
            <ThemeToggle label={t.nav.theme} />
            <form action={logout} className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link
                href={`${base}/me`}
                className="flex min-w-0 flex-col rounded-md px-1.5 py-0.5 text-right leading-tight no-underline hover:bg-accent"
                aria-label={`${t.me.title}: ${user.name}`}
              >
                <span className="max-w-28 truncate sm:max-w-none">{user.name}</span>
                {/* On a phone the role does not fit beside the name; it is on the profile page. */}
                <span className="hidden text-sm text-muted-foreground sm:block">{t.members.roles[user.role]}</span>
              </Link>
              <Button type="submit" variant="outline">
                {t.auth.signOut}
              </Button>
            </form>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
