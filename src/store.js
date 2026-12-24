import {
  empty,
  normalize,
  projectItems,
  project,
  asUrl,
  maxBytes,
  importReviews,
} from './model.mjs';
import { zipSync, strToU8 } from 'fflate';
import reportTemplate from 'tastecue:template';
import compareScript from '../scripts/compare.cjs?raw';
import connectScript from '../scripts/connect.cjs?raw';
import kitGuide from '../docs/PROJECT-KIT.md';
import { rule } from '../evals/study.json';
import skill from '../skills/tastecue/SKILL.md';
import match from '../skills/tastecue/scripts/match.cjs?raw';
import lookup from '../skills/tastecue/scripts/lookup.cjs?raw';

const bridge = window.webkit?.messageHandlers?.tastecue;
export const isMac = Boolean(bridge);
export function native(action, options = {}) {
  if (!isMac) throw Error('Available in the Mac app.');
  return bridge.postMessage({ action, ...options });
}
function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tastecue-local-1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('library');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        Error('Local storage is unavailable in this browser. Open the app in a regular window.'),
      );
  });
}

async function database(change) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('library', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('library');
      const read = store.get('current');
      let value;
      read.onsuccess = () => {
        value = read.result || empty();
        if (change) {
          if (value.revision !== change.revision - 1) {
            reject(Error('This library changed in another window. Reload before saving.'));
            tx.abort();
            return;
          }
          store.put(change, 'current');
          value = change;
        }
      };
      tx.oncomplete = () => resolve(value);
      tx.onerror = tx.onabort = () =>
        reject(Error('Could not save to this browser. Check storage space and access.'));
    });
  } finally {
    db.close();
  }
}
export async function readLibrary() {
  if (isMac) {
    const json = await native('load');
    return json ? normalize(JSON.parse(json)) : empty();
  }
  return normalize(await database());
}
export async function saveLibrary(candidate) {
  const next = normalize({ ...candidate, revision: candidate.revision + 1 });
  if (isMac) await native('save', { json: JSON.stringify(next) });
  else await database(next);
  return next;
}
function portableFiles(items) {
  const { library, assets } = project(items);
  if (!library.items.length) throw Error('Mark at least one reference for agents first.');
  const files = {
    // Only this generated directory is private. Do not change the host project's ignore rules.
    'tastecue/.gitignore': strToU8('*\n'),
    'tastecue/SKILL.md': strToU8(skill),
    'tastecue/scripts/match.cjs': strToU8(match),
    'tastecue/scripts/lookup.cjs': strToU8(lookup),
    'tastecue/references/library.json': strToU8(JSON.stringify(library, null, 2)),
  };
  for (const file of assets)
    files['tastecue/references/' + file.name] = Uint8Array.from(atob(file.base64), (c) =>
      c.charCodeAt(0),
    );
  return files;
}
export function pack(items) {
  return zipSync(
    { ...portableFiles(items), 'tastecue/LICENSE': strToU8(__TASTECUE_LICENSE__) },
    { level: 0 },
  );
}
export async function packProject(p, test = null) {
  const rows = projectItems(p);
  const ids = test?.targets;
  const files = portableFiles(test?.only ? rows.filter((item) => ids.includes(item.id)) : rows);
  const root = 'Tastecue/',
    prefix = root + '.agents/skills/';
  const archive = {
    [root + 'LICENSE']: strToU8(__TASTECUE_LICENSE__),
    [root + 'AGENTS.md']: strToU8('# Design and writing\n\n' + rule + '\n'),
    [root + '.gitignore']: strToU8('/brief.txt\n/Tests/brief.txt\n/Tests/plan.json\n'),
    [root + 'README.md']: strToU8(kitGuide),
    [root + 'connect.cjs']: strToU8(connectScript),
    [root + 'Tests/compare.cjs']: strToU8(compareScript),
    [root + 'Tests/review.template']: strToU8(reportTemplate),
  };
  if (test) {
    const { brief, format, targets, only } = test;
    if (
      !brief?.trim() ||
      brief.length > 3000 ||
      !targets.length ||
      !['photo', 'copy'].includes(format)
    )
      throw Error('Choose a task and at least one matching example.');
    archive[root + 'Tests/brief.txt'] = strToU8(brief.trim() + '\n');
    archive[root + 'Tests/plan.json'] = strToU8(
      JSON.stringify(
        { id: crypto.randomUUID().slice(0, 8), format, targets, only, version: 1 },
        null,
        2,
      ),
    );
  }
  const entries = {};
  for (const [name, data] of Object.entries(files)) {
    const sum = await crypto.subtle.digest('SHA-256', data);
    entries[name.slice('tastecue/'.length)] = Array.from(new Uint8Array(sum), (v) =>
      v.toString(16).padStart(2, '0'),
    ).join('');
    archive[prefix + name] = data;
  }
  archive[prefix + 'tastecue/.tastecue-project-v1.json'] = strToU8(
    JSON.stringify({ version: 1, project: p.id, entries }, null, 2),
  );
  return zipSync(archive, { level: 0 });
}
export async function connectFolder(p, remove = false) {
  const { library, assets } = project(remove ? [] : projectItems(p));
  // Send only the same projection as a kit. The native picker owns the path.
  const json = JSON.stringify({ id: p.id, manifest: JSON.stringify(library, null, 2), assets });
  return native(remove ? 'removeProject' : 'connectProject', { json });
}
export async function exportTest(p, test) {
  return download(await packProject(p, test), 'Tastecue-comparison.zip', 'application/zip');
}
export async function exportProject(p) {
  return download(await packProject(p), 'Tastecue-project.zip', 'application/zip');
}
async function fileData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('Could not read the file.'));
    reader.readAsDataURL(blob);
  });
}
export async function download(bytes, name, type) {
  const blob = new Blob([bytes], { type });
  if (isMac) {
    const base64 = (await fileData(blob)).split(',')[1];
    return native('download', { name, base64 });
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}
export async function backup(state) {
  return download(
    JSON.stringify({ ...state, stars: {}, mode: 'personal' }),
    'Library.tastecue.json',
    'application/json',
  );
}
export async function exportSkill(items) {
  return download(pack(items), 'Tastecue-skill.zip', 'application/zip');
}
export async function copy(text) {
  if (isMac) return native('copy', { text });
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement('textarea');
    const parent =
      document.activeElement?.closest('dialog[open]') ||
      document.querySelector('dialog[open]') ||
      document.body;
    input.value = text;
    input.style.position = 'fixed';
    input.style.opacity = 0;
    parent.append(input);
    input.focus();
    input.select();
    const ok = document.execCommand('copy');
    input.remove();
    if (!ok) throw Error('Copy failed. Select the text to copy it manually.');
  }
}
export async function parseBackup(file) {
  if (file.size > maxBytes) throw Error('This backup exceeds 48 MB.');
  let raw;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw Error('Choose a valid JSON file.');
  }
  if (raw?.annotations) return importReviews(raw);
  try {
    return { data: normalize(raw), summary: '' };
  } catch {
    throw Error('Please select a valid Tastecue JSON backup.');
  }
}
const maxText = 8000;
export function fromText(text) {
  const value = text.trim();
  if (!value) throw Error('Drop an image, a video, a link or plain text.');
  if (asUrl(value) && !/\s/.test(value))
    return { url: value, title: new URL(value).hostname.replace(/^www\./, '') };
  if (value.length > maxText) throw Error('Use a snippet up to 8,000 characters.');
  return { content: value, title: value.split('\n')[0].slice(0, 72) };
}

export function drawFrame(source) {
  const w = source.naturalWidth || source.videoWidth,
    h = source.naturalHeight || source.videoHeight;
  if (!w || !h || w * h > 60_000_000) throw Error('Choose a readable image up to 60 megapixels.');
  const ratio = Math.min(1, 2048 / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  // Save pixels only. No original path, EXIF or embedded code.
  let result = canvas.toDataURL('image/webp', 0.92);
  // WebKit can return a PNG instead of WebP. Bound the fallback preview
  // without flattening transparent pixels onto an arbitrary background.
  while (result.length > 7_000_000 && Math.max(canvas.width, canvas.height) > 1024) {
    canvas.width = Math.max(1, Math.round(canvas.width * 0.82));
    canvas.height = Math.max(1, Math.round(canvas.height * 0.82));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    result = canvas.toDataURL('image/webp', 0.9);
  }
  return result;
}

export async function fromFile(file) {
  if (!file) return;
  const title =
    file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim()
      .slice(0, 90) || 'New reference';
  if (
    /^text\/(plain|markdown|csv)/.test(file.type) ||
    /\.(md|txt|js|jsx|ts|tsx|json|css|py|rs|swift|java|go|rb|toml|yaml|yml|sh|sql)$/i.test(
      file.name,
    )
  ) {
    if (file.size > maxText * 4) throw Error('Use a text file up to 8,000 characters.');
    return { ...fromText(await file.text()), title };
  }
  if (/^video\/(mp4|webm|quicktime)/.test(file.type) || /\.(mp4|webm|mov)$/i.test(file.name))
    return { title, video: file };
  if (
    !/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type) &&
    !/\.(jpe?g|png|webp|gif|avif)$/i.test(file.name)
  )
    throw Error('Use a PNG, JPG, WebP, GIF, AVIF, short video or text file.');
  if (file.size > 24 * 1024 * 1024) throw Error('Choose an image smaller than 24 MB.');
  const link = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = link;
    try {
      await image.decode();
    } catch {
      throw Error('This image could not be opened. Try a PNG or JPG.');
    }
    return { title, image: drawFrame(image) };
  } finally {
    URL.revokeObjectURL(link);
  }
}

export function fromTransfer(data) {
  const files = [...data.files];
  if (files.length > 1) throw Error('Drop one example at a time so it gets its own note.');
  if (files.length) return fromFile(files[0]);
  return fromText(
    data
      .getData('text/uri-list')
      .split('\n')
      .find((x) => !x.startsWith('#')) || data.getData('text/plain'),
  );
}
