import { getContent } from "@/lib/content";
import type { Locale } from "@/lib/i18n";
import { LegalBody } from "./views/LegalBody";

export type LegalKey = "impressum" | "datenschutz" | "cookies";

export async function LegalView({ locale, page }: { locale: Locale; page: LegalKey }) {
  return <LegalBody c={await getContent(locale)} locale={locale} page={page} />;
}
