// Run after the browser build and Apple notarization. Never sign or upload from here.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { unzipSync } from 'fflate';

if (process.platform !== 'darwin') throw Error('Package the native app on macOS.');
const out = resolve(process.env.TASTECUE_OUT || 'build');
const app = resolve(process.env.TASTECUE_SIGNED_APP || join(out, 'Tastecue.app'));
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const run = (tool, ...args) => execFileSync(tool, args, { encoding: 'utf8' }).trim();
const digest = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const pkg = 'Tastecue-macOS';
const filename = pkg + '.zip';
const example = 'Sunberry Isle';
const scratch = mkdtempSync(join(out, 'bundle-'));

function verify(path) {
  assert(lstatSync(path).isDirectory());
  const plist = join(path, 'Contents/Info.plist');
  const get = (key) => run('plutil', '-extract', key, 'raw', plist);
  assert.equal(get('CFBundleShortVersionString'), version);
  assert.equal(get('CFBundleIdentifier'), 'app.tastecue.mac');
  assert.equal(get('CFBundleExecutable'), 'Tastecue');
  const binary = join(path, 'Contents/MacOS/Tastecue');
  assert.deepEqual(run('xcrun', 'lipo', '-archs', binary).split(/\s+/).sort(), ['arm64', 'x86_64']);
  run('codesign', '--verify', '--deep', '--strict', path);
  run('xcrun', 'stapler', 'validate', path);
  run('spctl', '--assess', '--type', 'execute', path);
  for (const file of ['Tastecue.html', 'NOTICES.txt']) {
    assert.equal(digest(join(path, 'Contents/Resources', file)), digest(join(out, file)));
  }
}

try {
  verify(app);
  const root = join(scratch, pkg);
  mkdirSync(root);
  run('ditto', app, join(root, 'Tastecue.app'));
  copyFileSync('LICENSE', join(root, 'LICENSE'));
  // Reuse the exact public example. The signed app and editable project are siblings.
  const prefix = 'Tastecue/' + example + '/';
  const files = unzipSync(readFileSync(join(out, 'Tastecue-offline.zip')), {
    filter: ({ name }) => name.startsWith(prefix),
  });
  assert.equal(Object.keys(files).length, 16);
  const paths = new Map();
  for (const [name, bytes] of Object.entries(files)) {
    const parts = name.slice(prefix.length).split('/');
    assert(
      parts.every(
        (p) => p === '.agents' || p === '.gitignore' || /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(p),
      ),
    );
    const relative = join(example, ...parts);
    const dest = join(root, relative);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes, { flag: 'wx' });
    paths.set(relative, Buffer.from(bytes));
  }
  const staging = join(scratch, filename);
  // Keep Unix execution bits and the stapled ticket. Avoid AppleDouble files inside
  // the bundle when a ZIP reader other than Archive Utility unpacks the release.
  execFileSync('/usr/bin/zip', ['-q', '-X', '-r', staging, pkg], { cwd: scratch });
  const check = join(scratch, 'check');
  run('ditto', '-x', '-k', staging, check);
  const extracted = join(check, pkg);
  assert.deepEqual(readdirSync(extracted).sort(), ['LICENSE', example, 'Tastecue.app']);
  verify(join(extracted, 'Tastecue.app'));
  for (const [relative, bytes] of paths)
    assert(readFileSync(join(extracted, relative)).equals(bytes));
  const sums = [filename, 'Tastecue-offline.zip', 'Tastecue.html']
    .map((name) => digest(name === filename ? staging : join(out, name)) + '  ' + name + '\n')
    .join('');
  renameSync(staging, join(out, filename));
  writeFileSync(join(out, 'SHA256SUMS'), sums);
  console.log('Verified notarized universal app, license and Sunberry Isle project.');
  console.log(sums.trimEnd());
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
