import { testApp } from './local-app.mjs';
import assert from 'node:assert/strict';
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  symlinkSync,
  appendFileSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { unzipSync } from 'fflate';

function gitAt(folder, ...args) {
  return execFileSync('git', ['-c', 'core.excludesFile=/dev/null', ...args], {
    cwd: folder,
    encoding: 'utf8',
    timeout: 8000,
  });
}
function unpack(bytes, folder) {
  const entries = unzipSync(bytes);
  for (const [name, data] of Object.entries(entries)) {
    assert.ok(name.startsWith('Tastecue/') && !name.includes('..') && !name.includes('\\'));
    const target = join(folder, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data, { flag: 'wx' });
  }
  return join(folder, 'Tastecue');
}
function command(script, args, success = true, input = '') {
  const result = spawnSync(process.execPath, [script, ...args], {
    input,
    encoding: 'utf8',
    timeout: 8000,
  });
  assert.equal(result.status, success ? 0 : 1, result.stdout + result.stderr);
  return result.stdout + result.stderr;
}

await testApp(
  'Tastecue',
  async ({ page, el, btn, click, fill, download, capture, widths, temp }) => {
    await el('.pg-root').waitFor();
    await widths('.pg-root');
    await capture('galleries');
    await click('Read the skill');
    assert.match(await el('dialog.pg-method').innerText(), /What is it made of/);
    assert.equal(await el('dialog.pg-method li').count(), 6);
    const galleryMethod = el('dialog.pg-method .fd-case').filter({
      hasText: 'What holds the gallery together?',
    });
    await galleryMethod.locator('summary').click();
    assert.match(await galleryMethod.innerText(), /Check the outliers/);
    assert.doesNotMatch(await galleryMethod.innerText(), /## What is my version/);
    await capture('whole-method');
    await el('dialog.pg-method .fd-case summary')
      .filter({ hasText: 'Brighton to New York' })
      .click();
    assert.match(await el('dialog.pg-method').innerText(), /Good news, New York/);
    await page.keyboard.press('Escape');
    await click('Open sample High noon');
    await el('.pg-tile').first().waitFor();
    await click('Edit Study 1');
    await fill('What to borrow', '');
    await click('Help me put it into words');
    await fill('Answer', 'One crisp edge.');
    await click('Next');
    await fill('Answer', 'I see the edge first.');
    await click('Next');
    await fill('Answer', 'The object loses its weight.');
    await click('Next');
    await fill('Answer', 'Keep a single shadow.');
    await click('Review note');
    await click('Use this note');
    assert.match(await page.getByLabel('What to borrow').inputValue(), /weight\.\nKeep/);
    await click('Save reference');
    await el('.pg-detail').waitFor({ state: 'detached' });
    await click('Prioritize Study 1');
    await el('[aria-label="Prioritize Study 1"][aria-pressed=true]').waitFor();
    await click('Edit Study 2');
    await fill('What to borrow', 'DO-NOT-EXPORT');
    await page.getByRole('switch', { name: 'Include in kit' }).click();
    await click('Save reference');
    await el('[aria-label="Include Study 2"][aria-checked=false]').waitFor();
    await widths('.pg-root');
    await click('New gallery');
    await click('Writing');
    await fill('Gallery exceptions', 'Legal captions');
    await click('Add gallery');
    await click('Add text');
    await fill('Example text', 'The plates came back empty.\n\nWe stayed.');
    await fill('Reference title', 'First caption');
    await el('.pg-detail button[type=submit]').click();
    await btn('Edit First caption').waitFor();
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.setData('text/plain', 'Another caption.');
      const event = new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      });
      if (!event.clipboardData?.getData('text/plain'))
        Object.defineProperty(event, 'clipboardData', { value: data });
      document.body.dispatchEvent(event);
    });
    await btn('Edit Another caption.').waitFor();
    await click('Gallery High noon');
    await el('.pg-drop').evaluate(
      (target, bytes) => {
        const data = new DataTransfer();
        for (const [i, b] of bytes.entries())
          data.items.add(
            new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], 'Still ' + i + '.jpg', {
              type: 'image/jpeg',
            }),
          );
        for (const type of ['dragenter', 'dragover', 'drop'])
          target.dispatchEvent(
            new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true }),
          );
      },
      ['art/graph.jpg', 'art/player.jpg'].map((p) => readFileSync(p).toString('base64')),
    );
    await btn('Edit Still 1').waitFor();
    assert.equal(await el('.pg-tile').count(), 5);
    await click('Back to Gallery');
    await click('Create project');
    await fill('Project name', 'Another studio');
    await click('Game assets');
    await el('.pg-sheet button[type=submit]').click();
    await click('Add text');
    await fill('Example text', 'A separate project');
    await el('.pg-detail button[type=submit]').click();
    await btn('Edit A separate project').waitFor();
    await page.reload();
    await el('.pg-root').waitFor();
    await click('Open project Another studio');
    await page.getByLabel('Current project').selectOption({ label: 'High noon' });
    await click('Gallery High noon');
    await click('Use in Codex');
    await fill('Preview a project task', 'Write legal captions');
    assert.match(await el('.pg-lookup').innerText(), /exception/);
    await fill('Preview a project task', 'Write captions');
    assert.equal(await el('.pg-lookup .fields ~ div').count(), 2);
    await widths('dialog.pg-kit');
    const kit = unpack(await download('Download kit'), join(temp, 'first'));
    await click('Done');
    const skillPath = '.agents/skills/tastecue',
      manifest = 'references/library.json';
    const lib = readFileSync(join(kit, skillPath, manifest), 'utf8');
    assert.doesNotMatch(lib, /DO-NOT-EXPORT|A separate project/);
    assert.match(lib, /Keep a single shadow/);
    assert.equal(JSON.parse(lib).items.length, 6);
    assert.equal(readdirSync(join(kit, skillPath, 'references')).length, 5);
    assert.ok(
      readFileSync(join(kit, 'Tests/review.template'), 'utf8').includes('__TASTECUE_TRIAL_DATA__'),
    );
    assert.match(command(join(kit, 'Tests/compare.cjs'), ['--help']), /preview/);
    for (const [file, source] of [
      ['connect.cjs', 'scripts/connect.cjs'],
      ['Tests/compare.cjs', 'scripts/compare.cjs'],
      [skillPath + '/SKILL.md', 'skills/tastecue/SKILL.md'],
    ]) {
      assert.ok(
        readFileSync(join(kit, file)).equals(readFileSync(source)),
        file + ' changed in export',
      );
    }
    const target = join(temp, 'example');
    mkdirSync(target);
    const cli = join(kit, 'connect.cjs'),
      agents = join(target, 'AGENTS.md'),
      installed = join(target, skillPath);
    gitAt(target, 'init', '-q');
    writeFileSync(join(target, '.gitignore'), 'unrelated-rule\n');
    writeFileSync(agents, '# Keep this\nExisting project agreements.\n');
    assert.match(command(cli, [target]), /Preview only/);
    assert.equal(existsSync(installed), false);
    command(cli, [target, '--apply']);
    assert.equal(readFileSync(join(target, '.gitignore'), 'utf8'), 'unrelated-rule\n');
    assert.equal(readFileSync(join(installed, '.gitignore'), 'utf8'), '*\n');
    assert.ok(readFileSync(join(kit, 'LICENSE')).equals(readFileSync('LICENSE')));
    gitAt(target, 'add', '--all');
    assert.deepEqual(gitAt(target, 'ls-files').trim().split('\n'), ['.gitignore', 'AGENTS.md']);
    const original = readFileSync(agents, 'utf8');
    assert.ok(original.startsWith('# Keep this\nExisting project agreements.\n'));
    assert.equal(original.split('<!-- Tastecue project rule -->').length, 2);
    assert.match(command(cli, [target, '--apply']), /current/);
    assert.equal(original, readFileSync(agents, 'utf8'));
    const look = (words) =>
      JSON.parse(command(join(installed, 'scripts/lookup.cjs'), [], true, words)).matches;
    assert.equal(look('Write a caption').length, 2);
    assert.equal(look('Write legal captions').length, 0);
    assert.equal(look('Make a product photo').length, 4);
    assert.equal(look('Write a caption and make a product photo').length, 6);
    assert.equal(look('Make an editorial-style photo of this lens.').length, 4);
    assert.equal(look('Make an editorial style photo for passport photos.').length, 0);
    await el('[aria-label="Include Still 1"]').click();
    await el('[aria-label="Include Still 1"][aria-checked=false]').waitFor();
    await click('Use in Codex');
    const fresh = unpack(await download('Download kit'), join(temp, 'refresh'));
    const cli2 = join(fresh, 'connect.cjs');
    assert.match(command(cli2, [target, '--apply']), /Refresh/);
    assert.equal(readdirSync(join(installed, 'references')).length, 4);
    assert.equal(look('Make a product photo').length, 3);
    gitAt(target, 'add', '--all');
    assert.equal(gitAt(target, 'ls-files', '--', '.agents'), '');
    assert.ok(look('Make a product photo').every((m) => m.title !== 'Still 1'));
    assert.equal(original, readFileSync(agents, 'utf8'));
    appendFileSync(join(installed, 'SKILL.md'), '\nLocal edit\n');
    assert.match(command(cli, [target, '--apply'], false), /changed/);
    assert.match(readFileSync(join(installed, 'SKILL.md'), 'utf8'), /Local edit/);
    if (process.platform !== 'win32') {
      const alt = join(temp, 'other');
      mkdirSync(alt);
      symlinkSync(target, join(alt, '.agents'));
      assert.match(command(cli, [alt, '--apply'], false), /link/);
      assert.ok(!existsSync(join(alt, 'AGENTS.md')));
    }
    await click('Done');
    await click('Compare drafts');
    await click('Writing');
    assert.ok(await btn('Download test').isDisabled());
    await fill('Your usual prompt', 'Write a caption for the last bicycle sold this week.');
    await page.getByRole('switch', { name: 'Pack only the matches' }).click();
    await widths('dialog.pg-compare');
    const scratch = mkdtempSync(join(tmpdir(), 'tastecue-local-preview-'));
    try {
      const selected = unpack(await download('Download test'), scratch);
      const script = join(selected, 'Tests/compare.cjs');
      const testData = JSON.parse(readFileSync(join(selected, 'Tests/plan.json')));
      assert.equal(testData.only, true);
      assert.equal(testData.targets.length, 2);
      assert.deepEqual(readdirSync(join(selected, skillPath, 'references')), ['library.json']);
      assert.equal(JSON.parse(readFileSync(join(selected, skillPath, manifest))).items.length, 2);
      assert.match(command(script, []), /Preview only/);
      assert.deepEqual(readdirSync(scratch), ['Tastecue']);
      writeFileSync(join(selected, 'Tests/brief.txt'), 'A different task with no match.');
      assert.match(command(script, [], false), /No target/);
      gitAt(selected, 'init', '-q');
      gitAt(selected, 'add', '--all');
      assert.doesNotMatch(gitAt(selected, 'ls-files'), /\.agents\/|brief\.txt|plan\.json/);
      await click('Done');
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
    await click('New gallery');
    await click('Water');
    await fill('Gallery name', 'Moon pond');
    await click('Add gallery');
    for (const fragment of ['Single ripple', 'One still reflection']) {
      await click('Add text');
      await fill('Example text', fragment);
      await el('.pg-detail button[type=submit]').click();
      await btn('Edit ' + fragment).waitFor();
    }
    await click('Use in Codex');
    await fill('Preview a project task', 'Create a water look for a puzzle game');
    assert.equal(await el('.pg-lookup .fields ~ div').count(), 2);
    await fill('Preview a project task', 'An editorial style photo with a stylized water look');
    assert.match(await el('.pg-overlap').innerText(), /High noon.+Moon pond/);
    await click('Done');
    await click('Reference library');
    await click('Settings');
    const backup = await download('Back up my library');
    assert.match(backup.toString(), /DO-NOT-EXPORT/);
    const blank = await page.context().browser().newPage({ reducedMotion: 'reduce' });
    try {
      blank.setDefaultTimeout(10000);
      const hit = (name) => blank.getByRole('button', { name, exact: true }).click();
      await blank.goto(page.url().split('#')[0] + '#library');
      await hit('Settings');
      await blank
        .locator('dialog input[type=file]')
        .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: backup });
      await hit('Import');
      await blank.locator('dialog').waitFor({ state: 'detached' });
      await hit('Project galleries');
      await hit('Open project High noon');
      await hit('Gallery High noon');
      assert.equal(await blank.locator('.pg-include[aria-checked=false]').count(), 5);
      await hit('Use in Codex');
      assert.ok(await blank.getByRole('button', { name: 'Download kit' }).isDisabled());
    } finally {
      await blank.close();
    }
    console.log(
      '✓ Multiple projects, samples, teaching, paste and drop, scoped kits, existing rules, safe updates and private restore',
    );
  },
);
