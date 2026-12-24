// Run after a clean build. Include only the published pages, even if the
// build folder also contains private experiments, local QA or past downloads.
import { zipSync, unzipSync } from 'fflate';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { blank, project, projectItems } from '../src/model.mjs';

const dir = resolve(process.env.TASTECUE_OUT || 'build');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const pages = [
  'Tastecue.html',
  'Tastecue-first-drafts.html',
  'Tastecue-sonnets.html',
  'Tastecue-sublime.html',
  'Tastecue-evals.html',
];
const license = readFileSync('LICENSE');
const credits = readFileSync('docs/PHOTOS.md', 'utf8');
const table = { 'Tastecue/LICENSE': license };

for (const file of [...pages, 'NOTICES.txt']) {
  const path = join(dir, file);
  assert(lstatSync(path).isFile(), 'Expected a regular file for ' + file);
  const data = readFileSync(path);
  const text = data.toString('utf8');
  const escaped = (s) =>
    file.endsWith('.html') ? s.replaceAll('&', '&amp;').replaceAll('<', '&lt;') : s;
  assert(text.includes(escaped(license.toString())), 'Missing license in ' + file);
  if (['Tastecue.html', 'Tastecue-sublime.html', 'NOTICES.txt'].includes(file))
    assert(text.includes(escaped(credits)), 'Missing photo credits in ' + file);
  if (file.endsWith('.html')) {
    const policy = text.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1];
    assert(policy?.startsWith("default-src 'none'; script-src 'sha256-"));
    assert(policy.includes("connect-src 'none'") && policy.includes("form-action 'none'"));
    const script = text.match(/<script>([\s\S]*)<\/script><\/body><\/html>/)?.[1];
    assert(
      script &&
        policy.includes("'sha256-" + createHash('sha256').update(script).digest('base64') + "'"),
    );
  }
  table['Tastecue/' + file] = data;
}

// The example is a separate Codex workspace. Build it from the public art
// manifest, never by walking an installed .agents folder or a user's library.
const example = 'Tastecue/Sunberry Isle/';
const skill = example + '.agents/skills/tastecue/';
const spec = JSON.parse(readFileSync('art/sunberry/project.json', 'utf8'));
const galleries = spec.galleries.map(({ id, name, scopes, items }) => ({
  id,
  name,
  scopes,
  skip: '',
  items: items.map(({ title, asset, sha256 }) => {
    assert.match(asset, /^[a-z0-9-]+\.webp$/);
    const bytes = readFileSync(join('art/sunberry', asset));
    assert.equal(hash(bytes), sha256);
    return {
      ...blank(),
      title,
      id: asset.slice(0, -5),
      image: 'data:image/webp;base64,' + bytes.toString('base64'),
      include: true,
    };
  }),
}));
const { library, assets } = project(
  projectItems({ id: 'sunberry-isle', name: spec.name, galleries }),
);
assert.equal(assets.length, 9);
table[example + 'AGENTS.md'] = readFileSync('evals/first/rule.md');
table[example + 'README.md'] = Buffer.from(
  '# Sunberry Isle\n\nOpen this folder as a local Codex project. Start a fresh chat and ask\n\n> ' +
    spec.prompt +
    '\n\nTry “Paint a tree” next. The sample stays in this folder. To use your own references, open Tastecue.html in the parent folder.\n',
);
table[skill + '.gitignore'] = Buffer.from('*\n');
for (const file of ['SKILL.md', 'scripts/match.cjs', 'scripts/lookup.cjs'])
  table[skill + file] = readFileSync(join('skills/tastecue', file));
table[skill + 'references/library.json'] = Buffer.from(JSON.stringify(library, null, 2));
for (const asset of assets)
  table[skill + 'references/' + asset.name] = Buffer.from(asset.base64, 'base64');

// A fixed local DOS date keeps identical inputs reproducible across time zones.
const archive = zipSync(table, { level: 6, mtime: new Date(2000, 0, 1) });
const check = unzipSync(archive);
assert.deepEqual(Object.keys(check), Object.keys(table));
for (const [name, input] of Object.entries(table))
  assert(input.equals(check[name]), 'Archive mismatch for ' + name);

const sums = [
  ['Tastecue.html', table['Tastecue/Tastecue.html']],
  ['Tastecue-offline.zip', archive],
]
  .map(([name, bytes]) => hash(bytes) + '  ' + name + '\n')
  .join('');
writeFileSync(join(dir, 'Tastecue-offline.zip'), archive);
writeFileSync(join(dir, 'SHA256SUMS'), sums);
console.log('Verified ' + Object.keys(table).length + ' offline files and their notices.');
console.log(sums.trimEnd());
