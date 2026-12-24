// Produce the starter ZIP through the same opt-in flow a user sees.
// A new, isolated browser context can only see the bundled sample data.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { unzipSync } from 'fflate';
import assert from 'node:assert/strict';

const out = resolve(process.env.TASTECUE_OUT || 'build');
const stage = mkdtempSync(join(out, 'sample-'));
let browser;
try {
  browser = await chromium.launch({ downloadsPath: stage });
  const page = await browser.newPage({ acceptDownloads: true });
  page.setDefaultTimeout(6000);
  await page.route(/^https?:/, (r) => r.abort());
  await page.goto(pathToFileURL(join(out, 'Tastecue.html')).href + '#library');
  const click = async (name) => page.getByRole('button', { name, exact: true }).click();
  await click('Save a copy to my library');
  const toggle = page.getByRole('dialog').getByRole('switch');
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  await toggle.click();
  await click('Save reference');
  await page.locator('dialog').waitFor({ state: 'detached' });
  await click('Connect agents');
  const pending = page.waitForEvent('download');
  await click('Export portable skill');
  const zip = readFileSync(await (await pending).path());
  const files = unzipSync(zip);
  const manifest = JSON.parse(Buffer.from(files['tastecue/references/library.json']).toString());
  assert.equal(manifest.items.length, 1);
  const item = manifest.items[0];
  assert.equal(item.title, 'Floating music player');
  assert.match(item.asset, /^[0-9a-f-]+\.jpg$/);
  const image = 'tastecue/references/' + item.asset;
  assert.ok(readFileSync('art/player.jpg').equals(Buffer.from(files[image])));
  const paths = ['SKILL.md', 'scripts/match.cjs', 'scripts/lookup.cjs'];
  for (const name of paths)
    assert.ok(
      readFileSync('skills/tastecue/' + name).equals(Buffer.from(files['tastecue/' + name])),
    );
  assert.deepEqual(
    Object.keys(files).sort(),
    [image, 'tastecue/references/library.json', ...paths.map((s) => 'tastecue/' + s)].sort(),
  );
  for (const [name, bytes] of Object.entries(files)) {
    const path = join(stage, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
  for (const [input, expected] of [
    ['Design a music player', 1],
    ['Music player for a car display', 0],
    ['Fix a database migration', 0],
  ]) {
    const data = JSON.parse(
      execFileSync(process.execPath, ['scripts/lookup.cjs'], {
        cwd: join(stage, 'tastecue'),
        input,
        encoding: 'utf8',
      }),
    );
    assert.equal(data.matches.length, expected);
    if (expected)
      assert.ok(readFileSync(data.matches[0].image).equals(readFileSync('art/player.jpg')));
    console.log('✓ ' + input + ' → ' + expected);
  }
  writeFileSync(join(out, 'Tastecue-sample-skill.zip'), zip);
} finally {
  await browser?.close();
  rmSync(stage, { recursive: true, force: true });
}
