import { chromium } from 'playwright-core';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
const root = resolve(process.env.TASTECUE_OUT || 'build');
const target = join(root, '../review');
mkdirSync(target, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1240, height: 820 } });
  page.on('pageerror', (e) => console.log(e));
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 450));
  });
  await page.route(/^https?:/, (r) => r.abort());
  await page.goto(pathToFileURL(join(root, 'Tastecue.html')).href + '#library');
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator('.row')
    .first()
    .waitFor({ timeout: 3500 })
    .catch(() => {});
  async function save(name) {
    await page.screenshot({ path: join(target, name + '.png'), animations: 'disabled' });
  }
  await save('overview');
  if (process.argv[2] === 'more') {
    await page.getByRole('button', { name: 'Try a task', exact: true }).first().click();
    await save('try');
    await page.locator('.add').click();
    await save('new');
    await page.keyboard.press('Escape');
    await page.getByText('Connect agents', { exact: true }).first().click();
    await save('setup');
    await page.keyboard.press('Escape');
    await page.locator('.row').first().click();
    await page.setViewportSize({ width: 1024, height: 690 });
    await save('small');
    await page.setViewportSize({ width: 390, height: 844 });
    await save('phone');
  }
} finally {
  await browser.close();
}
