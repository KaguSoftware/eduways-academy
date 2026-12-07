import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // A second, isolated dev server (e.g. a seed-mode QA instance next to the main one) needs its own build dir.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
  // `public/` files are served `max-age=0` by default; brand/UI artwork changes rarely. Production only (no dev/HMR impact).
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    const cache = [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }];
    return [
      { source: "/brand/:path*", headers: cache },
      { source: "/assets/:path*", headers: cache },
    ];
  },
};

export default withNextIntl(nextConfig);
