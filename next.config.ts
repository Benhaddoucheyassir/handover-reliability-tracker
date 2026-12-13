import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  async rewrites() {
    if (process.env.NODE_ENV === 'development') {
      return [
        {
          source: '/api/py/:path*',
          destination: 'http://127.0.0.1:8000/api/py/:path*',
        },
      ];
    }
    return [];
  },
};

export default nextConfig;
