/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {},
  async rewrites() {
    return [
      // Rewrite bare token URL to the static index.html (Next.js strips trailing slashes)
      {
        source: '/pf/:token',
        destination: '/pf/:token/index.html',
      },
      // Static demo page (public/lisalearns/index.html)
      {
        source: '/lisalearns',
        destination: '/lisalearns/index.html',
      },
      // The Brass Menagerie: the storefront a local model built (apps/localmodeltest).
      // A small Node + SQLite service on this host, display mode only. See ops/systemd/brass-menagerie.service
      {
        source: '/localmodeltest',
        destination: 'http://127.0.0.1:4173/',
      },
      {
        source: '/localmodeltest/:path*',
        destination: 'http://127.0.0.1:4173/:path*',
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
      {
        // Private podcast feed — noindex on all paths under /pf/
        source: '/pf/(.*)',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
};
export default nextConfig;
