import { videoEmbed } from "@/lib/video";

const BOX = "flex min-h-[220px] flex-[1_1_480px] flex-col items-center justify-center gap-4 overflow-hidden rounded-xl border border-navy-line border-t-gold bg-navy-deep";

/**
 * Kotak video Referenzen. Video (file sendiri atau YouTube/Vimeo) diputar otomatis tanpa suara;
 * suara dinyalakan pengunjung lewat kontrol. Tanpa video: placeholder.
 * Catatan hukum: iframe YouTube/Vimeo dimuat tanpa persetujuan pengunjung (keputusan pemilik situs,
 * lihat MIGRATION.md "Sebelum rilis").
 */
export function VideoBox({ video }: { video: { title: string; hint: string; url?: string; file?: string } }) {
  if (video.file) {
    return (
      <div className={BOX}>
        {/* autoplay hanya diizinkan browser bila tanpa suara (muted) */}
        <video src={video.file} autoPlay muted controls playsInline preload="auto" className="block aspect-video w-full bg-black" aria-label={video.title} />
      </div>
    );
  }
  const embed = videoEmbed(video.url);
  if (embed) {
    return (
      <div className={BOX}>
        <iframe src={embed.src} title={video.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen
          className="block aspect-video w-full border-0" />
      </div>
    );
  }
  return (
    <div className={`${BOX} p-8`}>
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-gold">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="#C08E43" /></svg>
      </span>
      <p className="m-0 font-medium text-white">{video.title}</p>
      <p className="m-0 text-[13px] text-mist">{video.hint}</p>
    </div>
  );
}
