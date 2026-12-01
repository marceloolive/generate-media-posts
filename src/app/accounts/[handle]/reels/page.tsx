import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { REELS_STAGES } from "@/demo/generate";
import { getMessages } from "@/i18n/messages";
import { requireUser } from "@/lib/auth/session";
import { slotLabel } from "@/lib/format";
import { getAccount, listReels } from "@/lib/queries";

import Loading from "../loading";
import styles from "./reels.module.css";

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
    <main className={styles.page}>
      <h1>
        {t.reels.title}: {reels.length}
      </h1>

      {reels.length === 0 ? (
        <p>{t.reels.empty}</p>
      ) : (
        <div className={styles.scroller}>
          <table className={styles.table}>
            <thead>
              <tr>
                <td />
                {REELS_STAGES.map((stage) => (
                  <th key={stage} scope="col">
                    {t.reels.stages[stage]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reels.map((reel) => (
                <tr key={reel.id}>
                  <th scope="row">
                    <span className={styles.date}>{slotLabel(reel.scheduledAt)}</span>
                    <Link href={`/accounts/${handle}/reels/${reel.id}`} className={styles.hook}>
                      {reel.hook ?? t.status.generating}
                    </Link>
                  </th>
                  {REELS_STAGES.map((stage) => {
                    const status = reel.stages[stage] ?? "pending";
                    return (
                      <td key={stage} data-stage-status={status}>
                        <span aria-hidden="true" className={styles.mark}>
                          {STAGE_MARK[status]}
                        </span>{" "}
                        <span className={status === "needs_person" ? undefined : "visually-hidden"}>
                          {t.reels.stageStatus[status]}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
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
