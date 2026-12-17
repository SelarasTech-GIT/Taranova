import type { Metadata } from "next";
import { Preview } from "@/components/admin/Preview";

export const metadata: Metadata = { title: "Preview – Taranova Group", robots: { index: false, follow: false } };

// Pratinjau untuk editor admin. Hanya menampilkan isi yang dikirim dashboard (domain sama) lewat iframe.
export default function PreviewPage() {
  return <Preview />;
}
