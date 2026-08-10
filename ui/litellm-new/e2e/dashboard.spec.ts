import { test, expect } from '@playwright/test';

test.describe('仪表盘', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('dashboard');
    await page.waitForLoadState('networkidle');
  });

  test('should display dashboard page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '仪表盘' })).toBeVisible();
  });

  test('should display sidebar navigation', async ({ page }) => {
    await expect(page.getByText('快速配置')).toBeVisible();
    await expect(page.getByText('大模型访问记录')).toBeVisible();
    await expect(page.getByText('审计日志')).toBeVisible();
    await expect(page.getByText('账号信息')).toBeVisible();
  });
});
