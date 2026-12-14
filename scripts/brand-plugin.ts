import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import type { Plugin } from 'vite';
import { brand, brandCss } from '../brand/brand.ts';

const LOGO = 'brand/logo.svg';

/** The home screen icon: the logo mark centred on its tile, with the margin phones need to crop it into any shape. */
async function icon(size: number, file: string) {
  const mark = Math.round(size * 0.58);
  const logo = await sharp(LOGO, { density: 600 }).resize(mark, mark, { fit: 'contain', background: '#0000' }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: brand.logo.background } })
    .composite([{ input: logo }]).png().toFile(`public/icons/${file}`);
}

/** Carries /brand into the page, the app icons and the install screen. */
export function brandPlugin(): Plugin {
  return {
    name: 'brand',
    async buildStart() {
      mkdirSync('public/icons', { recursive: true });
      await Promise.all([icon(512, 'icon-512.png'), icon(192, 'icon-192.png'), icon(180, 'apple-touch-icon.png'), icon(48, 'favicon.png')]);
    },
    configureServer(server) {
      server.watcher.add('brand');
      server.watcher.on('change', (file) => {
        if (file.replaceAll('\\', '/').includes('/brand/')) void server.restart();
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => ({
        html: html.replaceAll('%NAME%', brand.name).replaceAll('%DESCRIPTION%', brand.description).replaceAll('%BAR%', brand.colors.hero),
        tags: [{ tag: 'style', children: brandCss(), injectTo: 'head-prepend' }],
      }),
    },
  };
}

export const manifest = {
  name: brand.name,
  short_name: brand.name,
  description: brand.description,
  lang: 'es',
  display: 'standalone',
  orientation: 'portrait',
  start_url: '/',
  theme_color: brand.colors.hero,
  background_color: brand.colors.hero,
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
} as const;
