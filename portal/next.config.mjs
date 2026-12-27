const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321");
// Address of the separate admin portal, if there is one. Empty keeps staff on this deployment.
const adminPortal = (process.env.ADMIN_PORTAL_URL || "").trim().replace(/\/+$/, "");

/** @type {import("next").NextConfig} */
const nextConfig = {
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 2 },
  // Public pages are renewed about once a minute while they have visitors (`revalidate`). One that
  // nobody opened for five minutes is built again first, so archived content does not come back.
  expireTime: 300,
  serverExternalPackages: ["sharp"],
  images: {
    // Only public buckets of this project can be resized. Private evidence never matches.
    remotePatterns: [new URL("/storage/v1/object/public/**", supabase)],
    // A local Supabase stack runs on the loopback address, which Next.js refuses by default.
    dangerouslyAllowLocalIP: supabase.hostname === "127.0.0.1",
  },
  // Earlier Tamil addresses keep working: they open the English page.
  redirects: async () => [
    // Unlisted staff entry. The login page forwards a signed-in staff member to the dashboard.
    { source: "/office-access", destination: `${adminPortal}/admin/login`, permanent: false },
    { source: "/ta", destination: "/", permanent: true },
    { source: "/ta/:path*", destination: "/:path*", permanent: true },
    // "/" is the English home page, except for a visitor who last read Kannada. An address with a
    // code belongs to an auth email, see app/(site)/layout.tsx.
    {
      source: "/",
      has: [{ type: "cookie", key: "site_lang", value: "kn" }],
      missing: [{ type: "query", key: "code" }],
      destination: "/kn",
      permanent: false,
    },
    { source: "/auto", destination: "/", permanent: false },
  ],
  // First visit: /auto opens the home page in the office's default language.
  rewrites: async () => ({
    beforeFiles: [
      {
        source: "/",
        missing: [
          { type: "cookie", key: "site_lang" },
          { type: "query", key: "code" },
        ],
        destination: "/auto",
      },
    ],
  }),
  headers: async () => [
    // Photographs and film that keep their name when someone replaces them.
    {
      source: "/:file(.*\\.(?:webp|mp4))",
      headers: [
        { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
      ],
    },
    // Named after their content, so a stored copy never becomes wrong.
    {
      source: "/gallery/:set/:size(full|thumbs|tiles)/:file",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
    { source: "/office-access", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};

export default nextConfig;
