import { test, expect } from '@playwright/test';

test.describe('账号信息', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('account');
  });

  test('should display account page', async ({ page }) => {
    await expect(page.locator('h2.page-title').first()).toHaveText('账号信息');
    await expect(page.getByText('用户ID').first()).toBeVisible();
  });

  test('should logout successfully', async ({ page }) => {
    await page.getByRole('button', { name: '退出登录' }).first().click();
    await page.waitForURL('**/login');
    await expect(page).toHaveURL(/\/login/);
  });
});
