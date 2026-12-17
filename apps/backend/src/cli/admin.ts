/**
 * Buat admin baru atau ganti password admin.
 *   node dist/cli/admin.js create  <email>   (membuat SUPERADMIN; admin biasa dibuat dari dashboard)
 *   node dist/cli/admin.js reset   <email>
 * Password diketik saat diminta (tidak tampil), atau lewat environment NEW_ADMIN_PASSWORD.
 */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { auth, PASSWORD_MIN } from "../auth.ts";
import { pool } from "../db/index.ts";
import { passwordProblem } from "../password.ts";

function askHidden(question: string): Promise<string> {
  let muted = false;
  const output = new Writable({ write(chunk, _enc, done) { if (!muted) process.stdout.write(chunk); done(); } });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer); });
    muted = true;
  });
}

async function readPassword(): Promise<string> {
  if (process.env.NEW_ADMIN_PASSWORD) return process.env.NEW_ADMIN_PASSWORD;
  if (!process.stdin.isTTY) throw new Error("Isi NEW_ADMIN_PASSWORD, atau jalankan di terminal interaktif.");
  const first = await askHidden("Password baru: ");
  if (first !== await askHidden("Ulangi password: ")) throw new Error("Kedua password tidak sama.");
  return first;
}

async function main() {
  const [command, rawEmail] = process.argv.slice(2);
  const email = rawEmail?.trim().toLowerCase();
  if (!["create", "reset"].includes(command) || !email?.includes("@")) {
    throw new Error("Pakai: admin <create|reset> <email>");
  }
  const ctx = await auth.$context;
  const found = await ctx.internalAdapter.findUserByEmail(email);
  if (command === "create" && found) throw new Error("User dengan email itu sudah ada. Pakai: reset");
  if (command === "reset" && !found) throw new Error("User tidak ditemukan. Pakai: create");

  const password = await readPassword();
  const problem = passwordProblem(password, PASSWORD_MIN);
  if (problem) throw new Error(problem);
  const hash = await ctx.password.hash(password);

  if (!found) {
    const user = await ctx.internalAdapter.createUser({ email, name: email, emailVerified: true, role: "superadmin" }, { method: "admin" });
    await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
    console.log("Superadmin dibuat.");
  } else {
    await ctx.internalAdapter.updatePassword(found.user.id, hash);
    await ctx.internalAdapter.deleteUserSessions(found.user.id);
    console.log("Password diganti dan semua sesi dicabut.");
  }
}

try {
  await main();
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
