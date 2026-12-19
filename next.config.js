/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_CATALOG_REVIEW: process.env.VERCEL_ENV === 'preview' &&
      process.env.VERCEL_GIT_COMMIT_REF === 'redesign/discovery-studio' ? '1' : '0',
  },
  poweredByHeader: false,
  // Ensure metadata is in <head> for crawlers/bots (Next 15 streams metadata by default)
  htmlLimitedBots: /.*/,
  
  async headers() {
    // nosniff + HSTS live only on `/:path*` so HTML routes do not send them twice.
    const securityHeaders = [
      {
        key: 'X-DNS-Prefetch-Control',
        value: 'on'
      },
      {
        key: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin'
      },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()'
      },
    ];

    // The Content-Security-Policy header is set in middleware.ts (static
    // policy, no per-request nonce). See lib/csp.ts.

    // One anti-framing pair: CSP frame-ancestors none (middleware.ts) + X-Frame-Options DENY.
    const xFrameOptions = {
      key: 'X-Frame-Options',
      value: 'DENY'
    };
    return [
      {
        // Apply on every path, including /_next/*
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          xFrameOptions,
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains'
          },
        ],
      },
      {
        // HTML routes only — do not attach CSP to hashed /_next/static assets
        source: '/((?!_next/).*)',
        headers: securityHeaders,
      },
      {
        source: '/',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' }],
      },
      // These routes read searchParams, so Next renders them per request
      // (Cache-Control: private, no-store) and skips the route revalidate window.
      // The HTML is public catalog data only: no cookies, sessions, or admin state.
      // Vercel's CDN cache key includes the full URL, so ?persona=, ?free=1,
      // ?tools=, and the other filters stay separate entries.
      // Vercel-CDN-Cache-Control applies only to Vercel's edge, not to browsers.
      // Do not add /admin, /api, or /go: those depend on auth, mutations, or click logs.
      ...[
        '/category/:slug',
        '/budget',
        '/personas/:slug',
        '/tools',
        '/compare',
        '/finder',
      ].map((source) => ({
        source,
        // Never share an HTML response containing a visitor's search words.
        missing: [{ type: 'query', key: 'q' }],
        headers: [
          {
            key: 'Vercel-CDN-Cache-Control',
            value: 'max-age=300, stale-while-revalidate=3600'
          },
        ],
      })),
      {
        source: '/tools',
        has: [{ type: 'query', key: 'q' }],
        headers: [
          { key: 'Vercel-CDN-Cache-Control', value: 'private, no-store' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ];
  },

  images: {
    formats: ['image/webp'],
    unoptimized: process.env.NODE_ENV === 'production',
    remotePatterns: [],
  },

  async redirects() {
    return [
      {
        source: '/advertise/intake',
        destination: '/advertise/request',
        permanent: false,
      },
      {
        source: '/agents',
        destination: '/tools',
        permanent: true,
      },
      {
        source: '/toolkit',
        destination: '/budget',
        permanent: true,
      },
      {
        source: '/category/content',
        destination: '/category/writing',
        permanent: true,
      },
      {
        source: '/category/ai-models',
        destination: '/category/local-open-source',
        permanent: true,
      },
      {
        source: '/faq',
        destination: '/about',
        permanent: true,
      },
      {
        source: '/get-started',
        destination: '/',
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
