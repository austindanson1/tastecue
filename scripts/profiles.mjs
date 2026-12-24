// Rebuild the fictional libraries and replay real search inputs without a model.
// This script never reads a personal library or installs a skill.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { zipSync, unzipSync } from 'fflate';
import assert from 'node:assert/strict';
import { empty, blank, normalize, project, mergeLibrary } from '../src/model.mjs';
import lookup from '../skills/tastecue/scripts/lookup.cjs';

const { profiles, records, briefs, rule } = JSON.parse(readFileSync('evals/study.json', 'utf8'));
const out = resolve(process.env.TASTECUE_OUT || 'build', 'profiles');
mkdirSync(out, { recursive: true });
const stage = mkdtempSync(join(out, 'check-'));
const skillFiles = ['SKILL.md', 'scripts/lookup.cjs', 'scripts/match.cjs'];
const data = (obj) => Buffer.from(JSON.stringify(obj, null, 2) + '\n');
const sources = { sky: 'player.jpg', ink: 'print.jpg', pulse: 'graph.jpg' };
let queryCount = 0;
try {
  assert.equal(new Set(records.map((r) => r.id)).size, records.length);
  assert.equal(records.filter((r) => r.primary).length, 18);
  for (const [key, art] of Object.entries(sources)) {
    const p = profiles[key];
    assert.equal(art, p.art);
    const image = readFileSync(join('art', art));
    const material = [
      {
        ...blank(),
        id: 'reading',
        title: p.writing,
        note: p.line,
        scopes: 'Empty states, Playlist onboarding',
        skip: 'Error messages, Car displays',
        share: true,
      },
      {
        ...blank(),
        id: 'player',
        title: p.sheet,
        note: p.note,
        scopes: 'Music players, Audio players, Now playing, Audio controls',
        skip: 'Car displays, Lock screens',
        share: true,
        image: 'data:image/jpeg;base64,' + image.toString('base64'),
      },
      {
        ...blank(),
        id: 'irrelevant',
        title: 'Receipt emails',
        note: 'Use a red wax stamp and the words “Paper kite”.',
        scopes: 'Receipt emails',
        share: true,
      },
      {
        ...blank(),
        id: 'hidden',
        title: 'Private alternative',
        note: 'Use a sapphire checkerboard and the phrase “Blue finch”.',
        scopes: 'Music players, Empty states',
      },
    ];
    const state = normalize({
      ...empty(),
      collections: [],
      mode: 'personal',
      revision: 1,
      items: material,
    });
    const { library, assets } = project(state.items);
    assert.deepEqual(
      library.items.map((i) => i.id),
      ['reading', 'player', 'irrelevant'],
    );
    assert.equal(assets.length, 1);
    assert.equal(assets[0].name, 'player.jpg');
    assert.deepEqual(Buffer.from(assets[0].base64, 'base64'), image);
    const refs = join(stage, key);
    mkdirSync(refs);
    writeFileSync(join(refs, 'library.json'), data(library));
    writeFileSync(join(refs, 'player.jpg'), image);
    const titles = (text) => lookup.read(refs, text).map((e) => e.title);
    assert.deepEqual(titles(briefs.ui), [p.sheet]);
    assert.deepEqual(titles(briefs.copy), [p.writing]);
    for (const kind of ['skip', 'zero', 'alias']) assert.deepEqual(titles(briefs[kind]), []);
    const trials = records.filter((r) => r.profile === key);
    for (const kind of ['ui', 'copy']) {
      for (const condition of ['off', 'stock', 'rule']) {
        assert.equal(
          trials.filter((r) => r.primary && r.kind === kind && r.condition === condition).length,
          1,
        );
      }
    }
    for (const r of trials) {
      assert.ok(r.freshRuntime, r.id);
      assert.equal(r.skillListed, r.condition !== 'off', r.id);
      assert.equal(r.completedLookups, r.referenceQuery.length, r.id);
      const returned = r.referenceQuery.map(titles);
      queryCount += returned.length;
      assert.deepEqual([...new Set(returned.flat())], r.retrieved, r.id);
      assert.equal(
        returned.some((a) => !a.length),
        r.empty,
        r.id,
      );
      if (r.expected) {
        assert.equal(
          r.expectedOnly,
          r.retrieved.length === 1 && r.retrieved[0] === r.expected,
          r.id,
        );
      }
      if (r.viewed) assert.deepEqual(r.retrieved, [p.sheet], r.id);
      if (r.checks) {
        assert.equal(r.checks.length, 4, r.id);
        assert.equal(r.score, r.checks.filter(Boolean).length, r.id);
      }
    }
    // Use distinct IDs in the importable samples. Importing a backup disables sharing.
    const sample = normalize({
      ...state,
      items: material.map((i) => ({ ...i, id: 'eval-' + key + '-' + i.id, share: false })),
    });
    const imported = mergeLibrary(empty(), sample);
    assert.equal(imported.items.length, 4);
    assert.deepEqual(project(imported.items).library.items, []);
    writeFileSync(join(out, key + '.tastecue.json'), data(sample));
    const contents = Object.fromEntries(
      skillFiles.map((file) => ['tastecue/' + file, readFileSync(join('skills/tastecue', file))]),
    );
    contents['tastecue/references/library.json'] = data(library);
    contents['tastecue/references/player.jpg'] = image;
    const archive = zipSync(contents, { level: 6, mtime: new Date(2026, 11, 22) });
    const check = unzipSync(archive);
    assert.equal(Object.keys(check).length, 5);
    for (const [file, bytes] of Object.entries(contents))
      assert.deepEqual(Buffer.from(check[file]), bytes);
    writeFileSync(join(out, key + '-skill.zip'), archive);
    console.log(
      '✓ ' +
        p.title +
        ' · ' +
        trials.length +
        ' sessions checked, private import and portable skill verified',
    );
  }
  writeFileSync(
    join(out, 'Prompts.md'),
    '# Music player\n\n' + briefs.ui + '\n\n# Playlist copy\n\n' + briefs.copy + '\n',
  );
  writeFileSync(join(out, 'Codex-project-rule.md'), '# Design and writing\n\n' + rule + '\n');
  console.log('Replayed ' + queryCount + ' recorded searches. No model calls or installs.');
} finally {
  rmSync(stage, { recursive: true, force: true });
}
