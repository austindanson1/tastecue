import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = resolve(process.env.TASTECUE_OUT || 'build');
mkdirSync(join(out, 'test'), { recursive: true });
const bin = join(out, 'test', 'store-check');
execFileSync(
  'xcrun',
  [
    'swiftc',
    '-swift-version',
    '5',
    '-parse-as-library',
    '-module-cache-path',
    join(out, 'module-cache'),
    'macos/Store.swift',
    'macos/ProjectLink.swift',
    'test/StoreTests.swift',
    '-o',
    bin,
  ],
  { stdio: 'inherit' },
);
execFileSync(bin, [process.execPath], { stdio: 'inherit' });
