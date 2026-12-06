// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // TODO: set once the domain is decided (needed for sitemap/canonical URLs).
  // site: 'https://example.com',
  i18n: {
    locales: ['de', 'en'],
    defaultLocale: 'de',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
