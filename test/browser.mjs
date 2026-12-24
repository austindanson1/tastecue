import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { unzipSync } from 'fflate';

const build = resolve(process.env.TASTECUE_OUT || 'build');
const file = pathToFileURL(join(build, 'Tastecue.html')).href + '#library';
const name = process.env.ENGINE || 'chromium';
const engine = { chromium, firefox, webkit }[name];
const sample = readFileSync('art/player.jpg');
const reports = join(build, 'reports');
const work = mkdtempSync(join(build, 'test-'));
mkdirSync(reports, { recursive: true });
const browser = await engine.launch({
  downloadsPath: work,
  ...(process.env.ENGINE_PATH ? { executablePath: process.env.ENGINE_PATH } : {}),
});
const context = await browser.newContext({
  viewport: { width: 1240, height: 820 },
  acceptDownloads: true,
  reducedMotion: 'reduce',
});
const page = await context.newPage();
const log = [];
page.on('console', (m) => {
  if (m.type() === 'error') log.push(m.text().slice(0, 300));
});
page.on('pageerror', (err) => log.push(String(err)));
await context.route(/^https?:/, (r) => {
  log.push('Network request');
  return r.abort();
});
const actionTimeout = 15000;
page.setDefaultTimeout(actionTimeout);
const el = (selector) => page.locator(selector);
const btn = (name, parent = page) => parent.getByRole('button', { name, exact: true });
const dialog = el('dialog[open]');
const click = async (name) => btn(name).click();
const fill = async (label, value) => dialog.getByLabel(label).fill(value);
const close = async () => {
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
};
const save = async (name) => {
  await btn(name, dialog).click();
  await dialog.waitFor({ state: 'detached' });
};
const capture = async (name) =>
  page.screenshot({ path: join(reports, name + '.png'), animations: 'disabled' });
async function download(name) {
  const handle = page.waitForEvent('download');
  await btn(name, dialog).click();
  const dl = await handle;
  const output = readFileSync(await dl.path());
  await dl.delete();
  return output;
}
async function drop(kind = 'image') {
  await page.evaluate(
    ({ data, kind }) => {
      const target = document.querySelector('.middle');
      const transfer = new DataTransfer();
      if (kind === 'image') {
        const file = new File(
          [Uint8Array.from(atob(data), (s) => s.charCodeAt(0))],
          'My-player.jpg',
          { type: 'image/jpeg' },
        );
        transfer.items.add(file);
      } else transfer.setData('text/plain', 'https://example.org/articles/new');
      for (const type of ['dragenter', 'dragover', 'drop'])
        target.dispatchEvent(
          new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }),
        );
    },
    { data: sample.toString('base64'), kind },
  );
}
async function paste(target, text) {
  const handled = await target.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    const event = new ClipboardEvent('paste', {
      clipboardData: data,
      bubbles: true,
      cancelable: true,
    });
    // Firefox discards clipboardData from script-created ClipboardEvents.
    // Keep the fixture local to this event and leave the OS clipboard alone.
    if (event.clipboardData?.getData('text/plain') !== value)
      Object.defineProperty(event, 'clipboardData', { value: data });
    return !element.dispatchEvent(event);
  }, text);
  assert.ok(handled, 'The app should consume this paste');
}
let privateBackup, skillZip;
async function run() {
  await page.goto(file);
  await el('.row').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await el('.row').count(), 8);
  await click('Try a task');
  assert.equal(await el('.match').count(), 1);
  await click('Music player for car displays');
  assert.equal(await el('.match').count(), 0);
  assert.match(await el('.ignored').innerText(), /car displays/i);
  await capture('excluded');
  await click('Fix a database migration');
  assert.equal(await el('.match').count(), 0);
  assert.equal(await el('.ignored').count(), 0);
  await click('References');
  await el('.search input').fill('lavender');
  assert.equal(await el('.row').count(), 1);
  await click('Clear search');
  await click('Sort references');
  await click('Title A–Z');
  assert.match(await el('.row b').first().innerText(), /^A helpful/);
  await el('.testnav').click();
  await el('.row').first().click();
  await click('Add to favorites');
  await el('.hearted').waitFor();
  await page.reload();
  await el('.row').first().waitFor();
  await el('nav button').nth(1).click();
  assert.equal(await el('.row').count(), 4);
  await el('nav button').first().click();
  await click('Enlarge reference');
  await click('Close image');
  await click('Connect agents');
  assert.equal(await btn('Export portable skill').isDisabled(), true);
  await close();
  console.log('✓ Demo, search, favorites, sorting, task matches, exclusions, samples stay private');
  await drop();
  await dialog.locator('.picked img').waitFor();
  assert.equal(await dialog.getByLabel('Title').inputValue(), 'My player');
  await fill('What I like', 'One quiet layer');
  await fill('Use for', 'Music players, audio controls');
  await fill('Skip for', 'Car displays');
  await dialog.getByLabel('Collection').selectOption('interface');
  const toggle = dialog.getByRole('switch');
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  await toggle.click();
  await save('Save reference');
  await el('h1.title').filter({ hasText: 'My player' }).waitFor();
  assert.equal(await el('.row').count(), 1);
  await page.reload();
  await el('.row').first().waitFor();
  assert.equal(await el('.title').innerText(), 'My player');
  await click('Edit reference');
  await fill('Title', 'Saved audio player');
  await save('Save changes');
  await capture('personal');
  await el('.try').click();
  assert.match(await el('.match').innerText(), /One quiet layer/);
  await click('References');
  await drop('link');
  await dialog.locator('input[type="url"]').waitFor();
  assert.equal(
    await dialog.locator('input[type="url"]').inputValue(),
    'https://example.org/articles/new',
  );
  await fill('Title', 'Sensitive example');
  await fill('What I like', 'DO-NOT-EXPORT');
  await fill('Use for', 'Music players');
  await save('Save reference');
  assert.equal(await el('.row').count(), 2);
  await click('Connect agents');
  assert.match(await el('.ready').innerText(), /1 reference enabled/);
  await capture('export');
  skillZip = await download('Export portable skill');
  await close();
  const entries = unzipSync(skillZip);
  assert.equal(Object.keys(entries).length, 7);
  assert.equal(Buffer.from(entries['tastecue/.gitignore']).toString(), '*\n');
  assert.ok(Buffer.from(entries['tastecue/LICENSE']).equals(readFileSync('LICENSE')));
  for (const [p, bytes] of Object.entries(entries)) {
    assert.ok(/^tastecue\/(scripts\/|references\/)?[a-zA-Z0-9.-]+$/.test(p), p);
    mkdirSync(dirname(join(work, p)), { recursive: true });
    writeFileSync(join(work, p), bytes);
  }
  const fromZip = (q) =>
    JSON.parse(
      execFileSync(process.execPath, [join(work, 'tastecue/scripts/lookup.cjs')], {
        input: q,
        encoding: 'utf8',
      }),
    ).matches;
  const manifest = Buffer.from(entries['tastecue/references/library.json']).toString('utf8');
  assert.doesNotMatch(manifest, /Sensitive|DO-NOT-EXPORT|example.org|sample-player/);
  assert.equal(fromZip('Build a music player').length, 1);
  const result = fromZip('Build a music player')[0];
  assert.equal(result.borrow, 'One quiet layer');
  assert.ok(readFileSync(result.image).length > 1000);
  assert.equal(fromZip('A music player for a car display').length, 0);
  assert.equal(fromZip('Run a schema migration').length, 0);
  await click('Settings');
  privateBackup = await download('Back up my library');
  assert.match(privateBackup.toString('utf8'), /DO-NOT-EXPORT/);
  await close();
  console.log(
    '✓ Drag and drop, opt-in, editing, reload, portable ZIP and private backup separation',
  );
  await el('.row').last().click();
  await el('.share-line button').click();
  await el('.share-line button[aria-checked=false]').waitFor();
  await click('Connect agents');
  assert.equal(await btn('Export portable skill').isDisabled(), true);
  await close();
  await click('New collection');
  await fill('Collection name', 'Short films');
  await btn('grape', dialog).click();
  await save('Create collection');
  await btn('Add reference').first().click();
  await fill('Title', 'Release line');
  await fill('What I like', 'Start with one sentence.');
  await fill('Use for', 'Release notes');
  await btn('Add text, code or source link', dialog).click();
  await fill('Example text', 'Listen when the signal drops.');
  await save('Save reference');
  await el('.folder-row').filter({ hasText: 'Short films' }).hover();
  await click('Edit Short films');
  await fill('Collection name', 'Short copy');
  await save('Save changes');
  await el('.folder-row').filter({ hasText: 'Short copy' }).hover();
  await click('Edit Short copy');
  await click('Remove collection');
  await save('Remove');
  assert.equal(await el('.row').count(), 3);
  await click('Reference actions');
  await click('Delete reference');
  await save('Delete reference');
  assert.equal(await el('.row').count(), 2);
  await click('Settings');
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: privateBackup });
  await dialog.getByText('Everything in that backup is already here.').waitFor();
  await close();
  const isolated = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const blank = await isolated.newPage();
    blank.setDefaultTimeout(actionTimeout);
    await blank.goto(file);
    await btn('Settings', blank).click();
    await blank
      .locator('dialog input[type=file]')
      .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: privateBackup });
    await btn('Import', blank).click();
    await blank.locator('dialog').waitFor({ state: 'detached' });
    assert.equal(await blank.locator('.row').count(), 2);
    await btn('Connect agents', blank).click();
    assert.ok(await btn('Export portable skill', blank).isDisabled());
  } finally {
    await isolated.close();
  }
  console.log(
    '✓ Live toggle off, collections, delete, duplicate import, restore with sharing disabled',
  );
  for (const width of [320, 390, 620, 744, 820, 975, 1020, 1190, 1410]) {
    await page.setViewportSize({ width, height: width < 420 ? 760 : 700 });
    if (width < 735) {
      if (await el('.mobile-back').isVisible()) await click('Back to references');
      await el('.row').last().click();
      await el('.right').waitFor();
    }
    const overflow = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll('.app,.right,.detail-scroll,.middle,.side,.detail-in,.list'),
      )
        .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2)
        .map((e) => e.className),
    );
    assert.deepEqual(overflow, [], String(width) + 'px overflow: ' + overflow);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  if (await el('.mobile-back').isVisible()) await click('Back to references');
  await click('Open sidebar');
  await capture('sidebar-phone');
  await click('Close sidebar');
  await click('New reference');
  await fill('Title', 'Tiny app');
  await capture('add-phone');
  await page.keyboard.press('Escape');
  await click('Discard changes');
  await page.setViewportSize({ width: 1280, height: 820 });
  await click('Settings');
  await click('Browse examples');
  await el('.row').nth(7).waitFor();
  assert.equal(await el('.row').count(), 8);
  await click('Save a copy to my library');
  assert.equal(await dialog.getByRole('switch').getAttribute('aria-checked'), 'false');
  await save('Save reference');
  assert.equal(await el('.row').count(), 3);
  await el('.profile .popup-toggle').click();
  await click('Samples');
  await el('.row').nth(7).waitFor();
  await page.keyboard.press('Control+k');
  await el('.search input:focus').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'INPUT');
  await page.keyboard.press('Escape');
  await click('Collapse sidebar');
  await click('Open sidebar');
  console.log('✓ Nine widths, narrow drawer, unsaved form, sample copy, keyboard and collapse');
  await click('Settings');
  const reviews = {
    schema: 'test-creative-annotations/v1',
    annotations: {
      'test-ref': {
        data: {
          why: 'One short line.',
          borrow: 'A concrete verb.',
          decision: 'keep',
          fits: 'Welcome emails',
        },
      },
      ignored: { data: { decision: 'avoid' } },
    },
  };
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(reviews)),
  });
  await dialog.getByText(/Only kept notes/).waitFor();
  await save('Import');
  assert.match(await el('.title').innerText(), /test-ref/);
  assert.equal(await el('.share-line .switch').getAttribute('aria-checked'), 'false');
  await click('Add reference');
  await paste(dialog.locator('[data-focus]'), 'https://example.org/recipe');
  assert.equal(await dialog.locator('input[type=url]').inputValue(), 'https://example.org/recipe');
  await dialog.locator('input[type=url]').waitFor();
  await save('Save reference');
  assert.equal(await el('.title').innerText(), 'example.org');
  await paste(el('body'), 'Pasted code\nnext line');
  await dialog.getByLabel('Example text').waitFor();
  await save('Save reference');
  assert.match(await el('.quote').innerText(), /next line/);
  await click('New collection');
  await fill('Collection name', 'Essays');
  await save('Create collection');
  await btn('Add reference').first().click();
  await fill('What I like', 'A useful first line');
  await save('Save reference');
  assert.equal(await el('.title').innerText(), 'A useful first line');
  console.log('✓ Private review import, paste URLs and snippets, create directly from notes');

  assert.deepEqual(log, []);
}
try {
  await run();
  console.log('Passed on ' + name);
} catch (e) {
  await capture('failure-' + name);
  console.error(log, (await page.locator('body').innerText()).slice(-780));
  throw e;
} finally {
  await context.close();
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}
