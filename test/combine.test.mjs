import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { combine, readPair, makeReview } from '../scripts/combine.mjs';
import { htmlReport } from '../scripts/compare.cjs';
import { startReview, scorecard, rate, reveal, exportReview } from '../src/judge.mjs';
const sha = (s) => createHash('sha256').update(s).digest('hex');
const template = '<script type="application/json" id="payload">__TASTECUE_TRIAL_DATA__</script>';
const evidence = {
  skill: false,
  available: 3,
  lookups: [],
  rightOnly: false,
  generations: 0,
  opened: [],
  beforeGeneration: [],
  directRead: false,
};
function pair(index) {
  const brief = 'Write a line about train ' + index + '.';
  const drafts = ['kit', 'plain'].map((setup, j) => ({
    id: 'd' + index + j,
    setup,
    text: 'A line ' + j + ' </script><script>bad()</script>',
    evidence: { ...evidence, skill: setup === 'kit', rightOnly: setup === 'kit' },
  }));
  const p = {
    id: 'pair-' + index,
    pair: true,
    client: 'local',
    model: 'editor',
    effort: 'high',
    rule: 'one rule',
    boards: [
      {
        type: 'copy',
        brief,
        scopes: 'line',
        refs: [{ text: 'At dawn.', note: '' }],
        drafts,
        total: 6,
      },
    ],
  };
  const run = {
    version: 1,
    sessions: 2,
    oneTurnEach: true,
    settings: { model: p.model, effort: p.effort },
    client: p.client,
    targetCount: 1,
    taskSha256: sha(brief),
    firstOutputs: drafts.map((d) => ({ id: d.id, sha256: sha(d.text) })),
  };
  return { doc: htmlReport(template, p), run };
}
function read(i) {
  const { doc, run } = pair(i);
  return readPair(doc, run, 'Platform ' + i);
}
test('three paired comparisons keep six first drafts blind until a human reveals them', () => {
  const report = combine([read(1), read(2), read(3)]);
  assert.deepEqual(report, combine([read(1), read(2), read(3)]));
  assert.equal(report.boards[0].total, 6);
  let review = startReview(report);
  for (const board of report.boards) {
    assert.equal(review.rounds[board.id].order.length, 2);
    for (const draft of board.drafts)
      review = rate(review, board.id, draft.id, { ready: draft.setup === 'plain' });
  }
  assert.equal(scorecard(report, review).totals.length, 0);
  assert.doesNotMatch(exportReview(report, review), /"kit"|"plain"|data:image/);
  review = reveal(
    review,
    report.boards.map((b) => b.id),
  );
  const result = scorecard(report, review);
  assert.equal(result.rows.length, 3);
  assert.equal(result.totals.find((t) => t.setup === 'kit').paired.onlyBrief, 3);
});
test('blind reports retain all seven matched references and their observed views', () => {
  const { doc, run } = pair(9);
  const payload = JSON.parse(doc.slice(doc.indexOf('>') + 1, doc.lastIndexOf('</script>')));
  const b = payload.boards[0];
  b.refs = Array.from({ length: 7 }, (_, i) => ({ text: 'Example ' + (i + 1), note: '' }));
  run.targetCount = b.total = b.refs.length;
  b.drafts[0].evidence.lookups = [7];
  const result = readPair(htmlReport(template, payload), run, 'Seven');
  assert.deepEqual(result.board.refs, b.refs);
  assert.deepEqual(result.board.drafts[0].evidence.lookups, [7]);
  assert.throws(() => readPair(htmlReport(template, payload), { ...run, targetCount: 3 }, 'Seven'));
});
test('batch reports check prompt, first output and matching runtime', () => {
  const { doc, run } = pair(1);
  assert.throws(() => readPair(doc, { ...run, taskSha256: sha('changed') }, 'name'), /Brief/);
  assert.throws(() => readPair(doc.replace('A line 0', 'Edited'), run, 'name'), /First output/);
  assert.throws(() => combine([read(1), read(1)]), /distinct/);
  assert.throws(
    () => combine([read(1), { ...read(2), settings: { model: 'different' } }]),
    /must match/,
  );
  assert.throws(() => combine([read(2)]), /two to six/);
  assert.throws(() => readPair(doc.replace('"copy"', '"motion"'), run, 'name'));
  assert.throws(() =>
    readPair(
      doc.replace('"text":"At dawn."', '"text":"At dawn.","image":"https://example.invalid/"'),
      run,
      'name',
    ),
  );
});
test('combine writes only a new file using the local template and inert JSON', () => {
  const home = mkdtempSync(join(tmpdir(), 'tastecue-combine-'));
  try {
    writeFileSync(join(home, 'review.template'), '<title>Owned</title>' + template);
    const dest = join(home, 'review.html'),
      args = [dest];
    for (const i of [1, 2]) {
      const dir = join(home, String(i));
      mkdirSync(dir);
      const { doc, run } = pair(i);
      writeFileSync(join(dir, 'Review.html'), '<title>Foreign</title>' + doc);
      writeFileSync(join(dir, 'Run.json'), JSON.stringify(run));
      args.push('Title ' + i, dir);
    }
    assert.equal(makeReview(args, home), 2);
    const data = readFileSync(dest, 'utf8');
    assert.match(data, /<title>Owned/);
    assert.doesNotMatch(data, /Foreign|<script>bad/);
    assert.throws(() => makeReview(args, home), { code: 'EEXIST' });
    assert.equal(readFileSync(dest, 'utf8'), data);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
