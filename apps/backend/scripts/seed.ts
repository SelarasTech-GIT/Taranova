import { sql } from "drizzle-orm";
import { db, pool, schema } from "../src/db/index.ts";
import * as home from "../../frontend/src/content/home.ts";

const sections = {
  site: home.site, hero: home.hero, services: home.services, team: home.team,
  process: home.process, roles: home.roles, requirements: home.requirements,
  references: home.references, contact: home.contact, enquiryPage: home.enquiryPage,
};

// Konten: tidak menimpa yang sudah diedit admin.
for (const [key, data] of Object.entries(sections)) {
  await db.insert(schema.siteContent).values({ key, locale: "en", data })
    .onDuplicateKeyUpdate({ set: { key: sql`${schema.siteContent.key}` } }); // sudah ada: biarkan
}
console.log(`content: ${Object.keys(sections).length} section (en) siap`);

await pool.end();
