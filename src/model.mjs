import { newWords, normalizeWords, mergeWords } from './word-model.mjs';
import matcher from '../skills/tastecue/scripts/match.cjs';
export const { evaluate, guidance, terms } = matcher;
export const colors = ['sky', 'grape', 'peach', 'mint', 'rose', 'slate'];
export const defaults = [
  { id: 'interface', name: 'Interfaces', color: 'sky' },
  { id: 'visual', name: 'Art direction', color: 'grape' },
  { id: 'writing', name: 'Writing', color: 'peach' },
  { id: 'code', name: 'Code', color: 'mint' },
];
export const empty = () => ({
  version: 1,
  revision: 0,
  items: [],
  projects: [],
  words: newWords(),
  collections: defaults,
  mode: 'examples',
  stars: {},
});
export const blank = (collection = '') => ({
  id: crypto.randomUUID(),
  title: '',
  note: '',
  scopes: '',
  skip: '',
  image: '',
  content: '',
  url: '',
  collection,
  share: false,
  favorite: false,
});
export const maxBytes = 48 * 1024 * 1024;
export const extensions = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };
export function asUrl(value) {
  try {
    const u = new URL(value);
    return ['https:', 'http:'].includes(u.protocol) &&
      !u.username &&
      !u.password &&
      /^https?:\/\//i.test(value)
      ? u
      : null;
  } catch {
    return null;
  }
}
export const type = (item) =>
  item.image
    ? 'Image'
    : item.content
      ? item.collection === 'code'
        ? 'Code'
        : 'Text'
      : item.url
        ? 'Link'
        : 'Note';
export const shareable = (x) =>
  Boolean((x.note.trim() || x.image || x.content.trim()) && terms(x.scopes).length);

const fail = (s) => {
  throw Error(s);
};
const check = (s, len, name, optional = false) => {
  if (typeof s !== 'string' || s.length > len || (!optional && !s.trim()) || s.includes('\0'))
    fail('Check ' + name + ' (up to ' + len + ' characters).');
  return s.trim();
};
const id = (s) =>
  typeof s === 'string' && /^[a-z0-9-]{1,64}$/.test(s) ? s : fail('Invalid reference ID.');
const unique = (xs, what) => {
  if (xs.length !== new Set(xs).size) fail('Duplicate ' + what + '.');
};
const imagePattern = /^data:image\/(jpeg|webp|png);base64,([A-Za-z0-9+/]+={0,2})$/;
export function validateImage(s) {
  if (!s) return '';
  if (typeof s !== 'string' || s.length > 7_000_000) fail('Choose a smaller image.');
  const m = s.match(imagePattern);
  if (!m || !m[2].startsWith({ jpeg: '/9j/', webp: 'UklGR', png: 'iVBORw0KGgo' }[m[1]]))
    fail('Unsupported image. Use JPG, PNG or WebP.');
  return s;
}

export function normalizeItem(i, collections) {
  const result = {
    id: id(i.id),
    title: check(i.title, 100, 'the title'),
    note: check(i.note, 1200, 'what you like', true),
    scopes: check(i.scopes, 400, 'use cases', true),
    skip: check(i.skip, 300, 'exceptions', true),
    image: validateImage(i.image),
    content: check(i.content, 8000, 'the example', true),
    url: check(i.url, 2048, 'the source URL', true),
    collection: i.collection === '' ? '' : id(i.collection),
    favorite: i.favorite === true,
    share: i.share === true,
  };
  if (result.collection && !collections.some((c) => c.id === result.collection))
    fail('Choose an existing collection.');
  if (result.url && !asUrl(result.url)) fail('Use an http or https link without login details.');
  if (!result.note && !result.image && !result.content && !result.url)
    fail('Add a note, example, image or link.');
  if (result.share && !shareable(result))
    fail('Add an example or note and a use case before sharing with agents.');
  return result;
}

// Project galleries are separate from the personal, live skill. Only the
// explicit project export below projects a shelf's items into a skill.
function normalizeProject(p) {
  if (!Array.isArray(p?.galleries) || p.galleries.length === 0) fail('A project needs a gallery.');
  const galleries = p.galleries.map((g) => {
    if (!Array.isArray(g?.items)) fail('Invalid gallery.');
    const scopes = check(g.scopes, 400, 'the gallery task phrases');
    if (!terms(scopes).length) fail('Add at least one task phrase.');
    return {
      id: id(g.id),
      name: check(g.name, 52, 'the gallery name'),
      scopes,
      skip: check(g.skip, 300, 'the gallery exceptions', true),
      items: g.items.map((x) => {
        const it = normalizeItem({ ...x, share: false, scopes: '', skip: '', collection: '' }, []);
        return { ...it, include: x.include === true };
      }),
    };
  });
  unique(
    galleries.map((g) => g.id),
    'gallery ID',
  );
  unique(
    galleries.map((g) => g.name.toLowerCase()),
    'gallery name',
  );
  unique(
    galleries.flatMap((g) => g.items.map((x) => x.id)),
    'project reference ID',
  );
  return { id: id(p.id), name: check(p.name, 60, 'the project name'), galleries };
}
export function projectItems(p) {
  const normalized = normalizeProject(p);
  const groups = normalized.galleries
    .map((g) =>
      g.items
        .filter((i) => i.include)
        .map((it) => ({
          ...it,
          scopes: g.scopes,
          skip: g.skip,
          share: true,
        }))
        .filter(shareable),
    )
    .filter((rows) => rows.length);
  // Identify gallery boundaries without exporting private project or gallery names.
  if (groups.length <= 1) return groups[0] || [];
  return groups.flatMap((rows, i) => rows.map((row) => ({ ...row, group: i + 1 })));
}
export function normalize(s) {
  if (s?.version !== 1 || !Array.isArray(s.items) || !Array.isArray(s.collections))
    fail('Choose a Tastecue backup.');
  const collections = s.collections.map((c) => ({
    id: id(c.id),
    name: check(c.name, 40, 'the collection name'),
    color: colors.includes(c.color) ? c.color : fail('Invalid collection color.'),
  }));
  unique(
    collections.map((c) => c.id),
    'collection ID',
  );
  unique(
    collections.map((c) => c.name.toLowerCase()),
    'collection name',
  );
  if (s.projects !== undefined && !Array.isArray(s.projects)) fail('Invalid projects.');
  const projects = (s.projects || []).map(normalizeProject);
  unique(
    projects.map((p) => p.id),
    'project ID',
  );
  const items = s.items.map((i) => normalizeItem(i, collections));
  unique(
    items.map((i) => i.id),
    'reference ID',
  );
  const stars = Object.fromEntries(
    Object.entries(s.stars || {}).filter(
      ([k, v]) => /^sample-[a-z]+$/.test(k) && typeof v === 'boolean',
    ),
  );
  const result = {
    version: 1,
    revision: Number.isSafeInteger(s.revision) && s.revision >= 0 ? s.revision : 0,
    items,
    projects,
    words: normalizeWords(s.words, projects),
    collections,
    stars,
    mode: s.mode === 'examples' ? 'examples' : 'personal',
  };
  if (new TextEncoder().encode(JSON.stringify(result)).length > maxBytes)
    fail('This library exceeds 48 MB. Export a backup and remove some images.');
  return result;
}

// On restore, keep existing entries unchanged and require fresh opt-in for
// every imported reference. Keep collection identity by name, even after edits.
export function mergeLibrary(state, raw) {
  const next = normalize(raw);
  const collections = [...state.collections],
    map = new Map([['', '']]);
  for (const c of next.collections) {
    const old = collections.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
    if (old) map.set(c.id, old.id);
    else {
      const created = {
        ...c,
        id: collections.some((x) => x.id === c.id) ? crypto.randomUUID() : c.id,
      };
      collections.push(created);
      map.set(c.id, created.id);
    }
  }
  const existing = new Set(state.items.map((x) => x.id));
  const add = next.items
    .filter((x) => !existing.has(x.id))
    .map((x) => ({ ...x, share: false, collection: map.get(x.collection) }));
  const previous = state.projects || [];
  const incoming = next.projects
    .filter((p) => !previous.some((x) => x.id === p.id))
    .map((p) => ({
      ...p,
      galleries: p.galleries.map((g) => ({
        ...g,
        items: g.items.map((i) => ({ ...i, include: false })),
      })),
    }));
  return normalize({
    ...state,
    mode: 'personal',
    items: [...add, ...state.items],
    collections,
    projects: [...previous, ...incoming],
    words: mergeWords(state.words, next.words),
  });
}

export function project(items) {
  const assets = [];
  const entries = items
    .filter((x) => x.share === true && shareable(x))
    .map(({ id, title, note, scopes, skip, content, url, favorite, image, group }) => {
      const entry = { id, title, note, scopes, skip, content, url, favorite, share: true };
      if (Number.isSafeInteger(group) && group > 0) entry.group = group;
      if (image) {
        validateImage(image);
        const ext = extensions[image.slice(5, image.indexOf(';'))];
        entry.asset = id + '.' + ext;
        assets.push({ name: entry.asset, base64: image.split(',')[1] });
      }
      return entry;
    });
  return { library: { version: 1, items: entries }, assets };
}

export function sorted(items, query, collection, sort, collections) {
  const words = query.trim().toLowerCase().split(/\s+/);
  const list = items.filter((i) => {
    if (collection === 'fav' && !i.favorite) return false;
    if (collection === 'share' && !i.share) return false;
    if (!['fav', 'all', 'share'].includes(collection) && collection !== i.collection) return false;
    const label = collections.find((c) => c.id === i.collection)?.name || '';
    const hay = [i.title, i.note, i.content, i.scopes, i.skip, i.url, label, type(i)]
      .join(' ')
      .toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  if (sort === 'name') list.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'old') list.reverse();
  return list;
}

// A review export contains judgments keyed by reference ID. Never follow
// paths in an export or infer approval from a rating, a title, or a metric.
export async function importReviews(raw) {
  if (
    !raw?.schema?.endsWith?.('creative-annotations/v1') ||
    !raw.annotations ||
    Array.isArray(raw.annotations) ||
    typeof raw.annotations !== 'object'
  )
    throw Error('Choose a compatible review export.');
  const entries = Object.entries(raw.annotations);
  if (entries.length > 5000) throw Error('Choose an export with at most 5,000 reviews.');
  const collections = [{ id: 'reviews', name: 'Imported reviews', color: 'grape' }];
  const items = [];
  let notKept = 0,
    skipped = 0;
  for (const [source, record] of entries) {
    const d = record?.data;
    if (d?.decision !== 'keep') {
      notKept++;
      continue;
    }
    if (
      !/^[a-zA-Z0-9_:. -]{1,75}$/.test(source) ||
      ![d.why, d.borrow, d.fits].every((x) => typeof x === 'string')
    ) {
      skipped++;
      continue;
    }
    const note = [d.why, d.borrow].filter((t) => t.trim()).join('\n\n');
    if (
      !note.trim() ||
      note.length > 1200 ||
      d.fits.length > 400 ||
      note.includes('\0') ||
      d.fits.includes('\0')
    ) {
      skipped++;
      continue;
    }
    const fingerprint = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
    const id =
      'review-' +
      Array.from(new Uint8Array(fingerprint).slice(0, 16), (n) =>
        n.toString(16).padStart(2, '0'),
      ).join('');
    items.push({ ...blank('reviews'), id, title: 'Reference ' + source, note, scopes: d.fits });
  }
  if (!items.length)
    throw Error(
      'No usable kept reviews. Choose kept notes up to 1,200 characters with up to 400 characters of use cases.',
    );
  return {
    data: normalize({ ...empty(), mode: 'personal', items, collections }),
    summary:
      'Only kept notes will be imported. Media stays in the original library. ' +
      notKept +
      ' unselected and ' +
      skipped +
      ' empty, oversized or invalid entries skipped.',
  };
}
