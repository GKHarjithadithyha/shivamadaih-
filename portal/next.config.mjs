const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321");
// Address of the separate admin portal, if there is one. Empty keeps staff on this deployment.
const adminPortal = (process.env.ADMIN_PORTAL_URL || "").trim().replace(/\/+$/, "");

/** @type {import("next").NextConfig} */
const nextConfig = {
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 2 },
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
  ],
  headers: async () => [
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
