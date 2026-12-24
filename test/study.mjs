import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, webkit, firefox } from 'playwright-core';

const data = JSON.parse(readFileSync('evals/study.json', 'utf8'));
const output = resolve(process.env.TASTECUE_OUT || 'build');
const engine = process.env.ENGINE || 'chromium';
const browser = await { chromium, webkit, firefox }[engine].launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 880 },
    reducedMotion: 'reduce',
  });
  const problems = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 150));
  });
  await page.route(/^https?:/, (route) => {
    problems.push('Unexpected network request');
    return route.abort();
  });
  // Exercise the real UI without putting anything on the system clipboard.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.copiedText = text;
        },
      },
    }),
  );
  const button = (name) => page.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const el = (selector) => page.locator(selector);
  const load = async (name) => {
    await page.goto(pathToFileURL(join(output, name)).href);
    await page.evaluate(() => document.fonts.ready);
  };
  await load('Tastecue-evals.html');
  await el('.tc-study h1').waitFor();
  const controls = ['No Tastecue', 'Skill only', 'Skill + project rule'];
  const modes = ['off', 'stock', 'rule'];
  for (const key of ['ink', 'sky', 'pulse']) {
    const p = data.profiles[key];
    await click(p.title);
    for (const kind of ['copy', 'ui']) {
      await click(kind === 'copy' ? 'Playlist copy' : 'Music player');
      const rows = modes.map((mode) =>
        data.records.find(
          (r) => r.primary && r.profile === key && r.kind === kind && r.condition === mode,
        ),
      );
      assert.ok(rows.every(Boolean), 'Missing evaluation for ' + key + ' ' + kind);
      assert.equal(await el('.tc-result').count(), 3);
      await el('.tc-brief summary').click();
      assert.equal(await el('.tc-brief p').innerText(), data.briefs[kind]);
      await el('.tc-brief summary').click();
      for (const [i, row] of rows.entries()) {
        const card = page.getByRole('article', { name: controls[i], exact: true });
        assert.ok(row.freshRuntime);
        assert.equal(row.skillListed, i !== 0);
        assert.equal(row.score, row.checks.filter(Boolean).length);
        assert.equal(await card.locator('.tc-label span').innerText(), row.score + '/4 details');
        if (row.expectedOnly) assert.deepEqual(row.retrieved, [row.expected]);
        if (kind === 'copy') {
          assert.equal(row.exactLength, true);
          const words = await card.locator('.tc-words > *').allTextContents();
          assert.equal(words.join('\n'), row.response);
        } else {
          const pixels = await card.locator('img').evaluate(async (image) => {
            await image.decode();
            return [image.naturalWidth, image.naturalHeight];
          });
          assert.deepEqual(pixels, [960, 640]);
          const base64 = await card.locator('img').getAttribute('src');
          assert.ok(
            readFileSync('evals/screens/' + row.id + '.jpg').equals(
              Buffer.from(base64.split(',')[1], 'base64'),
            ),
          );
        }
        await card.locator('summary').click();
        assert.equal(await card.locator('li').count(), 4);
        await card.locator('summary').click();
      }
      await el('.tc-topic > summary').click();
      await el('.tc-topic-grid').waitFor();
      const extras = data.records.filter(
        (r) => ['label', 'tags'].includes(r.condition) && r.kind === kind && r.profile === key,
      );
      assert.equal(extras.length, kind === 'ui' ? 1 : 2);
      assert.equal(await el('.tc-topic-grid .tc-result').count(), extras.length);
      if (kind === 'copy') {
        const alias = data.records.find(
          (r) => r.condition === 'label' && r.kind === 'alias' && r.profile === key,
        );
        const reworded = await el('.tc-reworded').innerText();
        assert.ok(reworded.includes(alias.referenceQuery[0]));
        assert.ok(reworded.includes(alias.empty ? 'No match.' : alias.expected));
      }
      for (const extra of extras) {
        const name = extra.condition === 'label' ? 'Topics in name' : 'Topics in description';
        const card = page.getByRole('article', { name, exact: true });
        if (kind === 'copy') {
          assert.equal(
            (await card.locator('.tc-words > *').allTextContents()).join('\n'),
            extra.response,
          );
        } else {
          const url = await card.locator('img').getAttribute('src');
          assert.ok(
            readFileSync('evals/screens/' + extra.id + '.jpg').equals(
              Buffer.from(url.split(',')[1], 'base64'),
            ),
          );
        }
        await card.locator('summary').click();
        assert.equal(await card.locator('li').count(), 4);
        if (extra.expectedOnly) assert.deepEqual(extra.retrieved, [extra.expected]);
        assert.equal(await card.locator('.tc-label span').innerText(), extra.score + '/4 details');
      }
      await el('.tc-topic > summary').click();
      await el('.tc-topic-grid').waitFor({ state: 'detached' });
      if (kind === 'copy') {
        await el('.tc-cue:not(.tc-topic) > summary').click();
        const cue = data.records.find((r) => r.profile === key && r.kind === 'cue');
        assert.equal(await el('.tc-cue-sample > div').textContent(), cue.response);
        await el('.tc-cue:not(.tc-topic) > summary').click();
      }
    }
    await click('Enlarge Skill + project rule');
    await el('.tc-zoom[open]').waitFor();
    await page.keyboard.press('Escape');
    await el('.tc-zoom').waitFor({ state: 'detached' });
  }
  await click('Copy project rule');
  assert.equal(await page.evaluate(() => window.copiedText), data.rule);
  await el('.tc-method summary').click();
  assert.ok(
    (await el('.tc-method').innerText()).includes(
      String(data.records.length) + ' completed sessions',
    ),
  );
  await el('.tc-credits summary').click();
  assert.match(await el('.tc-credits pre').innerText(), /lucide-react/);
  await el('.tc-credits summary').click();
  await el('.tc-topic > summary').click();
  await el('.tc-topic-grid').waitFor();
  for (const width of [320, 390, 535, 620, 760, 768, 820, 930, 1030, 1240, 1480]) {
    await page.setViewportSize({ width, height: 800 });
    for (const section of ['Playlist copy', 'Music player']) {
      await click(section);
      const overflow = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.tc-study,.tc-top,.tc-trio,.tc-result,.tc-profiles,.tc-head,.tc-source,.tc-method,.tc-instruction,.tc-rulerow,.tc-topic,.tc-topic-grid',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.className),
      );
      assert.deepEqual(overflow, [], width + 'px: ' + overflow.join(','));
    }
  }
  console.log(
    '✓ Three profiles, 18 base outputs, 12 extra outputs, exact evidence, images and 11 widths',
  );
  await load('Tastecue.html');
  await click('Reference library');
  await click('First drafts');
  await click('Review options');
  await click('Earlier Codex lookup tests');
  await el('.tc-panel[open]').waitFor();
  await click('Close results');
  await click('Close review');
  await click('Try a task');
  await el('.task-field textarea').fill('A new player for listening');
  await click('Codex results');
  await click('Enlarge Botanical record sleeve');
  await el('.tc-zoom[open]').waitFor();
  await page.keyboard.press('Escape');
  await el('.tc-zoom').waitFor({ state: 'detached' });
  await el('.tc-panel[open]').waitFor();
  await click('Close results');
  assert.equal(await el('.task-field textarea').inputValue(), 'A new player for listening');
  await click('Connect agents');
  await click('Copy project rule');
  assert.equal(await page.evaluate(() => window.copiedText), data.rule);
  await click('See results');
  await el('.tc-panel[open]').waitFor();
  await click('Close results');
  await el('.connection[open]').waitFor();
  await page.keyboard.press('Escape');
  await el('dialog').waitFor({ state: 'detached' });
  console.log('✓ Results from preview and connection sheets, zoom, return and safe copy');
  assert.deepEqual(problems, []);
  console.log('Study passed on ' + engine);
} finally {
  await browser.close();
}
