import { test, expect } from '@playwright/test';

test.describe('日志页面', () => {
  test('should display request logs page', async ({ page }) => {
    await page.goto('request-logs');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: '大模型访问记录' })).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  test('should display audit logs page', async ({ page }) => {
    await page.goto('audit-logs');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: '审计日志' })).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });
});
