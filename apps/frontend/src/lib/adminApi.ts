import { API } from "./config";
import { authClient } from "./authClient";
import { setLogoutReason } from "./sessionFlag";
import { errorFromResponse, networkError } from "./alerts";

async function call(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const r = await fetch(`${API}/api/admin${path}`, { ...init, headers, credentials: "include" }).catch(() => { throw networkError(); });
  const body = await r.json().catch(() => ({}));
  if (r.status === 401) {
    // Sesi tidak berlaku lagi (habis masa atau dicabut): keluar dan minta login ulang.
    if (body.error === "session_expired") setLogoutReason("max");
    void authClient.signOut();
  }
  if (!r.ok) throw errorFromResponse(r.status, body);
  return body;
}

export const adminApi = {
  getSection: (locale: string, key: string) => call(`/content/${locale}/${key}`),
  /** Simpan satu section untuk beberapa bahasa sekaligus: { de: {...}, en: {...} }. */
  saveSection: (key: string, byLocale: Record<string, unknown>) =>
    call(`/content/${key}`, { method: "PUT", body: JSON.stringify(byLocale) }),
  upload: (file: File) => {
    const f = new FormData();
    f.set("file", file);
    return call("/upload", { method: "POST", body: f }) as Promise<{ url: string }>;
  },
  changePassword: (password: string) => call("/password", { method: "PUT", body: JSON.stringify({ password }) }),
  uploadVideo: (file: File) => {
    const f = new FormData();
    f.set("file", file);
    return call("/upload-video", { method: "POST", body: f }) as Promise<{ url: string }>;
  },
  me: () => call("/me") as Promise<Me>,
  users: () => call("/users") as Promise<User[]>,
  createUser: (u: { name: string; email: string; password: string }) => call("/users", { method: "POST", body: JSON.stringify(u) }),
  deleteUser: (id: string) => call(`/users/${id}`, { method: "DELETE" }),
  enquiries: () => call("/enquiries") as Promise<Enquiry[]>,
  setHandled: (id: string, handled: boolean) => call(`/enquiries/${id}`, { method: "PATCH", body: JSON.stringify({ handled }) }),
  remove: (id: string) => call(`/enquiries/${id}`, { method: "DELETE" }),
};

export type Enquiry = {
  id: string; company: string; contact: string; email: string; phone: string | null;
  occupations: string | null; places: string | null; startDate: string | null;
  message: string | null; handled: boolean; createdAt: string;
};

export type Role = "superadmin" | "admin";
export type Me = { expiresAt: string; maxHours: number; role: Role; email: string };
export type User = { id: string; name: string; email: string; role: Role; createdAt: string };
