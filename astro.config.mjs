import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://maxwell-vanderbeek.me',
  output: 'static',
  integrations: [sitemap()],
});
