import { testApp } from './local-app.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const study = JSON.parse(readFileSync('evals/sublime/index.json'));
const sha = (s) => createHash('sha256').update(s).digest('hex');
const pictures = JSON.parse(readFileSync('art/words/manifest.json'));
assert.deepEqual(study.sessions.map((s) => s.setup).sort(), ['aurora', 'mist', 'plain']);
for (const s of study.sessions) {
  assert.equal(sha(readFileSync('evals/sublime/' + s.setup + '.png')), s.output);
  assert.equal(s.generations, 1);
  assert.equal(s.toolImageInputs, 0);
  assert.equal(s.viewedBeforeGeneration, s.setup !== 'plain');
  if (s.setup === 'plain') {
    assert.equal(s.ref, null);
    continue;
  }
  const src = pictures[s.setup];
  assert.equal(s.ref, src.sha256);
  assert.deepEqual(s.lookup, [[src.title]]);
}
await testApp('Tastecue-sublime', async ({ page, el, btn, click, download, capture, widths }) => {
  await el('.sb-targets').waitFor();
  await capture('boats');
  await widths('.sb-root', [320, 360, 390, 460, 520, 660, 759, 761, 880, 920, 955, 1240]);
  await widths('.sb-selector', [320, 360, 500, 740, 761, 880, 1240]);
  await page.setViewportSize({ width: 390, height: 844 });
  await capture('boats-mobile');
  await page.setViewportSize({ width: 1240, height: 860 });
  assert.equal(await el('.sb-caption blockquote').textContent(), study.prompt);
  assert.equal(await el('.sb-reveal').count(), 0);
  assert.equal(await el('.sb-radios button[aria-pressed=true]').count(), 0);
  assert.equal(await el('.sb-drafts img').count(), 3);
  assert.doesNotMatch(await el('.sb-root').innerText(), /Brief alone/);
  const sorted = await el('.sb-drafts img').evaluateAll((list) =>
    list.map((img) => img.src.slice(-260)),
  );
  await click('View Lake mist and credit');
  await el('.sb-zoom img').evaluate((i) => i.decode());
  assert.match(await el('.sb-zoom').innerText(), /Shrestha/);
  await page.keyboard.press('Escape');
  await click('Enlarge draft B');
  await el('.sb-zoom img').evaluate((i) => i.decode());
  assert.equal(await el('.sb-zoom img').evaluate((i) => i.src.slice(-260)), sorted[1]);
  await page.keyboard.press('Escape');
  await click('Aurora A');
  assert.ok(await btn('Reveal setups').isDisabled());
  await click('Lake mist A');
  assert.equal(await btn('Reveal setups').isDisabled(), false);
  await click('Lake mist None');
  await page.reload();
  await el('.sb-targets').waitFor();
  assert.equal(await btn('Lake mist None').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(
    await el('.sb-drafts img').evaluateAll((list) => list.map((img) => img.src.slice(-260))),
    sorted,
  );
  await click('Reveal setups');
  await el('.sb-story').waitFor();
  assert.equal(await el('.sb-reveal').count(), 3);
  assert.match(await el('.sb-root').innerText(), /Brief alone/);
  assert.equal(await el('.sb-radios').count(), 0);
  const out = JSON.parse(await download('Download scores'));
  assert.equal(out.dataset, study.id);
  assert.equal(out.selections[1].answer, 'None');
  assert.ok(out.open);
  assert.equal(out.setups.length, 3);
  assert.equal(out.setups[0].source, await el('.sb-reveal b').first().innerText());
  await page.reload();
  await el('.sb-story').waitFor();
  await click('New reviewer');
  await click('Cancel');
  assert.deepEqual(JSON.parse(await download('Download scores')), out);
  await click('New reviewer');
  await click('Start again');
  await el('.sb-radios').first().waitFor();
  assert.equal(await el('.sb-reveal').count(), 0);
  console.log(
    '✓ Verified original image bytes, two blind decisions, shared choice, no match, zoom, recall, reveal and download.',
  );
});
await testApp('Tastecue', async ({ page, el, click, btn }) => {
  await el('.pg-root').waitFor();
  await click('Word matching game');
  await click('Start matching');
  await click('Done for now');
  await click('Try the “sublime” blind test');
  await click('Aurora C');
  await click('Close comparison');
  await btn('Find my words').last().waitFor();
  await click('Close My words');
  await el('.pg-root').getByRole('button', { name: 'First drafts', exact: true }).click();
  await click('Review options');
  await click('Two ways to see sublime');
  await el('[aria-label="Aurora C"][aria-pressed=true]').waitFor();
  await click('Close comparison');
  await el('.fd-card').first().waitFor();
  await click('Close review');
  await el('.pg-root').waitFor();
  await page.goto(page.url().split('#')[0] + '#words');
  await page.reload();
  await click('Start matching');
  await click('Skip');
  await btn('Choose left for dramatic').waitFor();
  console.log(
    '✓ The quick comparison is accessible from both My words and First drafts without saving a preference.',
  );
});
