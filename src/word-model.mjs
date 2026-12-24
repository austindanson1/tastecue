import photos from '../art/words/manifest.json' with { type: 'json' };
export { photos };
export const prompts = [
  ['sublime', 'aurora', 'mist'],
  ['dramatic', 'incense', 'storm'],
  ['timeless', 'horses', 'tower'],
  ['playful', 'ravens', 'frogs'],
  ['precise', 'kingfisher', 'laser'],
  ['quiet', 'pluto', 'church'],
  ['luminous', 'mist', 'laser'],
  ['strange', 'storm', 'pluto'],
  ['tender', 'horses', 'frogs'],
  ['cinematic', 'church', 'ravens'],
  ['expansive', 'tower', 'aurora'],
  ['bold', 'kingfisher', 'incense'],
  ['crispy', 'kingfisher', 'ravens'],
  ['minimal', 'church', 'laser'],
  ['warm', 'incense', 'horses'],
  ['airy', 'tower', 'mist'],
  ['moody', 'ravens', 'storm'],
  ['textured', 'pluto', 'incense'],
  ['soft', 'frogs', 'mist'],
  ['vibrant', 'aurora', 'kingfisher'],
];
export const newWords = () => ({ enabled: true, hidden: false, step: 0, entries: [] });
export const cleanWord = (value) =>
  String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/gu, ' ');
export function validWord(s) {
  return (
    typeof s === 'string' &&
    s.length <= 40 &&
    /^[\p{L}\p{M}][\p{L}\p{M}’' -]*$/u.test(s) &&
    s.split(' ').length <= 4
  );
}
export function wordPair(step) {
  const [word, first, second] = prompts[step % prompts.length];
  const lap = Math.floor(step / prompts.length);
  if (!lap) return { word, pictures: [first, second] };
  const deck = Object.keys(photos),
    index = (deck.indexOf(first) + lap * 5) % deck.length;
  const other = (index + 1 + ((lap + step) % (deck.length - 1))) % deck.length;
  return { word, pictures: [deck[index], deck[other]] };
}
const keyOf = ({ photo, word }) => photo + ' ' + word.toLowerCase();
const check = (condition) => {
  if (!condition) throw Error('Check the My words folder in this backup.');
};
export function normalizeWords(input, projects) {
  if (input === undefined) return newWords();
  check(
    input &&
      Array.isArray(input.entries) &&
      Number.isSafeInteger(input.step) &&
      input.step >= 0 &&
      input.step < 100000000,
  );
  const enabled = input.enabled === true;
  const ids = new Set(projects.map((p) => p.id)),
    seen = new Set();
  const entries = input.entries.map((e) => {
    check(
      e &&
        typeof e.photo === 'string' &&
        Object.hasOwn(photos, e.photo) &&
        typeof e.word === 'string' &&
        Array.isArray(e.projects),
    );
    const word = cleanWord(e.word);
    check(validWord(word));
    const item = {
      photo: e.photo,
      word,
      projects: enabled ? [...new Set(e.projects.filter((id) => ids.has(id)))] : [],
    };
    if (e.pair !== undefined) {
      check(
        Array.isArray(e.pair) &&
          e.pair.length === 2 &&
          new Set(e.pair).size === 2 &&
          e.pair.includes(item.photo) &&
          e.pair.every((p) => typeof p === 'string' && Object.hasOwn(photos, p)),
      );
      item.pair = [...e.pair];
    }
    check(!seen.has(keyOf(item)));
    seen.add(keyOf(item));
    return item;
  });
  return { enabled, hidden: input.hidden === true, step: input.step, entries };
}
export function choosePhoto(book, word, photo) {
  const next = { ...book, step: book.step + 1, hidden: true };
  if (!book.enabled) throw Error('Turn on My words to keep choosing.');
  if (!photo) return next;
  const item = { word: cleanWord(word), photo, projects: [], pair: wordPair(book.step).pictures };
  if (!validWord(item.word)) throw Error('Use one to four words, up to 40 characters.');
  if (!item.pair.includes(photo)) throw Error('That pair changed. Try again.');
  if (book.entries.some((e) => keyOf(e) === keyOf(item))) return next;
  return { ...next, entries: [item, ...book.entries] };
}
// Earlier backups did not store both sides. Recover the original prompt when
// possible, otherwise offer a comparison containing their saved photograph.
export function savedPair(entry) {
  if (entry.pair) return entry.pair;
  const pair =
    prompts.find(
      ([word, a, b]) => word === entry.word.toLowerCase() && [a, b].includes(entry.photo),
    ) || prompts.find(([, a, b]) => [a, b].includes(entry.photo));
  return pair.slice(1);
}
export function revisePhoto(book, index, photo) {
  const old = book.entries[index];
  if (!old || !book.enabled) throw Error('Reopen My words to change this match.');
  if (photo === old.photo) return book;
  if (photo === null) return { ...book, entries: book.entries.filter((_, i) => i !== index) };
  const pair = savedPair(old);
  if (!pair.includes(photo)) throw Error('Choose a photo from this pair.');
  // A changed match is private, even when the previous photo was shared.
  const replacement = { word: old.word, photo, pair: [...pair], projects: [] };
  if (book.entries.some((e) => keyOf(e) === keyOf(replacement)))
    throw Error('That match is already saved. Remove the one you no longer want.');
  return { ...book, entries: book.entries.map((e, i) => (i === index ? replacement : e)) };
}
export function mergeWords(existing, incoming) {
  const before = existing ?? newWords();
  const seen = new Set(before.entries.map(keyOf));
  const additions = incoming.entries
    .filter((e) => !seen.has(keyOf(e)))
    .map((e) => ({ ...e, projects: [] }));
  return {
    ...before,
    hidden: before.hidden || incoming.hidden,
    step: Math.max(before.step, incoming.step),
    entries: [...before.entries, ...additions],
  };
}
export function includeWords(book, projectId, on, selected = null) {
  if (!book.enabled || !projectId) return book;
  return {
    ...book,
    entries: book.entries.map((e, i) => {
      if (selected !== null && selected !== i) return e;
      const other = e.projects.filter((id) => id !== projectId);
      return { ...e, projects: on ? [...other, projectId] : other };
    }),
  };
}
export function withWords(project, book, images) {
  if (!project || !book.enabled) return project;
  const words = book.entries.filter((e) => e.projects.includes(project.id));
  if (!words.length) return project;
  const groups = [];
  for (const e of words) {
    let group = groups.find(
      (g) => g.photo === e.photo && g.labels.join(', ').length + 2 + e.word.length <= 400,
    );
    if (!group) {
      group = { photo: e.photo, labels: [] };
      groups.push(group);
    }
    group.labels.push(e.word);
  }
  const used = new Set(project.galleries.map((g) => g.name.toLowerCase()));
  const galleries = groups.map(({ labels, photo }, i) => {
    const p = photos[photo],
      image = images[photo];
    if (!image) throw Error('A My words photo is unavailable. Reopen the app.');
    const id = 'word-photo-' + photo + '-' + i;
    const note =
      'I picked this photograph for the matched words. Look for the quality I might mean in this brief. Keep the new subject.\n' +
      p.year +
      ' Wikimedia Commons Picture of the Year · ' +
      p.author +
      ' / ' +
      p.license +
      (p.terms ? ' · ' + p.terms : '') +
      ' · Wikimedia preview.' +
      (p.metadata ? ' ' + p.metadata : '');
    const base = ('My words · ' + p.title).slice(0, 46);
    let name = base,
      attempt = 0;
    while (used.has(name.toLowerCase())) name = base + ' #' + ++attempt;
    used.add(name.toLowerCase());
    return {
      id,
      name,
      scopes: labels.join(', '),
      skip: '',
      items: [
        {
          id,
          include: true,
          share: false,
          favorite: false,
          title: p.title,
          note,
          content: '',
          image,
          url: p.source,
          collection: '',
          scopes: '',
          skip: '',
        },
      ],
    };
  });
  return { ...project, galleries: [...project.galleries, ...galleries] };
}
