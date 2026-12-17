"use client";
import { useCallback, useEffect, useState } from "react";
import { adminApi, type Enquiry } from "@/lib/adminApi";
import { buildXlsx } from "@/lib/xlsx";
import { useAdminText, type AdminText } from "@/lib/adminText";
import { confirmAction, showError, toast } from "@/lib/alerts";

function downloadExcel(rows: Enquiry[], t: AdminText) {
  const c = t.col;
  const COLUMNS = [
    { title: c.received, width: 18 }, { title: c.company, width: 28 }, { title: c.contactPerson, width: 22 },
    { title: c.email, width: 30 }, { title: c.phone, width: 18 }, { title: c.message, width: 60 },
    { title: c.status, width: 10 },
  ];
  const data = rows.map((r) => [
    new Date(r.createdAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }),
    r.company, r.contact, r.email, r.phone ?? "", r.message ?? "", r.handled ? t.handled : t.open,
  ]);
  const blob = new Blob([buildXlsx(t.sheetName, COLUMNS, data) as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `taranova-enquiries-${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
  void toast("Excel file downloaded.");
}

export function Enquiries() {
  const { t } = useAdminText();
  const [rows, setRows] = useState<Enquiry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => adminApi.enquiries().then(setRows).catch(showError), []);
  useEffect(() => {
    let alive = true;
    adminApi.enquiries().then((r) => alive && setRows(r)).catch((e) => { if (alive) { setFailed(true); void showError(e); } });
    return () => { alive = false; };
  }, []);

  async function toggle(r: Enquiry) {
    try { await adminApi.setHandled(r.id, !r.handled); void toast(r.handled ? "Marked as open." : "Marked as handled."); }
    catch (e) { void showError(e); }
    void load();
  }
  async function remove(r: Enquiry) {
    if (!(await confirmAction({
      title: "Delete this enquiry?",
      text: `The enquiry from ${r.company} will be removed permanently. This can't be undone. Tip: export to Excel first if you want to keep a copy.`,
      confirm: "Delete enquiry", danger: true,
    }))) return;
    try { await adminApi.remove(r.id); void toast("Enquiry deleted."); }
    catch (e) { void showError(e); }
    void load();
  }

  if (failed) return <p className="text-ink-2">The enquiries couldn&apos;t be loaded. Please reload the page.</p>;
  if (!rows) return <p>{t.loading}</p>;
  if (!rows.length) return <p className="text-ink-2">{t.noEnquiries}</p>;
  const cell = "px-3 py-2.5 align-top";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-sm text-ink-2">{t.enquiryCount(rows.length, rows.filter((r) => !r.handled).length)}</p>
        <button type="button" onClick={() => downloadExcel(rows, t)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white">
          {t.exportExcel}
        </button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="bg-sand">
            <tr>
              {[t.col.received, t.col.status, t.col.company, t.col.contact, t.col.message, t.col.actions].map((h) => (
                <th key={h} className="px-3 py-2.5 font-semibold whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`border-t border-line ${r.handled ? "text-ink-2" : ""}`}>
                <td className={`${cell} whitespace-nowrap`}>{new Date(r.createdAt).toLocaleString(t.dateLocale, { dateStyle: "short", timeStyle: "short" })}</td>
                <td className={cell}>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.handled ? "bg-sand text-ink-2" : "bg-[#FDF3E3] text-gold-text"}`}>
                    {r.handled ? t.handled : t.open}
                  </span>
                </td>
                <td className={`${cell} font-semibold`}>{r.company}</td>
                <td className={cell}>
                  <div>{r.contact}</div>
                  <a href={`mailto:${r.email}`} className="break-all">{r.email}</a>
                  {r.phone && <div className="whitespace-nowrap">{r.phone}</div>}
                </td>
                <td className={`${cell} min-w-[240px] whitespace-pre-wrap break-words`}>{r.message}</td>
                <td className={cell}>
                  <div className="flex flex-col items-stretch gap-1.5">
                    <button type="button" className="whitespace-nowrap rounded-md border border-line px-3 py-1 hover:bg-sand"
                      onClick={() => toggle(r)}>{r.handled ? t.markOpen : t.markHandled}</button>
                    <button type="button" className="rounded-md border border-line px-3 py-1 text-[#B42318] hover:bg-sand"
                      onClick={() => remove(r)}>{t.remove}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
