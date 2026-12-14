import type { NextConfig } from "next";

// One Vercel project serves this app under /rfi-drafter (see the root
// vercel.json). Local `npm run dev` keeps the root path.
const basePath = process.env.VERCEL ? "/rfi-drafter" : "";

const nextConfig: NextConfig = {
  basePath,
};

export default nextConfig;
