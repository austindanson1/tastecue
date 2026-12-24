import { isMac, native } from './store.js';
import { startReview, validateReview } from './judge.mjs';
const key = (p) => 'tastecue-votes-v1/' + p.id;
export async function loadReview(pilot) {
  const text = isMac
    ? await native('loadVotes', { edition: pilot.sonnets ? 'sonnets' : 'original' })
    : localStorage.getItem(key(pilot));
  return text ? validateReview(pilot, JSON.parse(text)) : startReview(pilot);
}
export async function saveReview(pilot, review) {
  const data = validateReview(pilot, review);
  if (isMac)
    return native('saveVotes', {
      edition: pilot.sonnets ? 'sonnets' : 'original',
      json: JSON.stringify(data),
    });
  const prev = localStorage.getItem(key(pilot));
  if ((prev ? JSON.parse(prev).revision : 0) !== data.revision - 1)
    throw Error(
      'Another tab changed this review. Download your scores here, then reopen the file.',
    );
  localStorage.setItem(key(pilot), JSON.stringify(data));
}
