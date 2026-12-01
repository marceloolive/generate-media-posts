import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FORMAT_GLYPH, StatusLabel, StatusStrip } from "@/components/marks";
import { PostCover, SlideCard, paletteOf } from "@/components/post-cover";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RetryButton } from "@/components/generation-buttons";
import { getLocale, getMessages } from "@/i18n/messages";
import { canDecide, requireUser } from "@/lib/auth/session";
import { regenerateDueDemoPosts } from "@/lib/demo-regeneration";
import { longSlotLabel, timeLabel } from "@/lib/format";
import { getAccount, getPostDetail, getReelsStages } from "@/lib/queries";
import { REELS_STAGES } from "@/demo/generate";

import Loading from "../../loading";
import { editPost } from "./actions";

/** One history event: a status strip beside its text; undone events fade. */
const EVENT =
  "grid grid-cols-[1.25rem_1fr] items-baseline gap-x-2 py-1.5 [&>p]:col-start-2 [&>p]:m-0 [&>span]:self-center data-undone:text-muted-foreground data-undone:[&>span]:opacity-40";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function PostPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string; postId: string }>;
  searchParams: Promise<{ v?: string; edit?: string }>;
}) {
  const user = await requireUser();
  const [{ handle, postId }, { v, edit }] = await Promise.all([params, searchParams]);
  if (!UUID.test(postId)) notFound();
  const account = await getAccount(handle);
  if (!account) notFound();
  await regenerateDueDemoPosts(account);
  const detail = await getPostDetail(account.id, postId);
  if (!detail) notFound();

  const t = getMessages();
  const latest = detail.versions[0];
  const shown = detail.versions.find((x) => String(x.version) === v) ?? latest;
  const before = shown && detail.versions.find((x) => x.version === shown.version - 1);

  // For a Reels: the first stage that is not done yet, if any.
  const stages = detail.format === "reels" ? await getReelsStages(detail.id) : {};
  const pendingStage = REELS_STAGES.find((stage) => stages[stage]?.status !== "done");
  const studioHref = `/accounts/${handle}/reels/${detail.id}`;

  return (
    <main className="min-w-0 flex-1">
      <header className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b px-5 py-4 [&>p]:m-0 [&>p]:text-muted-foreground [&>p:first-of-type]:font-medium [&>p:first-of-type]:text-foreground">
        <Link className="font-medium no-underline" href={`/accounts/${handle}/queue`}>‹ {t.queue.back}</Link>
        <p>{longSlotLabel(detail.scheduledAt)}</p>
        <p>
          <span aria-hidden="true">{FORMAT_GLYPH[detail.format]}</span> {t.format[detail.format]}
        </p>
        {detail.lineName && <p>{detail.lineName}</p>}
        <p>
          <StatusLabel status={detail.status} />
          {latest && `, ${t.queue.version(latest.version)}`}
        </p>
      </header>

      <div className="grid gap-8 px-5 py-6 min-[901px]:grid-cols-[minmax(16rem,26rem)_minmax(0,1fr)]">
        <section className="grid content-start justify-items-center gap-1.5" aria-label={t.queue.preview}>
          <PostCover palette={paletteOf(account)} hook={shown?.hook ?? null} format={detail.format} />
          <StatusStrip status={shown === latest ? detail.status : "rejected"} />
          {detail.status === "waiting" && shown === latest && (
            <Button asChild className="mt-4 justify-self-stretch">
              <Link href={`/accounts/${handle}/queue?post=${detail.id}`}>
                {t.queue.approve} / {t.queue.reject}
              </Link>
            </Button>
          )}
        </section>

        <section className="max-w-2xl [&_details]:mb-3 [&_summary]:cursor-pointer [&_summary]:font-medium">
          {detail.status === "published" && (
            <p className="mb-4 font-medium">
              {t.publishing.published}{" "}
              {detail.permalink && (
                <a href={detail.permalink} target="_blank" rel="noreferrer">
                  {t.publishing.open}
                </a>
              )}
            </p>
          )}
          {detail.status === "approved" && detail.publishError && (
            <div className="mb-5 rounded-md border-l-[3px] border-mulberry bg-card p-4 [&>p]:mb-2 [&>p]:mt-0" role="alert">
              <p>
                <strong>{t.publishing.failedTitle}</strong>{" "}
                {t.publishing.errors[detail.publishError] ?? t.publishing.errors.unexpected}
              </p>
              {canDecide(user) && !account.isDemo && (
                <RetryButton locale={getLocale()} handle={handle} postId={detail.id} kind="publish" />
              )}
            </div>
          )}
          {detail.status === "approved" && !detail.publishError && !account.isDemo && (
            <p className="text-muted-foreground">
              {detail.format !== "reels"
                ? t.publishing.willPublish
                : pendingStage
                  ? t.reelsStatus.inProduction(
                      t.reels.stages[pendingStage],
                      t.reels.stageStatus[stages[pendingStage]?.status ?? "pending"],
                    )
                  : t.reelsStatus.ready}{" "}
              {detail.format === "reels" && <Link href={studioHref}>{t.reelsStatus.openStudio}</Link>}
            </p>
          )}
          {detail.format === "reels" && detail.status !== "approved" && detail.status !== "published" && !account.isDemo && (
            <p className="text-muted-foreground">{t.reelsStatus.onApproval}</p>
          )}
          {detail.generationError && (
            <div className="mb-5 rounded-md border-l-[3px] border-mulberry bg-card p-4 [&>p]:mb-2 [&>p]:mt-0" role="alert">
              <p>
                <strong>{t.generation.failedTitle}</strong>{" "}
                {t.generation.errors[detail.generationError as keyof typeof t.generation.errors] ??
                  t.generation.errors.unexpected}
              </p>
              {canDecide(user) && !account.isDemo && (
                <RetryButton locale={getLocale()} handle={handle} postId={detail.id} />
              )}
            </div>
          )}
          {shown ? (
            <>
              <h1 className="mb-2 max-w-[24ch] text-[1.625rem] leading-tight font-medium">{shown.hook}</h1>
              {before && before.hook !== shown.hook && (
                <p className="mb-5 text-muted-foreground">
                  {t.post.previousHook(before.version)} “{before.hook}”
                </p>
              )}

              {shown.slides && shown.slides.length > 1 && (
                <details open>
                  <summary>{t.generation.slides}</summary>
                  <ol className="my-2 grid max-w-2xl list-none grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2.5 p-0">
                    {shown.slides.slice(1).map((slide, i, rest) => (
                      <li key={i}>
                        <SlideCard
                          palette={paletteOf(account)}
                          index={i + 2}
                          total={rest.length + 1}
                          title={slide.title}
                          body={slide.body}
                        />
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              {shown.script && shown.script.length > 0 && (
                <details open>
                  <summary>{t.generation.script}</summary>
                  <ol className="my-2 max-w-[70ch] pl-5 [&>li]:mb-2">
                    {shown.script.map((line, i) => (
                      <li key={i}>
                        <span className="text-muted-foreground tabular-nums">{line.at}</span> {line.line}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              <details open>
                <summary>{t.queue.caption}</summary>
                <p className="max-w-[70ch] whitespace-pre-line">{shown.caption}</p>
              </details>
              <details>
                <summary>{t.post.hashtags}</summary>
                <p className="max-w-[70ch] whitespace-pre-line">{shown.hashtags || t.post.noHashtags}</p>
              </details>
              <details>
                <summary>{t.post.altText}</summary>
                <p className="max-w-[70ch] whitespace-pre-line">{shown.altText}</p>
              </details>
              {detail.status === "waiting" && shown === latest && (
                <details className="mt-4" id="edit" open={edit === "1"}>
                  <summary>{t.edit.open}</summary>
                  <p className="text-muted-foreground">{t.edit.lead}</p>
                  <ActionForm action={editPost} submitLabel={t.edit.save} className="mt-2 max-w-2xl gap-4">
                    <input type="hidden" name="handle" value={handle} />
                    <input type="hidden" name="postId" value={detail.id} />
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-hook">{t.edit.hook}</Label>
                      <Input id="edit-hook" name="hook" defaultValue={latest.hook} maxLength={200} required />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-caption">{t.edit.caption}</Label>
                      <Textarea id="edit-caption" name="caption" defaultValue={latest.caption} rows={8} maxLength={2200} required />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-hashtags">{t.edit.hashtags}</Label>
                      <Input id="edit-hashtags" name="hashtags" defaultValue={latest.hashtags} maxLength={600} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-alt">{t.edit.altText}</Label>
                      <Textarea id="edit-alt" name="altText" defaultValue={latest.altText} rows={2} maxLength={1000} />
                    </div>
                  </ActionForm>
                </details>
              )}
            </>
          ) : (
            <p>{t.post.generatingNote}</p>
          )}

          <h2 className="mt-7 mb-2 text-xl font-medium">{t.post.history}</h2>
          <ol className="m-0 list-none p-0">
            {detail.versions.map((version) => (
              <li
                key={version.id}
                aria-current={version === shown ? "true" : undefined}
                className="border-l-2 border-border py-1 pl-3 aria-[current=true]:border-primary"
              >
                {version.reviews.map((review) => (
                  <div
                    key={review.createdAt.toISOString()}
                    className={EVENT}
                    data-undone={review.undoneAt ? "true" : undefined}
                  >
                    <StatusStrip status={review.decision === "approved" ? "approved" : "rejected"} />
                    <p>
                      <Link href={`?v=${version.version}`} replace scroll={false}>
                        v{version.version}
                      </Link>{" "}
                      {t.status[review.decision]}, {review.authorName}, {timeLabel(review.createdAt)}
                      {review.undoneAt && ` (${t.post.undoneNote})`}
                    </p>
                    {(review.reason || review.note) && (
                      <p className="max-w-[70ch]">
                        {review.reason && <strong>{review.reason}. </strong>}
                        {review.note}
                      </p>
                    )}
                  </div>
                ))}
                <div className={EVENT}>
                  <StatusStrip status="generating" />
                  <p>
                    <Link
                      href={`?v=${version.version}`}
                      replace
                      scroll={false}
                      aria-label={t.post.showVersion(version.version)}
                    >
                      v{version.version}
                    </Link>{" "}
                    {version.editedBy ? t.edit.editedBy(version.editedBy) : t.post.generated},{" "}
                    {timeLabel(version.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}

export default function PostPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string; postId: string }>;
  searchParams: Promise<{ v?: string; edit?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <PostPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
