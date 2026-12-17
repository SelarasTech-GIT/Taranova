"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/lib/authClient";
import { adminApi, type Role, type User } from "@/lib/adminApi";
import { useAdminText } from "@/lib/adminText";
import { confirmAction, showError, showMessage, toast } from "@/lib/alerts";

const MIN = 6;
const field = "mt-1 min-h-11 w-full rounded-lg border border-[#6B7788] px-3 font-normal";

export function Account({ maxHours, role }: { maxHours?: number; role?: Role }) {
  const { t } = useAdminText();
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const pw = String(f.get("password") ?? ""), again = String(f.get("again") ?? "");
    if (pw.length < MIN) { void showMessage("warning", "Password too short", `Please use at least ${MIN} characters.`); return; }
    if (pw !== again) { void showMessage("warning", "Passwords don't match", "Please type the same new password in both fields."); return; }
    setSaving(true);
    try {
      await adminApi.changePassword(pw);
      form.reset();
      void showMessage("success", "Password changed", "Your new password is active. You stay signed in here; other devices have been signed out.");
    } catch (e) { void showError(e); }
    setSaving(false);
  }

  return (
    <div className="space-y-10">
    <div className="max-w-md space-y-10">
      <section>
        <h2 className="m-0 mb-1 font-serif text-2xl font-normal">{t.changePassword}</h2>
        <p className="m-0 mb-4 text-sm text-ink-2">{t.atLeast(MIN)}</p>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-white p-6">
          <label className="text-sm font-semibold">{t.newPassword}
            <input name="password" type="password" autoComplete="new-password" className={field} /></label>
          <label className="text-sm font-semibold">{t.repeatPassword}
            <input name="again" type="password" autoComplete="new-password" className={field} /></label>
          <button disabled={saving} className="min-h-11 self-start rounded-lg bg-navy px-6 font-semibold text-white disabled:opacity-60">
            {saving ? t.saving : t.changePassword}
          </button>
        </form>
      </section>
      <section>
        <h2 className="m-0 mb-1 font-serif text-2xl font-normal">{t.sessionsTitle}</h2>
        <p className="m-0 mb-4 text-sm text-ink-2">{t.sessionsText(maxHours)}</p>
        <button type="button" className="rounded-lg border border-line px-4 py-2 text-sm hover:bg-sand"
          onClick={async () => {
            if (!(await confirmAction({
              title: "Sign out on all devices?",
              text: "You will be signed out everywhere, including this browser. Use this if you signed in on a shared or lost device.",
              confirm: "Sign out everywhere",
            }))) return;
            try { await authClient.revokeSessions(); } catch (e) { void showError(e); }
            await authClient.signOut();
          }}>{t.signOutAll}</button>
      </section>
    </div>
    {role === "superadmin" && <Users />}
    </div>
  );
}

/** Superadmin: daftar akun dan buat akun admin baru (langsung aktif, role selalu admin). */
function Users() {
  const { t } = useAdminText();
  const [rows, setRows] = useState<User[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => adminApi.users().then(setRows).catch(showError), []);
  useEffect(() => {
    let alive = true;
    adminApi.users().then((r) => alive && setRows(r)).catch((e) => { if (alive) { setFailed(true); void showError(e); } });
    return () => { alive = false; };
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const pw = String(f.get("password") ?? "");
    const name = String(f.get("name") ?? "").trim();
    const email = String(f.get("email") ?? "").trim();
    if (!name) { void showMessage("warning", "Name needed", "Please enter the person's name."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { void showMessage("warning", "Check the email address", "Please enter a valid email address, for example name@company.de."); return; }
    if (pw.length < MIN) { void showMessage("warning", "Password too short", `Please use at least ${MIN} characters.`); return; }
    setSaving(true);
    try {
      await adminApi.createUser({ name, email, password: pw });
      form.reset(); void load();
      void showMessage("success", "Account created", `${email} can sign in right away with the password you set. Please share it with them securely.`);
    } catch (e) { void showError(e); }
    setSaving(false);
  }

  async function remove(u: User) {
    if (!(await confirmAction({
      title: "Delete this account?",
      text: `${u.email} will no longer be able to sign in. This can't be undone.`,
      confirm: "Delete account", danger: true,
    }))) return;
    try { await adminApi.deleteUser(u.id); void toast("Account deleted."); } catch (e) { void showError(e); }
    void load();
  }

  return (
    <section>
      <h2 className="m-0 mb-1 font-serif text-2xl font-normal">{t.users}</h2>
      <p className="m-0 mb-4 text-sm text-ink-2">{t.usersIntro}</p>
      {failed ? <p className="text-sm text-ink-2">The accounts couldn&apos;t be loaded. Please reload the page.</p> : !rows ? <p>{t.loading}</p> : !rows.length ? <p className="mb-6 text-sm text-ink-2">{t.noAdmins}</p> : (
        <div className="mb-6 overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-sand"><tr>
              {[t.name, t.email, t.role, t.created, ""].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <td className="px-4 py-2.5">{u.name}</td>
                  <td className="px-4 py-2.5">{u.email}</td>
                  <td className="px-4 py-2.5">{t.roleNames[u.role]}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{new Date(u.createdAt).toLocaleDateString(t.dateLocale)}</td>
                  <td className="px-4 py-2.5 text-right">
                    {u.role === "admin" && (
                      <button type="button" className="rounded-md border border-line px-3 py-1 text-[#B42318] hover:bg-sand" onClick={() => remove(u)}>{t.remove}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form onSubmit={create} noValidate className="flex max-w-md flex-col gap-4 rounded-xl border border-line bg-white p-6">
        <h3 className="m-0 text-base font-semibold">{t.createAdmin}</h3>
        <label className="text-sm font-semibold">{t.name}
          <input name="name" maxLength={200} autoComplete="off" className={field} /></label>
        <label className="text-sm font-semibold">{t.email}
          <input name="email" type="email" maxLength={200} autoComplete="off" className={field} /></label>
        <label className="text-sm font-semibold">{t.password}
          <input name="password" type="password" autoComplete="new-password" className={field} /></label>
        <p className="m-0 text-xs text-ink-2">{t.shareHint}</p>
        <button disabled={saving} className="min-h-11 self-start rounded-lg bg-navy px-6 font-semibold text-white disabled:opacity-60">
          {saving ? t.creating : t.createAccount}
        </button>
      </form>
    </section>
  );
}
