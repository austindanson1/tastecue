import player from '../art/player.jpg';
import lilac from '../art/lilac.webp';
import field from '../art/print.jpg';
import stats from '../art/graph.jpg';
import palette from '../art/command.jpg';

export const samples = [
  {
    id: 'sample-player',
    title: 'Floating music player',
    collection: 'interface',
    image: player,
    note: 'The controls sit on one sheet of frosted glass. The scene stays visible, and my eye goes straight to the pause button.',
    scopes: 'Music players, Audio players, Now playing, Audio controls',
    skip: 'Car displays, Lock screens',
    favorite: true,
  },
  {
    id: 'sample-lilac',
    title: 'Lavender light',
    collection: 'visual',
    image: lilac,
    note: 'Keep the object, shadows and background in one color family. Let the change in texture do the work.',
    scopes: 'Product photography, Headphones, Product shots',
    skip: 'Catalog listings',
    favorite: true,
  },
  {
    id: 'sample-print',
    title: 'Field Notes',
    collection: 'visual',
    image: field,
    note: 'I like the change of rhythm between the upright and italic words. One small, bright shape balances a very large title.',
    scopes: 'Editorial covers, Magazine covers, Mastheads',
    skip: 'Body text',
  },
  {
    id: 'sample-empty',
    title: 'A helpful empty state',
    collection: 'writing',
    content: 'Your first mix starts here.\n\nDrop a song anywhere to start a playlist.',
    note: 'One warm sentence, then one thing I can actually do. I always know where to start.',
    scopes: 'Empty states, First run, Playlist onboarding',
    skip: 'Errors',
  },
  {
    id: 'sample-graph',
    title: 'Weekly activity',
    collection: 'interface',
    image: stats,
    note: 'Show the total and its change together. The chart can be quiet once the numbers tell the story.',
    scopes: 'Activity charts, Fitness dashboards, Activity widgets',
    skip: 'Financial reports',
    favorite: true,
  },
  {
    id: 'sample-palette',
    title: 'Quick commands',
    collection: 'interface',
    image: palette,
    note: 'One search box, a real verb at the start of every result, and shortcuts aligned down the right edge.',
    scopes: 'Command palettes, Keyboard shortcuts, Quick actions',
    skip: 'Touch only',
  },
  {
    id: 'sample-code',
    title: 'Early returns',
    collection: 'code',
    content:
      'function nextTrack(queue, current) {\n  if (!queue.length) return null\n  if (current == null) return queue[0]\n\n  const next = queue.indexOf(current) + 1\n  return queue[next % queue.length]\n}',
    note: 'Handle the exceptional cases first so the ordinary path is easy to scan. Keep the return type obvious.',
    scopes: 'JavaScript helpers, Queue logic, TypeScript functions',
    skip: 'Generated code',
  },
  {
    id: 'sample-release',
    title: 'Plain release notes',
    collection: 'writing',
    content:
      'Keep listening underground.\n\nSave an album before you leave and play it on the train, even when the signal drops.',
    note: 'Lead with a moment people recognize. Give the feature a job in the very next sentence.',
    scopes: 'Release notes, Feature announcements',
    skip: 'Security notices',
  },
].map((x) => ({ content: '', url: '', image: '', skip: '', favorite: false, ...x, share: true }));
