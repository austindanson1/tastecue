import assert from 'node:assert/strict';
import { testApp } from './local-app.mjs';
import { unzipSync, strFromU8 } from 'fflate';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
await testApp(
  'Tastecue',
  async ({ page, el, btn, click, download, fill, widths, capture, engine }) => {
    const toggle = (name) => page.getByRole('switch', { name, exact: true });
    const wait = async (name) => btn(name).waitFor();
    const allwords = 'Include my words in this project';
    const item = (key) => page.getByLabel('Use ' + key + ' in this project', { exact: true });
    const preview = 'Preview a project task';
    const zip = async () => {
      const bytes = await download('Download kit');
      const files = unzipSync(bytes);
      const prefix = 'Tastecue/.agents/skills/tastecue/';
      const lib = JSON.parse(strFromU8(files[prefix + 'references/library.json']));
      for (const it of lib.items.filter((x) => x.id.startsWith('word-photo-'))) {
        const name = it.id.split('-')[2];
        assert.ok(
          Buffer.from(files[prefix + 'references/' + it.asset]).equals(
            readFileSync('art/words/' + name + '.jpg'),
          ),
        );
        assert.match(it.note, /Picture of the Year/);
        assert.match(it.url, /^https:\/\/commons.wikimedia.org\/wiki\/File:/);
      }
      if (
        process.env.EXPORT_WORD_FIXTURE &&
        lib.items.length === 4 &&
        lib.items.some((i) => i.scopes === 'sublime')
      )
        writeFileSync(join(process.env.TASTECUE_OUT, 'words-example.zip'), bytes);
      await click('Done');
      return lib.items;
    };
    await wait('Word matching game');
    await widths('.pg-root', [320, 360, 390, 460, 560, 750, 875, 900, 1240]);
    await click('Word matching game');
    await click('Start matching');
    await wait('Choose left for sublime');
    await capture('sublime');
    await widths('.wc-dialog');
    await page.setViewportSize({ width: 360, height: 682 });
    await capture('sublime-mobile');
    await page.setViewportSize({ width: 1240, height: 860 });
    await click('View right photo and credit');
    assert.match(await el('.wc-credit').innerText(), /Prasan Shrestha/);
    await click('Back');
    await click('I don’t like either');
    await wait('Choose right for dramatic');
    await click('Undo');
    await wait('Choose left for sublime');
    await click('Choose right for sublime');
    await wait('Choose right for dramatic');
    await click('Skip');
    await wait('Choose left for timeless');
    await click('Use another word');
    await fill('Your adjective', 'still');
    await wait('Choose left for still');
    const box = await el('.wc-photo').first().boundingBox();
    await page.mouse.move(box.x + box.width * 0.8, box.y + 35);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + 32, { steps: 8 });
    await page.mouse.up();
    await wait('Choose right for playful');
    await click('Done for now');
    await wait('Remove sublime');
    assert.equal(await el('.wc-saved article').count(), 2);
    await capture('saved-words');
    await widths('.wc-dialog');
    await click('Remove still');
    await wait('Undo removal');
    assert.equal(await el('.wc-saved article').count(), 1);
    await click('Undo removal');
    await wait('Remove still');
    await click('Back to projects');
    await page.reload();
    await wait('Open sample High noon');
    assert.equal(await btn('Find my words').count(), 0);
    await click('Open sample High noon');
    await wait('Use in Codex');
    assert.equal(await toggle(allwords).getAttribute('aria-checked'), 'false');
    await click('Use in Codex');
    assert.equal((await zip()).length, 3);
    await click('My words');
    await item('sublime').click();
    await el('.wc-check input:checked').waitFor();
    await click('Close My words');
    await click('Use in Codex');
    await fill(preview, 'Make a sublime product photograph of a watch');
    assert.equal(await el('.pg-lookup .fields ~ div').count(), 4);
    assert.match(await el('.pg-lookup').innerText(), /Taudaha/);
    await capture('word-match');
    await fill(preview, 'A product photo, not sublime');
    assert.doesNotMatch(await el('.pg-lookup').innerText(), /Taudaha/);
    const picks = await zip();
    assert.equal(picks.length, 4);
    assert.equal(
      picks
        .filter((x) => x.id.startsWith('word-photo-'))
        .map((x) => x.scopes)
        .join(','),
      'sublime',
    );
    assert.equal(await toggle(allwords).getAttribute('aria-checked'), 'true');
    await widths('.wc-strip', [320, 390, 640, 780, 1200]);
    await click('Include all');
    await btn('Include all').waitFor({ state: 'hidden' });
    await click('Use in Codex');
    assert.equal((await zip()).length, 5);
    await click('My words');
    await item('still').click();
    await page.waitForFunction(
      () => document.querySelectorAll('.wc-check input:checked').length === 1,
    );
    await click('Close My words');
    await btn('Include all').waitFor();
    await toggle(allwords).click();
    await el('[aria-label="' + allwords + '"][aria-checked="false"]').waitFor();
    await click('Use in Codex');
    assert.equal((await zip()).length, 3);
    await toggle(allwords).click();
    await el('[aria-label="' + allwords + '"][aria-checked="true"]').waitFor();
    await click('Back to Gallery');
    await click('Create project');
    await fill('Project name', 'Second');
    await click('Writing');
    await el('.pg-sheet button[type=submit]').click();
    await page.waitForFunction(
      () =>
        document.querySelector('[aria-label="Current project"]')?.selectedOptions[0]?.text ===
        'Second',
    );
    await wait('Add text');
    assert.equal(await toggle(allwords).getAttribute('aria-checked'), 'false');
    await page.getByLabel('Current project').selectOption({ label: 'High noon' });
    await toggle(allwords).waitFor();
    await click('My words');
    await toggle('Enable My words').click();
    await el('[aria-label="Enable My words"][aria-checked="false"]').waitFor();
    await click('Close My words');
    assert.equal(await toggle(allwords).count(), 0);
    await click('Use in Codex');
    assert.equal((await zip()).length, 3);
    await click('My words');
    await toggle('Enable My words').click();
    await wait('Keep choosing');
    assert.equal(await el('.wc-check input:checked').count(), 0);
    await click('Keep choosing');
    await wait('Choose right for playful');
    await click('I don’t like either');
    await wait('Choose right for precise');
    await click('View folder');
    assert.equal(await el('.wc-saved article').count(), 2);
    console.log(
      '✓ Opt-in words, neither, skip, undo, custom term, swipe, credits, restore, scoped preview, exact JPEG export and disable',
    );
  },
);

if (!process.env.ENGINE || process.env.ENGINE === 'chromium') {
  await testApp(
    'Tastecue',
    async ({ page, btn, el, click }) => {
      await page.setViewportSize({ width: 390, height: 700 });
      await btn('Word matching game').tap();
      await btn('Not now').tap();
      await btn('Start matching').waitFor({ state: 'hidden' });
      await page.reload();
      await btn('Open sample High noon').waitFor();
      assert.equal(await btn('Start matching').count(), 0);
      await btn('Word matching game').tap();
      await btn('Start matching').tap();
      await btn('Choose left for sublime').waitFor();
      const session = await page.context().newCDPSession(page);
      async function swipe(dx, dy) {
        const b = await el('.wc-photo').first().boundingBox();
        const x = b.x + b.width * 0.45,
          y = b.y + b.height * 0.43;
        for (let i = 0; i <= 6; i++)
          await session.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart',
            touchPoints: [{ x: x + (i * dx) / 6, y: y + (i * dy) / 6 }],
          });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      await swipe(3, -72);
      await btn('Choose left for sublime').waitFor();
      await swipe(160, 2);
      await btn('Choose left for dramatic').waitFor();
      await btn('I don’t like either').tap();
      await btn('Choose left for timeless').waitFor();
      await btn('Done for now').tap();
      await btn('Remove sublime').waitFor();
      assert.equal(await el('.wc-saved article').count(), 1);
      assert.match(await el('.wc-saved article').innerText(), /Taudaha/);
      await session.detach();
      console.log(
        '✓ Touch swipe toward the right saves only that image. Vertical scrolling, passing and dismissing the invitation save no image.',
      );
    },
    { touch: true },
  );
}
