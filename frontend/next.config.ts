import type { NextConfig } from "next";

// Server-side target of the same-origin proxy (/api/v1/* -> backend). Baked into the routes manifest
// at build time, so in Docker it is passed as a build arg (e.g. http://api:8000).
const INTERNAL_API_URL = (process.env.INTERNAL_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");
// browser-facing origin of the backend (for links such as /api-docs -> live Swagger)
const PUBLIC_API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  // the runner image does not get INTERNAL_API_URL at runtime: bake it in for server components / sitemap
  // (referenced only from server code, so it never reaches a browser bundle)
  env: { NJA_INTERNAL_API_URL: INTERNAL_API_URL },
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  // keep static generation light: low-RAM machines / CI runners OOM with parallel workers
  experimental: { cpus: 1, workerThreads: false },
  // security headers from the app itself: the hosting proxy (Caddy, Coolify/Traefik) may not add them
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          // no clickjacking; the Mini App (/tg) must still open inside Telegram Web
          { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org; base-uri 'self'; object-src 'none'; form-action 'self'" },
        ],
      },
    ];
  },
  // the live Swagger UI of the backend (FastAPI /docs)
  async redirects() {
    return [
      { source: "/api-docs", destination: `${PUBLIC_API_ORIGIN}/docs`, permanent: false },
      { source: "/api-docs.html", destination: `${PUBLIC_API_ORIGIN}/docs`, permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${INTERNAL_API_URL}/api/v1/:path*` }];
  },
};

export default nextConfig;
