// QA fixture. Replay the same pointer gesture through each unchanged local study.
// Needs Playwright's Chromium plus ffmpeg and img2webp on PATH. Never loads a personal gallery.
import { chromium } from 'playwright-core';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { loadPilot } from './first.mjs';
const out = resolve(process.env.TASTECUE_OUT || 'build', 'water-replays');
mkdirSync(out, { recursive: true });
const { data } = loadPilot('evals/first');
const shots = mkdtempSync(join(out, 'captures-'));
const dig = (buf) => createHash('sha256').update(buf).digest('hex');
const audit = [];
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader'],
  downloadsPath: shots,
});
try {
  for (const draft of data.boards.find((b) => b.type === 'motion').drafts) {
    const file = 'd' + draft.display.slice(0, 15);
    const html = resolve('evals/first', file + '.html');
    assert.equal(dig(readFileSync(html)), draft.display);
    const raw = join(shots, file),
      frames = join(shots, file + '-review');
    mkdirSync(raw);
    mkdirSync(frames);
    const page = await browser.newPage({
      viewport: { width: 780, height: 520 },
      deviceScaleFactor: 1,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https?:/, (r) => r.abort());
    // Deterministic capture clock. Only advance after the previous screenshot is complete.
    await page.addInitScript(() => {
      let t = 0,
        k = 0,
        queue = new Map();
      Object.defineProperty(performance, 'now', { value: () => t });
      window.requestAnimationFrame = (fn) => {
        queue.set(++k, fn);
        return k;
      };
      window.cancelAnimationFrame = (id) => queue.delete(id);
      window.sampleFrame = async (dt) => {
        t += dt;
        const batch = queue;
        queue = new Map();
        for (const fn of batch.values()) fn(t);
        return batch.size;
      };
      window.received = [0, 0, 0];
      ['pointerdown', 'pointermove', 'pointerup'].forEach((ev, i) =>
        addEventListener(
          ev,
          (e) => {
            if (i !== 1 || e.buttons) window.received[i]++;
          },
          true,
        ),
      );
    });
    await page.goto(pathToFileURL(html).href);
    await page.locator('canvas').first().waitFor();
    await page.mouse.move(155, 260);
    for (let i = 0; i < 90; i++) {
      if (i === 10) await page.mouse.down();
      if (i >= 12 && i <= 44) {
        const a = (i - 12) / 32;
        await page.mouse.move(155 + 470 * a, 260 + Math.sin(a * Math.PI * 2) * 102, { steps: 2 });
      }
      if (i === 45) await page.mouse.up();
      await page.evaluate(async () => {
        await window.sampleFrame(20);
        await window.sampleFrame(20);
      });
      await page.screenshot({ path: join(raw, String(i).padStart(3, '0') + '.png') });
    }
    const events = await page.evaluate(() => window.received);
    await page.close();
    assert.deepEqual(errors, []);
    assert.ok(events[0] === 1 && events[2] === 1 && events[1] >= 60);
    const names = Array.from({ length: 90 }, (_, n) =>
      join(frames, String(n).padStart(3, '0') + '.png'),
    );
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-framerate',
      '25',
      '-i',
      join(raw, '%03d.png'),
      '-vf',
      'scale=576:384:flags=lanczos',
      '-start_number',
      '0',
      join(frames, '%03d.png'),
    ]);
    const target = join(out, file + '.webp');
    execFileSync(
      'img2webp',
      ['-loop', '0', '-d', '40', '-lossy', '-q', '82', '-m', '4', ...names, '-o', target],
      { stdio: 'pipe' },
    );
    const bytes = readFileSync(target);
    assert.ok(bytes.includes('ANIM'));
    audit.push({ source: draft.display, replay: dig(bytes), frames: 90, ms: 3600, events });
    console.log(file, bytes.length, 'bytes. Events', events.join('/'));
    rmSync(raw, { recursive: true });
    rmSync(frames, { recursive: true });
  }
  writeFileSync(join(out, 'captures.json'), JSON.stringify(audit, null, 2) + '\n');
} finally {
  await browser.close();
  rmSync(shots, { recursive: true, force: true });
}
