import path from 'node:path';
import type { NextConfig } from 'next';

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
};

export default config;
