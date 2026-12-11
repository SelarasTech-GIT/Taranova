"use client";
import { useCallback, useEffect, useState } from "react";
import { adminApi, type Enquiry } from "@/lib/adminApi";
import { buildXlsx } from "@/lib/xlsx";

const COLUMNS = [
  { title: "Received", width: 18 }, { title: "Company", width: 28 }, { title: "Contact person", width: 22 },
  { title: "Email", width: 30 }, { title: "Phone", width: 18 }, { title: "Occupations", width: 28 },
  { title: "Places", width: 12 }, { title: "Preferred start", width: 16 }, { title: "Message", width: 60 },
  { title: "Status", width: 10 },
];

function downloadExcel(rows: Enquiry[]) {
  const data = rows.map((r) => [
    new Date(r.createdAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }),
    r.company, r.contact, r.email, r.phone ?? "", r.occupations ?? "", r.places ?? "", r.startDate ?? "",
    r.message ?? "", r.handled ? "Handled" : "Open",
  ]);
  const blob = new Blob([buildXlsx("Enquiries", COLUMNS, data) as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `taranova-enquiries-${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

export function Enquiries() {
  const [rows, setRows] = useState<Enquiry[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => {
    adminApi.enquiries().then(setRows).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => {
    let alive = true;
    adminApi.enquiries().then((r) => alive && setRows(r)).catch((e: Error) => alive && setErr(e.message));
    return () => { alive = false; };
  }, []);

  if (err) return <p role="alert" className="text-[#B42318]">{err}</p>;
  if (!rows) return <p>Loading…</p>;
  if (!rows.length) return <p className="text-ink-2">No enquiries yet.</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-sm text-ink-2">{rows.length} enquiries · {rows.filter((r) => !r.handled).length} open</p>
        <button type="button" onClick={() => downloadExcel(rows)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white">
          Export to Excel
        </button>
      </div>
      {rows.map((r) => (
        <article key={r.id} className={`rounded-xl border bg-white p-5 ${r.handled ? "border-line opacity-70" : "border-gold"}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="m-0 font-semibold">{r.company} <span className="font-normal text-ink-2">· {r.contact}</span></p>
              <p className="m-0 text-sm text-ink-2">
                <a href={`mailto:${r.email}`}>{r.email}</a>{r.phone && <> · {r.phone}</>} · {new Date(r.createdAt).toLocaleString("en-GB")}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="rounded-md border border-line px-3 py-1 text-sm hover:bg-sand"
                onClick={async () => { await adminApi.setHandled(r.id, !r.handled); load(); }}>{r.handled ? "Mark open" : "Mark handled"}</button>
              <button type="button" className="rounded-md border border-line px-3 py-1 text-sm text-[#B42318] hover:bg-sand"
                onClick={async () => { if (confirm("Delete this enquiry?")) { await adminApi.remove(r.id); load(); } }}>Delete</button>
            </div>
          </div>
          <dl className="mb-0 mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {([["Occupations", r.occupations], ["Places", r.places], ["Start", r.startDate], ["Message", r.message]] as const)
              .filter(([, v]) => v).map(([k, v]) => (<div key={k} className="contents"><dt className="text-ink-2">{k}</dt><dd className="m-0 whitespace-pre-wrap">{v}</dd></div>))}
          </dl>
        </article>
      ))}
    </div>
  );
}
