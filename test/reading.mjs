import assert from 'node:assert/strict';
import { testApp } from './local-app.mjs';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
const study = JSON.parse(readFileSync('evals/writing/index.json'));
const original = JSON.parse(readFileSync('evals/first/index.json'));
const mobile = [320, 360, 390, 560, 664, 672, 720, 770, 880, 949, 1100, 1240];
await testApp('Tastecue', async ({ page, el, btn, click, download, capture, widths }) => {
  await el('.pg-root').getByRole('button', { name: 'First drafts', exact: true }).click();
  await click('A no');
  await click('Reading room');
  await el('.fd-literary .fd-card').first().waitFor();
  await capture('reading');
  await widths('.fd-root', mobile);
  await widths('.fd-head', mobile);
  assert.equal(await el('.fd-card [aria-pressed=true]').count(), 0);
  await click('A yes');
  await click('Original rounds');
  await el('[aria-label="A no"][aria-pressed=true]').waitFor();
  await click('Review options');
  let before = JSON.parse(await download('Download scores'));
  assert.equal(before.dataset, original.id);
  await click('Reading room');
  await el('[aria-label="A yes"][aria-pressed=true]').waitFor();
  await click('Eight lines');
  assert.equal(await el('.fd-verse').count(), 32);
  await capture('poem');
  await widths('.fd-root', mobile);
  await click('Prose');
  await click('B yes');
  await click('C no');
  await click('D no');
  await click('Reveal round');
  await el('.fd-protocol').waitFor();
  assert.equal(await el('.fd-card').count(), 4);
  assert.match(await el('.fd-grid').innerText(), /What is my version/);
  await click('Review options');
  let scores = JSON.parse(await download('Download scores'));
  assert.equal(scores.dataset, study.id);
  assert.equal(scores.revealed.totals.length, 4);
  assert.equal(scores.revealed.totals.find((t) => t.setup === 'plain').paired, null);
  assert.ok(
    scores.revealed.totals.filter((t) => t.setup !== 'plain').every((t) => t.paired.n === 1),
  );
  await el('.fd-scores').click();
  await el('[aria-label="First draft acceptance"]').waitFor();
  assert.equal(await el('[aria-label="Optional gallery fit"]').count(), 0);
  await capture('decisions');
  await click('Back to drafts');
  assert.ok(scores.revealed.totals.every((row) => row.average === null && row.n === 1));
  await click('Use this gallery in a project');
  await el('.pg-sheet button[type=submit]').click();
  await click('Use in Codex');
  const files = unzipSync(await download('Download kit'));
  const records = JSON.parse(
    strFromU8(files['Tastecue/.agents/skills/tastecue/references/library.json']),
  );
  assert.deepEqual(
    records.items.map((i) => i.content),
    study.boards[0].refs.map((r) => r.text),
  );
  assert.deepEqual(
    records.items.map((i) => i.url),
    study.boards[0].refs.map((r) => r.byline.url),
  );
  await click('Done');
  await page.reload();
  await el('.pg-root').getByRole('button', { name: 'First drafts', exact: true }).click();
  await click('Review options');
  assert.deepEqual(JSON.parse(await download('Download scores')), before);
  await click('Reading room');
  await el('.fd-protocol').waitFor();
  await click('Review options');
  assert.deepEqual(JSON.parse(await download('Download scores')), scores);
  console.log(
    '✓ Original and writing editions have independent scores, sonnet projects keep their sources.',
  );
});
await testApp('Tastecue-sonnets', async ({ el, click, btn }) => {
  await el('.fd-card').first().waitFor();
  assert.equal(await el('.fd-tab').count(), 2);
  assert.equal(await btn('Original rounds').count(), 0);
  await click('How to judge');
  assert.match(await el('.fd-info').innerText(), /Both rounds use the same three excerpts/);
});
