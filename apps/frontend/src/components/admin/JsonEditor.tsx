"use client";
import { useRef, useState } from "react";
import { adminApi } from "@/lib/adminApi";
import { hasImage, isHidden, isImage, newItem, SHARED, type J } from "@/lib/contentRules";
import { useAdminText, type AdminText } from "@/lib/adminText";
import { videoEmbed } from "@/lib/video";
import { showError, showMessage, toast } from "@/lib/alerts";

export type { J };
type Obj = { [k: string]: J };

const LONG = new Set(["text", "quote", "note", "message", "caption", "body", "intro", "notice", "address"]);

const input = "w-full rounded-lg border border-[#6B7788] bg-white px-3 py-2 text-sm text-navy";
const btn = "rounded-md border border-line px-2.5 py-1 text-xs font-medium hover:bg-sand disabled:opacity-40";
const fieldLabel = (t: AdminText, k: string) => t.fields[k] ?? k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

function ImageField({ value, onChange, showAlt }: { value: Obj; onChange: (v: Obj) => void; showAlt: boolean }) {
  const { t } = useAdminText();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const src = typeof value.src === "string" ? value.src : "";
  async function pick(f?: File) {
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(f.type)) { void showMessage("warning", "Image type not supported", "Please choose a JPG, PNG, WebP or AVIF image. SVG and other formats can't be used."); return; }
    if (f.size > 4 * 1024 * 1024) { void showMessage("warning", "Image too large", "Please choose an image smaller than 4 MB. You can make it smaller with any photo editor."); return; }
    setBusy(true);
    try { onChange({ ...value, src: (await adminApi.upload(f)).url }); void toast("Image uploaded. Click Save to publish it."); }
    catch (e) { void showError(e); }
    setBusy(false);
  }
  return (
    <div className="flex flex-wrap items-start gap-4 rounded-lg border border-dashed border-dash p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="h-24 w-32 rounded-md object-contain bg-sand" /> :
        <div className="flex h-24 w-32 items-center justify-center rounded-md bg-sand text-xs text-ink-2">{t.noImage}</div>}
      <div className="min-w-[200px] flex-1 space-y-2">
        <div className="flex gap-2">
          <button type="button" className={btn} disabled={busy} onClick={() => ref.current?.click()}>{busy ? t.uploading : src ? t.replaceImage : t.uploadImage}</button>
          {src && <button type="button" className={btn} onClick={() => { const n = { ...value }; delete n.src; onChange(n); }}>{t.removeImage}</button>}
          <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <p className="m-0 text-xs text-ink-2">{t.imageShared}</p>
        {showAlt && (
          <label className="block text-xs text-ink-2">{t.fields.alt}
            <input className={`${input} mt-1`} value={String(value.alt ?? "")} onChange={(e) => onChange({ ...value, alt: e.target.value })} />
          </label>
        )}
      </div>
    </div>
  );
}

function VideoField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useAdminText();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function pick(f?: File) {
    if (!f) return;
    if (!["video/mp4", "video/webm"].includes(f.type)) { void showMessage("warning", "Video type not supported", "Please choose an MP4 or WebM video."); return; }
    if (f.size > 100 * 1024 * 1024) { void showMessage("warning", "Video too large", "Please choose a video smaller than 100 MB, or paste a YouTube or Vimeo link instead."); return; }
    setBusy(true);
    try { onChange((await adminApi.uploadVideo(f)).url); void toast("Video uploaded. Click Save to publish it."); }
    catch (e) { void showError(e); }
    setBusy(false);
  }
  return (
    <div>
      <p className="m-0 mb-1 text-sm font-semibold">{t.videoFile}</p>
      <div className="flex flex-wrap items-start gap-4 rounded-lg border border-dashed border-dash p-3">
        {value ? <video src={value} controls preload="metadata" className="h-24 w-40 rounded-md bg-black" /> :
          <div className="flex h-24 w-40 items-center justify-center rounded-md bg-sand text-xs text-ink-2">—</div>}
        <div className="min-w-[200px] flex-1 space-y-2">
          <div className="flex gap-2">
            <button type="button" className={btn} disabled={busy} onClick={() => ref.current?.click()}>{busy ? t.uploading : value ? t.replaceVideo : t.uploadVideo}</button>
            {value && <button type="button" className={btn} onClick={() => onChange("")}>{t.removeImage}</button>}
            <input ref={ref} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <p className="m-0 text-xs text-ink-2">{t.videoShared}</p>
          </div>
      </div>
    </div>
  );
}

export function Node({ name, value, onChange, depth = 0, path = name }: { name: string; value: J; onChange: (v: J) => void; depth?: number; path?: string }) {
  const { t } = useAdminText();
  const tail = path.split(".").slice(-2).join(".");
  const title = t.pathFields[path] ?? t.pathFields[tail] ?? fieldLabel(t, name);
  const shared = SHARED.has(path) ? <span className="font-normal text-ink-2"> · {t.sameInBoth}</span> : null;

  if (typeof value === "string" && path === "references.video.file") return <VideoField value={value} onChange={onChange} />;
  if (typeof value === "string" && path === "references.video.url") {
    const embed = value.trim() ? videoEmbed(value) : null;
    return (
      <label className="block text-sm font-medium">{title}{shared}
        <input className={`${input} mt-1`} value={value} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => onChange(e.target.value)} />
        {value.trim() && <span className={`mt-1 block text-xs ${embed ? "text-[#067647]" : "text-[#B42318]"}`}>{embed ? t.videoLinkOk(embed.provider) : t.videoLinkInvalid}</span>}
      </label>);
  }
  if (typeof value === "string") {
    const long = LONG.has(name) || value.length > 90;
    return (
      <label className="block text-sm font-medium">{title}{shared}
        {long
          ? <textarea className={`${input} mt-1`} rows={Math.min(8, Math.ceil(value.length / 70) + 1)} value={value} onChange={(e) => onChange(e.target.value)} />
          : <input className={`${input} mt-1`} value={value} onChange={(e) => onChange(e.target.value)} />}
      </label>);
  }
  if (typeof value === "number") return (
    <label className="block text-sm font-medium">{title}
      <input type="number" className={`${input} mt-1`} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>);
  if (typeof value === "boolean") return (
    <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{title}</label>);

  if (Array.isArray(value)) {
    const linked = value.some(hasImage);
    const set = (i: number, v: J) => onChange(value.map((x, j) => (j === i ? v : x)));
    const move = (i: number, d: number) => { const a = [...value]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
    const keyOf = (item: J, i: number) => (item && typeof item === "object" && !Array.isArray(item) && typeof item.id === "string" ? item.id : i);
    return (
      <div className="space-y-3">
        <p className="m-0 text-sm font-semibold">{title} <span className="font-normal text-ink-2">({value.length})</span></p>
        {linked && <p className="m-0 text-xs text-ink-2">{t.linkedList}</p>}
        {value.map((item, i) => (
          <div key={keyOf(item, i)} className="rounded-lg border border-line bg-cream/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-gold-text">#{i + 1}</span>
              <span className="flex gap-1.5">
                <button type="button" className={btn} disabled={i === 0} onClick={() => move(i, -1)} aria-label={t.moveUp}>↑</button>
                <button type="button" className={btn} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={t.moveDown}>↓</button>
                <button type="button" className={btn} onClick={() => onChange(value.filter((_, j) => j !== i))}>{t.remove}</button>
              </span>
            </div>
            <Node name={typeof item === "string" ? "text" : "item"} value={item} onChange={(v) => set(i, v)} depth={depth + 1} path={`${path}[]`} />
          </div>
        ))}
        <button type="button" className={btn} onClick={() => onChange([...value, newItem(value)])}>{t.add}</button>
      </div>);
  }

  if (value && typeof value === "object") {
    if (isImage(value)) return (
      <div><p className="m-0 mb-1 text-sm font-semibold">{title}</p><ImageField value={value} onChange={onChange} showAlt={!isHidden(`${path}.alt`)} /></div>);
    const fields = (
      <div className={depth ? "space-y-3" : "space-y-5"}>
        {Object.entries(value as Obj).filter(([k]) => !isHidden(`${path}.${k}`)).map(([k, v]) => (
          <Node key={k} name={k} value={v} depth={depth + 1} path={`${path}.${k}`} onChange={(nv) => onChange({ ...(value as Obj), [k]: nv })} />
        ))}
      </div>);
    // Kelompok bernama (mis. Testimonial, Video-Kasten): beri judul agar jelas field mana milik kotak mana.
    if (depth === 0 || name === "item") return fields;
    return (
      <fieldset className="m-0 rounded-lg border border-line p-4">
        <legend className="px-1 text-sm font-semibold">{title}</legend>
        {fields}
      </fieldset>);
  }
  return null;
}
