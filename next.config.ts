import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // خروجی مستقل برای استقرار سبک (کانتینر/ابر) — next start عادی هم بدون تغییر کار می‌کند
  output: "standalone",
};

export default nextConfig;
