// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';
import { siteOrigin } from './src/lib/site/seo.ts';

// https://astro.build/config
export default defineConfig({
	site: siteOrigin,
	trailingSlash: 'always',
	adapter: cloudflare({
		// Keep static page prerender on Node; API routes still run on Workers.
		prerenderEnvironment: 'node',
		// Resize/optimize <Image /> assets at build time (sharp), not via the CF Images binding.
		// Without this, logo WebPs stayed 192×192 while rendering at 32px.
		imageService: 'compile',
	}),
	redirects: {
		'/news': '/',
		'/partnerships': '/contact/',
		'/support': '/contact/',
		'/legal/acceptable-use': '/legal/terms/',
		'/legal/security': '/legal/privacy/',
		'/legal/cookies': '/legal/privacy/',
	},
	build: {
		format: 'directory',
		// Inline CSS into <style> to eliminate the render-blocking stylesheet round-trip.
		// Tailwind + latin font faces stay modest; marketing pages benefit more than they pay in HTML size.
		inlineStylesheets: 'always',
	},
	integrations: [
		sitemap({
			filter: (page) =>
				!page.includes('/404') &&
				!page.endsWith('/signup/') &&
				!page.endsWith('/signup'),
		}),
	],
	vite: {
		plugins: [tailwindcss()],
	},
});
