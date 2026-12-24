import { testApp } from './local-app.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { unzipSync } from 'fflate';

const art = 'art/sunberry/';
const spec = JSON.parse(readFileSync(art + 'project.json'));
const hash = (data) => createHash('sha256').update(data).digest('hex');
const originals = spec.galleries.flatMap((g) => g.items);
assert.deepEqual(
  spec.galleries.map((g) => [g.name, g.items.length]),
  [
    ['Rocks', 3],
    ['Trees', 2],
    ['Houses', 2],
    ['Water', 2],
  ],
);
assert.equal(spec.prompt, 'Draw a rock with steps carved into it for my game. Plain background.');
for (const file of originals) assert.equal(hash(readFileSync(art + file.asset)), file.sha256);
for (const [asset, sha] of Object.entries(spec.artwork))
  assert.equal(hash(readFileSync(art + asset)), sha);

await testApp('Tastecue', async ({ page, el, btn, click, download, capture, widths, temp }) => {
  const initial = () => btn('Open sample Sunberry Isle').waitFor();
  const project = el('[aria-label="Current project"]');
  const wide = () => page.setViewportSize({ width: 1240, height: 860 });
  const mobile = () => page.setViewportSize({ width: 390, height: 844 });
  await initial();
  await widths('.pg-root, .gh-home');
  await capture('sample-start');
  await mobile();
  await capture('sample-start-phone');
  await wide();
  await click('Open sample Sunberry Isle');
  await btn('Edit Sloping slab').waitFor();
  assert.equal(await project.locator('option').count(), 1);
  const first = await project.inputValue();
  await widths('.pg-root, .sb-prompt');
  await capture('sample-rocks');
  await mobile();
  await capture('sample-rocks-phone');
  await wide();
  for (const g of spec.galleries) {
    await click('Gallery ' + g.name);
    await btn('Edit ' + g.items[0].title).waitFor();
    assert.equal(await el('.pg-pic').count(), g.items.length);
    for (const i of g.items) await btn('Edit ' + i.title).waitFor();
    assert.equal(await btn('Copy prompt').count(), g.name === 'Rocks' ? 1 : 0);
  }
  await click('Gallery Rocks');
  assert.equal(await el('.sb-prompt > span').innerText(), spec.prompt);
  await click('See both drafts');
  await widths('dialog.sb-results');
  const results = await el('.sb-results figure img').evaluateAll((imgs) =>
    imgs.map((i) => i.src.split(',')[1]),
  );
  assert.deepEqual(
    results.map((data) => hash(Buffer.from(data, 'base64'))),
    [spec.artwork['without.png'], spec.artwork['with.png']],
  );
  await capture('sample-comparison');
  await mobile();
  await capture('sample-comparison-phone');
  await wide();
  await el('.sb-results').getByRole('button', { name: 'Use in Codex' }).click();
  await el('.pg-kit input').waitFor();
  assert.equal(await el('.pg-lookup input').inputValue(), spec.prompt);
  const expected = spec.galleries[0].items.map((i) => i.title);
  assert.deepEqual(await el('.pg-lookup b').allInnerTexts(), expected);
  await widths('dialog.pg-kit');
  await capture('sample-export');
  const entries = unzipSync(await download('Download kit'));
  const base = 'Tastecue/.agents/skills/tastecue/';
  const lib = JSON.parse(Buffer.from(entries[base + 'references/library.json']));
  assert.deepEqual(
    lib.items.map((i) => i.title),
    originals.map((i) => i.title),
  );
  assert.equal(lib.items.length, 9);
  for (const [i, it] of lib.items.entries()) {
    assert.equal(hash(entries[base + 'references/' + it.asset]), originals[i].sha256);
    assert.ok(it.share && !it.note && !it.content && !it.url);
  }
  for (const [key, data] of Object.entries(entries)) {
    assert.ok(key.startsWith('Tastecue/') && !key.includes('..') && !key.includes('\\'));
    assert.ok(!/\.png$/i.test(key), 'Keep the outcomes and the poster out of the project kit');
    const path = join(temp, key);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data, { flag: 'wx' });
  }
  const lookup = (input) =>
    JSON.parse(
      execFileSync(process.execPath, [join(temp, base, 'scripts/lookup.cjs')], {
        cwd: join(temp, 'Tastecue'),
        input,
      }),
    ).matches.map((m) => m.title);
  assert.deepEqual(lookup(spec.prompt), expected);
  assert.deepEqual(lookup('Paint a lighthouse.'), ['Cliff cottage', 'Lighthouse']);
  assert.deepEqual(lookup('Draw trees for my game.'), ['Windward', 'Orchard']);
  assert.deepEqual(lookup('Show ocean waves.'), ['Whitecaps', 'Tide pool']);
  assert.deepEqual(lookup('Make a launch ad for headphones.'), []);
  await click('Done');
  await click('Compare drafts');
  assert.equal(
    await page.getByLabel('Your usual prompt', { exact: true }).inputValue(),
    spec.prompt,
  );
  const packed = unzipSync(await download('Download test'));
  assert.equal(Buffer.from(packed['Tastecue/Tests/brief.txt']).toString().trim(), spec.prompt);
  assert.equal(JSON.parse(Buffer.from(packed['Tastecue/Tests/plan.json'])).targets.length, 3);
  await click('Done');
  await el('.pg-operations input[type=file]').setInputFiles({
    name: 'My own rock.jpg',
    mimeType: 'image/jpeg',
    buffer: readFileSync('art/graph.jpg'),
  });
  await btn('Edit My own rock').waitFor();
  await page.reload();
  await click('Open project Sunberry Isle');
  await btn('Edit My own rock').waitFor();
  await click('Samples');
  await capture('sample-again');
  await click('Open my copy');
  assert.equal(await project.inputValue(), first);
  assert.equal(await el('.pg-pic').count(), 4);
  await click('Samples');
  await click('Make a fresh copy');
  await project
    .locator('option')
    .filter({ hasText: 'Sunberry Isle 2' })
    .waitFor({ state: 'attached' });
  assert.notEqual(await project.inputValue(), first);
  assert.equal(await el('.pg-pic').count(), 3);
  assert.equal(await btn('Edit My own rock').count(), 0);
  await project.selectOption(first);
  await btn('Edit My own rock').waitFor();
  await click('Reference library');
  await click('Settings');
  const backup = JSON.parse(await download('Back up my library'));
  assert.equal(backup.projects.length, 2);
  assert.equal(backup.items.length, 0);
  assert.equal(backup.words.entries.length, 0);
  const ids = backup.projects.flatMap((p) => p.galleries.flatMap((g) => g.items.map((i) => i.id)));
  assert.equal(new Set(ids).size, 19);
  assert.ok(backup.projects.every((p) => p.galleries.every((g) => g.items.every((i) => !i.share))));
  console.log(
    '✓ Sunberry Isle · exact art, prompts and lookup, both original drafts, editable copies, project boundaries',
  );
});
