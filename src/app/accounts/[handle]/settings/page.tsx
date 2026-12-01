import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { getLocale, getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { POST_LANGUAGES } from "@/lib/languages";
import {
  countPostsByAccount,
  getAccount,
  listAccounts,
  listContentLines,
  listMembers,
  listRejectionReasons,
} from "@/lib/queries";

import Loading from "../loading";
import {
  addContentLine,
  createAccount,
  addRejectionReason,
  removeContentLine,
  removeRejectionReason,
  saveProfile,
} from "./account-actions";
import { AddMemberForm, RoleForm } from "./member-forms";

const FIELD = "grid max-w-xl gap-1.5 font-medium";
const MUTED = "text-muted-foreground";
const ROW = "flex items-center justify-between gap-4 border-b py-3";
const LINK = "font-medium underline underline-offset-4";

const TABS = ["profile", "content", "brand", "accounts", "members"] as const;
type Tab = (typeof TABS)[number];

async function SettingsPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireUser();
  const [{ handle }, { tab: tabParam }] = await Promise.all([
    params,
    searchParams,
  ]);
  const t = getMessages();
  const locale = getLocale();
  const isAdmin = user.role === "admin";
  const account = await getAccount(handle);
  if (!account) notFound();

  const [accounts, counts, members, lines, reasons] = await Promise.all([
    listAccounts(),
    countPostsByAccount(),
    listMembers(),
    listContentLines(account.id),
    listRejectionReasons(account.id),
  ]);

  // With only sample accounts, creating the first real one is the next step.
  const requested = TABS.find((id) => id === tabParam);
  const tab: Tab =
    requested ?? (accounts.every((a) => a.isDemo) ? "accounts" : "profile");

  return (
    <main className="max-w-3xl flex-1 px-5 py-5">
      <h1 className="mb-4 text-xl font-medium">
        {t.accounts.title}: @{account.handle}
      </h1>
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b" aria-label={t.accounts.tabsLabel}>
        {TABS.map((id) => (
          <Link
            key={id}
            href={`/accounts/${account.handle}/settings?tab=${id}`}
            className="-mb-px border-b-2 border-transparent px-4 py-2.5 font-medium whitespace-nowrap text-muted-foreground no-underline hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
            aria-current={id === tab ? "page" : undefined}
          >
            {t.accounts.tabs[id]}
          </Link>
        ))}
      </nav>

      {tab === "profile" && (
        <>
          <h2 className="mb-2 text-xl font-medium">
            {t.profile.title}: @{account.handle}
          </h2>
          <p className={MUTED}>
            {account.isDemo ? t.profile.demoNote : t.profile.lead}
          </p>
          {isAdmin ? (
            <ActionForm
              action={saveProfile}
              submitLabel={t.profile.save}
              className="grid max-w-xl gap-4"
            >
              <input type="hidden" name="handle" value={account.handle} />
              <label className={FIELD}>
                <span>{t.newAccount.name}</span>
                <Input
                  name="displayName"
                  defaultValue={account.displayName}
                  maxLength={80}
                />
              </label>
              <label className={FIELD}>
                <span>{t.profile.niche}</span>
                <Textarea
                  name="niche"
                  rows={2}
                  maxLength={500}
                  defaultValue={account.niche}
                  placeholder={t.profile.nichePlaceholder}
                />
              </label>
              <label className={FIELD}>
                <span>{t.profile.audience}</span>
                <Textarea
                  name="audience"
                  rows={2}
                  maxLength={500}
                  defaultValue={account.audience}
                  placeholder={t.profile.audiencePlaceholder}
                />
              </label>
              <label className={FIELD}>
                <span>{t.profile.tone}</span>
                <Input
                  name="tone"
                  maxLength={500}
                  defaultValue={account.tone}
                  placeholder={t.profile.tonePlaceholder}
                />
              </label>
              <label className={FIELD}>
                <span>{t.profile.language}</span>
                <NativeSelect name="language" defaultValue={account.language}>
                  {Object.entries(POST_LANGUAGES).map(([tag, name]) => (
                    <option key={tag} value={tag}>
                      {name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </ActionForm>
          ) : (
            <dl className="[&_dd]:mb-3 [&_dd]:ml-0 [&_dt]:font-medium">
              <dt>{t.profile.niche}</dt>
              <dd>{account.niche || "–"}</dd>
              <dt>{t.profile.audience}</dt>
              <dd>{account.audience || "–"}</dd>
              <dt>{t.profile.tone}</dt>
              <dd>{account.tone || "–"}</dd>
            </dl>
          )}

          <p className={MUTED}>
            {t.accounts.integrationsNote}{" "}
            <Link className={LINK} href={`/accounts/${account.handle}/integrations`}>
              {t.nav.integrations}
            </Link>
          </p>
        </>
      )}

      {tab === "content" && (
        <>
          <h3 className="mt-8 mb-1 text-base font-medium">{t.profile.lines}</h3>
          <p className={MUTED}>{t.profile.linesLead}</p>
          <ul className="mt-2 mb-4 max-w-2xl list-none p-0">
            {lines.map((line) => (
              <li key={line.id} className={ROW}>
                <span>
                  <strong>{line.name}</strong>
                  {line.description && (
                    <span className={MUTED}>: {line.description}</span>
                  )}
                </span>
                {isAdmin && (
                  <ActionForm
                    action={removeContentLine}
                    submitLabel={t.profile.removeLine}
                    variant="secondary"
                    className="flex"
                  >
                    <input type="hidden" name="handle" value={account.handle} />
                    <input type="hidden" name="lineId" value={line.id} />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
          {isAdmin && (
            <ActionForm
              action={addContentLine}
              submitLabel={t.profile.addLine}
              className="max-w-2xl gap-4 sm:grid-cols-[minmax(10rem,14rem)_minmax(12rem,1fr)] sm:items-end"
            >
              <input type="hidden" name="handle" value={account.handle} />
              <label className={FIELD}>
                <span>{t.profile.lineName}</span>
                <Input name="name" required maxLength={60} />
              </label>
              <label className={FIELD}>
                <span>{t.profile.lineDescription}</span>
                <Input name="description" maxLength={500} />
              </label>
            </ActionForm>
          )}

          <h3 className="mt-8 mb-1 text-base font-medium">{t.reasons.title}</h3>
          <p className={MUTED}>{t.reasons.lead}</p>
          <ul className="mt-2 mb-4 max-w-2xl list-none p-0">
            {reasons.map((reason) => (
              <li key={reason.id} className={ROW}>
                <span>{reason.label}</span>
                {isAdmin && (
                  <ActionForm
                    action={removeRejectionReason}
                    submitLabel={t.reasons.remove}
                    variant="secondary"
                    className="flex"
                  >
                    <input type="hidden" name="handle" value={account.handle} />
                    <input type="hidden" name="reasonId" value={reason.id} />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
          {isAdmin && (
            <ActionForm
              action={addRejectionReason}
              submitLabel={t.reasons.add}
              className="max-w-2xl gap-4 sm:grid-cols-[minmax(10rem,14rem)_minmax(12rem,1fr)] sm:items-end"
            >
              <input type="hidden" name="handle" value={account.handle} />
              <label className={FIELD}>
                <span>{t.reasons.label}</span>
                <Input name="label" required maxLength={40} />
              </label>
            </ActionForm>
          )}
        </>
      )}

      {tab === "brand" && (
        <>
          <h2 className="mb-2 text-xl font-medium">{t.accounts.brandTitle}</h2>
          <p className={MUTED}>{t.accounts.brandLead}</p>
          {isAdmin ? (
            <ActionForm
              action={saveProfile}
              submitLabel={t.profile.save}
              className="grid max-w-xl gap-4"
            >
              <input type="hidden" name="handle" value={account.handle} />
              <label className={FIELD}>
                <span>{t.profile.postTimes}</span>
                <Input
                  name="postTimes"
                  defaultValue={account.postTimes.join(", ")}
                  maxLength={60}
                />
                <small className={`${MUTED} font-normal`}>
                  {t.profile.postTimesHint}
                </small>
              </label>
              <fieldset className="m-0 flex gap-5 border-0 p-0 [&_input]:h-9 [&_input]:w-10 [&_input]:rounded-md [&_input]:border [&_input]:bg-transparent [&_input]:p-0 [&_label]:flex [&_label]:items-center [&_label]:gap-2">
                <legend className="mb-1.5 font-medium">{t.profile.colors}</legend>
                <label>
                  <input
                    type="color"
                    name="colorBackground"
                    defaultValue={account.colorBackground}
                  />
                  {t.profile.background}
                </label>
                <label>
                  <input
                    type="color"
                    name="colorText"
                    defaultValue={account.colorText}
                  />
                  {t.profile.text}
                </label>
              </fieldset>
            </ActionForm>
          ) : (
            <dl className="[&_dd]:mb-3 [&_dd]:ml-0 [&_dt]:font-medium">
              <dt>{t.profile.postTimes}</dt>
              <dd>{account.postTimes.join(", ")}</dd>
            </dl>
          )}
        </>
      )}

      {tab === "accounts" && (
        <>
          <ul className="mb-5 list-none p-0">
            {accounts.map((a) => (
              <li key={a.id} className="grid gap-x-4 gap-y-1 border-b py-3 sm:grid-cols-[minmax(10rem,14rem)_minmax(8rem,12rem)_1fr]">
                <Link
                  className="font-medium underline-offset-4 aria-[current=true]:underline aria-[current=true]:decoration-2"
                  href={`/accounts/${a.handle}/settings`}
                  aria-current={a.id === account.id ? "true" : undefined}
                >
                  @{a.handle}
                </Link>
                <span>{a.displayName}</span>
                <span className={MUTED}>
                  {a.isDemo ? `${t.demo.sampleAccount}, ` : ""}
                  {t.accounts.posts(counts.get(a.id) ?? 0)}
                </span>
              </li>
            ))}
          </ul>

          {isAdmin && (
            <section className="mt-6 mb-4 rounded-lg border bg-card p-5" id="nova-conta">
              <h3 className="m-0 mb-1 text-base font-medium">{t.newAccount.title}</h3>
              <p className={MUTED}>{t.newAccount.lead}</p>
              <ActionForm
                action={createAccount}
                submitLabel={t.newAccount.create}
              >
                <label className={FIELD}>
                  <span>{t.newAccount.handle}</span>
                  <Input
                    name="newHandle"
                    required
                    maxLength={31}
                    autoComplete="off"
                  />
                  <small className={`${MUTED} font-normal`}>
                    {t.newAccount.handleHint}
                  </small>
                </label>
                <label className={FIELD}>
                  <span>{t.newAccount.name}</span>
                  <Input name="displayName" maxLength={80} autoComplete="off" />
                </label>
              </ActionForm>
            </section>
          )}
        </>
      )}

      {tab === "members" && (
        <>
          <h2 className="mb-2 text-xl font-medium">{t.members.title}</h2>
          <ul className="mb-6 list-none p-0">
            {members.map((m) => (
              <li key={m.id} className="grid items-center gap-x-4 gap-y-1 border-b py-3 sm:grid-cols-[minmax(10rem,14rem)_minmax(10rem,1fr)_auto]">
                <span>
                  <strong>{m.name}</strong>
                  {m.id === user.id && (
                    <span className={MUTED}> ({t.members.you})</span>
                  )}
                </span>
                <span className={MUTED}>{m.email}</span>
                {isAdmin ? (
                  <RoleForm
                    locale={locale}
                    userId={m.id}
                    role={m.role}
                    label={m.name}
                  />
                ) : (
                  <span>{t.members.roles[m.role]}</span>
                )}
              </li>
            ))}
          </ul>

          {isAdmin ? (
            <AddMemberForm locale={locale} minPassword={MIN_PASSWORD_LENGTH} />
          ) : (
            <p className={MUTED}>{t.members.adminOnly}</p>
          )}
        </>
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
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
