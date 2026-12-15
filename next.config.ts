import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  devIndicators: false, // the developer badge covers the settings button
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
};

// Connects next-intl to src/i18n/request.ts.
export default createNextIntlPlugin()(nextConfig);
