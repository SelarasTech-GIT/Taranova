import nodemailer from "nodemailer";

/** Minta frontend membuang cache konten. Gagal tidak boleh membatalkan penyimpanan. */
export async function revalidateFrontend() {
  const url = process.env.FRONTEND_URL, secret = process.env.REVALIDATE_SECRET;
  if (!url || !secret) return;
  try {
    await fetch(`${url.replace(/\/$/, "")}/api/revalidate`, { method: "POST", headers: { "x-revalidate-secret": secret } });
  } catch (e) { console.error("revalidate failed", e); }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Token Microsoft (client credentials) berlaku ±1 jam; disimpan sampai mendekati habis.
let microsoftToken: { value: string; expiresAt: number } | undefined;

async function microsoftAccessToken(tenant: string, clientId: string, clientSecret: string) {
  if (microsoftToken && Date.now() < microsoftToken.expiresAt) return microsoftToken.value;
  const url = process.env.OAUTH_TOKEN_URL || `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`;
  const r = await fetch(url, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret,
      scope: "https://outlook.office365.com/.default",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!r.ok || !body.access_token) throw new Error(`token ${r.status}: ${body.error ?? ""} ${body.error_description ?? ""}`);
  microsoftToken = { value: body.access_token, expiresAt: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000 };
  return body.access_token;
}

/** Pengaturan email dari environment, atau null bila fitur tidak diisi. Kesalahan pengisian dilempar. */
async function mailTransport() {
  const { MAIL_PROVIDER: provider, MAIL_FROM: user, OAUTH_CLIENT_ID: clientId, OAUTH_CLIENT_SECRET: clientSecret } = process.env;
  if (!provider) return null;
  if (!user || !clientId || !clientSecret) throw new Error("isi MAIL_FROM, OAUTH_CLIENT_ID dan OAUTH_CLIENT_SECRET");

  let auth;
  if (provider === "microsoft") {
    const tenant = process.env.OAUTH_TENANT_ID;
    if (!tenant) throw new Error("isi OAUTH_TENANT_ID");
    auth = { type: "OAuth2" as const, user, accessToken: await microsoftAccessToken(tenant, clientId, clientSecret) };
  } else if (provider === "google") {
    const refreshToken = process.env.OAUTH_REFRESH_TOKEN;
    if (!refreshToken) throw new Error("isi OAUTH_REFRESH_TOKEN");
    auth = { type: "OAuth2" as const, user, clientId, clientSecret, refreshToken, accessUrl: process.env.OAUTH_TOKEN_URL || undefined };
  } else {
    throw new Error('MAIL_PROVIDER harus "microsoft" atau "google"');
  }

  const host = process.env.SMTP_HOST || (provider === "microsoft" ? "smtp.office365.com" : "smtp.gmail.com");
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host, port, auth,
    secure: port === 465,
    requireTLS: !["localhost", "127.0.0.1"].includes(host), // token tidak boleh lewat tanpa enkripsi
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
}

/** Email notifikasi enquiry (SMTP + OAuth). Dilewati bila MAIL_PROVIDER / NOTIFY_EMAIL kosong. Tidak pernah melempar. */
export async function sendEnquiryMail(d: Record<string, string | null | undefined>) {
  const to = process.env.NOTIFY_EMAIL;
  if (!to) return;
  const rows = Object.entries(d).filter(([, v]) => v).map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(String(v))}</td></tr>`).join("");
  try {
    const transport = await mailTransport();
    if (!transport) return;
    await transport.sendMail({
      from: { name: "Taranova", address: process.env.MAIL_FROM! },
      to: to.split(",").map((a) => a.trim()).filter(Boolean),
      replyTo: d.email ?? undefined,
      subject: `New enquiry: ${d.company}`,
      html: `<table cellpadding="6">${rows}</table>`,
    });
  } catch (e) {
    // Enquiry sudah tersimpan; hanya notifikasinya yang gagal. Pesan saja, tanpa objek yang bisa memuat token.
    console.error("mail failed:", (e as Error).message);
  }
}
