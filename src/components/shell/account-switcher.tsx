"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

import styles from "./shell.module.css";

type Option = { handle: string; displayName: string };

/** Switches account while staying on the same screen (queue, calendar...). */
export function AccountSwitcher({
  accounts,
  current,
  label,
}: {
  accounts: Option[];
  current: string;
  label: string;
}) {
  const pathname = usePathname();
  const details = useRef<HTMLDetailsElement>(null);
  const section = pathname.split("/")[3] ?? "queue";

  return (
    <details className={styles.switcher} ref={details}>
      <summary aria-label={`${label}: @${current}`}>@{current}</summary>
      <ul>
        {accounts.map((a) => (
          <li key={a.handle}>
            <Link
              href={`/accounts/${a.handle}/${section}`}
              aria-current={a.handle === current ? "true" : undefined}
              onClick={() => details.current?.removeAttribute("open")}
            >
              <span>@{a.handle}</span>
              <span className={styles.switcherName}>{a.displayName}</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
