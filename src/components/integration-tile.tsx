"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type State = "connected" | "off" | "attention";

const MARKER: Record<State, string> = {
  connected: "bg-(--status-published)",
  attention: "bg-(--status-waiting)",
  off: "bg-transparent shadow-[inset_0_0_0_1.5px_var(--status-generating)]",
};

/**
 * A card showing only an integration's logo and name, with a status badge
 * above. Clicking it opens a dialog holding the configuration.
 */
export function IntegrationTile({
  id,
  name,
  icon,
  state,
  stateLabel,
  closeLabel,
  autoOpen = false,
  children,
}: {
  id: string;
  name: string;
  icon: React.ReactNode;
  state: State;
  stateLabel: string;
  closeLabel: string;
  autoOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(autoOpen);

  return (
    <div className="grid justify-items-center gap-2" id={id}>
      <span className="text-sm font-medium whitespace-nowrap">
        <span className={cn("mr-[0.45em] inline-block size-2 rounded-full align-[0.08em]", MARKER[state])} aria-hidden="true" />
        {stateLabel}
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid w-full cursor-pointer justify-items-center gap-3 rounded-xl border bg-card px-4 pt-6 pb-5 text-foreground transition-colors outline-none hover:border-muted-foreground hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="grid size-14 place-items-center rounded-2xl border bg-background [&_svg]:size-[30px]" aria-hidden="true">
          {icon}
        </span>
        <span className="font-medium">{name}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-2xl"
        >
          <header className="sticky top-0 z-1 flex items-center gap-3 border-b bg-card px-6 py-4">
            <span className="grid size-10 place-items-center rounded-[10px] border bg-background [&_svg]:size-[22px]" aria-hidden="true">
              {icon}
            </span>
            <DialogTitle className="flex-1 text-xl font-medium">{name}</DialogTitle>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="sm">
                {closeLabel}
              </Button>
            </DialogClose>
          </header>
          <div className="grid gap-3 px-6 pt-4 pb-6 [&_h3]:mt-5 [&_h3]:mb-0 [&_h3]:text-base [&_h3]:font-medium [&_p]:m-0">
            {children}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
