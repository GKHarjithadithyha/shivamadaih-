// The public site's settings (images, sharp, security headers), with admin-only addresses.
import base from "../portal/next.config.mjs";

/** @type {import("next").NextConfig} */
const nextConfig = {
  ...base,
  outputFileTracingRoot: process.cwd(),
  // Both stop `next dev` writing an AGENTS.md into this folder; portal/ keeps its own.
  agentRules: false,
  experimental: { ...base.experimental, agentUpgrade: false },
  // The sign-in page forwards a signed-in staff member to the dashboard.
  redirects: async () =>
    ["/", "/office-access"].map((source) => ({
      source,
      destination: "/admin/login",
      permanent: false,
    })),
  headers: async () => [
    ...(await base.headers()),
    { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
  ],
};

export default nextConfig;
