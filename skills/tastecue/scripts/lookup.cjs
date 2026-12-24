'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { evaluate, guidance } = require('./match.cjs');

// A per-user live install reads only the shareable projection produced by
// the Mac app. A portable export always resolves its own sibling directory.
const root = path.resolve(__dirname, '..');
const live = fs.existsSync(path.join(root, '.tastecue-live-v1'));
const dir = live
  ? path.join(os.homedir(), 'Library', 'Application Support', 'Tastecue', 'Current', 'Agent')
  : path.join(root, 'references');
function read(directory, task) {
  const { version, items } = JSON.parse(
    fs.readFileSync(path.join(directory, 'library.json'), 'utf8'),
  );
  if (version !== 1 || !Array.isArray(items)) throw Error('Unknown library version');
  const found = guidance(evaluate(items, task));
  for (const entry of found) {
    if (!entry.image) continue;
    if (!/^[a-z0-9-]{1,64}\.(?:jpg|png|webp)$/.test(entry.image)) throw Error('Invalid image');
    const p = path.join(directory, entry.image);
    if (!fs.lstatSync(p).isFile()) throw Error('Invalid image type');
    entry.image = p;
  }
  return found;
}

// Without flags the CLI returns every match, as does read(). The skill uses
// --from to keep long sets readable in a terminal. Never split an example.
function page(entries, { from, limit } = {}) {
  const total = Math.min(entries.length, limit ?? entries.length);
  const start = (from ?? 1) - 1;
  if (start > total) throw Error('Invalid starting index');
  const matches = [];
  let bytes = 0;
  for (let i = start; i < total; i++) {
    const row = entries[i];
    if (from !== undefined) {
      bytes += Buffer.byteLength(JSON.stringify(row)) + 1;
      if (bytes > 7600 && matches.length) break;
    }
    matches.push(row);
  }
  const end = start + matches.length;
  return { matches, total, next: end < total ? end + 1 : null };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const options = {};
    while (args[0] === '--from' || args[0] === '--limit') {
      const key = args.shift().slice(2);
      const value = args.shift();
      if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)) || key in options)
        throw Error('Expected a positive index');
      options[key] = Number(value);
    }
    if (args[0] === '--') args.shift();
    let task = args.join(' ');
    if (!task && !process.stdin.isTTY) task = fs.readFileSync(0, 'utf8');
    if (!task.trim() || task.length > 3000) throw Error('Provide a short task');
    console.log(JSON.stringify(page(read(dir, task), options)));
  } catch {
    console.error(
      'Tastecue could not read the shared library or task. Check the installation and task. Use positive whole numbers for --from and --limit.',
    );
    process.exitCode = 1;
  }
}
module.exports = { read, page };
