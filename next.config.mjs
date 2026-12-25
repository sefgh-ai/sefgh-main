import { fileURLToPath } from "url";
import { dirname } from "path";
import { PROXY_AREAS } from "./src/lib/go-areas.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// connect-src names wss://*.supabase.co because https: does not cover
// websockets, and Supabase Realtime is one (R-104).
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.github.com https://vitals.vercel-insights.com https:; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

// P7-02 public reads have no Next handler; the Go origin is required.
// Other routes retain their opt-in switch until their own retirement step.
const publicGoRoutes = [
  "/api/github/search", "/api/github/languages", "/api/github/trending",
  "/api/github/trending-developers", "/api/github/repo",
  "/api/github/repo/:owner/:repo", "/api/github/contents/:owner/:repo",
];
// P7-03 shares retain their Go behavior with the same origin requirement.
const shareGoRoutes = [
  "/api/share/:token", "/api/share/:token/fork", "/api/conversations/:id/share",
];
// P7-04 the caller's own reads (activity, starred) likewise: Go only, bearer
// only (src/lib/supabase/session-fetch.js sends it). PERF-002 adds Home's
// starred count, which has only a Go implementation.
const userReadGoRoutes = ["/api/activity", "/api/repo/starred", "/api/repo/starred/count"];
// P7-05 repository interactions: Go only, bearer only, the same origin
// requirement.
const interactionGoRoutes = [
  "/api/repo/collect", "/api/repo/vote", "/api/repo/rating",
  "/api/repo/comments/vote", "/api/repo/comments", "/api/repo/videos",
];
// P7-06 avatar upload: Go only, bearer only. Go is then the only upload
// writer, as the R-095 lock protocol requires.
const avatarGoRoutes = ["/api/upload-avatar"];
// P7-08a search history and onboarding: their browser modules
// (src/lib/supabase/) ask only Go, so the rewrite no longer has a switch.
const browserDataGoRoutes = ["/api/search-history", "/api/search-history/:path*", "/api/onboarding"];
// P7-09a topics is fixed; only AI routes and Scout's chat retain route-name
// opt-ins.
const topicsGoRoutes = ["/api/trending/topics"];
// SCOUT-ON-001: Scout on the search page, for visitors too. It asks no AI
// model, and exact matches show whether it answers or not. To switch it off
// again, empty this list and deploy.
const scoutGoRoutes = ["/api/search/scout"];
const goBackendRoutes = {
  "ai-suggestions": "/api/ai/suggestions",
  "ai-enhance-query": "/api/ai/enhance-query",
  // Go accepts a Supabase bearer only, not the session cookie Next.js reads.
  // The browser sends the bearer (src/lib/ai/chat-request.js).
  "ai-chat": "/api/ai/chat",
  // SCOUT-001: the chat that searches GitHub, which has only a Go
  // implementation. Until it is named here the page asks ai-chat instead
  // (src/lib/ai/scout-request.js).
  "ai-scout": "/api/ai/scout",
};

// P7-08b the Go data proxy's areas (DATA-PROXY-001), from
// src/lib/go-areas.mjs: the Supabase clients always send these tables there,
// so the rewrite no longer has a switch.
const dataProxyGoRoutes = Object.keys(PROXY_AREAS).map((area) => `/api/data/${area}/:path*`);

function goBackendRewrites() {
  const origin = (process.env.SEFGH_GO_API_URL || "").replace(/\/+$/, "");
  if (!origin) return [];
  const listed = (setting) => (setting || "").split(",").map((name) => name.trim());
  const enabled = listed(process.env.SEFGH_GO_ROUTES);
  const routes = Object.entries(goBackendRoutes)
    .filter(([name]) => enabled.includes(name))
    .map(([, path]) => ({ source: path, destination: `${origin}${path}` }));
  // New hashed-key endpoints replace the legacy plaintext flow only after
  // the existing UI opt-in. Go runtime/accounting activation is independent.
  const keys = process.env.NEXT_PUBLIC_SEFGH_KEYS_V1 === '1'
    ? ['/api/v1/keys', '/api/v1/keys/:selector', '/api/v1/search']
      .map((path) => ({ source: path, destination: `${origin}${path}` }))
    : [];
  return [...[...publicGoRoutes, ...shareGoRoutes, ...userReadGoRoutes, ...interactionGoRoutes, ...avatarGoRoutes, ...browserDataGoRoutes, ...dataProxyGoRoutes, ...topicsGoRoutes, ...scoutGoRoutes].map(path => ({ source: path, destination: `${origin}${path}` })), ...routes, ...keys];
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The local production forwarding probe must not replace a developer's build.
  distDir: process.env.SEFGH_KEYS_UI_PROBE === '1' ? '.next-key-ui-probe' : process.env.SEFGH_FORWARDING_PROBE === '1' ? '.next-forwarding-probe' : '.next',
  reactCompiler: false, // Disabled - causing 50s+ compile times
  compress: true,
  poweredByHeader: false,

  modularizeImports: {
    'lucide-react': {
      transform: 'lucide-react/dist/esm/icons/{{kebabCase member}}',
    },
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },

  // LEGAL-001 (owner, 2026-12-08): /terms is the one Terms page. The second
  // document at /terms-of-use is retired; old links land on /terms.
  async redirects() {
    return [
      { source: '/terms-of-use', destination: '/terms', permanent: true },
      // CONTENT-001 (owner's pick K2): one list of changes, the Changelog.
      { source: '/news', destination: '/versions', permanent: true },
    ];
  },

  // beforeFiles rewrites run before route handlers, so an enabled route is
  // served by Go even though its route.js still exists.
  async rewrites() {
    return { beforeFiles: goBackendRewrites() };
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        port: "",
        pathname: "/storage/**",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.googleusercontent.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "api.qrserver.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "randomuser.me",
        port: "",
        pathname: "/**",
      },
    ],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
  },

  // Turbopack config moved out of `experimental` in Next.js 16.
  turbopack: {
    root: __dirname,
  },

  experimental: {
    // OLD-UI-002: only packages the app imports. lucide-react, the Radix and
    // Hero icons, three, @react-three/* and framer-motion are gone or unused.
    optimizePackageImports: [
      'recharts',
      'sonner',
    ],
  },
};

export default nextConfig;
