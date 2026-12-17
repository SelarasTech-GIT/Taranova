import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"; // kosong = domain yang sama
const apiInternal = process.env.API_INTERNAL_URL || api || "http://localhost:4000";

// Content-Security-Policy. 'unsafe-inline' pada script diperlukan oleh skrip bawaan Next.js (tanpa nonce);
// pengetatan lebih lanjut (nonce) bisa menyusul.
const cspFor = (frameAncestors: string) => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${api}${isDev ? " ws: http://localhost:*" : ""}`,
  // 'self' = pratinjau editor admin; YouTube/Vimeo = video Referenzen; lainnya: formulir Microsoft Forms yang disematkan (lihat src/lib/forms.ts)
  "frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com https://forms.office.com https://forms.cloud.microsoft https://forms.microsoft.com",
  `frame-ancestors ${frameAncestors}`, // tidak boleh disematkan di situs lain (clickjacking)
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspFor("'none'") },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pratinjau editor admin: hanya boleh tampil dalam iframe dari domain sendiri (aturan terakhir menimpa).
      { source: "/admin/preview", headers: [
        { key: "Content-Security-Policy", value: cspFor("'self'") },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
      ] },
    ];
  },
  async redirects() {
    return [
      { source: "/en/impressum", destination: "/en/legal-notice", permanent: true },
      { source: "/en/datenschutz", destination: "/en/privacy-policy", permanent: true },
      { source: "/en/cookies", destination: "/en/cookie-policy", permanent: true },
    ];
  },
  // Gambar yang diupload disimpan oleh API; situs menyajikannya dari domainnya sendiri.
  async rewrites() {
    return [{ source: "/uploads/:path*", destination: `${apiInternal}/uploads/:path*` }];
  },
  // Sembunyikan ikon "N" Next.js Dev Tools di pojok layar saat `npm run dev` (error tetap ditampilkan).
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    localPatterns: [{ pathname: "/uploads/**", search: "" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
