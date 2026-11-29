import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://yungsamd17.github.io',
  trailingSlash: 'ignore',
  compressHTML: false,
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.replace(/\/$/, '');
        return path !== '/extras' && path !== '/history' && !path.startsWith('/history/') && !path.startsWith('/website/');
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
