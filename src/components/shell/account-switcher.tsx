"use client";

import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  const section = pathname.split("/")[3] ?? "queue";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="rounded-full font-medium" aria-label={`${label}: @${current}`}>
          @{current}
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-64">
        {accounts.map((a) => (
          <DropdownMenuItem key={a.handle} asChild className="flex-col items-start gap-0">
            <Link href={`/accounts/${a.handle}/${section}`} aria-current={a.handle === current ? "true" : undefined}>
              <span className={a.handle === current ? "font-medium" : undefined}>@{a.handle}</span>
              <span className="text-sm text-muted-foreground">{a.displayName}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
