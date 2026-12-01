import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { REELS_STAGES } from "@/demo/generate";
import { getLocale, getMessages } from "@/i18n/messages";
import { requireUser } from "@/lib/auth/session";
import { linkExpiry, longSlotLabel } from "@/lib/format";
import { signMedia } from "@/lib/instagram/media-token";
import { getVoiceKey } from "@/lib/elevenlabs/settings";
import { cuesFor, getMedia, type MediaKind } from "@/lib/reels/pipeline";
import { getAccount, getPostDetail, getReelsStages } from "@/lib/queries";

import Loading from "../../loading";
import styles from "./studio.module.css";
import { AudioUpload, CueEditor, GenerateNarration, RenderAgain } from "./studio-forms";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PREVIEW_LINK_MS = 2 * 60 * 60 * 1000;

const EXTENSION: Record<MediaKind, string> = {
  narration: "m4a",
  music: "m4a",
  silent_video: "mp4",
  final_video: "mp4",
};

/** A signed link for players in this page. */
function link(media: { id: string; kind: MediaKind } | null, expiresAt: number) {
  return media ? `/media/video/${signMedia({ versionId: media.id, slide: 0, expiresAt })}.${EXTENSION[media.kind]}` : null;
}

async function ReelStudioContent({ params }: { params: Promise<{ handle: string; postId: string }> }) {
  await requireUser();
  const { handle, postId } = await params;
  if (!UUID.test(postId)) notFound();
  const account = await getAccount(handle);
  if (!account) notFound();
  const detail = await getPostDetail(account.id, postId);
  if (!detail || detail.format !== "reels") notFound();

  const t = getMessages();
  const s = t.reelsStudio;
  const locale = getLocale();
  const version = detail.versions[0];
  const [stages, silent, narration, music, finalVideo, cues, voiceKey] = await Promise.all([
    getReelsStages(postId),
    getMedia(postId, "silent_video"),
    getMedia(postId, "narration"),
    getMedia(postId, "music"),
    getMedia(postId, "final_video"),
    cuesFor(postId),
    getVoiceKey(),
  ]);
  const canNarrate = Boolean(voiceKey && account.voiceId);
  const voiceError = stages.audio?.error?.startsWith("voice_") ? stages.audio.error.slice(6) : null;
  const expiresAt = linkExpiry(PREVIEW_LINK_MS);
  const live = !account.isDemo && detail.status === "approved";
  const current = REELS_STAGES.findIndex((stage) => stages[stage]?.status !== "done");

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href={`/accounts/${handle}/reels`}>‹ {t.reels.title}</Link>
        <p>{longSlotLabel(detail.scheduledAt)}</p>
        <h1>{version?.hook ?? t.status.generating}</h1>
      </header>

      <ol className={styles.steps}>
        {REELS_STAGES.map((stage, i) => (
          <li key={stage} data-status={stages[stage]?.status ?? "pending"} aria-current={i === current ? "step" : undefined}>
            <span className={styles.stepName}>{t.reels.stages[stage]}</span>
            <span className={styles.muted}>{t.reels.stageStatus[stages[stage]?.status ?? "pending"]}</span>
          </li>
        ))}
      </ol>

      {account.isDemo && <p className={styles.note}>{s.demo}</p>}
      {live && canNarrate && <p className={styles.note}>{t.reelsStatus.automatic}</p>}
      {!account.isDemo && detail.status !== "approved" && detail.status !== "published" && (
        <p className={styles.note}>{s.waitingApproval}</p>
      )}

      <section className={styles.section}>
        <h2>{s.script}</h2>
        <ol className={styles.script}>
          {(version?.script ?? []).map((line, i) => (
            <li key={i}>
              <span className={styles.timecode}>{line.at}</span> {line.line}
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.section}>
        <h2>{s.silentVideo}</h2>
        <p className={styles.muted}>{s.silentLead}</p>
        {silent ? (
          <video controls preload="metadata" src={link(silent, expiresAt)!} className={styles.video} />
        ) : stages.silent_video?.status === "working" ? (
          <p>{s.rendering}</p>
        ) : (
          <p className={styles.muted}>{s.notYet}</p>
        )}
        {stages.silent_video?.error && <p className={styles.problem}>{s.renderFailed}</p>}
        {live && (stages.silent_video?.error || !silent) && stages.silent_video?.status !== "working" && (
          <RenderAgain locale={locale} handle={handle} postId={postId} first={!silent} />
        )}
      </section>

      <section className={styles.section}>
        <h2>{s.audio}</h2>
        {narration && <p className={styles.muted}>{s.narration}: {s.current(narration.durationMs / 1000)}</p>}
        {music && <p className={styles.muted}>{s.music}: {s.current(music.durationMs / 1000)}</p>}
        {live &&
          (canNarrate ? (
            <>
              <p className={styles.muted}>{s.narrationWith(account.voiceName ?? "")}</p>
              <GenerateNarration
                locale={locale}
                handle={handle}
                postId={postId}
                working={stages.audio?.status === "working"}
              />
            </>
          ) : (
            <p className={styles.muted}>
              {s.voiceSetup}{" "}
              <Link href={`/accounts/${handle}/integrations#elevenlabs`}>{s.openIntegrations}</Link>
            </p>
          ))}
        {voiceError && <p className={styles.problem}>{t.voice.errors[voiceError] ?? t.voice.errors.unexpected}</p>}
        {live && <p className={styles.muted}>{s.orUpload}</p>}
        {live && (
          <div className={styles.uploads}>
            <AudioUpload locale={locale} handle={handle} postId={postId} kind="narration" label={s.narration} hint={s.narrationHint} />
            <AudioUpload locale={locale} handle={handle} postId={postId} kind="music" label={s.music} hint={s.musicHint} />
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2>{s.captions}</h2>
        {narration ? (
          <>
            <p className={styles.muted}>{s.captionsLead}</p>
            {live ? (
              <CueEditor
                key={`${narration.id}-${cues.length}`}
                locale={locale}
                handle={handle}
                postId={postId}
                initial={cues}
                audioSrc={link(narration, expiresAt)}
              />
            ) : null}
          </>
        ) : (
          <p className={styles.muted}>{s.needsNarration}</p>
        )}
      </section>

      <section className={styles.section}>
        <h2>{s.finalVideo}</h2>
        <p className={styles.muted}>{s.finalLead}</p>
        {stages.final_video?.status === "working" ? (
          <p>{s.rendering}</p>
        ) : finalVideo ? (
          <video controls preload="metadata" src={link(finalVideo, expiresAt)!} className={styles.video} />
        ) : (
          <p className={styles.muted}>{s.notYet}</p>
        )}
        {stages.final_video?.error && <p className={styles.problem}>{s.renderFailed}</p>}
      </section>
    </main>
  );
}

export default function ReelStudioPage({ params }: { params: Promise<{ handle: string; postId: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <ReelStudioContent params={params} />
    </Suspense>
  );
}
