import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/action-form";
import { IntegrationTile } from "@/components/integration-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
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

const MUTED = "text-muted-foreground";
const PROBLEM = "border-l-[3px] border-mulberry pl-2.5";
const FIELD = "grid gap-1.5 font-medium";
const FORM = "grid max-w-xl gap-4";
const LIST = "m-0 list-none p-0 [&>li]:flex [&>li]:flex-wrap [&>li]:items-center [&>li]:justify-between [&>li]:gap-x-4 [&>li]:gap-y-2 [&>li]:border-b [&>li]:py-3 [&>li>span:first-child]:flex [&>li>span:first-child]:flex-wrap [&>li>span:first-child]:items-center [&>li>span:first-child]:gap-x-2.5 [&>li>span:first-child]:gap-y-1.5";

type State = "connected" | "off" | "attention";

const ICONS: Record<string, React.ReactNode> = {
  claude: (
    <svg viewBox="0 0 24 24" fill="none" stroke="#d97757" strokeWidth="2.4" strokeLinecap="round">
      <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" fill="none" stroke="#c13584" strokeWidth="2">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="#c13584" stroke="none" />
    </svg>
  ),
  elevenlabs: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <rect x="8" y="4" width="3" height="16" rx="1.5" />
      <rect x="13.5" y="4" width="3" height="16" rx="1.5" />
    </svg>
  ),
};

function Card({
  id,
  title,
  lead,
  state,
  autoOpen,
  children,
}: {
  id: string;
  title: string;
  lead: string;
  state: State;
  autoOpen?: boolean;
  children: React.ReactNode;
}) {
  const t = getMessages();
  return (
    <IntegrationTile
      id={id}
      name={title}
      icon={ICONS[id]}
      state={state}
      stateLabel={t.integrations.state[state]}
      closeLabel={t.calendar.close}
      autoOpen={autoOpen}
    >
      <p className={MUTED}>{lead}</p>
      {children}
    </IntegrationTile>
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
    <main className="max-w-4xl min-w-0 flex-1 px-5 pt-5 pb-12">
      <h1 className="mb-1 text-xl font-medium">{t.integrations.title}</h1>
      <p className={MUTED}>{t.integrations.lead}</p>
      {!canEncrypt && <p className={PROBLEM}>{t.ai.noEncryptionKey}</p>}
      {!isAdmin && <p className={MUTED}>{t.integrations.adminOnly}</p>}

      <div className="my-6 grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-5">
      <Card id="claude" title="Claude (Anthropic)" lead={t.integrations.claude} state={ai.source === "none" ? "off" : "connected"}>
        <p>
          {ai.source === "settings" && ai.last4
            ? t.ai.keySaved(ai.last4)
            : ai.source === "environment" && ai.last4
              ? t.ai.keyFromEnv(ai.last4)
              : t.ai.noKey}
        </p>
        {isAdmin && canEncrypt && (
          <div className="grid gap-3">
            <ActionForm action={saveAiSettings} submitLabel={t.ai.save} className={FORM}>
              <label className={FIELD}>
                <span>{t.ai.apiKey}</span>
                <Input name="apiKey" type="password" autoComplete="off" spellCheck={false} />
                <small className={`${MUTED} font-normal`}>{t.ai.apiKeyHint}</small>
              </label>
              <label className={FIELD}>
                <span>{t.ai.model}</span>
                <NativeSelect name="model" defaultValue={ai.model}>
                  {AI_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {t.ai.models[m]}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </ActionForm>
            {ai.source === "settings" && <ActionForm action={removeAiKey} submitLabel={t.ai.remove} variant="secondary" />}
          </div>
        )}
      </Card>

      <Card id="instagram" title="Instagram (Meta)" lead={t.integrations.instagram} state={instagramState} autoOpen={Boolean(instagramStatus)}>
        {instagramStatus && t.instagram.status[instagramStatus] && (
          <p role="status" className={instagramStatus === "connected" ? "font-medium" : PROBLEM}>
            {t.instagram.status[instagramStatus]}
          </p>
        )}
        {!base && <p className={PROBLEM}>{t.metaApp.noAppUrl}</p>}

        <h3>{t.integrations.accountsTitle}</h3>
        {realAccounts.length === 0 ? (
          <p className={MUTED}>{t.integrations.noRealAccounts}</p>
        ) : (
          <ul className={LIST}>
            {realAccounts.map((a, i) => {
              const c = connections[i];
              const days = c ? daysUntil(c.tokenExpiresAt) : 0;
              return (
                <li key={a.id}>
                  <span>
                    <strong>@{a.handle}</strong>
                    <span className={MUTED}>
                      {" "}
                      {c
                        ? `${t.instagram.connected(c.username)} ${days < 10 ? t.instagram.expiresSoon(Math.max(days, 0)) : t.instagram.renewsIn(days)}`
                        : t.instagram.notConnected}
                    </span>
                  </span>
                  {isAdmin && (
                    <span className="flex flex-wrap items-center gap-2">
                      {instagramReady && (!c || days < 10) && (
                        <Button asChild>
                          <a href={`/accounts/${a.handle}/instagram/connect`}>{t.instagram.connect}</a>
                        </Button>
                      )}
                      {c && (
                        <ActionForm action={disconnectInstagram} submitLabel={t.instagram.disconnect} variant="secondary" className="flex flex-wrap items-center gap-2">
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
            <p className={MUTED}>{t.metaApp.lead}</p>
            <ActionForm action={saveMetaAppSettings} submitLabel={t.metaApp.save} className={FORM}>
              <label className={FIELD}>
                <span>{t.metaApp.appId}</span>
                <Input name="appId" inputMode="numeric" defaultValue={metaApp.appId ?? ""} autoComplete="off" />
              </label>
              <label className={FIELD}>
                <span>{t.metaApp.appSecret}</span>
                <Input name="appSecret" type="password" autoComplete="off" spellCheck={false} />
                <small className={`${MUTED} font-normal`}>
                  {metaApp.hasSecret ? `${t.metaApp.secretSaved} ` : ""}
                  {t.metaApp.appSecretHint}
                </small>
              </label>
            </ActionForm>
            {base && (
              <dl className="mt-4 [&_code]:rounded [&_code]:border [&_code]:bg-background [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-[inherit] [&_code]:break-all [&_code]:select-all [&_dd]:mt-1 [&_dd]:ml-0 [&_dt]:mt-2 [&_dt]:font-medium">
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
          {usage && <span className={MUTED}> {t.voice.usage(usage.used, usage.limit)}</span>}
        </p>
        {isAdmin && canEncrypt && (
          <div className="grid gap-3">
            <ActionForm action={saveElevenLabs} submitLabel={t.voice.save} className={FORM}>
              <label className={FIELD}>
                <span>{t.voice.apiKey}</span>
                <Input name="apiKey" type="password" autoComplete="off" spellCheck={false} />
                <small className={`${MUTED} font-normal`}>{t.voice.apiKeyHint}</small>
              </label>
              <label className={FIELD}>
                <span>{t.voice.model}</span>
                <NativeSelect name="model" defaultValue={voice.model}>
                  {VOICE_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {t.voice.models[m]}
                    </option>
                  ))}
                </NativeSelect>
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
            <p className={MUTED}>{t.voice.voicesLead}</p>
            {!voices ? (
              <p className={PROBLEM}>{t.voice.voicesUnavailable}</p>
            ) : realAccounts.length === 0 ? (
              <p className={MUTED}>{t.integrations.noRealAccounts}</p>
            ) : (
              <ul className={LIST}>
                {realAccounts.map((a) => {
                  const chosen = voices.find((v) => v.voiceId === a.voiceId);
                  return (
                    <li key={a.id}>
                      <span>
                        <strong>@{a.handle}</strong>
                        {a.voiceName && <span className={MUTED}> {a.voiceName}</span>}
                        {chosen?.previewUrl && (
                          <audio controls preload="none" src={chosen.previewUrl} className="h-8 max-w-56" aria-label={`${t.voice.preview}: ${chosen.name}`} />
                        )}
                      </span>
                      {isAdmin && (
                        <ActionForm action={saveAccountVoice} submitLabel={t.voice.saveVoice} variant="secondary" className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="handle" value={a.handle} />
                          <NativeSelect name="voiceId" className="w-auto" defaultValue={a.voiceId ?? ""} aria-label={`${t.voice.chooseVoice}: @${a.handle}`}>
                            <option value="" disabled>
                              {t.voice.chooseVoice}
                            </option>
                            {voices.map((v) => (
                              <option key={v.voiceId} value={v.voiceId}>
                                {v.name}
                                {v.category ? ` (${v.category})` : ""}
                              </option>
                            ))}
                          </NativeSelect>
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
      </div>

      <p className={MUTED}>
        <Link className="font-medium underline underline-offset-4" href={`/accounts/${account.handle}/settings`}>{t.nav.accounts}</Link>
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
