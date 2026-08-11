import { test, expect } from '@playwright/test';

test.describe('模型管理', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('model-list');
    await page.waitForLoadState('networkidle');
  });

  test('should display model list page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '模型管理' })).toBeVisible();
    await expect(page.getByText('模型添加请通过旧UI管理')).toBeVisible();
  });

  test('should display model table', async ({ page }) => {
    await expect(page.getByRole('columnheader', { name: '模型名称' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Base Url' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: '提供商' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: '状态' })).toBeVisible();
  });
});
