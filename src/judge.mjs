// The vote file contains only the order, the reviewer's choices, and optional
// comments. Conditions stay out of it until the reviewer opens a round.
export const setups = ['plain', 'images', 'method', 'notes'];
export const conditionsFor = (pilot) =>
  pilot.pair
    ? ['plain', 'kit']
    : pilot.writing
      ? ['plain', 'images', 'method', 'transfer']
      : setups;
export const labels = {
  kit: 'Project gallery',
  plain: 'Brief alone',
  images: 'Gallery only',
  method: 'Earlier questions',
  transfer: 'What is my version?',
  notes: 'Gallery + questions + notes',
};
export const details = {
  kit: 'The project rule, skill and gallery as exported from Tastecue.',
  plain: 'An empty project with the same brief.',
  images: 'A project rule and a lookup skill with the examples alone.',
  method: 'The same examples and rule, plus the five questions from the earlier skill.',
  notes: 'The earlier skill and the examples, each with a short note about what to borrow.',
  transfer:
    'The same three excerpts, with the new observation and adaptation exercise. No example notes.',
};
export const rated = (v) => typeof v?.ready === 'boolean' || v?.unavailable === true;
export const countRated = (round) => round.order.filter((id) => rated(round.votes[id])).length;
export const complete = (round) => countRated(round) === round.order.length;
export const version = 'tastecue/first-drafts-v1';
function shuffled(list) {
  const array = [...list];
  for (let n = array.length; n > 1; n--) {
    const ceiling = 2 ** 32 - (2 ** 32 % n);
    const bytes = new Uint32Array(1);
    do {
      crypto.getRandomValues(bytes);
    } while (bytes[0] >= ceiling);
    const j = bytes[0] % n;
    [array[n - 1], array[j]] = [array[j], array[n - 1]];
  }
  return array;
}
export function startReview(pilot) {
  return {
    schema: version,
    dataset: pilot.id,
    revision: 0,
    active: pilot.boards[0].id,
    rounds: Object.fromEntries(
      pilot.boards.map((b) => {
        const order = shuffled(b.drafts.map((x) => x.id));
        return [
          b.id,
          {
            order,
            open: false,
            votes: Object.fromEntries(
              order.map((id) => [id, { fit: null, ready: null, note: '' }]),
            ),
          },
        ];
      }),
    ),
  };
}
const check = (ok) => {
  if (!ok)
    throw Error(
      'This file does not match these galleries or is missing votes. The current review has been kept.',
    );
};
export function validateReview(pilot, obj) {
  check(
    obj?.schema === version &&
      obj.dataset === pilot.id &&
      Number.isSafeInteger(obj.revision) &&
      obj.revision >= 0 &&
      obj.revision < Number.MAX_SAFE_INTEGER,
  );
  check(pilot.boards.some((b) => b.id === obj.active));
  const rounds = {};
  for (const b of pilot.boards) {
    const r = obj.rounds?.[b.id],
      ids = b.drafts.map((x) => x.id);
    check(
      Array.isArray(r?.order) &&
        r.order.length === ids.length &&
        ids.every((id) => r.order.includes(id)) &&
        typeof r.open === 'boolean',
    );
    const votes = {};
    for (const id of ids) {
      const v = r.votes?.[id];
      check(
        v &&
          typeof v === 'object' &&
          (v.fit === null || (Number.isInteger(v.fit) && v.fit >= 1 && v.fit <= 5)),
      );
      check(v.ready === null || typeof v.ready === 'boolean');
      check(typeof v.note === 'string' && v.note.length <= 600 && !v.note.includes('\0'));
      check(
        v.unavailable === undefined ||
          (b.type === 'motion' && v.unavailable === true && v.ready === null && v.fit === null),
      );
      votes[id] = {
        fit: v.fit,
        ready: v.ready,
        note: v.note,
        ...(v.unavailable ? { unavailable: true } : {}),
      };
    }
    rounds[b.id] = { order: [...r.order], open: r.open, votes };
    check(!r.open || complete(rounds[b.id]));
  }
  return { schema: version, dataset: pilot.id, revision: obj.revision, active: obj.active, rounds };
}
export function rate(review, board, id, change) {
  const r = review.rounds[board];
  if (!r || !r.order.includes(id) || r.open)
    throw Error('Scores are locked after the setup is shown.');
  const next = { ...r.votes[id], ...change };
  if (change.unavailable === true) {
    next.ready = null;
    next.fit = null;
  } else if (change.unavailable === false || 'ready' in change || 'fit' in change)
    delete next.unavailable;
  const votes = { ...r.votes, [id]: next };
  return { ...review, rounds: { ...review.rounds, [board]: { ...r, votes } } };
}
export function reveal(review, boards) {
  const rounds = { ...review.rounds };
  for (const id of boards) {
    if (!complete(rounds[id])) throw Error('Rate every draft before revealing the setups.');
    rounds[id] = { ...rounds[id], open: true };
  }
  return { ...review, rounds };
}
export function scorecard(pilot, review) {
  const rows = pilot.boards
    .filter((b) => review.rounds[b.id].open)
    .map((b) => {
      const r = review.rounds[b.id];
      return {
        gallery: b.name,
        id: b.id,
        results: Object.fromEntries(
          b.drafts.map((d) => [
            d.setup,
            { ...r.votes[d.id], letter: 'ABCD'[r.order.indexOf(d.id)] },
          ]),
        ),
      };
    });
  const totals = rows.length
    ? conditionsFor(pilot).map((setup) => {
        const results = rows.map((x) => x.results[setup]);
        const scored = results.filter((v) => Number.isInteger(v.fit));
        const decisions =
          setup === 'plain'
            ? null
            : rows
                .filter(
                  ({ results: r }) =>
                    typeof r.plain.ready === 'boolean' && typeof r[setup].ready === 'boolean',
                )
                .map(({ results: r }) => [r.plain.ready, r[setup].ready]);
        const paired = decisions && {
          n: decisions.length,
          onlySetup: decisions.filter(([old, now]) => !old && now).length,
          onlyBrief: decisions.filter(([old, now]) => old && !now).length,
          bothYes: decisions.filter(([old, now]) => old && now).length,
          bothNo: decisions.filter(([old, now]) => !old && !now).length,
        };
        const diffs = rows
          .filter(
            (x) => Number.isInteger(x.results[setup].fit) && Number.isInteger(x.results.plain.fit),
          )
          .map((x) => x.results[setup].fit - x.results.plain.fit);
        return {
          setup,
          name: labels[setup],
          paired,
          n: results.filter((v) => typeof v.ready === 'boolean').length,
          unavailable: results.filter((v) => v.unavailable).length,
          fitN: scored.length,
          pairs: diffs.length,
          average: scored.length ? scored.reduce((s, v) => s + v.fit, 0) / scored.length : null,
          ready: results.filter((v) => v.ready).length,
          difference: diffs.length ? diffs.reduce((s, n) => s + n, 0) / diffs.length : null,
          closer: diffs.filter((d) => d > 0).length,
          same: diffs.filter((d) => d === 0).length,
          further: diffs.filter((d) => d < 0).length,
        };
      })
    : [];
  return { rows, totals };
}
export function exportReview(pilot, review) {
  const clean = validateReview(pilot, review);
  return JSON.stringify({ ...clean, revealed: scorecard(pilot, clean) }, null, 2);
}
