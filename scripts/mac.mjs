import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  rmSync,
  renameSync,
  mkdtempSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
if (process.platform !== 'darwin') throw Error('Build the Mac app on macOS.');
const out = resolve(process.env.TASTECUE_OUT || 'build');
mkdirSync(out, { recursive: true });
const stage = mkdtempSync(join(out, 'mac-'));
const app = join(stage, 'Tastecue.app');
const c = join(app, 'Contents'),
  bin = join(c, 'MacOS'),
  r = join(c, 'Resources');
const icons = join(stage, 'Tastecue.iconset');
const dest = join(out, 'Tastecue.app');
// Keep signed releases separate from development builds in Launch Services.
const universal = process.argv.includes('--universal');
const identifier = universal ? 'app.tastecue.mac' : 'app.tastecue.local';
const run = (tool, ...args) => execFileSync(tool, args, { stdio: 'inherit' });
const hasRsvg = (() => {
  try {
    execFileSync('rsvg-convert', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();
try {
  for (const path of [bin, r, icons]) mkdirSync(path, { recursive: true });
  const info = {
    CFBundleExecutable: 'Tastecue',
    CFBundleIdentifier: identifier,
    CFBundleName: 'Tastecue',
    CFBundleDisplayName: 'Tastecue',
    CFBundlePackageType: 'APPL',
    CFBundleVersion: '2',
    CFBundleShortVersionString: JSON.parse(readFileSync('package.json', 'utf8')).version,
    CFBundleIconFile: 'Tastecue.icns',
    LSMinimumSystemVersion: '14.0',
    NSHighResolutionCapable: true,
    NSPrincipalClass: 'NSApplication',
    LSApplicationCategoryType: 'public.app-category.productivity',
  };
  writeFileSync(join(c, 'Info.plist'), JSON.stringify(info));
  run('plutil', '-convert', 'xml1', join(c, 'Info.plist'));
  for (const size of [16, 32, 128, 256, 512])
    for (const k of [1, 2]) {
      const target = join(icons, 'icon_' + size + 'x' + size + (k === 2 ? '@2x' : '') + '.png');
      if (hasRsvg)
        run(
          'rsvg-convert',
          '-w',
          String(size * k),
          '-h',
          String(size * k),
          'art/mark.svg',
          '-o',
          target,
        );
      else
        execFileSync('sips', [
          '-s',
          'format',
          'png',
          '-Z',
          String(size * k),
          'art/mark.svg',
          '--out',
          target,
        ]);
    }
  run('iconutil', '-c', 'icns', icons, '-o', join(r, 'Tastecue.icns'));
  for (const file of ['Tastecue.html', 'NOTICES.txt']) copyFileSync(join(out, file), join(r, file));
  copyFileSync('evals/first/rule.md', join(r, 'ProjectRule.md'));
  for (const file of ['SKILL.md', 'scripts/lookup.cjs', 'scripts/match.cjs']) {
    mkdirSync(join(r, 'tastecue', 'scripts'), { recursive: true });
    copyFileSync(join('skills/tastecue', file), join(r, 'tastecue', file));
  }
  const executable = join(bin, 'Tastecue');
  const architectures = universal
    ? ['arm64', 'x86_64']
    : [process.arch === 'arm64' ? 'arm64' : 'x86_64'];
  const slices = [];
  for (const arch of architectures) {
    const target = universal ? join(stage, 'Tastecue-' + arch) : executable;
    run(
      'xcrun',
      'swiftc',
      '-O',
      '-swift-version',
      '5',
      '-parse-as-library',
      '-target',
      arch + '-apple-macosx14.0',
      '-module-cache-path',
      join(out, 'module-cache'),
      'macos/Store.swift',
      'macos/ProjectLink.swift',
      'macos/Tastecue.swift',
      '-o',
      target,
    );
    slices.push(target);
  }
  if (universal) {
    run('xcrun', 'lipo', '-create', ...slices, '-output', executable);
    const built = execFileSync('xcrun', ['lipo', '-archs', executable], { encoding: 'utf8' })
      .trim()
      .split(/\s+/);
    if (
      built.length !== architectures.length ||
      !architectures.every((arch) => built.includes(arch))
    )
      throw Error('Incomplete universal app. Got ' + built.join(', '));
  }
  // Local signature only. Distribution signing and notarization happen separately.
  run('codesign', '--force', '--options', 'runtime', '--sign', '-', app);
  run('codesign', '--verify', '--deep', '--strict', app);
  if (existsSync(dest)) {
    const current = execFileSync(
      'plutil',
      ['-extract', 'CFBundleIdentifier', 'raw', join(dest, 'Contents', 'Info.plist')],
      { encoding: 'utf8' },
    ).trim();
    if (current !== identifier) throw Error('Build target belongs to another app.');
    rmSync(dest, { recursive: true });
  }
  renameSync(app, dest);
  console.log('Verified ' + dest);
} finally {
  rmSync(stage, { force: true, recursive: true });
}
