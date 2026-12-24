import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  empty,
  blank,
  terms,
  evaluate,
  guidance,
  shareable,
  asUrl,
  project,
  sorted,
  normalize,
  mergeLibrary,
} from '../src/model.mjs';
const example = {
  ...blank('interface'),
  title: 'One small player',
  note: 'Let the cover show through.',
  scopes: 'Music players, Audio controls',
  skip: 'Car displays',
  share: true,
};
const item = (props = {}) => ({ ...example, id: crypto.randomUUID(), ...props });
const list = (...entries) => normalize({ ...empty(), items: entries });
const results = (q, items = [example]) => guidance(evaluate(items, q));
test('a concrete phrase works despite punctuation, case or a common plural', () => {
  assert.equal(results('Design a MUSIC-player for desktop.').length, 1);
  assert.deepEqual(results('Add audio controls to this widget')[0].matched, ['Audio controls']);
  assert.equal(results('Refactor the player service').length, 0);
  assert.equal(results('Design a music playerbase').length, 0);
  assert.deepEqual(results(' '), []);
});
test('ordinary variants and scripts', () => {
  assert.equal(results('Write a welcome email', [item({ scopes: 'Welcome e-mails' })]).length, 1);
  assert.equal(results('Crear una página', [item({ scopes: 'pagina' })]).length, 1);
  assert.equal(
    results('新しい音楽プレイヤーを作成する', [item({ scopes: '音楽プレイヤー' })]).length,
    1,
  );
  assert.equal(results('Use C++', [item({ scopes: 'C#' })]).length, 0);
  assert.equal(results('Write a C++ library', [item({ scopes: 'C++' })]).length, 1);
});
test('a matching exception wins even if it also matches multiple scopes', () => {
  const result = evaluate([example], 'A music player with audio controls for a car display');
  assert.equal(result.matches.length, 0);
  assert.equal(result.skipped[0].exception, 'Car displays');
});
test('private, incomplete and unrelated items do not match', () => {
  const unrelated = item({
    title: 'Music player',
    note: 'A nice music player',
    content: 'Music player',
    scopes: 'Ecommerce',
  });
  assert.equal(
    results('Music player', [
      { ...example, share: false },
      item({ note: ' ' }),
      item({ scopes: '' }),
      unrelated,
    ]).length,
    0,
  );
  assert.equal(
    guidance(evaluate([item({ share: false, skip: 'private' })], 'music player private')).length,
    0,
  );
  assert.equal(evaluate([item({ share: false })], 'music player car display').skipped.length, 0);
});
test('specificity, count and favorites order the whole matching set', () => {
  const rows = [
    item({ title: 'other', scopes: 'player' }),
    item({ title: 'base' }),
    item({ title: 'favorite', favorite: true }),
    item({ title: 'precise', scopes: 'New music player' }),
    item({ title: 'both', scopes: 'Music player, controls' }),
  ];
  assert.deepEqual(
    results('New music player controls', rows).map((x) => x.title),
    ['precise', 'both', 'favorite', 'base', 'other'],
  );
  assert.deepEqual(
    results('Music player', [item({ title: 'A' }), item({ title: 'B' })]).map((x) => x.title),
    ['A', 'B'],
  );
});
test('deduplicate equivalent phrases and preserve display forms', () => {
  assert.deepEqual(terms('Photo, photos;PHOTO,  ,example\nExample  '), ['Photo', 'example']);
  assert.equal(shareable(item({ scopes: ', --- ,' })), false);
});
test('links stay inert and literal text remains text', () => {
  assert.equal(asUrl('javascript:alert(1)'), null);
  assert.equal(asUrl('file:///notes'), null);
  assert.equal(asUrl('https://user:pass@example.org'), null);
  assert.equal(asUrl('https://example.org/a?b=1').hostname, 'example.org');
  assert.throws(() => list(item({ url: 'data:text/html;base64,ABC' })));
  const text = '</script><img onerror=alert(1)> do not execute';
  assert.equal(results('Music player', [item({ content: text })])[0].example, text);
});
test('agent projection omits unselected metadata, private assets and disabled records', () => {
  const shared = item({
    image: 'data:image/jpeg;base64,' + readFileSync('art/player.jpg').toString('base64'),
    another: 'privateOnly',
  });
  const hidden = item({
    share: false,
    note: 'privateOnly',
    image: 'data:image/jpeg;base64,' + readFileSync('art/graph.jpg').toString('base64'),
  });
  const out = project([shared, hidden]);
  assert.equal(out.library.items.length, 1);
  assert.equal(out.assets.length, 1);
  assert.equal(out.assets[0].name, shared.id + '.jpg');
  assert.equal(out.assets[0].base64, shared.image.split(',')[1]);
  assert.ok(!JSON.stringify(out.library).includes('privateOnly'));
  assert.ok(!JSON.stringify(out.library).includes('base64'));
  assert.deepEqual(project([hidden]).assets, []);
});
test('untrusted IDs, file types, missing collections and duplicate keys are rejected', () => {
  for (const id of ['../../tmp', '..', 'a/b', '', 42, 'a\nabc', 'a'.repeat(70)])
    assert.throws(() => list(item({ id })));
  for (const image of [
    'data:image/svg+xml;base64,ABCD',
    'data:image/png;base64,AAAA',
    'https://example.org/image.png',
  ])
    assert.throws(() => list(item({ image })));
  assert.throws(() => list(item({ collection: 'missing' })));
  assert.throws(() => list(example, example));
  assert.throws(() => list(item({ scopes: '   ', share: true })));
  assert.throws(() => list(item({ note: ' ', share: true })));
  assert.throws(() => normalize({ ...empty(), version: 10 }));
});
test('restore is additive, private, idempotent and reuses group names', () => {
  const a = list(example);
  const b = item({ title: 'B' }),
    backup = list({ ...example, title: 'overwrite' }, b);
  const first = mergeLibrary(a, backup);
  assert.equal(first.items[1].title, example.title);
  assert.equal(first.items[0].title, 'B');
  assert.equal(first.items[0].share, false);
  assert.equal(first.items[1].share, true);
  assert.deepEqual(mergeLibrary(first, backup), first);
  const changed = mergeLibrary(
    {
      ...a,
      collections: a.collections.map((c) =>
        c.id === 'interface' ? { ...c, name: 'Different' } : c,
      ),
    },
    backup,
  );
  assert.notEqual(changed.items[0].collection, 'interface');
  assert.equal(changed.collections.filter((x) => x.name === 'Interfaces').length, 1);
});
test('filter combines collection, search words and favorites', () => {
  const a = item({ title: 'Beta', favorite: true }),
    b = item({ title: 'Alpha' }),
    c = item({ title: 'Artist', collection: 'visual' });
  const rows = [a, b, c];
  assert.deepEqual(sorted(rows, 'interfaces cover', 'fav', 'new', empty().collections), [a]);
  assert.deepEqual(sorted(rows, '', 'interface', 'name', empty().collections), [b, a]);
  assert.deepEqual(sorted(rows, 'artist', 'all', 'old', empty().collections), [c]);
});
test('compatible reviews preserve kept judgments, ignore media and start private', async () => {
  const { importReviews } = await import('../src/model.mjs');
  const kept = {
    decision: 'keep',
    why: 'Clear pace.',
    borrow: 'Use one beat.',
    fits: 'Opening shots',
  };
  const raw = {
    schema: 'test-creative-annotations/v1',
    annotations: {
      'demo-20': { data: kept, local_file: '/never/import/me.png' },
      'demo-21': { data: { ...kept, decision: 'avoid' } },
      'demo-22': { data: { ...kept, decision: 'unsure' } },
      'demo-23': { data: { ...kept, why: 'w'.repeat(1201) } },
      'demo-24': { data: { ...kept, borrow: 4 } },
    },
  };
  const { data, summary } = await importReviews(raw);
  assert.equal(data.items.length, 1);
  const x = data.items[0];
  assert.equal(x.note, 'Clear pace.\n\nUse one beat.');
  assert.equal(x.scopes, 'Opening shots');
  assert.equal(x.share, false);
  assert.equal(x.image, '');
  assert.equal(project(data.items).library.items.length, 0);
  assert.match(summary, /2 unselected and 2 empty/);
  assert.doesNotMatch(JSON.stringify(data), /never|demo-2[1-4]/);
  assert.equal(mergeLibrary(data, (await importReviews(raw)).data).items.length, 1);
  await assert.rejects(() => importReviews({ schema: 'other/v1', annotations: {} }));
});
