import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets phones / the ESP32 on the same Wi-Fi open the dev server by the PC's IP (dev only).
  // *.trycloudflare.com = Cloudflare quick-tunnel links.
  allowedDevOrigins: ["192.168.1.18", "192.168.*.*", "*.trycloudflare.com"],
  // Hide the Next.js "N" dev badge (it never appears in production anyway).
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
