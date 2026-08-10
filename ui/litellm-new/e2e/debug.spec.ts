import { test, expect } from '@playwright/test';

test('debug login page', async ({ page }) => {
  await page.goto('login', { waitUntil: 'networkidle', timeout: 90000 });
  await page.screenshot({ path: 'e2e/debug-login.png', fullPage: true });
  console.log('URL:', page.url());
  console.log('Title:', await page.title());
  const body = await page.content();
  console.log('Body length:', body.length);
  console.log('Body snippet:', body.substring(0, 500));
});
