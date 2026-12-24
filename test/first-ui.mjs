import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { testApp } from './local-app.mjs';
const pilot = JSON.parse(readFileSync('evals/first/index.json', 'utf8'));
await testApp(
  'Tastecue-first-drafts',
  async ({ page, el, btn, click, fill, download, capture, widths }) => {
    const rawOrder = () =>
      el('.fd-card img').evaluateAll((items) => items.map((i) => i.src.slice(-420)));
    const get = async () => JSON.parse(await download('Download scores'));
    await el('.fd-card').first().waitFor();
    const order = await rawOrder();
    await widths('.fd-root');
    await capture('first-drafts');
    await click('High noon');
    await capture('pool-drafts');
    await click('Enlarge Draft A');
    await widths('dialog.fd-enlarge');
    await page.keyboard.press('Escape');
    await click(pilot.boards[0].name);
    await click('Note on B');
    await fill('Comment on B', 'An independent note.');
    await click('A fit 4 of 5');
    await click('A yes');
    await click('B fit 2 of 5');
    await page.reload();
    await el('.fd-card').first().waitFor();
    assert.deepEqual(await rawOrder(), order);
    assert.equal(await el('[aria-label="Comment on B"]').inputValue(), 'An independent note.');
    assert.equal(await el('.fd-card button[aria-pressed=true]').count(), 4);
    assert.equal(await btn('Reveal round').isDisabled(), true);
    await click('Review options');
    const partial = await get();
    assert.equal(partial.revealed.totals.length, 0);
    assert.doesNotMatch(JSON.stringify(partial), /data:image|"plain"|"notes"|"images"|"method"/);
    for (const board of pilot.boards) {
      await click(board.name);
      assert.equal(await el('.fd-card').count(), board.type === 'motion' ? 1 : board.drafts.length);
      assert.equal(await el('.fd-evidence,.fd-measure').count(), 0);
      assert.equal(await el('.fd-brief q').textContent(), board.brief);
      if (board.type === 'motion') {
        await el('iframe').first().waitFor();
        assert.equal(await el('iframe[sandbox="allow-scripts"]').count(), 1);
        for (const c of 'ABCD') {
          await click('Play draft ' + c);
          await el('iframe[title="Water study Draft ' + c + '"]')
            .contentFrame()
            .locator('canvas')
            .first()
            .waitFor();
          await click('Watch drag Draft ' + c);
          await el('.fd-playback').evaluate((x) => x.decode());
          assert.equal(await el('.fd-playback').evaluate((x) => x.naturalWidth), 576);
          assert.equal(await el('iframe').count(), 0);
          await click('Try live Draft ' + c);
        }
        await click('Restart');
        await click('Show all four');
        assert.equal(await el('iframe[sandbox="allow-scripts"]').count(), 4);
        for (const letter of 'ABCD') {
          const item = el('iframe[title="Water study Draft ' + letter + '"]');
          const frame = item.contentFrame();
          await frame.locator('canvas').first().waitFor();
          assert.equal(
            await frame.locator('body').evaluate(() => innerWidth + 'x' + innerHeight),
            '780x520',
          );
          assert.equal(
            await frame.locator('body').evaluate(() => {
              try {
                return !!parent.document;
              } catch {
                return false;
              }
            }),
            false,
          );
          await item.scrollIntoViewIfNeeded();
          const box = await item.boundingBox();
          assert.ok(box.width > 150);
          await page.mouse.move(box.x + box.width * 0.32, box.y + box.height * 0.31);
          await page.mouse.down();
          await page.mouse.move(box.x + box.width * 0.64, box.y + box.height * 0.73, { steps: 6 });
          await page.mouse.up();
        }
        await capture('water');
        await click('Inspect Draft B');
        await el('.fd-feature iframe').contentFrame().locator('canvas').first().waitFor();
        assert.equal(await el('iframe').count(), 1);
        await click('Close preview');
      }
      for (const [i, letter] of Array.from('ABCD').entries()) {
        const selected = letter + ' fit ' + (1 + i) + ' of 5';
        if ((await btn(selected).getAttribute('aria-pressed')) === 'true') {
          await click(selected);
          assert.equal(await btn(selected).getAttribute('aria-pressed'), 'false');
        }
        await click(selected);
        await click(letter + ' ' + (i % 2 === 1 ? 'yes' : 'no'));
      }
      assert.equal(await btn('Reveal round').isDisabled(), false);
    }
    await el('.fd-scores').click();
    assert.equal(await el('table').count(), 0);
    assert.equal((await get()).revealed.totals.length, 0);
    await click('Reveal completed');
    const results = await get();
    assert.equal(results.revealed.totals.length, 4);
    assert.equal(results.revealed.rows.length, pilot.boards.length);
    assert.equal(
      results.revealed.totals.reduce((s, t) => s + t.ready, 0),
      2 * pilot.boards.length,
    );
    for (const b of pilot.boards) {
      const r = results.revealed.rows.find((x) => x.id === b.id);
      for (const d of b.drafts) {
        assert.equal(r.results[d.setup].fit, results.rounds[b.id].order.indexOf(d.id) + 1);
      }
    }
    await el('.fd-measure summary').click();
    assert.equal(await el('.fd-measure tbody tr').count(), 3);
    await widths('.fd-root');
    await click('Back to drafts');
    assert.equal(await el('.fd-evidence').count(), 4);
    assert.equal(await btn('A yes').isDisabled(), true);
    await click(pilot.boards[0].name);
    await el('.fd-requests summary').click();
    await page.getByLabel('ImageGen prompt for draft').selectOption('2');
    const prompts = JSON.parse(readFileSync('evals/first/image-prompts.json'));
    assert.equal(
      await el('.fd-requests pre').textContent(),
      prompts[results.rounds[pilot.boards[0].id].order[2]].reportedPrompt,
    );
    await click('Review options');
    await click('New reviewer');
    await click('Start over');
    assert.equal(await el('.fd-card button[aria-pressed=true]').count(), 0);
    assert.equal(await el('.fd-card textarea').count(), 0);
    await click('Review options');
    const restore = async (data) =>
      el('dialog input[type=file]').setInputFiles({
        name: 'score.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(data)),
      });
    await restore({ ...results, dataset: 'wrong' });
    await el('dialog .err').waitFor();
    await restore(results);
    await click('Restore');
    assert.equal(
      await el('.fd-tab[aria-current]').getAttribute('aria-label'),
      pilot.boards.find((b) => b.id === results.active).name,
    );
    await click(pilot.boards[0].name);
    assert.equal(await el('.fd-evidence').count(), 4);
    assert.equal(await el('[aria-label="Comment on B"]').inputValue(), 'An independent note.');
    console.log(
      '✓ Blind review, order, scores, locked reveal, sandboxed water studies, download and restore',
    );
  },
);
