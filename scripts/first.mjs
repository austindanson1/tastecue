import { readFileSync, lstatSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { conditionsFor } from '../src/judge.mjs';

const digest = (bytes, format = 'hex') => createHash('sha256').update(bytes).digest(format);
// Only these audited, fixed studies may execute in opaque, sandboxed frames.
// A personal gallery or a review file never supplies executable content.
const recordings = JSON.parse(
  readFileSync(new URL('../evals/water/captures.json', import.meta.url), 'utf8'),
);
const reviewed = new Set([
  '72b12ac1e7e710730867d9b8895f67ecd8267d8b464fe9a94dd6e11afafe4d71',
  '2c9bf1f11053af9e89458e564897be77a4518d62c2e243a1b4ba5994c4c063b6',
  'afd271e1febee03b6c403f05dacd85dda526d9e2c336bd47934da0b53edeef61',
  'd0148cd903633fde6d320e3c6cd83912c27bc31a24c7c41658bb16f930c9f580',
]);
export function loadPilot(directory) {
  const data = JSON.parse(readFileSync(join(directory, 'index.json'), 'utf8'));
  const hashes = new Set();
  const promptsFile = join(directory, 'image-prompts.json');
  const prompts = existsSync(promptsFile) ? JSON.parse(readFileSync(promptsFile, 'utf8')) : null;
  const path = join(directory, 'distances.json');
  if (existsSync(path)) {
    const diagnostics = JSON.parse(readFileSync(path, 'utf8'));
    assert.equal(diagnostics.dataset, data.id);
    assert.equal(diagnostics.visionRevision, 2);
    assert.equal(diagnostics.fit, 'scaleFit');
    for (const b of data.boards.filter((x) => x.type === 'photo')) {
      const rows = diagnostics.measurements.filter((x) => x.board === b.id);
      assert.equal(rows.length, b.drafts.length);
      for (const d of b.drafts) {
        const row = rows.find((x) => x.setup === d.setup);
        assert.equal(row.referenceDistances.length, b.refs.length);
        const mean = row.referenceDistances.reduce((a, v) => a + v, 0) / b.refs.length;
        assert.ok(Number.isFinite(mean) && mean >= 0 && Math.abs(mean - row.meanDistance) < 1e-8);
        d.distance = mean;
      }
    }
  }
  assert.match(data.id, /^first-[a-f0-9]{20}$/);
  const ids = new Set();
  for (const b of data.boards) {
    assert.ok(!ids.has(b.id));
    ids.add(b.id);
    assert.deepEqual(b.drafts.map((d) => d.setup).sort(), [...conditionsFor(data)].sort());
    assert.equal(new Set(b.drafts.map((d) => d.id)).size, 4);
    if (prompts && b.type === 'photo')
      for (const d of b.drafts) {
        const stored = prompts[d.id];
        assert.equal(stored.originalSha256, d.sha256);
        assert.ok(
          typeof stored.reportedPrompt === 'string' && stored.reportedPrompt.trim().length > 0,
        );
        d.toolPrompt = stored.reportedPrompt;
      }
    for (const item of [...b.refs, ...b.drafts]) {
      if (!item.file) {
        assert.equal(digest(item.text), item.sha256);
        continue;
      }
      assert.match(item.file, /^[a-z0-9-]+\.(jpg|html)$/);
      const path = join(directory, item.file);
      assert.ok(lstatSync(path).isFile());
      const bytes = readFileSync(path);
      assert.equal(digest(bytes), item.display);
      if (item.file.endsWith('.jpg')) {
        assert.equal(bytes.readUInt16BE(0), 0xffd8);
        item.image = 'data:image/jpeg;base64,' + bytes.toString('base64');
      } else {
        assert.equal(b.type, 'motion');
        assert.ok(b.drafts.includes(item));
        assert.ok(reviewed.has(digest(bytes)), 'Unexpected interactive study');
        const html = bytes.toString('utf8').replace(/\r\n?/g, '\n');
        const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
        assert.ok(scripts.length > 0);
        for (const [, body] of scripts) hashes.add("'sha256-" + digest(body, 'base64') + "'");
        item.html = html;
        const recording = recordings.find((a) => a.source === item.display);
        assert.ok(recording && recording.frames === 90 && recording.ms === 3600);
        const replay = readFileSync(
          new URL('../evals/water/d' + item.display.slice(0, 15) + '.webp', import.meta.url),
        );
        assert.equal(digest(replay), recording.replay);
        item.replay = 'data:image/webp;base64,' + replay.toString('base64');
      }
      delete item.file;
    }
  }
  return { data, hashes: [...hashes] };
}
