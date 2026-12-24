import { testApp } from './local-app.mjs';
import { unzipSync } from 'fflate';
import assert from 'node:assert/strict';
const original = 'That time of year thou mayst in me behold';

await testApp('Tastecue', async ({ page, el, click, btn, capture, widths, download }) => {
  const wait = (name) => btn(name).waitFor();
  const game = () => click('Word matching game');
  const saved = () => el('.wc-saved article');
  const active = () => page.getByRole('checkbox', { name: 'Use sublime in this project' });
  const index = page.getByLabel('Choose a design word');
  const size = (width, height) => page.setViewportSize({ width, height });
  const list = async () => {
    await wait('Word matching game');
    assert.equal(await btn('New project').count(), 0);
    assert.equal(await btn('Create project').count(), 1);
    assert.equal(await el('.pg-root .fd-head .gh-create').count(), 0);
  };
  await list();
  assert.equal(await el('.gh-card').count(), 3);
  assert.deepEqual(
    await el('.gh-caption').evaluateAll((a) => a.map((i) => i.getAttribute('aria-label'))),
    ['Open sample High noon', 'Open sample Sunberry Isle', 'Open sample Sonnets'],
  );
  assert.ok((await el('.gh-poem p').textContent()).startsWith(original));
  assert.equal(await el('.gh-poem img').count(), 0);
  await widths(
    '.gh-home, .pg-root',
    [320, 375, 390, 560, 568, 768, 790, 800, 900, 1020, 1024, 1200, 1440],
  );
  await size(1240, 860);
  await capture('gallery-home');
  await game();
  await wait('Start matching');
  await capture('game-tutorial');
  assert.match(await el('.wc-how').innerText(), /20 design words/);
  await widths('.wc-dialog, .wc-how', [320, 390, 520, 830, 1000]);
  await size(390, 790);
  await capture('game-tutorial-phone');
  await click('Not now');
  await list();
  await size(1042, 820);
  await capture('gallery-window');
  await game();
  await click('Start matching');
  await wait('Choose right for sublime');
  await click('Choose right for sublime');
  await wait('Choose left for dramatic');
  assert.equal(await index.locator('option').count(), 20);
  await index.selectOption({ label: 'crispy' });
  await wait('Choose left for crispy');
  await capture('game-crispy');
  await click('Choose left for crispy');
  await wait('Choose right for minimal');
  await click('Done for now');
  await wait('Change photo for sublime');
  assert.equal(await saved().count(), 2);
  const mist = await saved().last().locator('img').getAttribute('alt');
  await click('Close My words');
  await click('Open sample Sonnets');
  await wait('Back to Gallery');
  await el('.pg-pic p').first().waitFor();
  await capture('gallery-sonnets');
  assert.equal(await el('.pg-pic img').count(), 0);
  assert.equal(await el('.pg-pic p').count(), 3);
  assert.ok((await el('.pg-pic p').first().textContent()).startsWith(original));
  assert.ok(
    await el('.pg-pic p')
      .first()
      .evaluate((node) => {
        const r = document.createRange();
        r.selectNodeContents(node);
        const s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        const text = s.toString();
        s.removeAllRanges();
        return text.startsWith('That time of year');
      }),
  );
  await click('My words');
  // The control reflects the persisted choice, after an asynchronous local write.
  await active().click();
  await el('.wc-check input:checked').waitFor();
  await click('Close My words');
  await click('Back to Gallery');
  await list();
  await wait('Open project Sonnets');
  assert.equal(await btn('Open sample Sonnets').count(), 0);
  await page.reload();
  await list();
  await game();
  await click('My matches (2)');
  await click('Change photo for sublime');
  await wait('Keep my choice');
  assert.equal(await btn('Choose right for sublime').getAttribute('aria-pressed'), 'true');
  await capture('game-revisit');
  await click('Keep my choice');
  await click('Change photo for sublime');
  await click('Choose left for sublime');
  await wait('Undo change');
  assert.notEqual(await saved().last().locator('img').getAttribute('alt'), mist);
  // The change button is visible both before and after this asynchronous write.
  await click('Undo change');
  await page.getByText('Last choice undone.', { exact: true }).waitFor();
  await wait('Change photo for sublime');
  assert.equal(await saved().last().locator('img').getAttribute('alt'), mist);
  await click('Change photo for sublime');
  await click('Choose left for sublime');
  await wait('Undo change');
  await click('Change photo for crispy');
  await click('I don’t like either');
  await wait('Undo removal');
  assert.equal(await saved().count(), 1);
  await click('Undo removal');
  await page.getByText('Last choice undone.', { exact: true }).waitFor();
  await wait('Change photo for crispy');
  await click('Close My words');
  await page.reload();
  await click('Open project Sonnets');
  await click('My words');
  assert.equal(await active().isChecked(), false);
  assert.notEqual(await saved().last().locator('img').getAttribute('alt'), mist);
  await click('Close My words');
  await click('Use in Codex');
  const files = unzipSync(await download('Download kit'));
  const lib = JSON.parse(
    Buffer.from(files['Tastecue/.agents/skills/tastecue/references/library.json']),
  );
  assert.equal(lib.items.length, 3);
  assert.equal(
    lib.items.every((r) => r.content && !r.image),
    true,
  );
  await click('Done');
  await click('Back to Gallery');
  await click('Open sample High noon');
  await wait('Edit Study 1');
  await click('Back to Gallery');
  await click('Open sample Sunberry Isle');
  await wait('Edit Sloping slab');
  await click('Back to Gallery');
  await list();
  assert.equal(await el('.gh-card').count(), 3);
  await capture('gallery-saved');
  console.log(
    '✓ Three editable samples, selectable sonnets, tutorial, twenty words, revision, undo, private replacement and local persistence',
  );
});
