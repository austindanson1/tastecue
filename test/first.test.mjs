import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  startReview,
  validateReview,
  rate,
  reveal,
  complete,
  scorecard,
  exportReview,
} from '../src/judge.mjs';
import {
  blank,
  empty,
  normalize,
  mergeLibrary,
  projectItems,
  project,
  shareable,
  evaluate,
  guidance,
} from '../src/model.mjs';
import { loadPilot } from '../scripts/first.mjs';

const pilot = loadPilot('evals/first').data;
const id = () => crypto.randomUUID();
const image = 'data:image/jpeg;base64,' + readFileSync('art/player.jpg').toString('base64');
const item = (props = {}) => ({ ...blank(), include: true, title: 'Picture', image, ...props });
const gallery = (props = {}) => ({
  id: id(),
  name: 'Product photography',
  scopes: 'Product photos, product photography',
  skip: 'Passport photos',
  items: [item()],
  ...props,
});
const example = (...galleries) => ({
  id: id(),
  name: 'Example',
  galleries: galleries.length ? galleries : [gallery()],
});
const answer = (review, b, score = 3) =>
  b.drafts.reduce((r, d) => rate(r, b.id, d.id, { fit: score, ready: false }), review);
test('every draft uses a reviewed output and each round gets all four candidates', () => {
  const r = startReview(pilot);
  assert.deepEqual(validateReview(pilot, r), r);
  for (const b of pilot.boards) {
    assert.equal(b.drafts.length, 4);
    assert.deepEqual(r.rounds[b.id].order.toSorted(), b.drafts.map((x) => x.id).toSorted());
    assert.equal(complete(r.rounds[b.id]), false);
    for (const d of b.drafts) {
      assert.equal(d.evidence.rightOnly, d.setup !== 'plain');
      if (b.type === 'photo' && d.setup !== 'plain')
        assert.equal(d.evidence.beforeGeneration.length, b.refs.length);
      if (b.type === 'motion') assert.ok(d.html.includes('canvas'));
    }
  }
});
test('ties and an all-no vote survive an export. A blind export contains no answer key', () => {
  const [b, b2] = pilot.boards;
  let r = startReview(pilot);
  const token = r.rounds[b.id].order[0];
  r = rate(r, b.id, token, { fit: 5 });
  assert.throws(() => reveal(r, [b.id]));
  r = answer(r, b, 5);
  r = rate(r, b.id, token, { note: 'The proportions are good. I would lose the text.' });
  assert.equal(complete(r.rounds[b.id]), true);
  const raw = exportReview(pilot, r);
  assert.doesNotMatch(raw, /"setup"|"plain"|"method"|"images"|data:image|\.html/);
  assert.deepEqual(validateReview(pilot, JSON.parse(raw)), r);
  assert.equal(scorecard(pilot, r).totals.length, 0);
  r = reveal(r, [b.id]);
  assert.throws(() => rate(r, b.id, token, { fit: 2 }));
  r = answer(r, b2, 2);
  for (const total of scorecard(pilot, r).totals) {
    assert.equal(total.average, 5);
    assert.equal(total.ready, 0);
    assert.equal(total.n, 1);
    assert.equal(total.same, 1);
  }
  r = reveal(r, [b2.id]);
  for (const total of scorecard(pilot, r).totals) assert.equal(total.average, 3.5);
});
test('paired scores count equal, lower and higher, separate from approval', () => {
  let r = startReview(pilot);
  const boards = pilot.boards.slice(0, 3);
  boards.forEach((b, i) => {
    r = answer(r, b, 3);
    const d = b.drafts.find((x) => x.setup === 'notes');
    r = rate(r, b.id, d.id, { fit: [5, 3, 2][i], ready: i === 2 });
  });
  r = reveal(
    r,
    boards.map((b) => b.id),
  );
  const stats = scorecard(pilot, r).totals.find((x) => x.setup === 'notes');
  assert.equal(stats.difference, 1 / 3);
  assert.equal(stats.closer, 1);
  assert.equal(stats.same, 1);
  assert.equal(stats.further, 1);
  assert.equal(stats.ready, 1);
});
test('reject stale datasets, forged reveals, bogus keys, scores outside 1..5, unsafe comments and incomplete imports', () => {
  for (const corrupt of [
    (x) => (x.dataset = 'other'),
    (_, r) => (r.open = true),
    (_, r) => (r.order[0] = r.order[1]),
    (_, r) => r.order.push('extra'),
    (_, r) => delete r.votes[r.order[0]],
    (_, r) => (r.votes[r.order[0]].fit = 0),
    (_, r) => (r.votes[r.order[0]].fit = 6),
    (_, r) => (r.votes[r.order[0]].ready = 'yes'),
    (_, r) => (r.votes[r.order[0]].note = 'long'.repeat(250)),
    (x) => (x.revision = -1),
    (x) => (x.active = 'other'),
  ]) {
    const r = startReview(pilot);
    corrupt(r, r.rounds[r.active]);
    assert.throws(() => validateReview(pilot, r));
  }
});
test('projects and their exported references never enter the live personal library', () => {
  const exclude = item({ title: 'Not enabled', include: false, note: 'leave me out' });
  const a = example(
    gallery({ items: [item({ share: true }), exclude] }),
    gallery({
      name: 'Writing',
      scopes: 'Captions',
      items: [item({ image: '', content: 'By seven. The end.' })],
    }),
  );
  const b = example(gallery({ items: [item({ title: 'Different project' })] }));
  const normalized = normalize({ ...empty(), projects: [a, b] });
  assert.equal(normalized.projects[0].galleries[0].items[0].share, false);
  assert.deepEqual(project(normalized.items).library.items, []);
  const selected = projectItems(a),
    out = project(selected);
  assert.equal(selected.length, 2);
  assert.equal(out.assets.length, 1);
  assert.doesNotMatch(JSON.stringify(out.library), /leave me out|Different project|Not enabled/);
  assert.equal(shareable(selected[0]), true);
  const matches = (q) => guidance(evaluate(out.library.items, q));
  assert.equal(matches('A product photo')[0].image, out.assets[0].name);
  assert.ok(!Object.hasOwn(matches('A product photo')[0], 'borrow'));
  assert.equal(matches('Product photo for passport photos').length, 0);
  assert.equal(matches('A caption')[0].example, 'By seven. The end.');
  assert.equal(matches('A tool for testing').length, 0);
  const restored = mergeLibrary(empty(), normalized);
  assert.equal(projectItems(restored.projects[0]).length, 0);
  assert.deepEqual(mergeLibrary(restored, normalized), restored);
  const old = empty();
  delete old.projects;
  assert.deepEqual(normalize(old).projects, []);
});
test('project data is bounded and validated just like personal references', () => {
  const a = gallery(),
    x = a.items[0];
  for (const p of [
    example({ ...a, scopes: ' , . ' }),
    example(a, a),
    example(a, { ...gallery(), name: 'X', items: [x] }),
    example({ ...a, items: [{ ...x, id: '../' }] }),
    example({ ...a, items: [{ ...x, image: 'data:text/javascript,1' }] }),
  ])
    assert.throws(() => normalize({ ...empty(), projects: [p] }));
});

test('yes/no alone reveals a round and omitted fit scores never count as zero', () => {
  const [b, second] = pilot.boards;
  let review = startReview(pilot);
  for (const d of b.drafts) review = rate(review, b.id, d.id, { ready: d.setup === 'plain' });
  review = validateReview(pilot, JSON.parse(exportReview(pilot, review)));
  assert.ok(complete(review.rounds[b.id]));
  review = reveal(review, [b.id]);
  for (const t of scorecard(pilot, review).totals) {
    assert.equal(t.n, 1);
    assert.equal(t.fitN, 0);
    assert.equal(t.pairs, 0);
    assert.equal(t.average, null);
    assert.equal(t.difference, null);
    assert.equal(t.ready, Number(t.setup === 'plain'));
  }
  for (const d of second.drafts)
    review = rate(review, second.id, d.id, { ready: true, fit: d.setup === 'plain' ? null : 4 });
  review = reveal(review, [second.id]);
  const [, t] = scorecard(pilot, review).totals;
  assert.equal(t.average, 4);
  assert.equal(t.fitN, 1);
  assert.equal(t.n, 2);
  assert.equal(t.pairs, 0);
  assert.equal(t.same, 0);
});
test('a playback problem is separate from No and can be corrected before reveal', () => {
  const water = pilot.boards.find((b) => b.type === 'motion');
  let v = answer(startReview(pilot), water);
  const id = water.drafts[0].id;
  const edit = (change) => (v = rate(v, water.id, id, change));
  edit({ unavailable: true });
  assert.equal(v.rounds[water.id].votes[id].ready, null);
  edit({ unavailable: false });
  assert.equal(complete(v.rounds[water.id]), false);
  edit({ ready: false });
  assert.ok(complete(v.rounds[water.id]));
  edit({ unavailable: true });
  const ready = validateReview(pilot, JSON.parse(exportReview(pilot, reveal(v, [water.id]))));
  const t = scorecard(pilot, ready).totals.find((t) => t.setup === water.drafts[0].setup);
  assert.equal(t.unavailable, 1);
  assert.equal(t.n, 0);
  assert.equal(t.average, null);
  const first = pilot.boards[0];
  assert.throws(() =>
    validateReview(
      pilot,
      rate(startReview(pilot), first.id, first.drafts[0].id, { unavailable: true }),
    ),
  );
});

test('one-shot acceptance pairs Yes and No with the control for the same gallery and drops playback failures', () => {
  const examples = loadPilot('evals/first').data.boards;
  const testPilot = {
    id: 'test-paired',
    boards: Array.from({ length: 7 }, (_, i) => ({
      ...examples.find((b) => b.type === 'motion'),
      id: 'water-' + i,
    })),
  };
  const cases = [
    [false, true],
    [true, false],
    [true, true],
    [false, false],
    [null, true],
    [false, null],
    [false, true],
  ];
  let r = startReview(testPilot);
  for (const [i, b] of testPilot.boards.entries()) {
    for (const d of b.drafts) {
      const ready = cases[i][d.setup === 'plain' ? 0 : 1];
      r = rate(r, b.id, d.id, ready === null ? { unavailable: true } : { ready });
    }
  }
  r = reveal(
    r,
    testPilot.boards.slice(0, 6).map((b) => b.id),
  );
  const { totals } = scorecard(testPilot, r);
  assert.equal(totals[0].paired, null);
  assert.equal(totals[0].n, 5);
  assert.equal(totals[0].ready, 2);
  for (const t of totals.slice(1)) {
    assert.deepEqual(t.paired, { n: 4, onlySetup: 1, onlyBrief: 1, bothYes: 1, bothNo: 1 });
    assert.equal(t.n, 5);
    assert.equal(t.ready, 3);
    assert.equal(t.unavailable, 1);
    assert.equal(t.average, null);
  }
});
