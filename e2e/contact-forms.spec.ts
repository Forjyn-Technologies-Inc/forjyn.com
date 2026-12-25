import { expect, test } from '@playwright/test';

const TURNSTILE_ERROR = /complete the security check/i;

test.describe('Contact page forms', () => {
	test('demo form blocks empty submit with native validation', async ({ page }) => {
		await page.goto('/contact/');
		await page.getByRole('button', { name: 'Request a Demo' }).click();
		await expect(page.locator('#demo-first-name')).toBeFocused();
	});

	test('general form submit without Turnstile shows API error status', async ({ page }) => {
		await page.goto('/contact/');

		const generalForm = page.locator('form[data-contact-form]:has(#contact-name)');

		await generalForm.locator('#contact-name').fill('Playwright Smoke Test');
		await generalForm.locator('#contact-email').fill('playwright-smoke@example.com');
		await generalForm.locator('#contact-role').selectOption('Startup');
		await generalForm.locator('#contact-subject').selectOption('Other');
		await generalForm.locator('#contact-message').fill('Automated smoke test — please disregard.');

		const responsePromise = page.waitForResponse(
			(res) =>
				res.url().includes('/api/contact') &&
				res.request().method() === 'POST' &&
				res.headers()['content-type']?.includes('application/json'),
		);

		await generalForm.getByRole('button', { name: 'Submit Message' }).click();

		const response = await responsePromise;
		expect(response.status()).toBe(403);
		const body = (await response.json()) as { ok?: boolean; error?: string };
		expect(body.ok).toBe(false);
		expect(body.error).toMatch(TURNSTILE_ERROR);

		const status = generalForm.locator('[data-form-status]');
		await expect(status).toHaveAttribute('data-state', 'error', { timeout: 10_000 });
		await expect(status).toContainText(TURNSTILE_ERROR);
	});
});