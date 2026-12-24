// Component fixtures, rendered without a server or any network calls.
import { chromium } from 'playwright-core';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 584 } });
  await page.route(/^https?:/, (route) => route.abort());
  await page.goto(new URL('../art/studies.html', import.meta.url).href);
  await page.evaluate(() => document.fonts.ready);
  for (const name of ['player', 'print', 'graph', 'command']) {
    await page.locator('.' + name).screenshot({ path: 'art/' + name + '.jpg', quality: 95 });
  }
} finally {
  await browser.close();
}
