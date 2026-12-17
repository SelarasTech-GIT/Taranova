"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/authClient";
import { ContentEditor } from "./ContentEditor";
import { SECTIONS } from "@/lib/adminSections";
import { Enquiries } from "./Enquiries";
import { Account } from "./Account";
import { Mark } from "../ui/primitives";
import { adminApi, type Role } from "@/lib/adminApi";
import { API } from "@/lib/config";
import type { Locale } from "@/lib/i18n";
import { setLogoutReason, takeLogoutReason } from "@/lib/sessionFlag";
import { setAdminLang, useAdminText } from "@/lib/adminText";
import { showMessage } from "@/lib/alerts";

const IDLE_MS = 30 * 60 * 1000; // logout otomatis setelah 30 menit tanpa aktivitas

export const fieldCls = "mt-1 min-h-11 w-full rounded-lg border border-[#6B7788] px-3 font-normal";
export const cardCls = "mx-auto mt-24 flex w-full max-w-sm flex-col gap-4 rounded-xl border border-line bg-white p-8";

export const TABS = ["content", "enquiries", "account"] as const;
type Tab = (typeof TABS)[number];
const HOME = "/admin/content/de/hero";

/** Halaman dari alamat: /admin/content/<bahasa>/<section>, /admin/enquiries, /admin/account. Lainnya: null. */
function parse(pathname: string): { tab: Tab; locale: Locale; key: string } | null {
  const [tab, locale, key, ...rest] = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
  if (tab === "content") {
    if (rest.length || !["de", "en"].includes(locale) || !SECTIONS.some(([k]) => k === key)) return null;
    return { tab, locale: locale as Locale, key };
  }
  if ((tab === "enquiries" || tab === "account") && !locale) return { tab, locale: "de", key: "hero" };
  return null;
}

/** Logo dari konten situs (sama untuk semua bahasa). */
function useLogo() {
  const [logo, setLogo] = useState<string>();
  useEffect(() => {
    fetch(`${API}/api/content/de`).then((r) => r.json()).then((c) => setLogo(c?.site?.logo?.src || undefined)).catch(() => undefined);
  }, []);
  return logo;
}

/** Pilih bahasa dashboard (DE · EN). */
export function LangSwitch() {
  const { lang, t } = useAdminText();
  return (
    <span role="group" aria-label={t.langSwitch} className="flex gap-0.5 rounded-md border border-line p-0.5 text-xs">
      {(["de", "en"] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setAdminLang(l)}
          className={`rounded px-2 py-0.5 font-semibold uppercase ${lang === l ? "bg-navy text-white" : "text-ink-2 hover:bg-sand"}`}>{l}</button>
      ))}
    </span>
  );
}

function Login({ logo }: { logo?: string }) {
  const { t } = useAdminText();
  const [busy, setBusy] = useState(false);
  // Alasan keluar otomatis: dijelaskan sekali saat layar login muncul.
  useEffect(() => {
    const reason = takeLogoutReason();
    if (reason === "idle") void showMessage("info", "You were signed out", "There was no activity for 30 minutes, so we signed you out to keep your account safe. Please sign in again.");
    if (reason === "max") void showMessage("info", "Your session has ended", "For your security, a session lasts at most 8 hours. Please sign in again.");
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim(), password = String(f.get("password") ?? "");
    if (!email || !password) { void showMessage("warning", "Email and password needed", "Please enter both your email address and your password."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { void showMessage("warning", "Check your email address", "This doesn't look like a valid email address. Please check it and try again."); return; }
    setBusy(true);
    const { error } = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (!error) return;
    if (error.status === 429) await showMessage("warning", "Too many attempts", "For your security, signing in is paused for a minute. Please wait and try again.");
    else if (error.status === 401 || error.status === 403) await showMessage("error", "Sign-in failed", "The email or password is incorrect. Please check them and try again.");
    else if (!error.status) await showMessage("error", "Can't reach the server", "Please check your internet connection and try again.");
    else await showMessage("error", "Sign-in failed", "Something went wrong on our side. Please try again in a moment.");
  }
  return (
    <form onSubmit={submit} noValidate className={cardCls}>
      <div className="flex items-start justify-between"><Mark size={40} logo={logo} /><LangSwitch /></div>
      <h1 className="m-0 font-serif text-3xl font-normal">{t.loginTitle}</h1>
      <label className="text-sm font-semibold">{t.email}
        <input name="email" type="email" autoComplete="username" className={fieldCls} /></label>
      <label className="text-sm font-semibold">{t.password}
        <input name="password" type="password" autoComplete="current-password" className={fieldCls} /></label>
      <button disabled={busy} className="min-h-11 rounded-lg bg-navy font-semibold text-white disabled:opacity-60">{busy ? t.signingIn : t.signIn}</button>
    </form>
  );
}

export function AdminApp() {
  const { data: session, isPending } = authClient.useSession();
  const { t: text } = useAdminText();
  // `isPending` juga true saat memeriksa ulang; "Loading…" hanya untuk pemeriksaan pertama agar form login tidak terpasang ulang.
  const [checked, setChecked] = useState(false);
  if (!isPending && !checked) setChecked(true);
  const pathname = usePathname();
  const router = useRouter();
  const page = parse(pathname);
  const logo = useLogo();
  const [limit, setLimit] = useState<{ endsAt: number; maxHours: number } | null>(null);
  const [role, setRole] = useState<Role>();

  // Alamat tidak dikenal (termasuk /admin): ke halaman konten.
  useEffect(() => { if (!page) router.replace(HOME); }, [page, router]);

  const ready = !!session;

  // Logout otomatis saat idle (hanya selama dashboard terbuka).
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!ready) return;
    const reset = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setLogoutReason("idle");
        void authClient.signOut();
      }, IDLE_MS);
    };
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"] as const;
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => { events.forEach((ev) => window.removeEventListener(ev, reset)); window.clearTimeout(timer.current); };
  }, [ready]);

  // Masa sesi maksimum: ambil batas dari backend, tampilkan, dan keluar otomatis saat habis.
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    let t: number | undefined;
    adminApi.me().then((m) => {
      if (!alive) return;
      const endsAt = new Date(m.expiresAt).getTime();
      setLimit({ endsAt, maxHours: m.maxHours });
      setRole(m.role);
      t = window.setTimeout(() => { setLogoutReason("max"); void authClient.signOut(); }, Math.max(0, endsAt - Date.now()));
    }).catch(() => { /* bila gagal, backend tetap menegakkan batasnya */ });
    return () => { alive = false; window.clearTimeout(t); };
  }, [ready]);

  if (!checked) return <p className="p-8">{text.loading}</p>;
  if (!session) return <Login logo={logo} />;
  if (!page) return <p className="p-8">{text.loading}</p>;

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-cream px-6 py-3">
        <div className="flex items-center gap-3"><Mark logo={logo} /><span className="font-serif text-lg uppercase tracking-[0.12em]">Taranova admin</span></div>
        <div className="flex items-center gap-4 text-sm">
          {TABS.map((t) => (
            <Link key={t} href={t === "content" ? `/admin/content/${page.locale}/${page.key}` : `/admin/${t}`} aria-current={page.tab === t ? "page" : undefined}
              className={`pb-1 no-underline ${page.tab === t ? "border-b-2 border-gold font-semibold text-navy" : "text-ink-2"}`}>{text.tabs[t]}</Link>
          ))}
          {limit && (
            <span className="text-xs text-ink-2" title={text.sessionLimit(limit.maxHours)}>
              {text.sessionEnds(new Date(limit.endsAt).toLocaleTimeString(text.dateLocale, { hour: "2-digit", minute: "2-digit" }))}
            </span>
          )}
          <a href="/" target="_blank" rel="noreferrer">{text.viewSite}</a>
          <LangSwitch />
          <button type="button" className="rounded-md border border-line px-3 py-1" onClick={() => authClient.signOut()}>{text.signOut}</button>
        </div>
      </header>
      {page.tab === "content"
        ? <ContentEditor locale={page.locale} sectionKey={page.key} onNavigate={(l, k) => router.push(`/admin/content/${l}/${k}`)} />
        : <div className="mx-auto max-w-[1120px] px-5 py-8">{page.tab === "enquiries" ? <Enquiries /> : <Account maxHours={limit?.maxHours} role={role} />}</div>}
    </div>
  );
}
