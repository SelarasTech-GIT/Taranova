// Terapkan migrasi SQL di folder drizzle/. Aman dijalankan berulang kali.
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { db, pool } from "./db/index.ts";

await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
await pool.end();
console.log("migrasi database selesai");
