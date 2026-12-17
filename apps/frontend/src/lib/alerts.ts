/**
 * Semua pesan pop-up dashboard admin (SweetAlert2), selalu dalam bahasa Inggris yang mudah dipahami.
 * Error dari server diterjemahkan dulu lewat `friendly()`, jadi pengguna tidak pernah melihat kode teknis.
 */
import type { SweetAlertIcon, SweetAlertOptions } from "sweetalert2";

/** Error yang sudah siap ditampilkan: judul + penjelasan. */
export class FriendlyError extends Error {
  constructor(public title: string, message: string, public status = 0) {
    super(message);
  }
}

const UNKNOWN = { title: "Something went wrong", text: "Please try again. If it keeps happening, reload the page." };

/** Pesan server (bahasa teknis) -> pesan untuk manusia. */
const SERVER: Record<string, { title: string; text: string }> = {
  unauthorized: { title: "Please sign in again", text: "You are no longer signed in. Please sign in and try again." },
  session_expired: { title: "Your session has ended", text: "For your security, you were signed out. Please sign in again." },
  forbidden: { title: "Not allowed", text: "Your account doesn't have permission to do this." },
  "not found": { title: "Not found", text: "This item no longer exists. Please reload the page." },
  "invalid id": { title: "Not found", text: "This item no longer exists. Please reload the page." },
  "bad params": { title: "Couldn't save", text: "This page seems to be out of date. Please reload it and try again." },
  "bad request": { title: "Couldn't save", text: "This page seems to be out of date. Please reload it and try again." },
  "body must be an object": { title: "Couldn't save", text: "This page seems to be out of date. Please reload it and try again." },
  invalid: { title: "Couldn't save", text: "Some information is missing or not valid. Please check it and try again." },
  "request too large": { title: "Too much content", text: "This section is too large to save. Please shorten some of the texts." },
  "file required": { title: "No file selected", text: "Please choose a file to upload." },
  "file too large (max 4 MB)": { title: "Image too large", text: "Please choose an image smaller than 4 MB." },
  "unsupported image (use JPG, PNG, WebP or AVIF)": { title: "Image type not supported", text: "Please choose a JPG, PNG, WebP or AVIF image." },
  "unsupported video (use MP4 or WebM)": { title: "Video type not supported", text: "Please choose an MP4 or WebM video." },
  "Please enter a name and a valid email.": { title: "Check the details", text: "Please enter a name and a valid email address." },
  "An account with this email already exists.": { title: "Email already in use", text: "There is already an account with this email address." },
  "You cannot delete your own account.": { title: "Not possible", text: "You can't delete the account you are signed in with." },
  "A superadmin cannot be deleted here.": { title: "Not possible", text: "Superadmin accounts can't be deleted from the dashboard." },
  "Use at most 128 characters.": { title: "Password too long", text: "Please use at most 128 characters." },
};

/** Ubah respons gagal dari API menjadi FriendlyError. */
export function errorFromResponse(status: number, body: { error?: string }): FriendlyError {
  const known = body.error ? SERVER[body.error] : undefined;
  if (known) return new FriendlyError(known.title, known.text, status);
  if (body.error?.startsWith("file too large")) return new FriendlyError("Video too large", `Please choose a smaller file (${body.error.replace(/^file too large \(|\)$/g, "")}).`, status);
  if (body.error?.startsWith("Use at least")) return new FriendlyError("Password too short", body.error.replace("Use", "Please use"), status);
  if (status === 413) return new FriendlyError("File too large", "Please choose a smaller file.", status);
  if (status === 429) return new FriendlyError("Too many attempts", "Please wait a minute and try again.", status);
  if (status >= 500) return new FriendlyError("Something went wrong on our side", "Please try again in a moment. If it keeps happening, contact your website administrator.", status);
  return new FriendlyError(UNKNOWN.title, UNKNOWN.text, status);
}

export const networkError = () =>
  new FriendlyError("Can't reach the server", "Please check your internet connection and try again.");

/** Apa pun yang ditangkap -> judul + teks yang bisa dipahami. */
export function friendly(e: unknown): { title: string; text: string } {
  if (e instanceof FriendlyError) return { title: e.title, text: e.message };
  if (e instanceof TypeError) return { title: "Can't reach the server", text: "Please check your internet connection and try again." };
  return UNKNOWN;
}

// ---------- tampilan ----------

const base: SweetAlertOptions = {
  buttonsStyling: false,
  customClass: {
    popup: "!rounded-xl !font-sans",
    title: "!font-serif !font-normal !text-navy",
    htmlContainer: "!text-ink-2",
    actions: "!gap-3",
    confirmButton: "min-h-11 rounded-lg bg-navy px-6 font-semibold text-white",
    cancelButton: "min-h-11 rounded-lg border border-line bg-white px-6 font-semibold text-navy",
  },
  returnFocus: true,
};

async function swal() {
  return (await import("sweetalert2")).default;
}

/** Pesan modal (info, peringatan, error). */
export async function showMessage(icon: SweetAlertIcon, title: string, text: string) {
  const Swal = await swal();
  await Swal.fire({ ...base, icon, title, text, confirmButtonText: "OK" });
}

export const showError = async (e: unknown) => {
  // Tidak login lagi: layar login sudah muncul dengan penjelasannya sendiri.
  if (e instanceof FriendlyError && e.status === 401) return;
  const m = friendly(e);
  await showMessage("error", m.title, m.text);
};

/** Notifikasi singkat di pojok kanan atas yang hilang sendiri (untuk aksi berhasil). */
export async function toast(text: string) {
  const Swal = await swal();
  void Swal.fire({
    toast: true, position: "top-end", icon: "success", title: text, showConfirmButton: false,
    timer: 3000, timerProgressBar: true, customClass: { popup: "!font-sans" },
  });
}

/** Konfirmasi sebelum aksi penting. Mengembalikan true bila pengguna setuju. */
export async function confirmAction(opts: { title: string; text: string; confirm: string; cancel?: string; danger?: boolean }) {
  const Swal = await swal();
  const r = await Swal.fire({
    ...base,
    icon: opts.danger ? "warning" : "question",
    title: opts.title,
    text: opts.text,
    showCancelButton: true,
    confirmButtonText: opts.confirm,
    cancelButtonText: opts.cancel ?? "Cancel",
    focusCancel: !!opts.danger,
    reverseButtons: true,
    customClass: {
      ...base.customClass as object,
      confirmButton: `min-h-11 rounded-lg px-6 font-semibold text-white ${opts.danger ? "bg-[#b42318]" : "bg-navy"}`,
    },
  });
  return r.isConfirmed;
}
