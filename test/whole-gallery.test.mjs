import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { blank, evaluate, guidance, project, projectItems } from '../src/model.mjs';
import { lookupResults, incompleteRecord } from '../scripts/compare.cjs';
import { page } from '../skills/tastecue/scripts/lookup.cjs';
import historical from '../evals/versions/0.4/match.cjs';

const range = (count, fn) => Array.from({ length: count }, (_, i) => fn(i + 1));
const poster = (n) => ({
  ...blank(),
  id: 'art-' + n,
  title: 'Study ' + n,
  include: true,
  note: 'Study ' + n,
});
const shelf = (id, items, scopes = 'movie poster') => ({
  id,
  name: 'Hidden name ' + id,
  scopes,
  skip: 'technical diagrams',
  items,
});
const bundle = (...galleries) =>
  project(projectItems({ name: 'My project', id: 'demo', galleries })).library;
const brief = 'Make a movie poster for a new film.';
const search = (library, task = brief) => guidance(evaluate(library.items, task));

test('seven tied examples used to return the same first three, now the complete set for every brief', () => {
  const lib = bundle(shelf('film', range(7, poster)));
  for (const name of ['The Social Network', 'Whiplash', 'Arrival']) {
    const prompt = 'Make a movie poster for ' + name + '.';
    assert.deepEqual(
      historical.guidance(historical.evaluate(lib.items, prompt)).map((m) => m.title),
      range(3, (n) => poster(n).title),
    );
    assert.deepEqual(
      search(lib, prompt).map((m) => m.title),
      range(7, (n) => poster(n).title),
    );
  }
});

test('gallery boundaries survive overlap, without exporting names or unapproved items', () => {
  const examples = range(7, poster);
  examples[4].include = false;
  examples[6].favorite = true;
  const lib = bundle(
    shelf('first', examples),
    shelf(
      'second',
      range(4, (n) => poster(n + 10)),
      'posters',
    ),
    shelf('other', [poster(99)], 'vitamin'),
  );
  const all = search(lib);
  assert.equal(all[0].title, 'Study 7');
  assert.deepEqual(
    all.filter((r) => r.gallery === 1).map((r) => r.title),
    [7, 1, 2, 3, 4, 6].map((n) => poster(n).title),
  );
  assert.deepEqual(
    all.filter((r) => r.gallery === 2).map((r) => r.title),
    range(4, (n) => poster(n + 10).title),
  );
  assert.equal(all.length, 10);
  assert.ok(!JSON.stringify(lib).includes('Hidden name'));
  assert.ok(!lib.items.find((i) => i.id === 'art-5'));
  assert.deepEqual(search(lib, brief + ' No technical diagrams.'), []);
  assert.deepEqual(search(lib, 'Rebuild the index'), []);
});

test('the shipped CLI returns all by default, includes the last image and only limits on request', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'whole-test-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  cpSync('skills/tastecue/scripts', join(home, 'scripts'), { recursive: true });
  const refs = join(home, 'references');
  mkdirSync(refs);
  const items = range(7, (n) => ({
    ...poster(n),
    asset: 'art-' + n + '.jpg',
    share: true,
    scopes: 'movie posters',
  }));
  for (const i of items) writeFileSync(join(refs, i.asset), readFileSync('art/graph.jpg'));
  writeFileSync(join(refs, 'library.json'), JSON.stringify({ version: 1, items }));
  const run = (args, ok = true) =>
    JSON.parse(
      execFileSync(process.execPath, [join(home, 'scripts/lookup.cjs'), ...args], {
        input: brief,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', ok ? 'inherit' : 'pipe'],
      }),
    );
  const result = run([]);
  assert.equal(result.total, 7);
  assert.equal(result.matches.length, 7);
  assert.equal(result.matches.at(-1).image, join(refs, 'art-7.jpg'));
  assert.equal(result.next, null);
  assert.deepEqual(run(['--from', '1']), result);
  assert.deepEqual(run(['--limit', '2']).matches, result.matches.slice(0, 2));
  assert.deepEqual(run(['--from', '6']).matches, result.matches.slice(5));
  for (const arg of ['0', '-2', 'not-a-number', '1.3', '1e9'])
    assert.throws(() => run(['--limit', arg], false));
});

test('long writing galleries can be read to completion with no skipped or repeated examples', () => {
  const items = range(237, (n) => ({
    ...poster(n),
    content: ('Room ' + n + ' 窓. ').repeat(n === 9 ? 550 : 110),
  }));
  const matches = search(bundle(shelf('examples', items)));
  let from = 1;
  const pages = [];
  while (from !== null) {
    const packet = page(matches, { from });
    assert.equal(packet.total, items.length);
    assert.ok(packet.matches.length > 0);
    assert.ok(packet.next === null || packet.next > from);
    pages.push(packet);
    from = packet.next;
  }
  assert.ok(pages.length > 1);
  assert.deepEqual(
    pages.flatMap((p) => p.matches),
    matches,
  );
  assert.deepEqual(pages.flatMap((p) => lookupResults(JSON.stringify(p))).flat(), matches);
  assert.deepEqual(page(matches, { from: 1, limit: 2 }).matches, matches.slice(0, 2));
  assert.equal(matches.at(-1).example, items.at(-1).content.trim());
  assert.deepEqual(page([], { from: 1 }), { matches: [], total: 0, next: null });
});

test('lookup evidence handles braces and quotes, more than 160 results and partial output', () => {
  const matches = range(228, (n) => ({
    title: 'One } " { ' + n,
    example: '{"matches":[{"title":"fiction"}]}',
  }));
  const packet = JSON.stringify({ matches });
  assert.deepEqual(lookupResults('Text before\n' + packet + '\n' + packet + '\n'), [
    matches,
    matches,
  ]);
  assert.deepEqual(lookupResults(packet.slice(0, -2)), []);
  assert.deepEqual(lookupResults('{"matches":[false]}'), []);
});

test('a partial pair identifies the saved draft without printing private answers or pretending it is complete', () => {
  const brief = 'A private gallery prompt';
  const secret = 'secret original answer';
  const answer = {
    id: 'd12',
    setup: 'kit',
    text: secret,
    evidence: { beforeGeneration: [1, 2, 3, 4, 5, 6, 7] },
  };
  const evidence = { generations: 1, firstImageCompleted: false };
  const partial = incompleteRecord(brief, [answer], 'plain', evidence);
  assert.equal(partial.status, 'incomplete');
  assert.equal(partial.completed[0].setup, 'kit');
  assert.deepEqual(partial.completed[0].evidence.beforeGeneration, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(partial.completed[0].sha256, createHash('sha256').update(secret).digest('hex'));
  assert.equal(partial.interrupted.setup, 'plain');
  assert.equal(partial.interrupted.firstImageCompleted, false);
  assert.doesNotMatch(
    JSON.stringify(partial),
    /private gallery prompt|secret original|firstOutputs/,
  );
  assert.equal(incompleteRecord(brief, [], 'kit').completed.length, 0);
  const bytes = Buffer.from('first picture');
  const picture = {
    id: 'd345',
    setup: 'plain',
    image: 'data:image/png;base64,' + bytes.toString('base64'),
  };
  const failed = incompleteRecord(brief, [picture], 'kit', evidence);
  assert.equal(failed.completed[0].sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.ok(!JSON.stringify(failed).includes('data:image'));
});

test('recorded studies keep the skill and matcher actually used', () => {
  const json = (f) => JSON.parse(readFileSync('evals/' + f));
  const hash = (f) =>
    createHash('sha256')
      .update(readFileSync('evals/versions/0.4/' + f))
      .digest('hex');
  for (const x of json('sublime/index.json').sessions.filter((s) => s.setup !== 'plain')) {
    assert.equal(x.projectSkill, hash('skill.md'));
    assert.equal(x.lookupCode, hash('match.cjs'));
  }
  for (const x of json('writing/evidence.json').sessions.filter((s) => s.setup === 'transfer'))
    assert.equal(x.skillDigest, hash('skill.md'));
  assert.equal(json('sunberry.json').skill, hash('skill.md'));
});
