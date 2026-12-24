// Compiled only into the isolated test bundle. Exercise the WKWebView, not a mock bridge.
const waitFor = (test, label) =>
  new Promise((resolve, reject) => {
    if (test()) {
      resolve();
      return;
    }
    const watch = new MutationObserver(() => {
      if (test()) {
        watch.disconnect();
        clearTimeout(timer);
        resolve();
      }
    });
    watch.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
    const timer = setTimeout(() => {
      watch.disconnect();
      reject(Error('Failed to find ' + label + ' ' + (el('.err')?.innerText || '')));
    }, 4000);
  });
const el = (selector) => document.querySelector(selector);
const click = (selector) => {
  if (!el(selector)) throw Error('Missing ' + selector);
  el(selector).click();
};
const bridge = window.webkit.messageHandlers.tastecue;
const check = (v, m) => {
  if (!v) throw Error(m);
};
const connected = async (what, value) => {
  const status = await bridge.postMessage({ action: 'status' });
  check(status[what] === value, what + ' state');
};
const toggleAgent = async (number, id, enable) => {
  const line = '.agents .agent:nth-child(' + number + ')';
  await waitFor(() => el(line + ' button:enabled'), id + ' button');
  click(line + ' button');
  await waitFor(() => el('.connect-confirm .primary'), 'confirm');
  click('.connect-confirm .primary');
  await waitFor(
    () => el(line + ' button') && !!el(line + ' .live') === enable,
    id + ' status change',
  );
  await connected(id, enable ? 'on' : 'off');
};
check((await bridge.postMessage({ action: 'load' })) === '', 'home isolation');
await waitFor(() => el('.pg-panel[open]'), 'gallery landing');
click('.gh-start > button');
await waitFor(() => el('.gh-home'), 'gallery cards');
click('[aria-label="Word matching game"]');
await waitFor(() => el('.wc-how-actions .primary'), 'tutorial opens');
click('.wc-how-actions .primary');
await waitFor(() => el('[aria-label="Choose left for sublime"]'), 'choice');
click('[aria-label="Choose left for sublime"]');
await waitFor(() => el('[aria-label="Choose right for dramatic"]'), 'private pick saved');
click('.wc-foot .primary');
await waitFor(() => el('.wc-end .inline'), 'folder');
click('.wc-end .inline');
await waitFor(() => el('[aria-label="Lake mist B"]'), 'one word trial');
click('[aria-label="Lake mist B"]');
await waitFor(() => el('[aria-label="Lake mist B"][aria-pressed="true"]:enabled'), 'quick vote');
const quick = JSON.parse(await bridge.postMessage({ action: 'loadVotes', edition: 'sailboats' }));
check(quick.revision === 1 && quick.choices[1] === quick.order[1], 'quick vote persisted');
click('[aria-label="Close comparison"]');
await waitFor(() => el('[aria-label="Close My words"]'), 'word folder again');
click('[aria-label="Close My words"]');
await waitFor(() => !el('.wc-dialog'), 'close folder');
click('[aria-label="Open sample High noon"]');
await waitFor(() => el('.pg-tile') && !el('.pg-sheet'), 'sample gallery');
check(
  el('.wc-strip [role=switch]').getAttribute('aria-checked') === 'false',
  'new project excludes choices',
);
click('.wc-strip [role=switch]');
await waitFor(() => el('.wc-strip [aria-checked="true"]'), 'opt into project');
const savedWords = JSON.parse(await bridge.postMessage({ action: 'load' })).words;
check(
  savedWords.entries.length === 1 && savedWords.entries[0].projects.length === 1,
  'native choice stored',
);
click('.pg-project .primary');
await waitFor(() => el('.pg-link .primary'), 'connect a folder');
click('.pg-link .primary');
await waitFor(
  () => el('.pg-kit [role=status]')?.innerText.startsWith('Ready.'),
  'connect snapshot',
);
click('.pg-link .primary');
await waitFor(() => el('.pg-kit [role=status]')?.innerText.startsWith('Already'), 'same snapshot');
click('.pg-link .inline');
await waitFor(
  () => el('.pg-kit [role=status]')?.innerText.startsWith('Removed'),
  'remove snapshot',
);
click('.pg-kit footer button');
await waitFor(() => !el('.pg-kit'), 'close kit');
// The example adds a separate project to an existing installation. Exercise
// the real store and a private, disposable project connection.
click('.pg-tabs button:last-child');
await waitFor(() => el('.sb-choice .primary'), 'bundled project');
click('.sb-choice .primary');
await waitFor(() => el('.sb-prompt') && !el('.pg-choose'), 'open island');
const samplePrompt = 'Draw a rock with steps carved into it for my game. Plain background.';
check(el('.sb-prompt > span').textContent === samplePrompt, 'exact rock prompt');
const storedProject = JSON.parse(await bridge.postMessage({ action: 'load' })).projects;
check(
  storedProject.length === 2 && storedProject[0].name === 'Sunberry Isle',
  'private example saved separately',
);
check(
  storedProject[0].galleries.map((g) => g.items.length).join(',') === '3,2,2,2',
  'all sample folders',
);
check(
  storedProject[0].galleries.every((g) => g.items.every((i) => i.include && !i.share)),
  'project only',
);
click('.sb-prompt button:last-child');
await waitFor(() => el('.sb-results .primary'), 'recorded trial');
for (const img of document.querySelectorAll('.sb-pair img')) {
  await img.decode();
  check(img.naturalWidth > 1000, 'full result file');
}
click('.sb-results .primary');
await waitFor(() => el('.pg-link .primary'), 'connect sample kit');
check(
  el('.pg-lookup input').value === samplePrompt &&
    document.querySelectorAll('.pg-lookup b').length === 3,
  'project preview',
);
click('.pg-link .primary');
await waitFor(() => el('.pg-kit [role=status]')?.innerText.startsWith('Ready.'), 'connect example');
click('.pg-link .inline');
await waitFor(
  () => el('.pg-kit [role=status]')?.innerText.startsWith('Removed'),
  'remove example connection',
);
click('.pg-kit footer button');
await waitFor(() => !el('.pg-kit'), 'close sample kit');
click('[aria-label="Reference library"]');
await waitFor(() => !el('dialog'), 'library');
click('[aria-label="Save a copy to my library"]');
await waitFor(() => el('.editor .switch:enabled'), 'editor');
click('.editor .switch');
await waitFor(() => el('.editor .switch.on'), 'switch');
click('.editor footer .primary');
await waitFor(() => el('.share-line .switch.on'), 'saved item');
let saved = JSON.parse(await bridge.postMessage({ action: 'load' }));
check(saved.items.length === 1 && saved.items[0].share === true, 'one enabled item');
click('.bottom .navbtn');
await toggleAgent(1, 'codex', true);

click('dialog .modal-header .icon');
await waitFor(() => !el('dialog'), 'close');
click('.share-line .switch');
await waitFor(() => el('.share-line .switch:not(.on)'), 'revoke');
check(!JSON.parse(await bridge.postMessage({ action: 'load' })).items[0].share, 'disabled item');
click('.bottom .navbtn');
await toggleAgent(1, 'codex', false);

click('dialog .modal-header .icon');
await waitFor(() => !el('dialog'), 'close');
window.tastecueAction('new');
await waitFor(() => el('.editor'), 'new reference');
click('.editor .modal-header .icon');
await waitFor(() => !el('dialog'), 'close blank editor');
const paste = new DataTransfer();
paste.setData('text/plain', 'Example for a native app');
document.body.dispatchEvent(
  new ClipboardEvent('paste', { clipboardData: paste, bubbles: true, cancelable: true }),
);
await waitFor(() => el('.editor textarea')?.value === 'Example for a native app', 'paste');
click('.editor footer .primary');
await waitFor(() => document.querySelectorAll('.row').length === 2, 'second item');
check(
  JSON.parse(await bridge.postMessage({ action: 'load' })).items.length === 2,
  'two references',
);
window.tastecueAction('try');
await waitFor(() => el('.testview'), 'native menu');
click('.tc-open');
await waitFor(() => el('dialog.tc-panel[open] .tc-study'), 'Codex results');
click('.tc-segment button:last-child');
await waitFor(() => el('.tc-words'), 'writing examples');
check(document.querySelectorAll('.tc-words').length === 3, 'three comparable conditions');
click('.tc-close');
await waitFor(() => !el('dialog'), 'close results');
check((await bridge.postMessage({ action: 'loadVotes' })) === '', 'isolated scores');
click('.fd-launch');
await waitFor(() => el('.fd-grid'), 'first drafts');
click('[aria-label="A fit 4 of 5"]');
await waitFor(() => el('[aria-label="A fit 4 of 5"][aria-pressed="true"]'), 'fit score');
let stored;
for (let attempt = 0; attempt < 30; attempt++) {
  const raw = await bridge.postMessage({ action: 'loadVotes' });
  if (raw) {
    stored = JSON.parse(raw);
    break;
  }
  await new Promise((r) => setTimeout(r, 50));
}
check(stored?.revision === 1, 'saved scores');
click('[aria-label="Close review"]');
await waitFor(() => !el('dialog'), 'dismiss review');
click('.fd-launch');
await waitFor(() => el('[aria-label="A fit 4 of 5"][aria-pressed="true"]'), 'restored score');
click('[aria-label="Reading room"]');
await waitFor(() => el('.fd-literary .fd-grid'), 'reading room');
click('[aria-label="A yes"]');
await waitFor(
  () =>
    el('.fd-literary [aria-label="A yes"][aria-pressed="true"]') &&
    !el('.fd-switch-study:disabled'),
  'separate votes',
);
const writingScore = JSON.parse(
  await bridge.postMessage({ action: 'loadVotes', edition: 'sonnets' }),
);
check(writingScore.revision === 1 && writingScore.dataset !== stored.dataset, 'independent study');
click('[aria-label="Original rounds"]');
await waitFor(() => el('[aria-label="A fit 4 of 5"][aria-pressed="true"]'), 'old score unchanged');
click('.fd-tab[aria-label="Moon pond"]');
await waitFor(() => el('[aria-label="Watch drag Draft A"]'), 'single water study');
check(document.querySelectorAll('.fd-grid iframe').length === 1, 'single live canvas');
click('[aria-label="Watch drag Draft A"]');
await waitFor(() => el('.fd-playback'), 'recorded water study');
await el('.fd-playback').decode();
check(el('.fd-playback').naturalWidth === 576, 'replay decoded');
// Changing the layout preserves the selected recording. Explicitly go back to live first.
click('[aria-label="Try live Draft A"]');
await waitFor(() => el('iframe[title="Water study Draft A"]'), 'return to live water');
window.sampled = [];
click('.fd-play .fd-actions button:last-child');
await waitFor(
  () => document.querySelectorAll('.fd-grid iframe[sandbox="allow-scripts"]').length === 4,
  'water studies',
);
for (let i = 0; i < 100 && window.sampled?.length < 4; i++)
  await new Promise((r) => setTimeout(r, 50));
check(
  window.sampled?.length >= 4 && window.sampled.every((s) => s.drawn),
  'Frames ' + JSON.stringify(window.sampled) + ' hidden ' + document.hidden,
);
return true;
