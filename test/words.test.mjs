import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  photos,
  newWords,
  choosePhoto,
  cleanWord,
  validWord,
  prompts,
  savedPair,
  revisePhoto,
  wordPair,
  includeWords,
  withWords,
  normalizeWords,
} from '../src/word-model.mjs';
import { empty, normalize, project, projectItems, evaluate, mergeLibrary } from '../src/model.mjs';
import { loadPilot } from '../scripts/first.mjs';
const projectA = {
  id: 'a',
  name: 'Studio',
  galleries: [{ id: 'photo', name: 'Photos', scopes: 'Editorial photo', skip: 'Map', items: [] }],
};
const projectB = { ...projectA, id: 'b', name: 'Paper' };
const read = (k) => readFileSync('art/words/' + k + '.jpg');
const images = Object.fromEntries(
  Object.keys(photos).map((k) => [k, 'data:image/jpeg;base64,' + read(k).toString('base64')]),
);
const first = choosePhoto(newWords(), 'sublime', 'mist');
const yes = includeWords(first, projectA.id, true);
test('each photograph and credit belongs to the included award deck', () => {
  assert.equal(Object.keys(photos).length, 12);
  const credits = readFileSync('docs/PHOTOS.md', 'utf8');
  const eligible = new Set();
  for (const [i, [word, a, b]] of prompts.entries()) {
    const pair = wordPair(i);
    assert.deepEqual(pair, { word, pictures: [a, b] });
    eligible.add(a);
    eligible.add(b);
  }
  assert.deepEqual(eligible, new Set(Object.keys(photos)));
  for (const [k, p] of Object.entries(photos)) {
    const bytes = read(k);
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), p.sha256);
    assert.ok(
      credits.includes(p.title) && credits.includes(p.source) && credits.includes(p.author),
    );
    assert.ok(
      p.license === 'Public domain' ||
        (p.terms.startsWith('https://creativecommons.org/licenses/') && credits.includes(p.terms)),
    );
  }
  for (let i = 0; i < 300; i++) {
    const {
      pictures: [a, b],
    } = wordPair(i);
    assert.ok(photos[a] && photos[b] && a !== b);
  }
});
test('skips advance without saving, custom terms stay short and new choices default to private', () => {
  const blank = newWords();
  assert.deepEqual(normalize({ ...empty(), words: undefined }).words, blank);
  assert.deepEqual(choosePhoto(blank, '', null), { ...blank, step: 1, hidden: true });
  assert.equal(cleanWord('  déjà  vu  '), 'déjà vu');
  assert.ok(validWord('静かな'));
  assert.ok(validWord('sun-bleached'));
  for (const term of ['', 'a, b', '<sweet>', 'too many words to match', 'x'.repeat(41)])
    assert.equal(validWord(term), false);
  assert.throws(() => choosePhoto(blank, 'dramatic', 'ravens'));
  assert.throws(() => choosePhoto({ ...first, enabled: false }, 'timeless', 'incense'));
  const next = choosePhoto(yes, 'Islet', 'incense');
  assert.deepEqual(
    next.entries.map((e) => e.projects),
    [[], ['a']],
  );
  assert.equal(choosePhoto({ ...yes, step: 0 }, 'SUBLIME', 'mist').entries.length, 1);
  assert.equal(withWords(projectB, next, images), projectB);
  assert.equal(withWords(projectA, { ...yes, enabled: false }, images), projectA);
  assert.equal(projectItems(withWords(projectA, next, images)).length, 1);
  assert.deepEqual(includeWords(yes, 'a', false), first);
});
test('only eligible projects and checks survive normal saves, new imports need fresh opt-in', () => {
  const raw = { ...empty(), projects: [projectA], words: yes };
  assert.deepEqual(normalize(raw).words, yes);
  assert.deepEqual(normalize({ ...raw, projects: [] }).words, first);
  assert.deepEqual(normalizeWords({ ...yes, enabled: false }, [projectA]).entries, first.entries);
  assert.deepEqual(mergeLibrary(empty(), raw).words, first);
  assert.deepEqual(mergeLibrary(raw, raw).words, yes);
  const off = { ...empty(), words: { ...newWords(), enabled: false, hidden: true } };
  const restored = mergeLibrary(off, raw).words;
  assert.equal(restored.enabled, false);
  assert.deepEqual(restored.entries, first.entries);
  for (const invalid of [
    { ...yes, step: -1 },
    { ...yes, entries: [...yes.entries, ...yes.entries] },
    { ...yes, entries: [{ ...yes.entries[0], photo: 'unknown' }] },
  ])
    assert.throws(() => normalizeWords(invalid, [projectA]));
});
test('approved terms transfer only their selected image, match explicit wording and defer to exclusions', () => {
  const next = choosePhoto({ ...yes, step: 6 }, 'luminous', 'mist');
  const all = includeWords(next, 'a', true);
  const merged = withWords(projectA, all, images);
  const rows = projectItems(merged);
  assert.equal(rows.length, 1);
  const exported = project(rows);
  assert.equal(exported.assets.length, 1);
  assert.equal(exported.assets[0].base64, read('mist').toString('base64'));
  assert.equal(exported.library.items[0].url, photos.mist.source);
  assert.ok(exported.library.items[0].note.includes(photos.mist.author));
  for (const desc of [
    'Use a LUMINOUS treatment',
    'An editorial photo that feels sublime',
    'Not bright but sublime',
  ])
    assert.equal(evaluate(rows, desc).matches.length, 1);
  for (const desc of [
    'not sublime',
    'Do not use luminous light',
    'Sublime Text settings',
    'A simple receipt',
    'nosublime',
    'avoid a sublime look',
  ])
    assert.equal(evaluate(rows, desc).matches.length, 0);
  const regular = ['a', 'b', 'c'].map((id) => ({
    id,
    share: true,
    scopes: 'Editorial photo',
    skip: 'Map',
    note: 'A study.',
  }));
  const common = [...rows, ...regular];
  assert.deepEqual(
    evaluate(common, 'Editorial photo').matches.map((v) => v.item.id),
    ['a', 'b', 'c'],
  );
  assert.deepEqual(
    evaluate(common, 'Sublime editorial photo').matches.map((v) => v.item.id),
    ['a', 'b', 'c', rows[0].id],
  );
  assert.equal(evaluate(common, 'Sublime editorial photo for a map').matches.length, 0);
  assert.equal(projectA.galleries.length, 1);
});
test('public human writing rounds retain the same sources, four conditions and fresh outputs', () => {
  const pilot = loadPilot('evals/writing').data;
  const starter = JSON.parse(readFileSync('evals/writing/sonnets.json'));
  assert.equal(pilot.boards.length, 2);
  assert.ok(pilot.sonnets && pilot.writing);
  for (const b of pilot.boards) {
    assert.doesNotMatch(b.brief, /Shakespeare|Tastecue|gallery|example|reference/i);
    assert.deepEqual(
      b.refs.map((x) => x.text),
      starter.refs.map((x) => x.text),
    );
    assert.deepEqual(
      b.refs.map((x) => x.byline.url),
      starter.refs.map((x) => x.url),
    );
    for (const d of b.drafts) {
      assert.equal(d.evidence.otherPrinted, false);
      assert.equal(d.evidence.rightOnly, d.setup !== 'plain');
      assert.ok(
        b.id === 'poem' ? d.text.split('\n').length === 8 : d.text.split(/\s+/).length <= 75,
      );
    }
  }
});
test('twenty distinct prompts, persisted pair order and a private replacement', () => {
  assert.equal(prompts.length, 20);
  assert.equal(new Set(prompts.map(([term]) => term)).size, 20);
  assert.equal(prompts[12][0], 'crispy');
  const book = includeWords(yes, 'b', true);
  assert.deepEqual(savedPair(book.entries[0]), ['aurora', 'mist']);
  const edited = revisePhoto(book, 0, 'aurora');
  assert.deepEqual(edited.entries, [
    { word: 'sublime', photo: 'aurora', projects: [], pair: ['aurora', 'mist'] },
  ]);
  assert.equal(edited.step, book.step);
  assert.deepEqual(book.entries[0].projects, ['a', 'b']);
  assert.equal(revisePhoto(book, 0, 'mist'), book);
  assert.equal(withWords(projectA, edited, images), projectA);
  assert.equal(withWords(projectB, edited, images), projectB);
  assert.deepEqual(revisePhoto(book, 0, null).entries, []);
  assert.throws(() => revisePhoto(book, 0, 'ravens'));
  assert.throws(() => revisePhoto({ ...book, enabled: false }, 0, 'aurora'));
  for (const pair of [['aurora'], ['mist', 'mist'], ['mist', 'missing'], ['aurora', 'horses']])
    assert.throws(() =>
      normalizeWords({ ...book, entries: [{ ...book.entries[0], pair }] }, [projectA, projectB]),
    );
  const legacy = { ...book.entries[0] };
  delete legacy.pair;
  const restored = normalizeWords({ ...book, entries: [legacy] }, [projectA, projectB]);
  assert.deepEqual(revisePhoto(restored, 0, 'aurora'), edited);
  const pair = wordPair(36).pictures;
  const custom = choosePhoto({ ...newWords(), step: 36 }, 'Polished steel', pair[0]);
  assert.deepEqual(savedPair(normalizeWords(custom, []).entries[0]), pair);
  assert.equal(revisePhoto(custom, 0, pair[1]).entries[0].word, 'Polished steel');
});
