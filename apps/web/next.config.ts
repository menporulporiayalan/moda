import type { NextConfig } from 'next'

const config: NextConfig = {
  transpilePackages: ['@moda/api-client', '@moda/design', '@moda/domain'],
  poweredByHeader: false,
  async rewrites() {
    const {NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key} = process.env
    if (Boolean(url) !== Boolean(key)) throw Error('Set both public Supabase variables')
    if (url && key) return []
    const origin = process.env.MODA_API_ORIGIN || 'http://127.0.0.1:8000'
    return { beforeFiles: [{ source: '/api/:path*', destination: origin + '/api/:path*' }], afterFiles: [], fallback: [] }
  },
}

export default config
