import { loadPilot } from './first.mjs';
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const out = resolve(process.env.TASTECUE_OUT || 'build');
mkdirSync(out, { recursive: true });
const dependencies = [
  'react',
  'react-dom',
  'scheduler',
  '@fontsource-variable/inter',
  'fflate',
  'lucide-react',
];
const license = readFileSync('LICENSE', 'utf8');
const notices =
  'Tastecue\n\n' +
  license +
  '\n---\n\n' +
  dependencies
    .map((n) => n + '\n\n' + readFileSync('node_modules/' + n + '/LICENSE', 'utf8'))
    .join('\n\n---\n\n');
const appNotices = notices + '\n\n---\n\n' + readFileSync('docs/PHOTOS.md', 'utf8');
let pairTemplate = '';
async function bundle(entry, filename, title, pilot = null) {
  const { outputFiles } = await build({
    entryPoints: [entry],
    outfile: 'bundle.js',
    bundle: true,
    minify: true,
    jsx: 'automatic',
    write: false,
    legalComments: 'none',
    target: ['safari16.4', 'chrome108', 'firefox115'],
    define: {
      'process.env.NODE_ENV': '"production"',
      __TASTECUE_LICENSE__: JSON.stringify(license),
    },
    loader: {
      '.png': 'dataurl',
      '.jpg': 'dataurl',
      '.webp': 'dataurl',
      '.svg': 'dataurl',
      '.woff2': 'dataurl',
      '.md': 'text',
    },
    plugins: [
      {
        name: 'raw-script',
        setup(b) {
          b.onResolve({ filter: /^tastecue:pilot$/ }, () => ({
            path: 'pilot',
            namespace: 'tastecue',
          }));
          b.onLoad({ filter: /^pilot$/, namespace: 'tastecue' }, () =>
            pilot?.template
              ? {
                  loader: 'js',
                  contents:
                    'export default JSON.parse(document.getElementById("payload").textContent)',
                }
              : { loader: 'json', contents: JSON.stringify(pilot.data) },
          );
          b.onResolve({ filter: /^tastecue:template$/ }, () => ({
            path: 'template',
            namespace: 'tastecue',
          }));
          b.onLoad({ filter: /^template$/, namespace: 'tastecue' }, () => ({
            loader: 'text',
            contents: entry === 'src/main.jsx' ? pairTemplate : '',
          }));
          b.onLoad({ filter: /\.cjs$/ }, (args) =>
            args.suffix === '?raw'
              ? { loader: 'text', contents: readFileSync(args.path, 'utf8') }
              : undefined,
          );
        },
      },
    ],
  });
  const css = outputFiles.find((f) => f.path.endsWith('.css')).text;
  const js = outputFiles
    .find((f) => f.path.endsWith('.js'))
    .text.replace(/<\/script/gi, '<\\/script');
  const hash = createHash('sha256').update(js).digest('base64');
  const scripts = ["'sha256-" + hash + "'", ...(pilot?.hashes || [])].join(' ');
  const frames = pilot?.hashes.length ? 'about:' : "'none'";
  const csp =
    "default-src 'none'; script-src " +
    scripts +
    "; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src " +
    frames;
  const html =
    '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
    csp +
    '"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>' +
    title +
    '</title><style>' +
    css +
    '</style></head><body><div id="root"></div><template id="notices">' +
    (entry === 'src/main.jsx' || entry === 'src/show-sublime.jsx' ? appNotices : notices)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;') +
    '</template>' +
    (pilot?.template
      ? '<script type="application/json" id="payload">__TASTECUE_TRIAL_DATA__</script>'
      : '') +
    '<script>' +
    js +
    '</script></body></html>';
  if (pilot?.template) {
    pairTemplate = html;
    writeFileSync(join(out, 'review.template'), html);
    return;
  }
  writeFileSync(join(out, filename), html);
  console.log('Built ' + join(out, filename));
}
const first = loadPilot('evals/first');
await bundle('src/show-first.jsx', null, 'Tastecue · Your first drafts', {
  template: true,
  hashes: [],
});
await bundle('src/main.jsx', 'Tastecue.html', 'Tastecue', first);
await bundle('src/show-first.jsx', 'Tastecue-first-drafts.html', 'Tastecue · First drafts', first);
await bundle(
  'src/show-first.jsx',
  'Tastecue-sonnets.html',
  'Tastecue · Reading room',
  loadPilot('evals/writing'),
);
// An optional local study is rendered into a separate file only.
if (process.env.TASTECUE_PRIVATE_STUDY) {
  await bundle(
    'src/show-first.jsx',
    'Tastecue-private-review.html',
    'Tastecue · Private review',
    loadPilot(process.env.TASTECUE_PRIVATE_STUDY),
  );
}
if (process.env.TASTECUE_WRITING_STUDY) {
  const writing = loadPilot(process.env.TASTECUE_WRITING_STUDY);
  if (!writing.data.writing || writing.data.boards.some((b) => b.type !== 'copy'))
    throw Error('Expected a writing comparison.');
  await bundle('src/show-first.jsx', 'Tastecue-writing.html', 'Tastecue · Reading room', writing);
}
await bundle('src/show-sublime.jsx', 'Tastecue-sublime.html', 'Tastecue · Two ways to see sublime');
await bundle('src/show-study.jsx', 'Tastecue-evals.html', 'Tastecue · Codex evaluations');
writeFileSync(join(out, 'NOTICES.txt'), appNotices);
