import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { htmlReport } from '../scripts/compare.cjs';
import { loadPilot } from '../scripts/first.mjs';
const read = (p) => readFileSync(p, 'utf8');
const obj = (p) => JSON.parse(read(p));
const digest = (s) => createHash('sha256').update(s).digest('hex');

test('report insertion preserves arbitrary user writing as data, including replacement patterns', () => {
  const marker = '__TASTECUE_TRIAL_DATA__';
  const example = {
    brief: '<script>alert("brief")</script>',
    answer: "</script><a>$&\n$1 $'\u2028&</a>",
    title: marker,
  };
  const result = htmlReport(marker, example);
  assert.doesNotMatch(result, /[<>&\u2028\u2029]/);
  assert.deepEqual(JSON.parse(result), example);
  assert.throws(() => htmlReport('', example));
  assert.throws(() => htmlReport(marker + marker, example));
});

test('one project rule and verified skill versions in the release evidence', () => {
  const pilot = loadPilot('evals/first').data;
  const current = read('evals/first/lookup-only-update.md');
  const lesson = read('skills/tastecue/SKILL.md');
  assert.match(lesson, /lookup as the only entry point/);
  assert.deepEqual(
    Array.from(lesson.matchAll(/^\d\. \*\*(.*?)\*\*/gm), (m) => m[1]),
    [
      'What is this?',
      'What is it made of?',
      'What happens to me as I experience it?',
      'Why does this composition work here?',
      'For each choice, what is my version?',
      'Does the new work hold together?',
    ],
  );
  assert.match(lesson, /Brighton to New York/);
  assert.match(lesson, /never invent percentages/);
  assert.match(lesson, /Good news, New York/);
  assert.equal(pilot.rule, read('evals/first/rule.md'));
  assert.equal(pilot.rule, '# Design and writing\n\n' + obj('evals/study.json').rule + '\n');
  const method = read('evals/first/guided.md');
  assert.ok(method.startsWith(read('evals/first/plain-lookup.md').trimEnd()));
  assert.equal(
    current.slice(current.indexOf('## How to borrow')),
    method.slice(method.indexOf('## How to borrow')),
  );
  const follow = obj('evals/first/follow-up.json');
  assert.equal(follow.length, 6);
  for (const c of follow) {
    assert.equal(c.skillDigest, digest(current));
    assert.equal(c.unrelatedNoteObserved, false);
    assert.equal(new Set(c.matches.flat()).size, c.expected);
  }
  assert.equal(follow.filter((c) => c.expected > 0).length, 4);
});

test('every bundled image prompt and image view is associated with the intended trial', () => {
  const pilot = loadPilot('evals/first').data;
  const photos = pilot.boards.filter((x) => x.type === 'photo');
  for (const b of photos)
    for (const d of b.drafts) {
      assert.ok(d.toolPrompt.length > 50);
      assert.equal(d.evidence.generations, 1);
      assert.equal(d.evidence.beforeGeneration.length, d.setup === 'plain' ? 0 : b.refs.length);
    }
  const enabled = pilot.boards.flatMap((b) =>
    b.drafts.filter((d) => d.setup !== 'plain').map((d) => d.evidence),
  );
  assert.equal(enabled.length, 12);
  assert.equal(enabled.filter((e) => e.rightOnly).length, 12);
  assert.equal(enabled.filter((e) => e.otherPrinted).length, 6);
  assert.equal(enabled.flatMap((e) => e.opened).length, 24);
});
