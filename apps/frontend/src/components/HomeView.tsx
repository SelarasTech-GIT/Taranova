import { getContent } from "@/lib/content";
import type { Locale } from "@/lib/i18n";
import { HomeBody } from "./views/HomeBody";

export async function HomeView({ locale }: { locale: Locale }) {
  return <HomeBody c={await getContent(locale)} locale={locale} />;
}
