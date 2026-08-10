import { test, expect } from '@playwright/test';

const TEST_CREDENTIAL = 'e2e-test-cred-' + Date.now();
const TEST_GROUP_NAME = 'e2e-test-group-' + Date.now();

async function selectModels(page: any, models: string[]) {
  await page.locator('.ant-select-selector').first().click();
  for (const model of models) {
    await page.locator('.ant-select-dropdown').getByText(model, { exact: true }).click();
  }
  await page.keyboard.press('Escape');
}

test.describe('快速配置', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('quick-config');
    await page.waitForLoadState('networkidle');
  });

  test('should display quick config page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '快速配置' })).toBeVisible();
    await expect(page.getByRole('button', { name: '新建配置' })).toBeVisible();
  });

  test('should create, edit and delete a config', async ({ page }) => {
    // 1. 点击新建配置
    await page.getByRole('button', { name: '新建配置' }).click();

    // 2. 填写表单
    await page.getByPlaceholder('如 deepseek-cred-1').fill(TEST_CREDENTIAL);
    await page.getByPlaceholder('如 https://api.deepseek.com').fill('https://api.example.com');
    await page.getByPlaceholder('供应商提供的API Key').fill('test-api-key-123');
    await page.getByPlaceholder('如 研发一组').fill(TEST_GROUP_NAME);

    // 选择模型（多选下拉）
    await selectModels(page, ['deepseek-chat', 'gpt-4o']);

    // 3. 保存
    await page.getByRole('button', { name: '保存' }).click();

    // 等待保存成功提示
    await expect(page.getByText('配置创建成功')).toBeVisible({ timeout: 15000 });

    // 等待列表加载完成
    await page.waitForLoadState('networkidle');

    // 4. 验证列表中出现新配置
    await expect(page.getByText(TEST_GROUP_NAME)).toBeVisible({ timeout: 10000 });

    // 验证模型 tag 存在于目标行内
    const row = page.locator('tr', { hasText: TEST_GROUP_NAME });
    await expect(row.getByText('deepseek-chat')).toBeVisible();
    await expect(row.getByText('gpt-4o')).toBeVisible();

    // 5. 点击编辑
    await row.getByRole('button', { name: '编辑' }).click();

    // 6. 修改分组名称
    const UPDATED_GROUP_NAME = TEST_GROUP_NAME + '-已修改';
    await page.getByPlaceholder('如 研发一组').fill(UPDATED_GROUP_NAME);

    // 修改模型选择：移除 gpt-4o，添加 glm-4
    await page.locator('.ant-select-selection-item-remove').first().click();
    await selectModels(page, ['glm-4']);

    // 7. 保存
    await page.getByRole('button', { name: '保存' }).click();

    // 等待更新成功提示
    await expect(page.getByText('配置更新成功')).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState('networkidle');

    // 8. 验证更新成功
    const updatedRow = page.locator('tr', { hasText: UPDATED_GROUP_NAME });
    await expect(updatedRow.getByText(UPDATED_GROUP_NAME)).toBeVisible({ timeout: 10000 });
    await expect(updatedRow.getByText('glm-4')).toBeVisible();

    // 9. 点击删除
    await updatedRow.getByRole('button', { name: '删除' }).click();

    // 10. 确认删除
    await page.getByRole('button', { name: '删除' }).last().click();

    // 11. 验证配置已删除（限定表格行，避免匹配弹窗中的文本）
    await expect(page.locator('tr', { hasText: UPDATED_GROUP_NAME })).not.toBeVisible({ timeout: 10000 });
  });
});
