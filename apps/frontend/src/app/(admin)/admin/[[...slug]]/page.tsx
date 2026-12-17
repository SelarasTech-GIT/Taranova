import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminApp } from "@/components/admin/AdminApp";
import { SECTIONS } from "@/lib/adminSections";

export const metadata: Metadata = { title: "Admin – Taranova Group", robots: { index: false, follow: false } };

// Semua alamat dashboard dibuat saat build. Alamat lain diarahkan ke halaman konten oleh AdminApp.
export function generateStaticParams() {
  return [
    { slug: [] },
    { slug: ["enquiries"] },
    { slug: ["account"] },
    ...(["de", "en"] as const).flatMap((l) => SECTIONS.map(([k]) => ({ slug: ["content", l, k] }))),
  ];
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <AdminApp />
    </Suspense>
  );
}
