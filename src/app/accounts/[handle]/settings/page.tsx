import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/action-form";
import { getLocale, getMessages } from "@/i18n/messages";
import { AI_MODELS, getAiSettings } from "@/lib/ai/settings";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { hasEncryptionKey } from "@/lib/crypto";
import { getConnectionSummary } from "@/lib/instagram/connection";
import {
  CALLBACK_PATH,
  DATA_DELETION_PATH,
  DEAUTHORIZE_PATH,
  appUrl,
  getMetaAppSummary,
} from "@/lib/instagram/settings";
import { daysUntil } from "@/lib/format";
import { POST_LANGUAGES } from "@/lib/languages";
import {
  countPostsByAccount,
  getAccount,
  listAccounts,
  listContentLines,
  listMembers,
} from "@/lib/queries";

import Loading from "../loading";
import {
  addContentLine,
  createAccount,
  disconnectInstagram,
  removeAiKey,
  removeContentLine,
  saveAiSettings,
  saveMetaAppSettings,
  saveProfile,
} from "./account-actions";
import { AddMemberForm, RoleForm } from "./member-forms";
import styles from "./settings.module.css";

async function SettingsPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ instagram?: string }>;
}) {
  const user = await requireUser();
  const [{ handle }, { instagram: instagramStatus }] = await Promise.all([params, searchParams]);
  const t = getMessages();
  const locale = getLocale();
  const isAdmin = user.role === "admin";
  const account = await getAccount(handle);
  if (!account) notFound();

  const [accounts, counts, members, lines, ai, connection, metaApp] = await Promise.all([
    listAccounts(),
    countPostsByAccount(),
    listMembers(),
    listContentLines(account.id),
    getAiSettings(),
    getConnectionSummary(account.id),
    getMetaAppSummary(),
  ]);
  const base = appUrl();
  const instagramReady = Boolean(base && metaApp.appId && metaApp.hasSecret);
  const daysLeft = connection ? daysUntil(connection.tokenExpiresAt) : 0;

  return (
    <main className={styles.page}>
      <h1>{t.accounts.title}</h1>
      <ul className={styles.list}>
        {accounts.map((a) => (
          <li key={a.id}>
            <Link
              href={`/accounts/${a.handle}/settings`}
              aria-current={a.id === account.id ? "true" : undefined}
            >
              @{a.handle}
            </Link>
            <span>{a.displayName}</span>
            <span className={styles.muted}>
              {a.isDemo ? `${t.demo.sampleAccount}, ` : ""}
              {t.accounts.posts(counts.get(a.id) ?? 0)}
            </span>
          </li>
        ))}
      </ul>

      {isAdmin && (
        <details className={styles.panel}>
          <summary>{t.newAccount.title}</summary>
          <p className={styles.muted}>{t.newAccount.lead}</p>
          <ActionForm action={createAccount} submitLabel={t.newAccount.create}>
            <label className={styles.field}>
              <span>{t.newAccount.handle}</span>
              <input name="newHandle" required maxLength={31} autoComplete="off" />
              <small className={styles.muted}>{t.newAccount.handleHint}</small>
            </label>
            <label className={styles.field}>
              <span>{t.newAccount.name}</span>
              <input name="displayName" maxLength={80} autoComplete="off" />
            </label>
          </ActionForm>
        </details>
      )}

      <h2 className={styles.sectionTitle}>
        {t.profile.title}: @{account.handle}
      </h2>
      <p className={styles.muted}>{account.isDemo ? t.profile.demoNote : t.profile.lead}</p>
      {isAdmin ? (
        <ActionForm action={saveProfile} submitLabel={t.profile.save} className={styles.profile}>
          <input type="hidden" name="handle" value={account.handle} />
          <label className={styles.field}>
            <span>{t.newAccount.name}</span>
            <input name="displayName" defaultValue={account.displayName} maxLength={80} />
          </label>
          <label className={styles.field}>
            <span>{t.profile.niche}</span>
            <textarea name="niche" rows={2} maxLength={500} defaultValue={account.niche} placeholder={t.profile.nichePlaceholder} />
          </label>
          <label className={styles.field}>
            <span>{t.profile.audience}</span>
            <textarea name="audience" rows={2} maxLength={500} defaultValue={account.audience} placeholder={t.profile.audiencePlaceholder} />
          </label>
          <label className={styles.field}>
            <span>{t.profile.tone}</span>
            <input name="tone" maxLength={500} defaultValue={account.tone} placeholder={t.profile.tonePlaceholder} />
          </label>
          <label className={styles.field}>
            <span>{t.profile.language}</span>
            <select name="language" defaultValue={account.language}>
              {Object.entries(POST_LANGUAGES).map(([tag, name]) => (
                <option key={tag} value={tag}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className={styles.colors}>
            <legend>{t.profile.colors}</legend>
            <label>
              <input type="color" name="colorBackground" defaultValue={account.colorBackground} />
              {t.profile.background}
            </label>
            <label>
              <input type="color" name="colorText" defaultValue={account.colorText} />
              {t.profile.text}
            </label>
          </fieldset>
        </ActionForm>
      ) : (
        <dl className={styles.readOnly}>
          <dt>{t.profile.niche}</dt>
          <dd>{account.niche || "–"}</dd>
          <dt>{t.profile.audience}</dt>
          <dd>{account.audience || "–"}</dd>
          <dt>{t.profile.tone}</dt>
          <dd>{account.tone || "–"}</dd>
        </dl>
      )}

      <h3 className={styles.subTitle}>{t.instagram.title}</h3>
      {instagramStatus && t.instagram.status[instagramStatus] && (
        <p role="status" className={instagramStatus === "connected" ? styles.ok : styles.problem}>
          {t.instagram.status[instagramStatus]}
        </p>
      )}
      {account.isDemo ? (
        <p className={styles.muted}>{t.instagram.demo}</p>
      ) : connection ? (
        <div className={styles.connection}>
          <p>
            <span className={styles.marker} data-tone={daysLeft < 10 ? "attention" : "ok"} aria-hidden="true" />
            {t.instagram.connected(connection.username)}{" "}
            <span className={styles.muted}>
              {daysLeft < 10 ? t.instagram.expiresSoon(Math.max(daysLeft, 0)) : t.instagram.renewsIn(daysLeft)}
            </span>
          </p>
          {isAdmin && (
            <div className={styles.connectionActions}>
              {daysLeft < 10 && instagramReady && (
                <a className={styles.buttonLink} href={`/accounts/${account.handle}/instagram/connect`}>
                  {t.instagram.connect}
                </a>
              )}
              <ActionForm action={disconnectInstagram} submitLabel={t.instagram.disconnect} variant="secondary" className={styles.inlineForm}>
                <input type="hidden" name="handle" value={account.handle} />
              </ActionForm>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.connection}>
          <p className={styles.muted}>{t.instagram.notConnected}</p>
          {isAdmin &&
            (instagramReady ? (
              <a className={styles.buttonLink} href={`/accounts/${account.handle}/instagram/connect`}>
                {t.instagram.connect}
              </a>
            ) : (
              <p className={styles.muted}>{t.instagram.needsSetup}</p>
            ))}
        </div>
      )}

      <h3 className={styles.subTitle}>{t.profile.lines}</h3>
      <p className={styles.muted}>{t.profile.linesLead}</p>
      <ul className={styles.lines}>
        {lines.map((line) => (
          <li key={line.id}>
            <span>
              <strong>{line.name}</strong>
              {line.description && <span className={styles.muted}>: {line.description}</span>}
            </span>
            {isAdmin && (
              <ActionForm
                action={removeContentLine}
                submitLabel={t.profile.removeLine}
                variant="secondary"
                className={styles.inlineForm}
              >
                <input type="hidden" name="handle" value={account.handle} />
                <input type="hidden" name="lineId" value={line.id} />
              </ActionForm>
            )}
          </li>
        ))}
      </ul>
      {isAdmin && (
        <ActionForm action={addContentLine} submitLabel={t.profile.addLine} className={styles.lineForm}>
          <input type="hidden" name="handle" value={account.handle} />
          <label className={styles.field}>
            <span>{t.profile.lineName}</span>
            <input name="name" required maxLength={60} />
          </label>
          <label className={styles.field}>
            <span>{t.profile.lineDescription}</span>
            <input name="description" maxLength={500} />
          </label>
        </ActionForm>
      )}

      <h2 className={styles.sectionTitle}>{t.ai.title}</h2>
      <p className={styles.muted}>{t.ai.lead}</p>
      <p>
        {ai.source === "settings" && ai.last4
          ? t.ai.keySaved(ai.last4)
          : ai.source === "environment" && ai.last4
            ? t.ai.keyFromEnv(ai.last4)
            : t.ai.noKey}
      </p>
      {isAdmin &&
        (hasEncryptionKey() ? (
          <div className={styles.aiForms}>
            <ActionForm action={saveAiSettings} submitLabel={t.ai.save} className={styles.profile}>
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
            {ai.source === "settings" && (
              <ActionForm action={removeAiKey} submitLabel={t.ai.remove} variant="secondary" />
            )}
          </div>
        ) : (
          <p className={styles.problem}>{t.ai.noEncryptionKey}</p>
        ))}

      {isAdmin && (
        <>
          <h2 className={styles.sectionTitle}>{t.metaApp.title}</h2>
          <p className={styles.muted}>{t.metaApp.lead}</p>
          {!base && <p className={styles.problem}>{t.metaApp.noAppUrl}</p>}
          <ActionForm action={saveMetaAppSettings} submitLabel={t.metaApp.save} className={styles.profile}>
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

      <h2 className={styles.sectionTitle}>{t.members.title}</h2>
      <ul className={styles.members}>
        {members.map((m) => (
          <li key={m.id}>
            <span>
              <strong>{m.name}</strong>
              {m.id === user.id && <span className={styles.muted}> ({t.members.you})</span>}
            </span>
            <span className={styles.muted}>{m.email}</span>
            {isAdmin ? (
              <RoleForm locale={locale} userId={m.id} role={m.role} label={m.name} />
            ) : (
              <span>{t.members.roles[m.role]}</span>
            )}
          </li>
        ))}
      </ul>

      {isAdmin ? (
        <AddMemberForm locale={locale} minPassword={MIN_PASSWORD_LENGTH} />
      ) : (
        <p className={styles.muted}>{t.members.adminOnly}</p>
      )}
    </main>
  );
}

/** Data streams in behind the loading state, so navigation is never blocked. */
export default function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ instagram?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
