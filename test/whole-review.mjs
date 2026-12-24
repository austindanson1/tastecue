// Offline layout and coverage tests for large project reports. No actual sessions.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { htmlReport } from '../scripts/compare.cjs';
import { testApp } from './local-app.mjs';

const build = resolve(process.env.TASTECUE_OUT || 'build');
const scratch = mkdtempSync(join(build, 'whole-review-'));
const illustration = 'data:image/jpeg;base64,' + readFileSync('art/command.jpg').toString('base64');
const rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i + 1));
function board(name, n, photo) {
  const drafts = ['kit', 'plain'].map((setup, i) => ({
    id: 'd' + n + i,
    setup,
    ...(photo ? { image: illustration } : { text: 'Draft ' + i }),
    evidence: {
      available: 1,
      skill: !i,
      lookups: i ? [] : [n],
      directRead: false,
      rightOnly: !i,
      generations: photo ? 1 : 0,
      opened: [],
      beforeGeneration: [],
    },
  }));
  const refs = rows(n, (index) =>
    photo
      ? { image: illustration, note: '', text: '' }
      : { text: 'Passage ' + index + '\n' + 'A small leaf. '.repeat(20), note: '' },
  );
  return {
    name,
    id: 'board-' + n,
    brief: photo ? 'Make a movie poster.' : 'Write a title.',
    total: n,
    type: photo ? 'photo' : 'copy',
    portrait: photo,
    source: 'Project',
    scopes: 'example',
    refs,
    drafts,
  };
}
try {
  const data = {
    id: 'whole-gallery-qa',
    pair: true,
    rule: 'Test',
    model: 'fixture',
    effort: 'local',
    client: 'offline',
    boards: [
      board('Seven artworks', 7, true),
      board('Many passages', 237, false),
      board('Large collection', 51, true),
    ],
  };
  const report = htmlReport(readFileSync(join(build, 'review.template'), 'utf8'), data);
  writeFileSync(join(scratch, 'Test.html'), report);
  await testApp(
    join(basename(scratch), 'Test'),
    async ({ el, page, click, btn, widths, capture }) => {
      await el('.fd-strip').waitFor();
      assert.equal(await el('.fd-samples img').count(), 7);
      await widths('.fd-root, .fd-target, .fd-card, .fd-samples', [320, 390, 875, 876, 1024, 1240]);
      await click('Enlarge Reference 7');
      const label = el('dialog.fd-enlarge .fd-inspect h2');
      await label.waitFor();
      assert.equal(await label.textContent(), 'Reference 7 of 7');
      await click('Next');
      assert.equal(await label.textContent(), 'Reference 1 of 7');
      await click('Close preview');
      await click('Many passages');
      const examples = el('.fd-samples .fd-passage');
      assert.equal(await examples.count(), 237);
      await widths('.fd-root, .fd-target, .fd-samples', [320, 390, 700, 1240]);
      await examples.last().scrollIntoViewIfNeeded();
      assert.match(await examples.last().innerText(), /^Passage 237/);
      await capture('whole-passages');
      await click('Large collection');
      assert.equal(await el('.fd-samples img').count(), 51);
      assert.equal(await el('.fd-strip').count(), 0);
      await widths('.fd-root, .fd-target, .fd-samples', [320, 390, 700, 1240]);
      await click('Enlarge Reference 51');
      await label.waitFor();
      assert.equal(await label.textContent(), 'Reference 51 of 51');
      await page.keyboard.press('Escape');
      await click('Enlarge Draft A');
      await btn('Enlarge Reference 51').last().waitFor();
      assert.equal(await el('dialog.fd-enlarge .fd-compare-refs img').count(), 51);
      await el('dialog.fd-enlarge').getByRole('button', { name: 'Enlarge Reference 51' }).click();
      assert.equal(await label.textContent(), 'Reference 51 of 51');
      await click('Back to draft A');
      await click('Close preview');
      assert.equal(await el('.fd-evidence').count(), 0);
      console.log(
        '✓ All 237 passages and 51 images accessible. Seven-image review, preview, wrap and return verified.',
      );
    },
  );
} finally {
  rmSync(scratch, { force: true, recursive: true });
}
