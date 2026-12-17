"use client";
import { useEffect, useRef, useState } from "react";
import type { LegalKey } from "@/components/LegalView";
import type { Locale } from "@/lib/i18n";
import type { DraftMessage } from "@/lib/preview";
import { useAdminText } from "@/lib/adminText";

const DEVICES = { desktop: { width: 1280, height: 520 }, mobile: { width: 390, height: 640 } } as const;
const LEGAL: [LegalKey, string][] = [["impressum", "Impressum"], ["datenschutz", "Datenschutz"], ["cookies", "Cookies"]];
const btn = (on: boolean) => `rounded-md px-3 py-1 text-xs font-semibold ${on ? "bg-navy text-white" : "hover:bg-sand"}`;

/** Pratinjau langsung di atas editor: menampilkan perubahan yang belum disimpan. */
export function PreviewFrame({ locale, sectionKey, data }: { locale: Locale; sectionKey: string; data: unknown }) {
  const { t } = useAdminText();
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const [device, setDevice] = useState<keyof typeof DEVICES>("desktop");
  const [legalPage, setLegalPage] = useState<LegalKey>("impressum");
  const [boxWidth, setBoxWidth] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === "preview-ready") setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Kirim draf ke pratinjau (sedikit ditunda agar tidak setiap tombol ditekan).
  useEffect(() => {
    if (!ready || !open) return;
    const t = window.setTimeout(() => {
      const msg: DraftMessage = { type: "draft", locale, key: sectionKey, data, legalPage };
      frame.current?.contentWindow?.postMessage(msg, window.location.origin);
    }, 150);
    return () => window.clearTimeout(t);
  }, [ready, open, locale, sectionKey, data, legalPage]);

  const d = DEVICES[device];
  const scale = boxWidth ? Math.min(1, boxWidth / d.width) : 0;

  return (
    <section aria-label={t.preview} data-preview className="mb-5 rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <p className="m-0 text-sm font-semibold">{t.preview} <span className="font-normal text-ink-2">· {t.previewNote}</span></p>
        <div className="flex flex-wrap items-center gap-2">
          {open && sectionKey === "legal" && (
            <span className="flex gap-1 rounded-lg border border-line p-0.5">
              {LEGAL.map(([k, l]) => <button key={k} type="button" className={btn(legalPage === k)} onClick={() => setLegalPage(k)}>{l}</button>)}
            </span>
          )}
          {open && (
            <span className="flex gap-1 rounded-lg border border-line p-0.5">
              {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map((k) => (
                <button key={k} type="button" className={btn(device === k)} onClick={() => setDevice(k)}>{t[k]}</button>
              ))}
            </span>
          )}
          <button type="button" className="rounded-md border border-line px-3 py-1 text-xs font-medium hover:bg-sand" onClick={() => { setOpen(!open); setReady(false); }}>
            {open ? t.hidePreview : t.showPreview}
          </button>
        </div>
      </div>
      {open && (
        <div ref={box} className="overflow-hidden bg-sand p-0" style={{ height: d.height * (scale || 1) + 2 }}>
          {scale > 0 && (
            <iframe
              ref={frame}
              src="/admin/preview"
              title={t.previewTitle}
              data-preview-frame
              className="block origin-top-left border-0 bg-white"
              style={{
                width: d.width, height: d.height, transform: `scale(${scale})`,
                marginLeft: d.width * scale < boxWidth ? (boxWidth - d.width * scale) / 2 : 0,
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}
