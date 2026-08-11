import { test, expect } from '@playwright/test';

const TEST_CREDENTIAL = 'e2e-vk-cred-' + Date.now();
const TEST_GROUP_NAME = 'e2e-vk-group-' + Date.now();
const TEST_KEY_ALIAS = 'e2e-vk-key-' + Date.now();

async function selectModels(page: any, models: string[]) {
  await page.locator('.ant-select-selector').first().click();
  for (const model of models) {
    await page.locator('.ant-select-dropdown').getByText(model, { exact: true }).click();
  }
  await page.keyboard.press('Escape');
}

test.describe('虚拟key管理', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('virtual-key');
    await page.waitForLoadState('networkidle');
  });

  test('should display virtual key page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '虚拟key管理' })).toBeVisible();
    await expect(page.getByRole('button', { name: '新建内部Key' })).toBeVisible();
  });

  test('should create and delete a virtual key', async ({ page }) => {
    // 前置：创建一个凭证分组用于关联
    await page.goto('credential-group');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: '新建凭证分组' }).click();
    await page.getByPlaceholder('如 deepseek-cred-1').fill(TEST_CREDENTIAL);
    await page.getByPlaceholder('如 https://api.deepseek.com').fill('https://api.example.com');
    await page.getByPlaceholder('供应商提供的API Key').fill('test-api-key-123');
    await page.getByPlaceholder('如 研发一组').fill(TEST_GROUP_NAME);
    await selectModels(page, ['deepseek-chat']);
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.getByText('凭证分组创建成功')).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState('networkidle');

    // 进入虚拟key页面
    await page.goto('virtual-key');
    await page.waitForLoadState('networkidle');

    // 1. 点击新建
    await page.getByRole('button', { name: '新建内部Key' }).click();

    // 2. 填写表单
    await page.getByPlaceholder('如 研发一组-测试key').fill(TEST_KEY_ALIAS);
    await page.locator('.ant-select-selector').click();
    await page.locator('.ant-select-dropdown').getByText(TEST_GROUP_NAME).click();
    await page.keyboard.press('Escape');

    // 3. 创建
    await page.getByRole('button', { name: '创建' }).click();

    // 4. 等待创建成功弹窗
    await expect(page.getByText('内部Key创建成功')).toBeVisible({ timeout: 15000 });

    // 5. 复制Key
    await page.getByRole('button', { name: '复制Key' }).click();

    // 6. 关闭弹窗
    await page.getByRole('button', { name: '我已保存' }).click();
    await page.waitForLoadState('networkidle');

    // 7. 验证列表中出现新Key
    await expect(page.getByText(TEST_KEY_ALIAS)).toBeVisible({ timeout: 10000 });

    // 8. 删除Key
    const row = page.locator('tr', { hasText: TEST_KEY_ALIAS });
    await row.getByRole('button', { name: '删除' }).click();
    await page.getByRole('button', { name: '删除' }).last().click();
    await expect(page.locator('tr', { hasText: TEST_KEY_ALIAS })).not.toBeVisible({ timeout: 10000 });

    // 清理：删除前置凭证分组
    await page.goto('credential-group');
    await page.waitForLoadState('networkidle');
    const groupRow = page.locator('tr', { hasText: TEST_GROUP_NAME });
    await groupRow.getByRole('button', { name: '删除' }).click();
    await page.getByRole('button', { name: '删除' }).last().click();
    await expect(page.locator('tr', { hasText: TEST_GROUP_NAME })).not.toBeVisible({ timeout: 10000 });
  });
});
