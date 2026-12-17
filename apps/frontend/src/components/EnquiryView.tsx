import { getContent } from "@/lib/content";
import type { Locale } from "@/lib/i18n";
import { EnquiryBody } from "./views/EnquiryBody";

export async function EnquiryView({ locale }: { locale: Locale }) {
  return <EnquiryBody c={await getContent(locale)} locale={locale} />;
}
