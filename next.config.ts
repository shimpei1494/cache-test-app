import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js 16 の use cache ディレクティブを有効化
  cacheComponents: true,
  // キャッシュ検証のためログを有効化
  logging: {
    fetches: {
      fullUrl: true,
    },
  },

  experimental: {
    // 必要に応じて設定
  },
};

export default nextConfig;
