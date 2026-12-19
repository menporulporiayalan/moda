import type { NextConfig } from 'next'

const config: NextConfig = {
  transpilePackages: ['@moda/api-client', '@moda/design', '@moda/domain'],
  poweredByHeader: false,
  async rewrites() {
    const origin = process.env.MODA_API_ORIGIN || 'http://127.0.0.1:8000'
    return [{ source: '/api/:path*', destination: origin + '/api/:path*' }]
  },
}

export default config
