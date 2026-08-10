const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  try {
    await page.goto('https://localhost:18443/ui-new/login', { waitUntil: 'networkidle', timeout: 90000 });
    const inputs = await page.locator('input').all();
    console.log('Input count:', inputs.length);
    for (let i = 0; i < inputs.length; i++) {
      const type = await inputs[i].getAttribute('type');
      const placeholder = await inputs[i].getAttribute('placeholder');
      const id = await inputs[i].getAttribute('id');
      console.log(`Input ${i}: type=${type}, placeholder=${placeholder}, id=${id}`);
    }
  } catch (e) {
    console.error('Error:', e.message);
  }
  await browser.close();
})();
