"use client";
import { useEffect, useRef, useState } from "react";
import { defaultsFor } from "@/content/defaults";
import type { Content } from "@/content/home";
import { API } from "@/lib/config";
import { applyLocked } from "@/lib/contentRules";
import type { Locale } from "@/lib/i18n";
import { SECTION_ANCHORS, type DraftMessage } from "@/lib/preview";
import { useAdminText } from "@/lib/adminText";
import { EnquiryBody } from "../views/EnquiryBody";
import { HomeBody } from "../views/HomeBody";
import { LegalBody } from "../views/LegalBody";

/** Isi pratinjau: konten tersimpan, lalu section yang sedang diedit diganti versi draf (belum disimpan). */
export function Preview() {
  const { t } = useAdminText();
  const [draft, setDraft] = useState<DraftMessage | null>(null);
  const [saved, setSaved] = useState<Partial<Record<Locale, Partial<Content>>>>({});
  const scrolled = useRef("");

  // Terima draf hanya dari dashboard di domain yang sama, yang membuka halaman ini dalam iframe.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.type !== "draft") return;
      setDraft(e.data as DraftMessage);
    };
    window.addEventListener("message", onMessage);
    if (window.parent !== window) window.parent.postMessage({ type: "preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Pratinjau tidak boleh pindah halaman atau mengirim form sungguhan.
  useEffect(() => {
    const block = (e: Event) => {
      if (e.type === "submit") { e.preventDefault(); e.stopPropagation(); return; }
      const a = (e.target as Element | null)?.closest?.("a");
      if (a && !a.getAttribute("href")?.startsWith("#")) e.preventDefault();
    };
    document.addEventListener("click", block, true);
    document.addEventListener("submit", block, true);
    return () => { document.removeEventListener("click", block, true); document.removeEventListener("submit", block, true); };
  }, []);

  const locale = draft?.locale;
  useEffect(() => {
    if (!locale || saved[locale]) return;
    fetch(`${API}/api/content/${locale}`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
      .then((c: Partial<Content>) => setSaved((s) => ({ ...s, [locale]: c })));
  }, [locale, saved]);

  // Gulir ke section yang sedang diedit (sekali per section, tidak setiap ketikan).
  const target = draft ? `${draft.locale}/${draft.key}/${draft.legalPage}` : "";
  useEffect(() => {
    if (!draft || !saved[draft.locale] || scrolled.current === target) return;
    scrolled.current = target;
    const id = SECTION_ANCHORS[draft.key];
    const el = id ? document.getElementById(id) : null;
    if (el) el.scrollIntoView({ block: draft.key === "site" ? "end" : "start" });
    else window.scrollTo(0, 0);
  });

  if (!draft || !saved[draft.locale]) return <p className="p-8 text-sm text-ink-2">{t.previewLoading}</p>;
  const defaults = defaultsFor(draft.locale);
  const c = applyLocked({ ...defaults, ...saved[draft.locale], [draft.key]: draft.data } as Content, defaults);
  if (draft.key === "legal") return <LegalBody c={c} locale={draft.locale} page={draft.legalPage} />;
  if (draft.key === "enquiryPage") return <EnquiryBody c={c} locale={draft.locale} />;
  return <HomeBody c={c} locale={draft.locale} />;
}
