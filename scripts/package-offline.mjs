// Run after a clean build. Include only the published pages, even if the
// build folder also contains private experiments, local QA or past downloads.
import { zipSync, unzipSync } from 'fflate';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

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
