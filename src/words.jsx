import { useState, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronsRight,
  FolderHeart,
  Heart,
  Info,
  Pencil,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { Dialog, IconButton, Toggle } from './parts.jsx';
import {
  photos,
  wordPair,
  choosePhoto,
  includeWords,
  cleanWord,
  validWord,
  prompts,
  savedPair,
  revisePhoto,
} from './word-model.mjs';
import pics from './photos.js';
import './words.css';

function HowToPlay({ book, play, view, close, busy }) {
  return (
    <section className="wc-how">
      <div className="wc-how-cards" aria-hidden="true">
        <img src={pics.aurora} alt="" />
        <img src={pics.mist} alt="" />
        <span>sublime?</span>
      </div>
      <div className="wc-how-copy">
        <small>Word matching game</small>
        <h2>
          What does <em>sublime</em> look like to you?
        </h2>
        <p>
          Maybe it’s the northern lights. Maybe it’s mist lifting off a lake. When you use that
          word, Codex can see what you mean.
        </p>
        <ol>
          <li>Tap a photo you like or swipe toward it. Keep neither if both miss the mark.</li>
          <li>Try {prompts.length} design words or type your own. Stop whenever you like.</li>
          <li>
            Change a photo in <strong>My words</strong> anytime. Each match stays private until you
            include it in a project.
          </li>
        </ol>
        <div className="wc-how-actions">
          <button className="primary" disabled={busy} onClick={play}>
            {book.step ? 'Continue matching' : 'Start matching'}
            <ArrowRight />
          </button>
          {book.entries.length > 0 ? (
            <button type="button" className="light" onClick={view}>
              My matches ({book.entries.length})
            </button>
          ) : (
            <button type="button" className="inline" onClick={close}>
              Not now
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function ProjectWords({ book, project, open, change, busy }) {
  if (!book.enabled || !book.entries.length) return null;
  const included = book.entries.filter((e) => e.projects.includes(project.id)).length;
  const total = book.entries.length;
  return (
    <div className="wc-strip">
      <button className="wc-folder" disabled={busy} onClick={open}>
        <FolderHeart />
        My words
        <span>
          {included ? included + ' of ' + total + ' included' : total + ' saved · none included'}
        </span>
      </button>
      <div className="wc-approve">
        {included > 0 && included < total ? (
          <button
            className="inline"
            type="button"
            disabled={busy}
            onClick={() => change(includeWords(book, project.id, true))}
          >
            Include all
          </button>
        ) : (
          <span>{included ? 'Included in this project' : 'Include in this project'}</span>
        )}
        <Toggle
          label="Include my words in this project"
          disabled={busy}
          on={included > 0}
          change={(on) => change(includeWords(book, project.id, on))}
        />
      </div>
    </div>
  );
}

function Credit({ photo }) {
  const info = photos[photo];
  return (
    <div className="wc-credit">
      <b>{info.title}</b>
      <p>Wikimedia Commons Picture of the Year {info.year} · First place</p>
      <p>
        {info.author} / {info.license}
      </p>
      {info.metadata && <small>{info.metadata}</small>}
      <small>{info.source}</small>
      {info.terms && <small>{info.terms}</small>}
    </div>
  );
}

function Choice({ id, side, choose, inspect, active, disabled, word, selected }) {
  const info = photos[id];
  return (
    <div className={'wc-option' + (active ? ' wc-hover' : '')}>
      <button
        type="button"
        className={'wc-photo' + (selected ? ' wc-selected' : '')}
        aria-pressed={selected}
        disabled={disabled}
        onClick={() => choose(id)}
        aria-label={'Choose ' + side + ' for ' + word}
      >
        <img draggable="false" src={pics[id]} alt={info.title} />
        <span>
          {selected ? <Check /> : <Heart />}{' '}
          {selected ? 'Your choice' : side === 'left' ? 'Choose left' : 'Choose right'}
        </span>
      </button>
      <button
        className="wc-by"
        type="button"
        onClick={() => inspect(id)}
        aria-label={'View ' + side + ' photo and credit'}
      >
        <span>{info.author}</span>
        <Info />
      </button>
    </div>
  );
}

// The swipe points to the chosen side. A vertical scroll can never save a choice.
function Pair({ book, busy, pick, inspect, undo, done, previous, revising, jump }) {
  const { word, pictures } = revising
    ? { word: revising.word, pictures: savedPair(revising) }
    : wordPair(book.step);
  const [edit, setEdit] = useState(false),
    [draft, setDraft] = useState(word);
  const [move, setMove] = useState(0);
  const start = useRef(null),
    clickGuard = useRef(false);
  const label = edit ? cleanWord(draft) : word;
  const choose = (photo) => {
    if (!busy) pick(label, photo);
  };
  const finish = (e) => {
    const a = start.current;
    start.current = null;
    setMove(0);
    if (!a || a.id !== e.pointerId || e.type === 'pointercancel') return;
    const x = e.clientX - a.x,
      y = e.clientY - a.y;
    if (Math.abs(x) > 8 || Math.abs(y) > 8) clickGuard.current = true;
    if (Math.abs(x) > 65 && Math.abs(x) > 1.5 * Math.abs(y) && label && validWord(label))
      choose(pictures[x > 0 ? 1 : 0]);
  };
  return (
    <div className="wc-pair">
      <div className="wc-lead">
        {!revising && (
          <label className="wc-round">
            <span>
              Word {(book.step % prompts.length) + 1} of {prompts.length}
            </span>
            <select
              aria-label="Choose a design word"
              value={book.step % prompts.length}
              disabled={busy}
              onChange={(e) => jump(Number(e.target.value))}
            >
              {prompts.map(([term], i) => (
                <option key={term} value={i}>
                  {term}
                </option>
              ))}
            </select>
          </label>
        )}
        <h2 aria-live="polite">
          Which feels more{' '}
          {revising ? (
            <em>{word}</em>
          ) : edit ? (
            <input
              autoFocus
              aria-label="Your adjective"
              maxLength={40}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={(e) => e.target.select()}
            />
          ) : (
            <button
              className="wc-adjective"
              aria-label="Use another word"
              onClick={() => setEdit(true)}
            >
              {word}
              <Pencil />
            </button>
          )}
          ?
        </h2>
        <p>
          {revising
            ? 'Pick a replacement or keep your current choice. A new photo starts private.'
            : 'Choose a photo you like or swipe toward it. Tap the word to write your own.'}
        </p>
        {!validWord(label) && (
          <small role="alert">
            Type one to four words. Letters, spaces, apostrophes and hyphens work.
          </small>
        )}
      </div>
      <div
        className="wc-pictures"
        key={book.step}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          clickGuard.current = false;
          if (!e.target.closest('.wc-photo')) return;
          start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          e.target.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (start.current?.id !== e.pointerId) return;
          const delta = e.clientX - start.current.x;
          setMove(Math.abs(delta) > 32 ? Math.sign(delta) : 0);
        }}
        onClickCapture={(e) => {
          if (clickGuard.current && e.detail !== 0) {
            e.preventDefault();
            e.stopPropagation();
            clickGuard.current = false;
          }
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        {pictures.map((id, i) => (
          <Choice
            key={id}
            id={id}
            side={i ? 'right' : 'left'}
            selected={revising ? revising.photo === id : undefined}
            word={label}
            choose={choose}
            inspect={inspect}
            active={move === (i ? 1 : -1)}
            disabled={busy || !validWord(label)}
          />
        ))}
      </div>
      {revising ? (
        <div className="wc-revise-bottom">
          <button className="light" type="button" disabled={busy} onClick={() => choose(null)}>
            I don’t like either
          </button>
          <button className="primary" type="button" disabled={busy} onClick={done}>
            Keep my choice
          </button>
        </div>
      ) : (
        <>
          <div className="wc-bottom">
            <button className="inline" disabled={busy || !previous} onClick={undo}>
              <RotateCcw />
              Undo
            </button>
            <button className="light" disabled={busy} onClick={() => choose(null)}>
              I don’t like either
            </button>
            <button className="inline" disabled={busy} onClick={() => choose(null)}>
              Skip <ChevronsRight />
            </button>
          </div>
          <div className="wc-foot">
            <div>
              <b>
                {book.entries.length
                  ? book.entries.length + ' saved in My words'
                  : 'Save as many as you like'}
              </b>
              <small>
                {book.step >= prompts.length
                  ? 'New pairings · change any word you like.'
                  : 'Private until you include a choice in a project.'}
              </small>
            </div>
            <button className="primary" onClick={done} disabled={busy}>
              Done for now
              <Check />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function WordFolder({ book, save, project, busy, close, start, test }) {
  const [tutorial, setTutorial] = useState(
    (start ?? (!book.entries.length && !book.step)) && book.enabled,
  );
  const [picking, setPicking] = useState(false);
  const [revision, setRevision] = useState(null);
  const [round, setRound] = useState(null);
  const revising = revision === null ? null : book.entries[revision];
  const [zoom, setZoom] = useState('');
  const [err, setErr] = useState('');
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('');
  const lock = useRef(false);
  const change = async (next, after) => {
    if (lock.current || busy) return;
    lock.current = true;
    setErr('');
    try {
      await save(next);
      if (!picking) setHistory([]);
      after?.();
    } catch (e) {
      setErr(e.message);
    } finally {
      lock.current = false;
    }
  };
  const pick = (word, photo) => {
    try {
      if (revising) {
        if (photo === revising.photo) return finish();
        const next = revisePhoto(book, revision, photo);
        return change(next, () => {
          finish();
          setHistory([book]);
          setStatus(photo ? 'Photo changed. Your new match is private.' : 'Choice removed.');
        });
      }
      const active = round === null ? book : { ...book, step: round };
      const next = choosePhoto(active, word, photo);
      change(next, () => {
        setRound(null);
        setHistory((h) => [active, ...h].slice(0, 25));
        setStatus(
          !photo
            ? 'No image saved.'
            : next.entries.length > book.entries.length
              ? 'Saved “' + cleanWord(word) + '”.'
              : 'Already in My words.',
        );
      });
    } catch (e) {
      setErr(e.message);
    }
  };
  const undo = () =>
    history.length &&
    change(history[0], () => {
      setRound(null);
      setHistory(history.slice(1));
      setStatus('Last choice undone.');
    });
  const finish = () => {
    setRevision(null);
    setRound(null);
    setErr('');
    setTutorial(false);
    setPicking(false);
    setHistory([]);
    setStatus('');
  };
  const exit = () => {
    if (!busy) {
      if (zoom) setZoom('');
      else if (revising) finish();
      else close();
    }
  };
  const toggle = (on) =>
    change(
      {
        ...book,
        enabled: on,
        hidden: true,
        entries: book.entries.map((e) => ({ ...e, projects: [] })),
      },
      () => setStatus(on ? 'Ready to choose.' : 'Off. All word choices are private.'),
    );
  const current = project?.id;
  return (
    <Dialog title="My words" cls="wc-dialog" hideTitle onClose={exit}>
      <div className="wc-content">
        <div className="wc-header">
          <button
            className="wc-folder"
            type="button"
            data-focus
            onClick={zoom ? () => setZoom('') : picking || tutorial ? finish : undefined}
            disabled={busy || (!zoom && !picking && !tutorial)}
          >
            {zoom ? (
              <>
                <ArrowLeft />
                Back
              </>
            ) : (
              <>
                <FolderHeart />
                My words{picking && <span>{book.entries.length}</span>}
              </>
            )}
          </button>
          <div className="wc-actions">
            {!picking && !tutorial && !zoom && book.enabled && (
              <button
                type="button"
                className="inline"
                onClick={() => {
                  setTutorial(true);
                  setStatus('');
                }}
              >
                How to play
              </button>
            )}
            {picking && !zoom && (
              <button className="inline" disabled={busy} onClick={finish}>
                View folder
              </button>
            )}
            <IconButton label="Close My words" onClick={exit}>
              <X />
            </IconButton>
          </div>
        </div>
        {err && (
          <p role="alert" className="err">
            {err}
          </p>
        )}
        {zoom ? (
          <div className="wc-zoom">
            <img src={pics[zoom]} alt={photos[zoom].title} />
            <Credit photo={zoom} />
          </div>
        ) : tutorial ? (
          <HowToPlay
            {...{ book, busy }}
            view={finish}
            close={exit}
            play={() => {
              setHistory([]);
              setTutorial(false);
              setPicking(true);
            }}
          />
        ) : picking ? (
          <Pair
            key={revising ? 'revision-' + revision : (round ?? book.step)}
            book={round === null ? book : { ...book, step: round }}
            jump={(idx) => {
              setRound(idx);
              setStatus('');
              setErr('');
            }}
            {...{ busy, pick, undo, revising }}
            previous={!!history.length}
            inspect={setZoom}
            done={finish}
          />
        ) : (
          <div className="wc-list">
            <div className="wc-lead">
              <h2>
                {book.entries.length ? 'Your visual vocabulary' : 'What do your words look like?'}
              </h2>
              <p>
                {book.enabled
                  ? 'Revisit a match to change the photo. Only choices you include in a project travel with its next kit.'
                  : 'My words is off. Saved pairs stay here and are excluded from new kits.'}
              </p>
              {book.enabled && (
                <button
                  className="primary"
                  onClick={() => {
                    setHistory([]);
                    setPicking(true);
                    setStatus('');
                  }}
                  disabled={busy}
                >
                  <Sparkles />
                  {book.step ? 'Keep choosing' : 'Find my words'}
                </button>
              )}
            </div>
            {book.entries.length > 0 && (
              <div className="wc-saved">
                {book.entries.map(({ photo, word, projects }, i) => (
                  <article key={photo + '-' + word}>
                    <button
                      className="wc-thumb"
                      onClick={() => setZoom(photo)}
                      aria-label={'View ' + word + ' photo and credit'}
                    >
                      <img src={pics[photo]} alt={photos[photo].title} />
                    </button>
                    <div>
                      <b>{word}</b>
                      <small>{photos[photo].title}</small>
                      {book.enabled && (
                        <button
                          type="button"
                          className="inline wc-redo"
                          aria-label={'Change photo for ' + word}
                          disabled={busy}
                          onClick={() => {
                            setHistory([]);
                            setStatus('');
                            setErr('');
                            setRevision(i);
                            setPicking(true);
                          }}
                        >
                          <Pencil />
                          Change photo
                        </button>
                      )}
                      {current && book.enabled ? (
                        <label className="wc-check">
                          <input
                            type="checkbox"
                            aria-label={'Use ' + word + ' in this project'}
                            disabled={busy}
                            checked={projects.includes(current)}
                            onChange={(e) =>
                              change(includeWords(book, current, e.target.checked, i))
                            }
                          />
                          Include in {project.name}
                        </label>
                      ) : (
                        <small>{projects.length ? projects.length + ' projects' : 'Private'}</small>
                      )}
                    </div>
                    <IconButton
                      label={'Remove ' + word}
                      disabled={busy}
                      onClick={() =>
                        change({ ...book, entries: book.entries.filter((_, n) => n !== i) }, () => {
                          setHistory([book]);
                          setStatus('Choice removed.');
                        })
                      }
                    >
                      <X />
                    </IconButton>
                  </article>
                ))}
              </div>
            )}
            {history.length > 0 && (
              <button className="inline" disabled={busy} onClick={undo}>
                <RotateCcw />
                {status === 'Photo changed. Your new match is private.'
                  ? 'Undo change'
                  : 'Undo removal'}
              </button>
            )}
            <div className="wc-prefs">
              <div>
                <b>Enable My words</b>
                <p>
                  Turning this off keeps your picks and removes them from future kits. Refresh any
                  connected folders separately.
                </p>
              </div>
              <Toggle
                label="Enable My words"
                disabled={busy}
                on={book.enabled}
                change={(on) => toggle(on)}
              />
            </div>
            <p className="wc-rights">
              All twelve photos won first place in Wikimedia Commons Picture of the Year. Open a
              photo for its source and license.
            </p>
            <div className="wc-end">
              {book.enabled && (
                <button className="inline" disabled={busy} onClick={test}>
                  Try the “sublime” blind test
                  <ArrowRight />
                </button>
              )}
              <button className="light" onClick={close}>
                Back to projects
              </button>
            </div>
          </div>
        )}
        <div role="status" className="wc-status">
          {status}
        </div>
      </div>
    </Dialog>
  );
}
