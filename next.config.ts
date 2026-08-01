import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  serverExternalPackages: ['@earendil-works/pi-ai', '@earendil-works/pi-coding-agent'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'oaidalleapiprodscus.blob.core.windows.net',
      },
      {
        protocol: 'https',
        hostname: '**.openai.com',
      },
    ],
  },
}

export default nextConfig
