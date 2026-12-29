import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * Sent with every page and API answer, on Vercel and on our own server alike. No other site
 * may show Sulalah inside a frame (a fake page over a real one), browsers must not guess file
 * types, and links out carry only our domain, never a view or invite link.
 */
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  ...(process.env.NEXT_PUBLIC_APP_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
];

const config: NextConfig = {
  // The Riyadh server runs the app from a self-contained folder (deploy/riyadh, apps/web/Dockerfile).
  // Vercel ignores this and builds as before.
  ...(process.env.NEXT_OUTPUT === 'standalone'
    ? {
        output: 'standalone' as const,
        outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
      }
    : {}),
  transpilePackages: [
    '@sulalah/ui',
    '@sulalah/tree-svg',
    '@sulalah/tree-engine',
    '@sulalah/domain',
    '@sulalah/billing',
    '@sulalah/messaging',
    '@sulalah/keys',
  ],
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
