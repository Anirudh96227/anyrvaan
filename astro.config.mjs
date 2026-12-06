// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';

// Placeholder production domain — update once real hosting/DNS is set up.
// Sitemap and canonical/OG URLs are generated from this.
const SITE_URL = 'https://anyrvaan.com';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  // /studio was folded into /contact — one page now covers who I am and how
  // to reach me. Kept as a redirect so old links and anything already indexed
  // still land somewhere real.
  redirects: {
    // V3: Contact became About, and the Blog became the Journal.
    '/studio': '/about#contact',
    '/contact': '/about#contact',
    '/blog': '/journal',
  },
  integrations: [sitemap(), react()],
  vite: {
    plugins: [tailwindcss()],
  }
});