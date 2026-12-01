import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { REELS_STAGES } from "@/demo/generate";
import { getMessages } from "@/i18n/messages";
import { requireUser } from "@/lib/auth/session";
import { slotLabel } from "@/lib/format";
import { getAccount, listReels } from "@/lib/queries";

import Loading from "../loading";

/** Mark color per stage status. The text beside it stays in the ink color for contrast. */
const MARK_COLOR = {
  pending: "text-(--status-generating)",
  working: "text-(--status-generating)",
  needs_person: "text-(--status-waiting)",
  done: "text-(--status-approved)",
  rejected: "text-(--status-rejected)",
} as const;

const STAGE_MARK = {
  pending: "·",
  working: "◌",
  needs_person: "◐",
  done: "●",
  rejected: "✕",
} as const;

async function ReelsPageContent({ params }: { params: Promise<{ handle: string }> }) {
  await requireUser();
  const { handle } = await params;
  const account = await getAccount(handle);
  if (!account) notFound();

  const t = getMessages();
  const reels = await listReels(account.id);

  return (
    <main className="min-w-0 flex-1 px-5 py-5">
      <h1 className="mb-4 text-xl font-medium">
        {t.reels.title}: {reels.length}
      </h1>

      {reels.length === 0 ? (
        <p className="text-muted-foreground">{t.reels.empty}</p>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table className="min-w-176">
            <TableHeader>
              <TableRow>
                <TableHead />
                {REELS_STAGES.map((stage) => (
                  <TableHead key={stage} scope="col" className="px-4 font-medium text-muted-foreground">
                    {t.reels.stages[stage]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {reels.map((reel) => (
                <TableRow key={reel.id}>
                  <TableHead scope="row" className="h-auto max-w-88 px-4 py-3 font-normal whitespace-normal">
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      {slotLabel(reel.scheduledAt)}
                    </span>
                    <Link
                      href={`/accounts/${handle}/reels/${reel.id}`}
                      className="line-clamp-2 hover:underline hover:underline-offset-4"
                    >
                      {reel.hook ?? t.status.generating}
                    </Link>
                  </TableHead>
                  {REELS_STAGES.map((stage) => {
                    const status = reel.stages[stage] ?? "pending";
                    return (
                      <TableCell
                        key={stage}
                        className={status === "needs_person" ? "px-4 py-3 font-medium" : "px-4 py-3"}
                      >
                        <span aria-hidden="true" className={`inline-block w-[1em] text-center ${MARK_COLOR[status]}`}>
                          {STAGE_MARK[status]}
                        </span>{" "}
                        <span className={status === "needs_person" ? undefined : "sr-only"}>
                          {t.reels.stageStatus[status]}
                        </span>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </main>
  );
}

/** Data streams in behind the loading state, so navigation is never blocked. */
export default function ReelsPage({ params }: { params: Promise<{ handle: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <ReelsPageContent params={params} />
    </Suspense>
  );
}
