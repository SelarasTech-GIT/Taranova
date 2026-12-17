/** Link YouTube/Vimeo -> alamat embed (mode privasi). Link lain: null. */
export function videoEmbed(raw?: string): { provider: "YouTube" | "Vimeo"; src: string } | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^(www|m)\./, "");
  const id = /^[\w-]{6,20}$/;
  let yt: string | null = null;
  if (host === "youtu.be") yt = u.pathname.slice(1);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    yt = u.pathname === "/watch" ? u.searchParams.get("v") : u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? null;
  }
  if (yt && id.test(yt)) return { provider: "YouTube", src: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=1&playsinline=1&rel=0` };
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const vm = u.pathname.match(/(?:^|\/)(\d{6,12})(?:\/|$)/)?.[1];
    if (vm) return { provider: "Vimeo", src: `https://player.vimeo.com/video/${vm}?autoplay=1&muted=1&playsinline=1&dnt=1` };
  }
  return null;
}
