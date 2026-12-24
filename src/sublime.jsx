import { useRef, useState, useEffect } from 'react';
import { Check, ChevronDown, Download, Eye, EyeOff, Maximize2, RotateCcw, X } from 'lucide-react';
import { IconButton, Dialog } from './parts.jsx';
import { Ribbon } from './glints.jsx';
import { download, isMac, native } from './store.js';
import study from '../evals/sublime/index.json';
import blue from '../evals/sublime/aurora.png';
import gold from '../evals/sublime/mist.png';
import base from '../evals/sublime/plain.png';
import left from '../art/words/aurora.jpg';
import right from '../art/words/mist.jpg';
import mark from '../art/mark.svg';
import { photos } from './word-model.mjs';
import './sublime.css';
const drafts = { aurora: blue, mist: gold, plain: base };
const refs = { aurora: left, mist: right };
const names = { aurora: 'Aurora', mist: 'Lake mist', plain: 'Brief alone' };
const cases = Object.keys(refs);
const tag = 'tastecue-votes-v1/' + study.id;
const letters = 'ABC';
const ids = study.sessions.map((s) => s.output.slice(0, 14));
const record = (k) => study.sessions[ids.indexOf(k)];
function blank(revision = 0) {
  const perms = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  const order = perms[Math.floor(Math.random() * 6)].map((i) => ids[i]);
  return { dataset: study.id, revision, order, choices: [null, null], open: false };
}
function read(raw) {
  if (!raw) return blank();
  const state = JSON.parse(raw);
  if (
    state.dataset !== study.id ||
    !Number.isSafeInteger(state.revision) ||
    state.revision < 1 ||
    !Array.isArray(state.order) ||
    state.order.length !== 3 ||
    !ids.every((k) => state.order.includes(k)) ||
    !Array.isArray(state.choices) ||
    state.choices.length !== 2 ||
    !state.choices.every((k) => k === null || k === 'none' || ids.includes(k)) ||
    typeof state.open !== 'boolean' ||
    (state.open && state.choices.includes(null))
  )
    throw Error('Cannot read these votes.');
  return state;
}
async function persist(state) {
  const json = JSON.stringify(state);
  if (isMac) return native('saveVotes', { edition: 'sailboats', json });
  const old = read(localStorage.getItem(tag));
  if (old.revision !== state.revision - 1) throw Error('Another tab changed this round.');
  localStorage.setItem(tag, json);
}
function Credit({ id }) {
  const p = photos[id];
  return (
    <div className="sb-credit">
      <b>{p.title}</b>
      <p>
        {p.author} · {p.license} · Wikimedia Commons Picture of the Year {p.year}
      </p>
      <small>{p.source}</small>
      {p.terms && <small>{p.terms}</small>}
    </div>
  );
}
export function Sublime({ close }) {
  const [state, setState] = useState(null),
    [warning, warn] = useState(''),
    [zoom, setZoom] = useState(''),
    [reset, setReset] = useState(false),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('');
  const writing = useRef(false);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = isMac
          ? await native('loadVotes', { edition: 'sailboats' })
          : localStorage.getItem(tag);
        if (active) setState(read(raw));
      } catch {
        if (active) {
          warn('Could not load local choices. This round will stay in memory.');
          setState(blank());
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  if (!state)
    return (
      <div className="fd-root" role="status">
        Opening the comparison…
      </div>
    );
  const { order, choices, open } = state;
  const change = async (patch) => {
    if (writing.current) return;
    const next = { ...state, ...patch, revision: state.revision + 1 };
    writing.current = true;
    setBusy(true);
    setErr('');
    setState(next);
    try {
      if (!warning) await persist(next);
    } catch {
      warn('This round could not be saved here. Download your choices after revealing.');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  const choose = (i, k) => {
    if (!open) change({ choices: choices.map((v, n) => (i !== n ? v : v === k ? null : k)) });
  };
  const letter = (k) => (k === 'none' ? 'None' : letters[order.indexOf(k)]);
  const answer = (i) =>
    choices[i] === 'none' ? 'None' : letter(choices[i]) + ' · ' + names[record(choices[i]).setup];
  const save = async () => {
    if (!open) return;
    const data = {
      ...state,
      brief: study.prompt,
      selections: cases.map((ref, i) => ({ target: photos[ref].title, answer: answer(i) })),
      setups: order.map((key, i) => ({
        letter: letters[i],
        source: names[record(key).setup],
        sha256: record(key).output,
      })),
    };
    try {
      await download(
        JSON.stringify(data, null, 2) + '\n',
        'Tastecue-sublime-scores.json',
        'application/json',
      );
    } catch (e) {
      setErr(e.message);
    }
  };
  const src = refs[zoom] || drafts[record(zoom)?.setup];
  const fullLabel = refs[zoom] ? photos[zoom].title : 'Draft ' + letter(zoom);
  return (
    <div className="fd-root sb-root">
      <header className="fd-head" data-focus tabIndex={-1}>
        <div className="fd-wrap fd-line">
          <div className="fd-sign">
            <img src={mark} alt="" />
            <b>Tastecue</b>
            <span>My words</span>
          </div>
          <div className="fd-actions">
            <span className="fd-state">
              {open ? (
                <>
                  <Eye />
                  Revealed
                </>
              ) : (
                <>
                  <EyeOff />
                  Blind review
                </>
              )}
            </span>
            {close && (
              <IconButton label="Close comparison" onClick={close}>
                <X />
              </IconButton>
            )}
          </div>
        </div>
      </header>
      <div className="fd-wrap sb-main">
        <section className="sb-caption">
          <Ribbon id="boats-glint" />
          <h1>
            Two ways to see <em>sublime</em>
          </h1>
          <p>Three new Codex sessions. Each received the same request.</p>
          <blockquote>{study.prompt}</blockquote>
        </section>
        <section className="sb-drafts" aria-label="First photographs">
          {order.map((k, i) => {
            const d = record(k);
            return (
              <article key={k}>
                <button
                  className="sb-image"
                  aria-label={'Enlarge draft ' + letters[i]}
                  onClick={() => setZoom(k)}
                >
                  <img alt={'Draft ' + letters[i]} src={drafts[d.setup]} />
                  <span className="sb-letter">{letters[i]}</span>
                  <span className="sb-max">
                    <Maximize2 />
                  </span>
                </button>
                {open && (
                  <div className="sb-reveal">
                    {refs[d.setup] && <img alt="" src={refs[d.setup]} />}
                    <div>
                      <b>{names[d.setup]}</b>
                      <small>
                        {d.viewedBeforeGeneration
                          ? 'Found and opened before generation'
                          : 'No project gallery'}
                      </small>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
        <div className="sb-question">
          <h2>{open ? 'Your choices' : 'Which draft would you use for each reference?'}</h2>
          <p>
            {open
              ? 'You picked before seeing the setups. This review stays separate from My words.'
              : 'Choose the closest one you’d use as is. You can choose the same one twice or pass on all three.'}
          </p>
        </div>
        <section className="sb-targets" aria-label="Two meanings of sublime">
          {cases.map((c, i) => (
            <article key={c}>
              <button
                aria-label={'View ' + names[c] + ' and credit'}
                className="sb-source"
                onClick={() => setZoom(c)}
              >
                <img src={refs[c]} alt={photos[c].title} />
                <Maximize2 />
              </button>
              <div className="sb-selector">
                <h3>{names[c]}</h3>
                {open ? (
                  <div className="sb-result">
                    <Check />
                    {answer(i)}
                  </div>
                ) : (
                  <div className="sb-radios" role="group" aria-label={names[c]}>
                    {[...order, 'none'].map((k) => (
                      <button
                        className="light"
                        key={k}
                        aria-pressed={choices[i] === k}
                        aria-label={names[c] + ' ' + letter(k)}
                        disabled={busy}
                        onClick={() => choose(i, k)}
                      >
                        {letter(k)}
                      </button>
                    ))}
                  </div>
                )}
                <small>{photos[c].author}</small>
              </div>
            </article>
          ))}
        </section>
        {(warning || err) && (
          <p className="fd-warn" role="alert">
            {warning || err}
          </p>
        )}
        <div className="sb-bar">
          <p role="status">
            {open
              ? 'Scores stay here.'
              : choices.filter(Boolean).length + ' of 2 chosen · Revealing locks both choices.'}
          </p>
          {open ? (
            <div className="fd-actions">
              <button className="inline" disabled={busy} onClick={() => setReset(true)}>
                <RotateCcw />
                New reviewer
              </button>
              <button className="primary" onClick={save}>
                <Download />
                Download scores
              </button>
            </div>
          ) : (
            <button
              className="primary"
              disabled={busy || choices.includes(null)}
              onClick={() => change({ open: true })}
            >
              <Eye />
              Reveal setups
            </button>
          )}
        </div>
        {open && (
          <section className="sb-story">
            <h2>What Codex saw</h2>
            <p>
              One empty project and two exported projects. Each export paired “sublime” with one
              photo. Both sessions found the right picture through the project rule and opened it
              before asking ImageGen for a photograph. Each sent a written prompt with no image
              attached. Every picture here is the first result.
            </p>
            <p>
              Compare the height of the horizon, the light on the sail and what happens around the
              boat. With one attempt per setup, chance can also change the result.
            </p>
            <p>
              {study.client} · {study.model} · {study.effort}
            </p>
            {order.map((k) => (
              <details key={k}>
                <summary>
                  {letter(k)} · {names[record(k).setup]} · ImageGen prompt
                </summary>
                <p>{record(k).toolPrompt}</p>
              </details>
            ))}
          </section>
        )}
        <details className="sb-credits">
          <summary>
            Photographs and credits <ChevronDown />
          </summary>
          {cases.map((c) => (
            <Credit id={c} key={c} />
          ))}
        </details>
      </div>
      {zoom && (
        <Dialog title={fullLabel} cls="sb-zoom" onClose={() => setZoom('')}>
          <img src={src} alt={fullLabel} />
          {refs[zoom] && <Credit id={zoom} />}
        </Dialog>
      )}
      {reset && (
        <Dialog title="New reviewer?" onClose={() => setReset(false)}>
          <div className="inner sb-reset">
            <p>
              This replaces both choices and shuffles the three photographs. Download your scores
              first if you’d like to keep them.
            </p>
            <div className="fd-actions">
              <button className="light" onClick={() => setReset(false)}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() => {
                  change(blank());
                  setReset(false);
                }}
              >
                Start again
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
