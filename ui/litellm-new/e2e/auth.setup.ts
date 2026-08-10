import { test as setup, expect } from '@playwright/test';
import path from 'path';

const authFile = path.join(__dirname, '.auth/user.json');
const baseURL = 'https://localhost:18443/ui-new';

setup('authenticate', async ({ page }) => {
  setup.setTimeout(120000);
  await page.goto(`${baseURL}/login`, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForSelector('input[placeholder="用户名"]', { timeout: 30000 });
  await page.locator('input[placeholder="用户名"]').fill('admin');
  await page.locator('input[placeholder="密码"]').fill('talent@798');
  await page.getByRole('button', { name: '登录' }).click();
  await page.waitForURL(`${baseURL}/dashboard`, { timeout: 30000 });
  await expect(page).toHaveURL(/\/dashboard/);
  await page.context().storageState({ path: authFile });
});
