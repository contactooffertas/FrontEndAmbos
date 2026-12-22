import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [
      { source: "/eliminausuario", destination: "/eliminaUsuario" },
    ] };
  },
  images: {
    qualities: [68, 72, 75],
    formats: ['image/webp'],
  },
};

export default nextConfig;
