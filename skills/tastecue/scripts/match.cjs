'use strict';

// Shared by the preview and the portable skill. Only explicit scopes can
// qualify a reference. An incidental word in an image title is never enough.
const singular = (w) => {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (/(?:sses|shes|ches|xes|zes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && /[^sui]s$/.test(w) && !w.endsWith('ics')) return w.slice(0, -1);
  return w;
};

function tokens(text) {
  const s = String(text || '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\bc\+\+/gu, ' cpp ')
    .replace(/\bc#/gu, ' csharp ')
    .replace(/\be[- ]mail(s?)\b/g, 'email$1')
    .replace(/\bui\/ux\b/g, 'ui ux');
  return (s.match(/[\p{L}\p{N}]+/gu) || []).map(singular);
}

function terms(raw) {
  const seen = new Set();
  return String(raw || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => {
      const key = tokens(s).join(' ');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function hit(haystack, phrase) {
  const needle = tokens(phrase);
  if (!needle.length) return 0;
  for (let i = 0; i <= haystack.length - needle.length; i++) {
    if (needle.every((t, j) => t === haystack[i + j])) return needle.length;
  }
  // Match unsegmented phrases in scripts that typically omit spaces.
  if (
    needle.length === 1 &&
    /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{2,}$/u.test(needle[0]) &&
    haystack.some((t) => t.includes(needle[0]))
  )
    return 1;
  return 0;
}

// Ignore a personal word in negated phrases like "not quiet" or "avoid a dramatic look".
// This literal guard complements the agent's judgment. It isn't a language parser.
const isWord = (item) => item.id?.startsWith('word-photo-');
function requested(words, term) {
  const needle = tokens(term);
  return words.some((word, i) => {
    if (word !== needle[0] || !needle.every((t, n) => t === words[i + n])) return false;
    if (word === 'sublime' && words[i + 1] === 'text') return false;
    const lead = words.slice(Math.max(0, i - 4), i);
    const boundary = lead.findLastIndex
      ? lead.findLastIndex((v) => ['but', 'instead', 'yet'].includes(v))
      : -1;
    return !lead
      .slice(boundary + 1)
      .some((w) =>
        ['not', 'less', 'no', 'never', 'avoid', 'without', 'skip', 'don', 'isn', 'unlike'].includes(
          w,
        ),
      );
  });
}
function evaluate(items, task) {
  const words = tokens(task);
  const match = [],
    skipped = [];
  for (const item of items) {
    if (
      item.share !== true ||
      !(item.note?.trim() || item.asset || item.image || item.content?.trim())
    )
      continue;
    const reasons = terms(item.scopes).filter(
      (t) => hit(words, t) && (!isWord(item) || requested(words, t)),
    );
    if (!reasons.length) continue;
    const exception = terms(item.skip).find((t) => hit(words, t));
    if (exception) {
      skipped.push({ item, exception });
      continue;
    }
    const specificity = Math.max(...reasons.map((t) => tokens(t).length));
    const score = 10 * specificity + Math.min(4, reasons.length) + (item.favorite ? 0.5 : 0);
    match.push({ item, reasons, score });
  }
  // Saves are newest first. The stable sort uses that order for ties.
  match.sort((a, b) => b.score - a.score);
  const project = match.filter((m) => !isWord(m.item));
  // An explicit exclusion in the project also blocks the generic word fallback.
  const vocabulary = skipped.length ? [] : match.filter((m) => isWord(m.item));
  // Rank for reading order only. A word match adds context to the whole gallery.
  return { matches: [...project, ...vocabulary], skipped };
}

function guidance(result) {
  return result.matches.map(({ item, reasons }) => {
    const data = { title: item.title, matched: reasons };
    if (isWord(item)) data.word = true;
    else if (item.group) data.gallery = item.group;
    if (item.note?.trim()) data.borrow = item.note;
    if (item.content) data.example = item.content;
    if (item.url) data.source = item.url;
    if (item.asset) data.image = item.asset;
    return data;
  });
}
module.exports = { terms, tokens, evaluate, guidance };
