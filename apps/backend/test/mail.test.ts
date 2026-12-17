/** Notifikasi email diuji dengan server SMTP dan server token tiruan (tanpa jaringan luar). */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer as createHttp } from "node:http";
import { createServer as createTcp } from "node:net";
import type { AddressInfo } from "node:net";
import { sendEnquiryMail } from "../src/notify.ts";

const mails: { auth: string; rcpt: string[]; data: string }[] = [];
const tokenRequests: URLSearchParams[] = [];

const smtp = createTcp((socket) => {
  const mail = { auth: "", rcpt: [] as string[], data: "" };
  let buffer = "", inData = false;
  socket.write("220 uji ESMTP\r\n");
  socket.on("data", (chunk) => {
    buffer += chunk.toString();
    for (let i; (i = buffer.indexOf("\r\n")) >= 0;) {
      const line = buffer.slice(0, i); buffer = buffer.slice(i + 2);
      if (inData) {
        if (line === ".") { inData = false; mails.push({ ...mail }); socket.write("250 ok\r\n"); }
        else mail.data += line + "\n";
      } else if (line.startsWith("EHLO")) socket.write("250-uji\r\n250 AUTH XOAUTH2\r\n");
      else if (line.startsWith("AUTH XOAUTH2 ")) { mail.auth = Buffer.from(line.slice(13), "base64").toString(); socket.write("235 ok\r\n"); }
      else if (line.startsWith("RCPT TO:")) { mail.rcpt.push(line.slice(8)); socket.write("250 ok\r\n"); }
      else if (line === "DATA") { inData = true; socket.write("354 lanjut\r\n"); }
      else if (line === "QUIT") socket.end("221 bye\r\n");
      else socket.write("250 ok\r\n");
    }
  });
});
const token = createHttp((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const p = new URLSearchParams(body);
    tokenRequests.push(p);
    res.writeHead(p.get("client_secret") === "salah" ? 401 : 200, { "content-type": "application/json" });
    res.end(JSON.stringify(p.get("client_secret") === "salah" ? { error: "invalid_client" } : { access_token: `token-${p.get("grant_type")}`, expires_in: 3600 }));
  });
});
await new Promise<void>((ok) => smtp.listen(0, "127.0.0.1", ok));
await new Promise<void>((ok) => token.listen(0, "127.0.0.1", ok));
after(() => { smtp.close(); token.close(); });

const base = {
  SMTP_HOST: "127.0.0.1", SMTP_PORT: String((smtp.address() as AddressInfo).port),
  OAUTH_TOKEN_URL: `http://127.0.0.1:${(token.address() as AddressInfo).port}/token`,
  MAIL_FROM: "kirim@example.com", NOTIFY_EMAIL: "a@example.com, b@example.com",
  OAUTH_CLIENT_ID: "id", OAUTH_CLIENT_SECRET: "rahasia", OAUTH_TENANT_ID: "tenant", OAUTH_REFRESH_TOKEN: "segar",
};
const send = (env: Record<string, string>) => {
  Object.assign(process.env, base, env);
  return sendEnquiryMail({ company: "Uji <b>&</b>", contact: "Erika", email: "erika@example.com", phone: undefined });
};

test("tidak diisi: tidak mengirim apa pun", async () => {
  await send({ MAIL_PROVIDER: "" });
  await send({ MAIL_PROVIDER: "google", NOTIFY_EMAIL: "" });
  assert.equal(mails.length, 0);
  assert.equal(tokenRequests.length, 0);
});

for (const [provider, grant] of [["microsoft", "client_credentials"], ["google", "refresh_token"]]) {
  test(`${provider}: login XOAUTH2 dan isi email`, async () => {
    await send({ MAIL_PROVIDER: provider });
    const mail = mails.at(-1)!;
    assert.equal(tokenRequests.at(-1)!.get("grant_type"), grant);
    assert.equal(mail.auth, `user=kirim@example.com\x01auth=Bearer token-${grant}\x01\x01`);
    assert.deepEqual(mail.rcpt.map((r) => r.replace(/[<>]/g, "").split(" ")[0]), ["a@example.com", "b@example.com"]);
    assert.match(mail.data, /^Reply-To: erika@example\.com$/m);
    assert.match(mail.data, /^From: Taranova <kirim@example\.com>$/m);
    assert.match(mail.data.replace(/=\n/g, ""), /Uji &lt;b&gt;&amp;/);
  });
}

test("gagal login atau pengaturan kurang: dicatat, tidak melempar, rahasia tidak tercetak", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const before = mails.length;
  // tenant lain tidak membantu cache: token google tidak di-cache oleh kode ini
  await send({ MAIL_PROVIDER: "google", OAUTH_CLIENT_SECRET: "salah" });
  await send({ MAIL_PROVIDER: "microsoft", OAUTH_TENANT_ID: "" });
  await send({ MAIL_PROVIDER: "lain" });
  assert.equal(mails.length, before);
  assert.equal(log.mock.callCount(), 3);
  assert.ok(!JSON.stringify(log.mock.calls.map((c) => c.arguments)).includes("rahasia"));
});
