// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';

// Sitemap and canonical/OG URLs are generated from this.
const SITE_URL = 'https://anyrvaan.com';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  // Cloudflare Pages serves permanent redirects from public/_redirects.
  // Keep the same destinations for local development and static previews.
  redirects: {
    '/studio': '/about/',
    '/contact': '/about/#contact',
    '/blog': '/journal/',
    '/work/metro': '/work/',
    '/work/effects-library': '/work/',
    '/work/sketch-to-video': '/work/',
  },
  integrations: [sitemap({ filter: (page) => !new URL(page).pathname.startsWith('/microtools') }), react()],
  vite: {
    plugins: [tailwindcss()],
  }
});