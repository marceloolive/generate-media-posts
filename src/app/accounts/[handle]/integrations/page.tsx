import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/action-form";
import { getMessages } from "@/i18n/messages";
import { AI_MODELS, getAiSettings } from "@/lib/ai/settings";
import { requireUser } from "@/lib/auth/session";
import { hasEncryptionKey } from "@/lib/crypto";
import { VOICE_MODELS, createVoiceClient, type Voice } from "@/lib/elevenlabs/client";
import { getVoiceKey, getVoiceSettings } from "@/lib/elevenlabs/settings";
import { daysUntil } from "@/lib/format";
import { getConnectionSummary } from "@/lib/instagram/connection";
import {
  CALLBACK_PATH,
  DATA_DELETION_PATH,
  DEAUTHORIZE_PATH,
  appUrl,
  getMetaAppSummary,
} from "@/lib/instagram/settings";
import { getAccount, listAccounts } from "@/lib/queries";

import Loading from "../loading";
import {
  disconnectInstagram,
  removeAiKey,
  removeElevenLabsKey,
  saveAccountVoice,
  saveAiSettings,
  saveElevenLabs,
  saveMetaAppSettings,
} from "./actions";
import styles from "./integrations.module.css";

type State = "connected" | "off" | "attention";

function Card({
  id,
  title,
  lead,
  state,
  children,
}: {
  id: string;
  title: string;
  lead: string;
  state: State;
  children: React.ReactNode;
}) {
  const t = getMessages().integrations;
  return (
    <section className={styles.card} id={id} aria-labelledby={`${id}-title`}>
      <header className={styles.cardHeader}>
        <h2 id={`${id}-title`}>{title}</h2>
        <span className={styles.state} data-state={state}>
          <span className={styles.marker} aria-hidden="true" />
          {t.state[state]}
        </span>
      </header>
      <p className={styles.muted}>{lead}</p>
      {children}
    </section>
  );
}

/** Voices and usage, when the key works; loads after the rest of the page. */
async function loadVoices(apiKey: string | null) {
  if (!apiKey) return { voices: null as Voice[] | null, usage: null };
  const client = createVoiceClient(apiKey);
  const [voices, usage] = await Promise.all([
    client.voices().catch(() => null),
    client.subscription().catch(() => null),
  ]);
  return { voices, usage };
}

async function IntegrationsContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ instagram?: string }>;
}) {
  const user = await requireUser();
  const [{ handle }, { instagram: instagramStatus }] = await Promise.all([params, searchParams]);
  const account = await getAccount(handle);
  if (!account) notFound();

  const t = getMessages();
  const isAdmin = user.role === "admin";
  const canEncrypt = hasEncryptionKey();
  const base = appUrl();

  const [ai, metaApp, accounts, voice, voiceKey] = await Promise.all([
    getAiSettings(),
    getMetaAppSummary(),
    listAccounts(),
    getVoiceSettings(),
    getVoiceKey(),
  ]);
  const realAccounts = accounts.filter((a) => !a.isDemo);
  const connections = await Promise.all(realAccounts.map((a) => getConnectionSummary(a.id)));
  const { voices, usage } = await loadVoices(voiceKey);

  const instagramReady = Boolean(base && metaApp.appId && metaApp.hasSecret);
  const anyExpiring = connections.some((c) => c && daysUntil(c.tokenExpiresAt) < 10);
  const instagramState: State = !instagramReady
    ? "off"
    : anyExpiring
      ? "attention"
      : connections.some(Boolean)
        ? "connected"
        : "attention";
  const voiceState: State = voice.source === "none" ? "off" : voices ? "connected" : "attention";

  return (
    <main className={styles.page}>
      <h1>{t.integrations.title}</h1>
      <p className={styles.muted}>{t.integrations.lead}</p>
      {!canEncrypt && <p className={styles.problem}>{t.ai.noEncryptionKey}</p>}
      {!isAdmin && <p className={styles.muted}>{t.integrations.adminOnly}</p>}

      <Card id="claude" title="Claude (Anthropic)" lead={t.integrations.claude} state={ai.source === "none" ? "off" : "connected"}>
        <p>
          {ai.source === "settings" && ai.last4
            ? t.ai.keySaved(ai.last4)
            : ai.source === "environment" && ai.last4
              ? t.ai.keyFromEnv(ai.last4)
              : t.ai.noKey}
        </p>
        {isAdmin && canEncrypt && (
          <div className={styles.forms}>
            <ActionForm action={saveAiSettings} submitLabel={t.ai.save} className={styles.form}>
              <label className={styles.field}>
                <span>{t.ai.apiKey}</span>
                <input name="apiKey" type="password" autoComplete="off" spellCheck={false} />
                <small className={styles.muted}>{t.ai.apiKeyHint}</small>
              </label>
              <label className={styles.field}>
                <span>{t.ai.model}</span>
                <select name="model" defaultValue={ai.model}>
                  {AI_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {t.ai.models[m]}
                    </option>
                  ))}
                </select>
              </label>
            </ActionForm>
            {ai.source === "settings" && <ActionForm action={removeAiKey} submitLabel={t.ai.remove} variant="secondary" />}
          </div>
        )}
      </Card>

      <Card id="instagram" title="Instagram (Meta)" lead={t.integrations.instagram} state={instagramState}>
        {instagramStatus && t.instagram.status[instagramStatus] && (
          <p role="status" className={instagramStatus === "connected" ? styles.ok : styles.problem}>
            {t.instagram.status[instagramStatus]}
          </p>
        )}
        {!base && <p className={styles.problem}>{t.metaApp.noAppUrl}</p>}

        <h3>{t.integrations.accountsTitle}</h3>
        {realAccounts.length === 0 ? (
          <p className={styles.muted}>{t.integrations.noRealAccounts}</p>
        ) : (
          <ul className={styles.list}>
            {realAccounts.map((a, i) => {
              const c = connections[i];
              const days = c ? daysUntil(c.tokenExpiresAt) : 0;
              return (
                <li key={a.id}>
                  <span>
                    <strong>@{a.handle}</strong>
                    <span className={styles.muted}>
                      {" "}
                      {c
                        ? `${t.instagram.connected(c.username)} ${days < 10 ? t.instagram.expiresSoon(Math.max(days, 0)) : t.instagram.renewsIn(days)}`
                        : t.instagram.notConnected}
                    </span>
                  </span>
                  {isAdmin && (
                    <span className={styles.actions}>
                      {instagramReady && (!c || days < 10) && (
                        <a className={styles.buttonLink} href={`/accounts/${a.handle}/instagram/connect`}>
                          {t.instagram.connect}
                        </a>
                      )}
                      {c && (
                        <ActionForm action={disconnectInstagram} submitLabel={t.instagram.disconnect} variant="secondary" className={styles.inline}>
                          <input type="hidden" name="handle" value={a.handle} />
                        </ActionForm>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {isAdmin && (
          <>
            <h3>{t.metaApp.title}</h3>
            <p className={styles.muted}>{t.metaApp.lead}</p>
            <ActionForm action={saveMetaAppSettings} submitLabel={t.metaApp.save} className={styles.form}>
              <label className={styles.field}>
                <span>{t.metaApp.appId}</span>
                <input name="appId" inputMode="numeric" defaultValue={metaApp.appId ?? ""} autoComplete="off" />
              </label>
              <label className={styles.field}>
                <span>{t.metaApp.appSecret}</span>
                <input name="appSecret" type="password" autoComplete="off" spellCheck={false} />
                <small className={styles.muted}>
                  {metaApp.hasSecret ? `${t.metaApp.secretSaved} ` : ""}
                  {t.metaApp.appSecretHint}
                </small>
              </label>
            </ActionForm>
            {base && (
              <dl className={styles.urls}>
                <dt>{t.metaApp.callback}</dt>
                <dd>
                  <code>{`${base}${CALLBACK_PATH}`}</code>
                </dd>
                <dt>{t.metaApp.deauthorize}</dt>
                <dd>
                  <code>{`${base}${DEAUTHORIZE_PATH}`}</code>
                </dd>
                <dt>{t.metaApp.dataDeletion}</dt>
                <dd>
                  <code>{`${base}${DATA_DELETION_PATH}`}</code>
                </dd>
              </dl>
            )}
          </>
        )}
      </Card>

      <Card id="elevenlabs" title="ElevenLabs" lead={t.integrations.elevenlabs} state={voiceState}>
        <p>
          {voice.source === "settings" && voice.last4
            ? t.voice.keySaved(voice.last4)
            : voice.source === "environment" && voice.last4
              ? t.voice.keyFromEnv(voice.last4)
              : t.voice.noKey}
          {usage && <span className={styles.muted}> {t.voice.usage(usage.used, usage.limit)}</span>}
        </p>
        {isAdmin && canEncrypt && (
          <div className={styles.forms}>
            <ActionForm action={saveElevenLabs} submitLabel={t.voice.save} className={styles.form}>
              <label className={styles.field}>
                <span>{t.voice.apiKey}</span>
                <input name="apiKey" type="password" autoComplete="off" spellCheck={false} />
                <small className={styles.muted}>{t.voice.apiKeyHint}</small>
              </label>
              <label className={styles.field}>
                <span>{t.voice.model}</span>
                <select name="model" defaultValue={voice.model}>
                  {VOICE_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {t.voice.models[m]}
                    </option>
                  ))}
                </select>
              </label>
            </ActionForm>
            {voice.source === "settings" && (
              <ActionForm action={removeElevenLabsKey} submitLabel={t.voice.remove} variant="secondary" />
            )}
          </div>
        )}

        {voice.source !== "none" && (
          <>
            <h3>{t.voice.voicesTitle}</h3>
            <p className={styles.muted}>{t.voice.voicesLead}</p>
            {!voices ? (
              <p className={styles.problem}>{t.voice.voicesUnavailable}</p>
            ) : realAccounts.length === 0 ? (
              <p className={styles.muted}>{t.integrations.noRealAccounts}</p>
            ) : (
              <ul className={styles.list}>
                {realAccounts.map((a) => {
                  const chosen = voices.find((v) => v.voiceId === a.voiceId);
                  return (
                    <li key={a.id}>
                      <span>
                        <strong>@{a.handle}</strong>
                        {a.voiceName && <span className={styles.muted}> {a.voiceName}</span>}
                        {chosen?.previewUrl && (
                          <audio controls preload="none" src={chosen.previewUrl} className={styles.preview} aria-label={`${t.voice.preview}: ${chosen.name}`} />
                        )}
                      </span>
                      {isAdmin && (
                        <ActionForm action={saveAccountVoice} submitLabel={t.voice.saveVoice} variant="secondary" className={styles.inline}>
                          <input type="hidden" name="handle" value={a.handle} />
                          <select name="voiceId" defaultValue={a.voiceId ?? ""} aria-label={`${t.voice.chooseVoice}: @${a.handle}`}>
                            <option value="" disabled>
                              {t.voice.chooseVoice}
                            </option>
                            {voices.map((v) => (
                              <option key={v.voiceId} value={v.voiceId}>
                                {v.name}
                                {v.category ? ` (${v.category})` : ""}
                              </option>
                            ))}
                          </select>
                        </ActionForm>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </Card>

      <p className={styles.muted}>
        <Link href={`/accounts/${account.handle}/settings`}>{t.nav.accounts}</Link>
      </p>
    </main>
  );
}

export default function IntegrationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ instagram?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <IntegrationsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
