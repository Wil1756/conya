import type { NextConfig } from "next";

// One Vercel project serves this app under /photo-report (see the root
// vercel.json). Local `npm run dev` keeps the root path.
const basePath = process.env.VERCEL ? "/photo-report" : "";

const nextConfig: NextConfig = {
  basePath,
  poweredByHeader: false,
};

export default nextConfig;
