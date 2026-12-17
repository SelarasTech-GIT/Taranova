/** Aturan password admin: hanya panjang minimum dan maksimum. Mengembalikan pesan kesalahan atau null. */
export function passwordProblem(password: string, min: number): string | null {
  if (password.length < min) return `Use at least ${min} characters.`;
  if (password.length > 128) return "Use at most 128 characters.";
  return null;
}
