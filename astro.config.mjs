// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './site.config.mjs';

// Static site. No server, no database (v1).
// Set `site` to the real domain before launch so canonical URLs and
// sitemap/JSON-LD absolute URLs are correct.
export default defineConfig({
  site: SITE.url,
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  integrations: [
    sitemap({
      // ポスター・404 は検索対象から除外
      filter: (page) => !page.includes('/poster') && !page.includes('/404'),
    }),
  ],
});
