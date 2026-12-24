'use strict';
// Local, dependency-free installer included in exported project kits.
// Preview by default. Run this only from a kit you made or reviewed.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash, randomUUID } = require('node:crypto');
const { join } = path;
const marker = '.tastecue-project-v1.json';
const digest = (x) => createHash('sha256').update(x).digest('hex');
const requireThat = (ok, text) => {
  if (!ok) throw Error(text);
};
const stat = (p) => fs.lstatSync(p, { throwIfNoEntry: false });
const validPath =
  /^(?:\.gitignore|SKILL\.md|scripts\/(?:match|lookup)\.cjs|references\/(?:library\.json|[a-z0-9-]{1,64}\.(?:jpg|png|webp)))$/;
const stable = (p) => {
  const info = stat(p);
  requireThat(info?.isFile() && info.nlink === 1, 'Expected a regular file with no links at ' + p);
  return fs.readFileSync(p);
};
function directory(p, required = true) {
  const x = stat(p);
  requireThat(
    x?.isDirectory() || (!required && !x),
    'A folder is missing or occupied by a file or link at ' + p,
  );
}
function snapshot(dir) {
  directory(dir);
  const bytes = stable(join(dir, marker));
  const meta = JSON.parse(bytes);
  requireThat(
    meta.version === 1 &&
      typeof meta.project === 'string' &&
      /^[a-z0-9-]{1,64}$/.test(meta.project),
    'Unknown project kit.',
  );
  const files = new Map([[marker, bytes]]);
  for (const file of ['scripts', 'references']) directory(join(dir, file));
  for (const [name, value] of Object.entries(meta.entries)) {
    requireThat(validPath.test(name), 'Unexpected snapshot path.');
    const data = stable(join(dir, name));
    requireThat(
      digest(data) === value,
      'The file ' + name + ' changed. Preserve your edits before continuing.',
    );
    files.set(name, data);
  }
  for (const name of [
    'SKILL.md',
    'scripts/match.cjs',
    'scripts/lookup.cjs',
    'references/library.json',
  ])
    requireThat(files.has(name), 'Missing ' + name);
  for (const name of ['', 'scripts', 'references'])
    for (const part of fs.readdirSync(join(dir, name))) {
      const rel = name ? name + '/' + part : part;
      requireThat(
        (name === '' && ['scripts', 'references'].includes(rel)) || files.has(rel),
        'Unrecognized file ' + rel + '. No foreign files will be replaced.',
      );
    }
  return { files, id: meta.project, hash: digest(bytes) };
}
function main() {
  const args = process.argv.slice(2),
    apply = args.includes('--apply'),
    targets = args.filter((a) => a !== '--apply');
  requireThat(
    targets.length === 1 && !targets[0].startsWith('-'),
    'Usage: node connect.cjs "/path/to/project" [--apply]',
  );
  const requested = path.resolve(targets[0]);
  directory(requested);
  const target = fs.realpathSync(requested);
  requireThat(
    target !== path.parse(target).root &&
      target !== fs.realpathSync(os.homedir()) &&
      target !== fs.realpathSync(__dirname),
    'Choose an existing project, separate from your home and from this kit.',
  );
  const source = snapshot(join(__dirname, '.agents', 'skills', 'tastecue'));
  requireThat(
    source.files.get('.gitignore')?.equals(Buffer.from('*\n')),
    'This project kit is missing its Git privacy rule. Export a fresh kit.',
  );
  const rule = stable(join(__dirname, 'AGENTS.md')).toString('utf8').trim();
  requireThat(
    rule.startsWith('# Design and writing\n\nBefore designing') &&
      rule.endsWith('Skip this for unrelated tasks.') &&
      rule.length < 600,
    'Check the rule in this kit.',
  );
  const group = join(target, '.agents'),
    parent = join(group, 'skills'),
    dest = join(parent, 'tastecue');
  directory(group, false);
  directory(parent, false);
  const previous = stat(dest) ? snapshot(dest) : null;
  requireThat(
    !previous || source.id === previous.id,
    'Another gallery already occupies this project. It was left in place.',
  );
  const instructions = join(target, 'AGENTS.md');
  requireThat(
    !stat(join(target, 'AGENTS.override.md')),
    'AGENTS.override.md is present. Review the rule with the project owner and install manually.',
  );
  const prior = stat(instructions) ? stable(instructions) : null;
  const old = prior?.toString('utf8') || '';
  requireThat(
    !prior || (!old.includes('\0') && Buffer.from(old).equals(prior)),
    'Expected UTF-8 project instructions.',
  );
  const needs = !old.replaceAll('\r\n', '\n').includes(rule.split('\n\n')[1]);
  requireThat(
    !needs || !/tastecue/i.test(old),
    'A different Tastecue rule is already present. Review it first.',
  );
  const append =
    (old ? '\n\n' : '') +
    '<!-- Tastecue project rule -->\n' +
    rule +
    '\n<!-- End Tastecue project rule -->\n';
  const update = source.hash !== previous?.hash;
  console.log(target);
  console.log(
    update
      ? previous
        ? 'Refresh this project snapshot.'
        : 'Add .agents/skills/tastecue/.'
      : 'The skill is current.',
  );
  console.log(
    needs ? 'Append this block to AGENTS.md.\n' + append : 'The project rule is present.',
  );
  console.log(
    'A local .gitignore excludes new snapshot files from ordinary Git adds. Review tracked files and AGENTS.md before sharing.',
  );
  if (!update && !needs) return;
  if (!apply) {
    console.log('Preview only. Repeat with --apply to write.');
    return;
  }
  for (const dir of [group, parent]) {
    if (!stat(dir)) fs.mkdirSync(dir, { mode: 0o700 });
    directory(dir);
  }
  const temp = join(parent, '.tastecue-' + randomUUID()),
    backup = temp + '-prior';
  let moved = false,
    installed = false;
  try {
    if (update) {
      fs.mkdirSync(temp, { mode: 0o700 });
      for (const part of ['scripts', 'references']) fs.mkdirSync(join(temp, part), { mode: 0o700 });
      for (const [name, bytes] of source.files)
        fs.writeFileSync(join(temp, name), bytes, { mode: 0o600, flag: 'wx' });
      requireThat(snapshot(temp).hash === source.hash, 'Could not verify the staged kit.');
    }
    const now = stat(instructions) ? stable(instructions) : null;
    requireThat(
      prior ? now && prior.equals(now) : !now,
      'Instructions changed during installation. Retry from preview.',
    );
    if (update) {
      if (previous) {
        requireThat(
          snapshot(dest).hash === previous.hash,
          'The project changed during the update.',
        );
        fs.renameSync(dest, backup);
        moved = true;
      }
      requireThat(!stat(dest), 'The destination is already occupied.');
      fs.renameSync(temp, dest);
      installed = true;
      requireThat(snapshot(dest).hash === source.hash, 'Could not verify the copy.');
    }
    if (needs) {
      const flags =
        fs.constants.O_WRONLY |
        (fs.constants.O_NOFOLLOW || 0) |
        (prior ? fs.constants.O_APPEND : fs.constants.O_CREAT | fs.constants.O_EXCL);
      const fd = fs.openSync(instructions, flags, 0o600);
      try {
        const check = fs.fstatSync(fd);
        requireThat(
          check.isFile() && check.nlink === 1 && check.size === (prior?.length || 0),
          'Instructions changed.',
        );
        fs.writeFileSync(fd, append);
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      requireThat(
        stable(instructions).equals(Buffer.from(old + append)),
        'Review AGENTS.md before continuing.',
      );
    }
  } catch (e) {
    if (installed && snapshot(dest).hash === source.hash && !stat(temp)) fs.renameSync(dest, temp);
    if (moved && !stat(dest)) fs.renameSync(backup, dest);
    throw e;
  } finally {
    if (stat(temp)) fs.rmSync(temp, { recursive: true });
  }
  if (moved && snapshot(backup).hash === previous.hash) fs.rmSync(backup, { recursive: true });
  console.log('Verified. Open a fresh Codex chat in this project.');
}
try {
  main();
} catch (e) {
  console.error('Tastecue: ' + e.message);
  process.exitCode = 1;
}
