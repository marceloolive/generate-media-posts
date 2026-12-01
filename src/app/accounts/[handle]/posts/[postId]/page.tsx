import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FORMAT_GLYPH, StatusLabel, StatusStrip } from "@/components/marks";
import { PostCover, SlideCard, paletteOf } from "@/components/post-cover";
import { ActionForm } from "@/components/action-form";
import { RetryButton } from "@/components/generation-buttons";
import { getLocale, getMessages } from "@/i18n/messages";
import { canDecide, requireUser } from "@/lib/auth/session";
import { regenerateDueDemoPosts } from "@/lib/demo-regeneration";
import { longSlotLabel, timeLabel } from "@/lib/format";
import { getAccount, getPostDetail } from "@/lib/queries";

import Loading from "../../loading";
import { editPost } from "./actions";
import styles from "./post.module.css";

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

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href={`/accounts/${handle}/queue`}>‹ {t.queue.back}</Link>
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

      <div className={styles.body}>
        <section className={styles.preview} aria-label={t.queue.preview}>
          <PostCover palette={paletteOf(account)} hook={shown?.hook ?? null} format={detail.format} />
          <StatusStrip status={shown === latest ? detail.status : "rejected"} />
          {detail.status === "waiting" && shown === latest && (
            <Link className={styles.decide} href={`/accounts/${handle}/queue?post=${detail.id}`}>
              {t.queue.approve} / {t.queue.reject}
            </Link>
          )}
        </section>

        <section className={styles.content}>
          {detail.status === "published" && (
            <p className={styles.published}>
              {t.publishing.published}{" "}
              {detail.permalink && (
                <a href={detail.permalink} target="_blank" rel="noreferrer">
                  {t.publishing.open}
                </a>
              )}
            </p>
          )}
          {detail.status === "approved" && detail.publishError && (
            <div className={styles.failure} role="alert">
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
            <p className={styles.muted}>{t.publishing.willPublish}</p>
          )}
          {detail.generationError && (
            <div className={styles.failure} role="alert">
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
              <h1 className={styles.hook}>{shown.hook}</h1>
              {before && before.hook !== shown.hook && (
                <p className={styles.before}>
                  {t.post.previousHook(before.version)} “{before.hook}”
                </p>
              )}

              {shown.slides && shown.slides.length > 1 && (
                <details open>
                  <summary>{t.generation.slides}</summary>
                  <ol className={styles.slideGrid}>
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
                  <ol className={styles.script}>
                    {shown.script.map((line, i) => (
                      <li key={i}>
                        <span className={styles.timecode}>{line.at}</span> {line.line}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              <details open>
                <summary>{t.queue.caption}</summary>
                <p className={styles.text}>{shown.caption}</p>
              </details>
              <details>
                <summary>{t.post.hashtags}</summary>
                <p className={styles.text}>{shown.hashtags || t.post.noHashtags}</p>
              </details>
              <details>
                <summary>{t.post.altText}</summary>
                <p className={styles.text}>{shown.altText}</p>
              </details>
              {detail.status === "waiting" && shown === latest && (
                <details className={styles.editor} id="edit" open={edit === "1"}>
                  <summary>{t.edit.open}</summary>
                  <p className={styles.muted}>{t.edit.lead}</p>
                  <ActionForm action={editPost} submitLabel={t.edit.save} className={styles.editForm}>
                    <input type="hidden" name="handle" value={handle} />
                    <input type="hidden" name="postId" value={detail.id} />
                    <label>
                      <span>{t.edit.hook}</span>
                      <input name="hook" defaultValue={latest.hook} maxLength={200} required />
                    </label>
                    <label>
                      <span>{t.edit.caption}</span>
                      <textarea name="caption" defaultValue={latest.caption} rows={8} maxLength={2200} required />
                    </label>
                    <label>
                      <span>{t.edit.hashtags}</span>
                      <input name="hashtags" defaultValue={latest.hashtags} maxLength={600} />
                    </label>
                    <label>
                      <span>{t.edit.altText}</span>
                      <textarea name="altText" defaultValue={latest.altText} rows={2} maxLength={1000} />
                    </label>
                  </ActionForm>
                </details>
              )}
            </>
          ) : (
            <p>{t.post.generatingNote}</p>
          )}

          <h2 className={styles.historyTitle}>{t.post.history}</h2>
          <ol className={styles.history}>
            {detail.versions.map((version) => (
              <li key={version.id} aria-current={version === shown ? "true" : undefined}>
                {version.reviews.map((review) => (
                  <div
                    key={review.createdAt.toISOString()}
                    className={styles.event}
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
                      <p className={styles.note}>
                        {review.reason && <strong>{review.reason}. </strong>}
                        {review.note}
                      </p>
                    )}
                  </div>
                ))}
                <div className={styles.event}>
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
