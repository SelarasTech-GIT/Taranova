import type { LegalKey } from "@/components/LegalView";
import type { Locale } from "./i18n";

/** Pesan dari editor ke pratinjau. */
export type DraftMessage = { type: "draft"; locale: Locale; key: string; data: unknown; legalPage: LegalKey };

/** Bagian halaman utama untuk tiap section editor (untuk menggulir pratinjau). */
export const SECTION_ANCHORS: Record<string, string> = {
  hero: "start", services: "leistung", team: "team", process: "ablauf", roles: "rollen",
  requirements: "zeitplan", references: "referenzen", contact: "kontakt", site: "kontakt",
};
