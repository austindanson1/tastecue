import { chromium } from 'playwright-core';
import { mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const root = resolve(process.env.TASTECUE_OUT || 'build');
const dir = mkdtempSync(join(root, 'media-check-'));
const url = pathToFileURL(join(root, 'Tastecue.html')).href + '#library';
const fixture = join(dir, 'Study.webm');
const browser = await chromium.launch();
try {
  // Two distinct solid frames make a wrong still easy to detect.
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=red:duration=1:size=320x180:rate=12',
    '-f',
    'lavfi',
    '-i',
    'color=blue:duration=1:size=320x180:rate=12',
    '-filter_complex',
    '[0:v][1:v]concat=n=2:v=1:a=0',
    '-c:v',
    'libvpx',
    fixture,
  ]);
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage(),
    stale = await ctx.newPage();
  for (const x of [p, stale]) {
    x.setDefaultTimeout(4500);
    await x.goto(url);
    await x.locator('.row').first().waitFor();
  }
  const btn = (label) => p.getByRole('button', { name: label, exact: true });
  const newItem = () => btn('Add reference').click();
  const submit = async () => {
    await btn('Save reference').click();
    await p.locator('dialog').waitFor({ state: 'detached' });
  };
  const field = p.locator('dialog input[type=file]');
  await newItem();
  await field.setInputFiles(fixture);
  await p.locator('video').evaluate(async (v) => {
    if (v.readyState === 0)
      await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
    await new Promise((r) => {
      v.addEventListener('seeked', r, { once: true });
      v.currentTime = 1.5;
    });
  });
  await btn('Keep frame').click();
  await p.locator('.picked').waitFor();
  await submit();
  await p.reload();
  const [red, green, blue] = await p.locator('.hero img').evaluate(async (img) => {
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data);
  });
  assert.ok(red < 45 && green < 45 && blue > 220);
  console.log('✓ Kept the selected video frame through a reload.');
  await stale.getByRole('button', { name: 'Add reference', exact: true }).click();
  await stale.locator('dialog textarea').fill('Stale save attempt');
  await stale.getByRole('button', { name: 'Save reference', exact: true }).click();
  await stale.getByText(/changed in another window/).waitFor();
  await stale.close();
  console.log('✓ Another window cannot overwrite a newer save.');
  await newItem();
  await field.setInputFiles({
    name: 'unsupported.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('pdf'),
  });
  await p.locator('.err').waitFor();
  await field.setInputFiles({
    name: 'snippet.ts',
    mimeType: 'text/plain',
    buffer: Buffer.from('if (!items.length) return [];'),
  });
  await p.getByLabel('Example text').waitFor();
  await p.getByLabel('Collection', { exact: true }).selectOption('code');
  await submit();
  assert.match(await p.locator('.snippet').innerText(), /items.length/);
  await newItem();
  await field.setInputFiles('art/lilac.webp');
  await p.locator('.picked img').waitFor();
  await submit();
  await p.locator('.title').filter({ hasText: 'lilac' }).waitFor();
  console.log('✓ File picker, invalid input recovery, code and WebP import.');
  await ctx.close();
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
