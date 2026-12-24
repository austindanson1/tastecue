// Combine completed comparison folders locally. No model calls or HTML execution.
// Use only the JSON from each report, the adjacent Run.json and our own local renderer.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { htmlReport } from './compare.cjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
function requireThat(ok, text = 'Expected a complete Tastecue comparison folder.') {
  if (!ok) throw Error(text);
}
function read(file, limit) {
  const stat = lstatSync(file);
  requireThat(
    stat.isFile() && stat.size > 0 && stat.size <= limit,
    'Expected a regular file within the report size limit.',
  );
  return readFileSync(file, 'utf8');
}
function string(s) {
  requireThat(typeof s === 'string');
  return s;
}
function image(s) {
  const prefix = /^data:image\/(png|jpeg|webp);base64,/.exec(string(s));
  requireThat(prefix, 'Only embedded PNG, JPEG and WebP images are supported.');
  const bytes = Buffer.from(s.slice(prefix[0].length), 'base64');
  requireThat(
    bytes.length > 24 && prefix[0] + bytes.toString('base64') === s,
    'Invalid embedded image.',
  );
  return bytes;
}
function evidence(e) {
  const out = {};
  for (const key of ['skill', 'directRead', 'rightOnly']) {
    requireThat(typeof e[key] === 'boolean');
    out[key] = e[key];
  }
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  for (const key of ['available', 'generations']) {
    requireThat(count(e[key]));
    out[key] = e[key];
  }
  for (const key of ['opened', 'beforeGeneration', 'lookups']) {
    requireThat(Array.isArray(e[key]) && e[key].every(count));
    out[key] = e[key];
  }
  return out;
}
export function readPair(doc, run, name) {
  const marker = '<script type="application/json" id="payload">';
  const at = doc.indexOf(marker),
    end = doc.indexOf('</script>', at + marker.length);
  requireThat(at >= 0 && end > at && doc.lastIndexOf(marker) === at);
  const p = JSON.parse(doc.slice(at + marker.length, end));
  requireThat(
    p.pair === true &&
      p.boards?.length === 1 &&
      run.version === 1 &&
      run.sessions === 2 &&
      run.oneTurnEach === true,
  );
  const b = p.boards[0],
    settings = run.settings;
  requireThat(
    p.client === run.client && settings.model === p.model && settings.effort === p.effort,
  );
  requireThat(
    ['photo', 'copy'].includes(b.type) &&
      b.drafts?.length === 2 &&
      b.refs.length === run.targetCount &&
      Array.isArray(b.refs) &&
      b.refs.length > 0,
  );
  requireThat(hash(string(b.brief)) === run.taskSha256, 'Brief does not match Run.json.');
  requireThat(
    run.firstOutputs?.length === 2 &&
      new Set(b.drafts.map((d) => d.id)).size === 2 &&
      b.drafts
        .map((d) => d.setup)
        .sort()
        .join(',') === 'kit,plain',
  );
  const refs = b.refs.map((r) => {
    const ref = { note: string(r.note), text: string(r.text) };
    if (r.image) {
      image(r.image);
      ref.image = r.image;
    }
    return ref;
  });
  let portrait = b.type === 'photo';
  const drafts = b.drafts.map((d) => {
    requireThat(/^d[a-f0-9]+$/.test(string(d.id)));
    const out = { id: d.id, setup: d.setup, evidence: evidence(d.evidence) };
    const data = b.type === 'photo' ? image(d.image) : string(d.text);
    requireThat(
      hash(data) === run.firstOutputs.find((f) => f.id === d.id)?.sha256,
      'First output does not match Run.json.',
    );
    if (b.type === 'copy') out.text = data;
    else {
      out.image = d.image;
      portrait =
        portrait &&
        data.toString('ascii', 1, 4) === 'PNG' &&
        data.readUInt32BE(20) > 1.2 * data.readUInt32BE(16);
    }
    return out;
  });
  const board = {
    id: 'brief-' + hash(string(p.id)).slice(0, 20),
    name,
    type: b.type,
    source: 'Project',
    brief: b.brief,
    scopes: string(b.scopes),
    refs,
    drafts,
    portrait,
  };
  if (Number.isSafeInteger(b.total) && b.total >= refs.length) board.total = b.total;
  return { settings, client: string(p.client), rule: string(p.rule), board };
}
export function combine(pairs) {
  requireThat(pairs.length >= 2 && pairs.length <= 6, 'Use two to six completed pairs.');
  const { settings, client, rule } = pairs[0];
  const boards = pairs.map((p) => {
    requireThat(
      p.rule === rule && p.client === client && isDeepStrictEqual(settings, p.settings),
      'The project rule, Codex client, model and settings must match.',
    );
    requireThat(
      typeof p.board.name === 'string' && p.board.name.trim() && p.board.name.length <= 52,
      'Choose a short name for each brief.',
    );
    return p.board;
  });
  for (const values of [
    boards.map((b) => b.id),
    boards.map((b) => b.name.trim().toLowerCase()),
    boards.flatMap((b) => b.drafts.map((d) => d.id)),
  ])
    requireThat(new Set(values).size === values.length, 'Use distinct reports and names.');
  const id = 'batch-' + hash(JSON.stringify(boards)).slice(0, 24);
  return { id, pair: true, client, model: settings.model, effort: settings.effort, rule, boards };
}
export function makeReview(args, build = resolve(process.env.TASTECUE_OUT || 'build')) {
  const [out, ...inputs] = args;
  requireThat(
    out?.endsWith('.html') && inputs.length % 2 === 0 && inputs.length >= 4 && inputs.length <= 12,
    'Use node scripts/combine.mjs results.html "First name" first-folder "Second name" second-folder',
  );
  const pairs = [];
  let available = 160 * 1024 * 1024;
  for (let i = 0; i < inputs.length; i += 2) {
    const dir = inputs[i + 1];
    const doc = read(join(dir, 'Review.html'), available);
    available -= Buffer.byteLength(doc);
    const run = JSON.parse(read(join(dir, 'Run.json'), 64000));
    pairs.push(readPair(doc, run, inputs[i].trim()));
  }
  const dataset = combine(pairs);
  const template = read(join(build, 'review.template'), 2000000);
  writeFileSync(out, htmlReport(template, dataset), { flag: 'wx', mode: 0o600 });
  return dataset.boards.length;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const n = makeReview(process.argv.slice(2));
    console.log(
      'Saved ' +
        n +
        ' pairs. This file includes their references and first outputs. Keep it private.',
    );
  } catch (e) {
    console.error(
      'Tastecue: ' +
        (e instanceof SyntaxError || e instanceof TypeError
          ? 'Check the two files in each input folder.'
          : e.message),
    );
    process.exitCode = 1;
  }
}
