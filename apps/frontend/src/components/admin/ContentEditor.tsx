"use client";
import { useEffect, useState } from "react";
import { adminApi } from "@/lib/adminApi";
import { Node, type J } from "./JsonEditor";
import { PreviewFrame } from "./PreviewFrame";
import { defaultsFor } from "@/content/defaults";
import { fillMissing, orderLike } from "@/lib/orderLike";
import { ensureIds, syncShared } from "@/lib/contentRules";
import type { Locale } from "@/lib/i18n";
import { SECTIONS } from "@/lib/adminSections";
import { useAdminText } from "@/lib/adminText";
import { confirmAction, showError, toast } from "@/lib/alerts";

// Petunjuk singkat per section (ditampilkan di atas editor).
const HINTS: Record<string, Record<Locale, string>> = {
  roles: {
    en: "Each card is an uploaded image plus a short label. The label is shown while the image is loading (slow connection), if it cannot be loaded, and as the image's alt text.",
    de: "Jede Karte besteht aus einem hochgeladenen Bild und einer kurzen Beschriftung. Die Beschriftung erscheint, solange das Bild lädt (langsame Verbindung) oder wenn es nicht geladen werden kann, und dient als Alternativtext des Bildes.",
  },
  site: {
    en: "Logo, company name, email and phone are the same in German and English. Address and register are entered per language. The legal pages contain their own copy of these details: update them there too.",
    de: "Logo, Firmenname, E-Mail und Telefon gelten für Deutsch und Englisch. Anschrift und Register werden je Sprache eingetragen. Die rechtlichen Seiten enthalten diese Angaben separat: dort ebenfalls anpassen.",
  },
};

const template = (locale: Locale, key: string) => (defaultsFor(locale) as Record<string, unknown>)[key];

/** Versi tersimpan satu bahasa, dirapikan (kolom baru, urutan kolom, id item bergambar). Belum tersimpan: teks bawaan. */
async function load(locale: Locale, key: string): Promise<{ data: J; fresh: boolean }> {
  const tpl = template(locale, key);
  try {
    const d = await adminApi.getSection(locale, key);
    return { data: ensureIds(orderLike(fillMissing(d, tpl), tpl) as J), fresh: false };
  } catch (e) {
    if ((e as { status?: number }).status !== 404) throw e;
    return { data: ensureIds(structuredClone(tpl) as J), fresh: true };
  }
}

export function ContentEditor({ locale, sectionKey: key, onNavigate }: { locale: Locale; sectionKey: string; onNavigate: (locale: Locale, key: string) => void }) {
  const { lang, t } = useAdminText();
  const label = (k: string) => { const r = SECTIONS.find(([x]) => x === k); return r ? (lang === "de" ? r[2] : r[1]) : k; };
  const [fresh, setFresh] = useState(false); // true = belum pernah disimpan untuk bahasa ini, memakai teks bawaan
  const [data, setData] = useState<J | null>(null);
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "saving" | "saved" | "error">("loading");
  const [shown, setShown] = useState(`${locale}/${key}`);

  // Ganti section/bahasa (dari URL): tampilkan "Loading…" sampai data baru siap.
  if (shown !== `${locale}/${key}`) { setShown(`${locale}/${key}`); setState("loading"); }

  useEffect(() => {
    let alive = true;
    load(locale, key)
      .then((r) => { if (alive) { setData(r.data); setFresh(r.fresh); setDirty(false); setState("idle"); } })
      .catch((e) => { if (alive) { setState("error"); void showError(e); } });
    return () => { alive = false; };
  }, [key, locale]);

  // Peringatan sebelum menutup / memuat ulang halaman dengan perubahan yang belum disimpan.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function go(l: Locale, k: string) {
    if (l === locale && k === key) return;
    if (dirty && !(await confirmAction({
      title: "Discard your changes?",
      text: "You have changes that haven't been saved yet. If you leave this section now, they will be lost.",
      confirm: "Discard changes", cancel: "Keep editing", danger: true,
    }))) return;
    onNavigate(l, k);
  }

  async function save() {
    if (!data) return;
    setState("saving");
    try {
      // Gambar, logo dan data bersama ikut disimpan ke bahasa lain (teks bahasa lain tidak berubah).
      const other: Locale = locale === "de" ? "en" : "de";
      const synced = syncShared(data, (await load(other, key)).data, key);
      await adminApi.saveSection(key, { [locale]: data, [other]: synced });
      setDirty(false); setFresh(false); setState("saved");
      void toast("Changes saved. The website will update in a few seconds.");
    } catch (e) { setState("idle"); void showError(e); }
  }

  return (
    <div className="flex min-h-[calc(100vh-65px)] items-stretch max-md:flex-col">
      <nav aria-label={t.sections} className="sticky top-0 z-20 h-screen w-[260px] shrink-0 self-start overflow-y-auto border-r border-line bg-white px-4 py-5 max-md:static max-md:h-auto max-md:w-full max-md:border-b max-md:border-r-0">
        <p className="m-0 mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-2">{t.contentLanguage}</p>
        <div role="group" aria-label={t.contentLanguage} className="mb-4 flex gap-1 rounded-lg border border-line bg-white p-1">
          {(["de", "en"] as const).map((l) => (
            <button key={l} type="button" onClick={() => go(l, key)} aria-pressed={l === locale}
              className={`flex-1 rounded-md py-1.5 text-sm font-semibold ${l === locale ? "bg-navy text-white" : "hover:bg-sand"}`}>
              {l === "de" ? "Deutsch" : "English"}
            </button>
          ))}
        </div>
        {SECTIONS.map(([k, en, de]) => (
          <button key={k} type="button" onClick={() => go(locale, k)} aria-current={k === key ? "page" : undefined}
            className={`mb-1 block w-full rounded-lg px-3 py-2 text-left text-sm ${k === key ? "bg-navy font-semibold text-white" : "hover:bg-sand"}`}>{lang === "de" ? de : en}</button>
        ))}
      </nav>
      <div className="min-w-0 flex-1 px-8 pb-10 max-sm:px-4">
        <div className="sticky top-0 z-10 -mx-1 mb-5 flex items-center justify-between gap-3 bg-cream/95 px-1 py-3 backdrop-blur">
          <h2 className="m-0 font-serif text-2xl font-normal">{label(key)} <span className="text-base text-ink-2">({locale.toUpperCase()})</span></h2>
          <div className="flex items-center gap-3 text-sm">
            {dirty && state !== "saving" && <span className="text-ink-2">{t.unsaved}</span>}
            <button type="button" onClick={save} disabled={!dirty || state === "saving"} className="min-h-10 rounded-lg bg-navy px-5 font-semibold text-white disabled:opacity-40">
              {state === "saving" ? t.saving : t.save}
            </button>
          </div>
        </div>
        {HINTS[key] && (
          <p role="note" className="mb-4 rounded-lg border border-line bg-white p-3 text-sm text-ink-2">{HINTS[key][lang]}</p>
        )}
        {fresh && state !== "loading" && (
          <p role="note" className="mb-4 rounded-lg border border-gold bg-white p-3 text-sm">
            {t.notSavedYet(t.langNames[locale])}
          </p>
        )}
        {state !== "loading" && data && <PreviewFrame locale={locale} sectionKey={key} data={data} />}
        {state === "error" && !data && <p className="text-ink-2">This section couldn&apos;t be loaded. Please reload the page.</p>}
        {state === "loading" ? <p>{t.loading}</p> : data && (
          <div className="rounded-xl border border-line bg-white p-6">
            <Node name={key} value={data} onChange={(v) => { setData(v); setDirty(true); setState("idle"); }} />
          </div>
        )}
      </div>
    </div>
  );
}
