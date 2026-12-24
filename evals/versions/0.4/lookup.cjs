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

if (require.main === module) {
  try {
    let task = process.argv.slice(2).join(' ');
    if (!task && !process.stdin.isTTY) task = fs.readFileSync(0, 'utf8');
    if (!task.trim() || task.length > 3000) throw Error('Provide a short task');
    console.log(JSON.stringify({ matches: read(dir, task) }, null, 2));
  } catch {
    console.error(
      'Tastecue could not read a short task and its shared library. Check the skill installation and try again.',
    );
    process.exitCode = 1;
  }
}
module.exports = { read };
