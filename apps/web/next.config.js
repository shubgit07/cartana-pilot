/** @type {import('next').NextConfig} */
const defaultDemoMode =
  process.env.VERCEL === "1" && !process.env.CARTANA_API_ORIGIN ? "true" : "false";

const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  // Allow Next to transpile the local shared package from the monorepo.
  transpilePackages: ["@cartana/shared"],
  // Pass through the API base URL and demo fallback flag at build time.
  env: {
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || "/api",
    NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE || defaultDemoMode,
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: (process.env.CARTANA_API_ORIGIN ||
          (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "https://cartana-api.onrender.com")).replace(/\/$/, "") + "/:path*",
      },
    ];
  },
};

module.exports = nextConfig;
