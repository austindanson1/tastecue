import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { mkdtempSync, rmSync, cpSync, copyFileSync } from 'node:fs';
const out = resolve(process.env.TASTECUE_OUT || 'build');
const probe = mkdtempSync(join(out, 'qa-'));
function run(cmd, ...args) {
  execFileSync(cmd, args, {
    stdio: 'inherit',
    timeout: 90000,
    env: { ...process.env, TMPDIR: probe },
  });
}
try {
  const app = join(probe, 'Tastecue QA.app');
  cpSync(join(out, 'Tastecue.app'), app, { recursive: true });
  copyFileSync('test/NativeProbe.js', join(app, 'Contents/Resources/NativeProbe.js'));
  copyFileSync('test/Frames.js', join(app, 'Contents/Resources/Frames.js'));
  const bin = join(app, 'Contents/MacOS/Tastecue');
  run(
    'xcrun',
    'swiftc',
    '-swift-version',
    '5',
    '-parse-as-library',
    '-D',
    'TASTECUE_INTEGRATION',
    '-module-cache-path',
    join(out, 'module-cache'),
    'macos/Store.swift',
    'macos/ProjectLink.swift',
    'macos/Tastecue.swift',
    '-o',
    bin,
  );
  run('codesign', '--force', '--sign', '-', app);
  run(bin, '--capture', join(probe, 'test.png'));
  copyFileSync(join(probe, 'test.png'), join(out, 'Native-test.png'));
} finally {
  rmSync(probe, { recursive: true, force: true });
}
