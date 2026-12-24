import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// No shared profile, live project, provider login or network connection.
export async function testApp(name, task, { touch = false, firstVisit = false } = {}) {
  const engine = process.env.ENGINE || 'chromium';
  const out = resolve(process.env.TASTECUE_OUT || 'build');
  const temp = mkdtempSync(join(out, 'local-'));
  const reports = join(out, 'reports');
  mkdirSync(reports, { recursive: true });
  const issues = [];
  let browser;
  try {
    browser = await { chromium, firefox, webkit }[engine].launch({
      downloadsPath: temp,
      ...(process.env.ENGINE_PATH ? { executablePath: process.env.ENGINE_PATH } : {}),
      ...(engine === 'chromium' ? { args: ['--enable-unsafe-swiftshader'] } : {}),
    });
    const page = await browser.newPage({
      viewport: { width: 1240, height: 860 },
      reducedMotion: 'reduce',
      hasTouch: touch,
      acceptDownloads: true,
    });
    page.setDefaultTimeout(10000);
    // The first offline load parses a large standalone bundle before any UI is ready.
    page.setDefaultNavigationTimeout(45000);
    page.on('pageerror', (e) => issues.push(e.message.slice(0, 240)));
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text().slice(0, 240));
    });
    await page.route(/^https?:/, (r) => {
      issues.push('Unexpected network request');
      return r.abort();
    });
    const el = (selector) => page.locator(selector);
    const btn = (name) => page.getByRole('button', { name, exact: true });
    const click = (name) => btn(name).click();
    const fill = (label, value) => page.getByLabel(label, { exact: true }).fill(value);
    const download = async (name) => {
      const next = page.waitForEvent('download');
      await click(name);
      const d = await next,
        bytes = readFileSync(await d.path());
      await d.delete();
      return bytes;
    };
    const settle = () =>
      page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (i) => i.decode()));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
    const capture = async (label) => {
      await settle();
      await page.screenshot({
        path: join(reports, engine + '-' + label + '.png'),
        animations: 'disabled',
      });
    };
    const widths = async (selector, checks = [320, 390, 750, 880, 1100, 1240]) => {
      for (const width of checks) {
        await page.setViewportSize({ width, height: 860 });
        await settle();
        const result = await el(selector).evaluateAll((roots) =>
          roots.map((el) => [el.scrollWidth, el.clientWidth]),
        );
        assert.ok(result.length > 0);
        for (const [scroll, client] of result)
          assert.ok(
            client > 0 && scroll <= client + 1,
            selector + ' overflows at ' + width + ' px (' + scroll + ' vs ' + client + ')',
          );
      }
    };
    await page.goto(pathToFileURL(join(out, name + '.html')).href);
    if (name === 'Tastecue' && !firstVisit) await click('Browse galleries');
    await task({ page, el, btn, click, fill, download, capture, widths, temp, engine });
    assert.deepEqual(issues, []);
    console.log('✓ ' + engine + ' · ' + name + ' · no external requests or script errors');
  } catch (e) {
    if (issues.length) console.error(issues.slice(0, 6));
    throw e;
  } finally {
    await browser?.close();
    rmSync(temp, { recursive: true, force: true });
  }
}
