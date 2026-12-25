import { defineConfig, devices } from '@playwright/test';

/** Override to smoke-test production, e.g. PLAYWRIGHT_BASE_URL=https://forjyn.com */
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4322';

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: false,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	workers: 1,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL,
		trace: 'on-first-retry',
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: process.env.PLAYWRIGHT_BASE_URL
		? undefined
		: {
				command:
					'npx astro preview stop || true; npm run build && npm run preview -- --host 127.0.0.1 --port 4322 --force',
				url: baseURL,
				reuseExistingServer: !process.env.CI,
				timeout: 180_000,
				env: {
					/** Loopback origin for Playwright; merged into Worker at preview via allowedOrigins. */
					ALLOWED_ORIGINS: 'http://127.0.0.1:4322,https://forjyn.com,https://www.forjyn.com',
				},
			},
});