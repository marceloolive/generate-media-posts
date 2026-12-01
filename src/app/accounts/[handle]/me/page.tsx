import { Suspense } from "react";

import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";

import Loading from "../loading";
import { changePassword } from "./actions";

async function MeContent() {
  const user = await requireUser();
  const t = getMessages();
  return (
    <main className="max-w-3xl flex-1 px-5 py-5">
      <h1 className="mb-4 text-xl font-medium">{t.me.title}</h1>
      <p>
        <strong>{user.name}</strong> <span className="text-muted-foreground">{user.email}, {t.members.roles[user.role]}</span>
      </p>

      <h2 className="mt-6 mb-2 text-xl font-medium">{t.me.changePassword}</h2>
      <ActionForm action={changePassword} submitLabel={t.me.save} className="grid max-w-xl gap-4">
        <label className="grid max-w-xl gap-1.5 font-medium">
          <span>{t.me.current}</span>
          <Input name="current" type="password" autoComplete="current-password" required />
        </label>
        <label className="grid max-w-xl gap-1.5 font-medium">
          <span>{t.me.next}</span>
          <Input name="next" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} />
          <small className="font-normal text-muted-foreground">{t.auth.passwordHint(MIN_PASSWORD_LENGTH)}</small>
        </label>
        <label className="grid max-w-xl gap-1.5 font-medium">
          <span>{t.me.confirm}</span>
          <Input name="confirm" type="password" autoComplete="new-password" required />
        </label>
      </ActionForm>
    </main>
  );
}

export default function MePage() {
  return (
    <Suspense fallback={<Loading />}>
      <MeContent />
    </Suspense>
  );
}
