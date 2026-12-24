import { useEffect, useRef, useState, createContext, useContext } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronRight,
  CircleHelp,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  FileUp,
  GalleryHorizontalEnd,
  Maximize2,
  MessageSquare,
  MousePointer2,
  Plus,
  Quote,
  RotateCcw,
  X,
} from 'lucide-react';
import defaultPilot from 'tastecue:pilot';
const Edition = createContext(defaultPilot);
import firstMethod from '../evals/first/guided.md';
import readingMethod from '../evals/versions/0.4/skill.md';
import {
  labels,
  details,
  conditionsFor,
  rated,
  countRated,
  complete,
  startReview,
  rate,
  reveal,
  scorecard,
  exportReview,
  validateReview,
} from './judge.mjs';
import { loadReview, saveReview } from './votes.js';
import { download } from './store.js';
import { Dialog, IconButton } from './parts.jsx';
import { Method } from './method.jsx';
import { Ribbon } from './glints.jsx';
import mark from '../art/mark.svg';
import './first.css';

const one = 'One fresh Codex session per draft. No follow-up prompts or replacements.';
const letters = 'ABCD';
const signed = (n) => (n > 0 ? '+' : '') + n.toFixed(2);
const blankNote = 'What worked? What would you change?';
const draftFor = (b, id) => b.drafts.find((x) => x.id === id);

function Water({ draft, label }) {
  const box = useRef();
  const [recorded, setRecorded] = useState(false);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const measure = () => setScale(box.current.clientWidth / 780);
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(box.current);
    return () => obs.disconnect();
  }, []);
  return (
    <>
      <div ref={box} className="fd-water">
        {recorded ? (
          <img className="fd-playback" alt={'Recorded drag on ' + label} src={draft.replay} />
        ) : (
          <iframe
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            title={'Water study ' + label}
            width="780"
            height="520"
            style={{ transform: 'scale(' + scale + ')' }}
            srcDoc={draft.html}
          />
        )}
      </div>
      <div className="fd-replay-row">
        <span>{recorded ? 'Recorded drag · 3.6 s' : 'Live canvas'}</span>
        <button
          type="button"
          className="inline"
          aria-label={(recorded ? 'Try live ' : 'Watch drag ') + label}
          onClick={() => setRecorded((v) => !v)}
        >
          {recorded ? 'Try live' : 'Watch a drag'}
        </button>
      </div>
    </>
  );
}

function Media({ item, label, large = false, zoom }) {
  const pilot = useContext(Edition);
  const refText = (x) => (pilot.pair ? x.text : x.text?.replaceAll('\\n', '\n'));
  if (item.html) return <Water draft={item} label={label} />;
  if (item.image) {
    const img = <img alt={label} src={item.image} draggable="false" />;
    return large ? (
      img
    ) : (
      <button className="fd-image" aria-label={'Enlarge ' + label} onClick={zoom}>
        {img}
        <Maximize2 />
      </button>
    );
  }
  return (
    <div className={'fd-passage' + (item.text?.includes('\n') ? ' fd-poem' : '')}>
      {item.byline && <small>{item.byline.title}</small>}
      {item.setup && pilot.writing && item.text?.includes('\n')
        ? item.text.split('\n').map((line, i) => (
            <span className="fd-verse" key={i}>
              {line}
            </span>
          ))
        : item.setup
          ? item.text
          : refText(item)}
    </div>
  );
}

function Score({ letter, vote, answer, locked, motion = false }) {
  return (
    <div className="fd-vote">
      <div role="group" className="fd-stars" aria-label={'Gallery fit for ' + letter}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            aria-label={letter + ' fit ' + n + ' of 5'}
            aria-pressed={vote.fit === n}
            disabled={locked}
            title={['Unrelated', 'A little', 'Partway', 'Close', 'Belongs here'][n - 1]}
            onClick={() => answer({ fit: vote.fit === n ? null : n })}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="fd-use" role="group" aria-label={'Use ' + letter + ' as is?'}>
        <span>Use as is?</span>
        {[true, false].map((ok) => (
          <button
            key={String(ok)}
            disabled={locked}
            aria-label={letter + (ok ? ' yes' : ' no')}
            aria-pressed={vote.ready === ok}
            onClick={() => answer({ ready: ok })}
          >
            {ok ? 'Yes' : 'No'}
          </button>
        ))}
      </div>
      {motion && (!locked || vote.unavailable) && (
        <button
          type="button"
          className="fd-missing"
          aria-label={letter + ' did not run'}
          disabled={locked}
          aria-pressed={Boolean(vote.unavailable)}
          onClick={() => answer({ unavailable: !vote.unavailable })}
        >
          {vote.unavailable ? 'Didn’t run · excluded' : 'Didn’t run'}
        </button>
      )}
    </div>
  );
}

function Evidence({ draft, board }) {
  const { evidence: e, setup } = draft;
  return (
    <details className="fd-evidence">
      <summary>Session details</summary>
      <p>{details[setup]}</p>
      <p>
        {e.skill ? 'Opened the skill. ' : 'No skill read recorded. '}
        {e.lookups.length
          ? e.lookups.length +
            ' lookup' +
            (e.lookups.length > 1 ? 's' : '') +
            '. ' +
            (e.rightOnly
              ? 'Only matching examples returned.'
              : 'The lookup missed an example or returned an extra one.')
          : 'No lookup recorded.'}
      </p>
      {(board.type !== 'copy' || board.refs.some((x) => x.image)) && (
        <p>
          {(e.beforeGeneration || e.opened).length} of {board.refs.filter((x) => x.image).length}{' '}
          reference images opened{board.type === 'photo' ? ' before generation' : ''}.{' '}
          {e.generations === 1
            ? 'One image captured.'
            : e.generations > 1
              ? 'More than one image generated. Showing only the first.'
              : ''}
        </p>
      )}
      {e.directRead && <p>The session also requested a library file directly.</p>}
      {e.otherPrinted && (
        <p>
          While inspecting files the session also printed an unrelated enabled note. It was outside
          the matches.
        </p>
      )}
      <small>{e.available} skills listed in this session.</small>
    </details>
  );
}

function Inspect({ board, round, at, setAt, answer, close }) {
  const isRef = at.refs;
  const items = isRef ? board.refs : round.order.map((id) => draftFor(board, id));
  const item = items[at.i],
    letter = letters[at.i],
    label = isRef ? 'Reference ' + (at.i + 1) : 'Draft ' + letter;
  const step = (dir) => setAt({ ...at, i: (at.i + dir + items.length) % items.length });
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        step(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  return (
    <Dialog title={label} onClose={close} cls="fd-enlarge" hideTitle>
      <div className="fd-inspect">
        <div className="fd-line">
          <h2>
            {label}
            {isRef && items.length > 3 ? ' of ' + items.length : ''}
            {!isRef && round.open ? ' · ' + labels[item.setup] : ''}
          </h2>
          <div className="fd-actions">
            <IconButton label="Previous" onClick={() => step(-1)}>
              <ArrowLeft />
            </IconButton>
            <IconButton label="Next" onClick={() => step(1)}>
              <ArrowRight />
            </IconButton>
            <IconButton label="Close preview" onClick={close}>
              <X />
            </IconButton>
          </div>
        </div>
        <div className="fd-inspect-body">
          <div key={item.id || at.i} className={'fd-feature ' + (item.html ? 'has-pond' : '')}>
            <Media item={item} label={label} large />
          </div>
          {!isRef && (
            <div className="fd-compare">
              <h3>{board.name}</h3>
              <small>Reference gallery</small>
              <div className="fd-compare-refs">
                {board.refs.map((x, i) => (
                  <Media
                    item={x}
                    key={i}
                    label={'Reference ' + (i + 1)}
                    zoom={() => setAt({ refs: true, i, from: at.i })}
                  />
                ))}
              </div>
              <small>Optional fit · 1 = unrelated · 5 = belongs here</small>
              <Score
                letter={letter}
                motion={!!item.html}
                vote={round.votes[item.id]}
                locked={round.open}
                answer={(v) => answer(item.id, v)}
              />
            </div>
          )}
        </div>
        {isRef && at.from !== undefined && (
          <button className="light" onClick={() => setAt({ refs: false, i: at.from })}>
            <ArrowLeft />
            Back to draft {letters[at.from]}
          </button>
        )}
        {item.html && (
          <p className="fd-instruction">
            Try a curve on the live surface. “Watch a drag” shows the original responding to a
            recorded gesture.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function Card({ board, round, id, index, answer, zoom, paused }) {
  const item = draftFor(board, id),
    v = round.votes[id],
    letter = letters[index];
  const [note, setNote] = useState(!!v.note);
  const label = 'Draft ' + letter;
  return (
    <article className={'fd-card' + (rated(v) ? ' is-rated' : '')} aria-label={label}>
      <div className="fd-card-label">
        <button type="button" className="fd-letter" onClick={zoom} aria-label={'Inspect ' + label}>
          <b>{letter}</b>
          {round.open ? (
            <span>{labels[item.setup]}</span>
          ) : (
            <span>
              {board.type === 'motion' ? 'Try it' : 'Inspect'} <Maximize2 />
            </span>
          )}
        </button>
        {(!round.open || v.note) && (
          <IconButton
            label={'Note on ' + letter}
            aria-pressed={note}
            onClick={() => setNote(!note)}
          >
            <MessageSquare />
          </IconButton>
        )}
      </div>
      {paused && item.html ? (
        <div className="fd-water" />
      ) : (
        <Media label={label} item={item} zoom={zoom} />
      )}
      <Score
        motion={!!item.html}
        letter={letter}
        vote={v}
        answer={(change) => answer(id, change)}
        locked={round.open}
      />
      {note && (
        <textarea
          aria-label={'Comment on ' + letter}
          value={v.note}
          readOnly={round.open}
          placeholder={blankNote}
          maxLength={600}
          onChange={(e) => answer(id, { note: e.target.value })}
        />
      )}
      {round.open && <Evidence draft={item} board={board} />}
    </article>
  );
}

function PhotoRequests({ board, round }) {
  const [index, setIndex] = useState(0);
  const list = round.order.map((id) => draftFor(board, id));
  if (!list.every((d) => d.toolPrompt)) return null;
  return (
    <details className="fd-requests">
      <summary>Read the ImageGen prompts</summary>
      <p>
        These are the revised prompts reported by the image tool. Codex opened the matching
        references before generation in the three gallery sessions. No image attachments were listed
        in these tool results.
      </p>
      <label>
        Draft{' '}
        <select
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
          aria-label="ImageGen prompt for draft"
        >
          {list.map((d, i) => (
            <option key={d.id} value={i}>
              {letters[i]} · {labels[d.setup]}
            </option>
          ))}
        </select>
      </label>
      <pre>{list[index].toolPrompt}</pre>
    </details>
  );
}
function Explanation({ board, round }) {
  const pilot = useContext(Edition),
    { boards, pair } = pilot;
  const enabled = boards.flatMap((b) => b.drafts).filter((d) => d.setup !== 'plain');
  const count = (f) => enabled.filter((d) => f(d.evidence)).length;
  return (
    <section className="fd-protocol">
      <h2>What the sessions saw</h2>
      {pair ? (
        <p>
          The project rule pointed to your local skill. The target examples were selected by
          matching the literal brief to the exported task phrases. The gallery session could search
          all the examples in this kit.
        </p>
      ) : pilot.writing ? (
        <p>
          The same brief ran four times with the author’s name withheld from the agent. Each
          assisted session could find three excerpts. Two had different instructions for adapting
          the examples. No example had a note.
        </p>
      ) : (
        <p>
          The project rule pointed to a local skill. All three gallery setups used the same examples
          and task phrases. The creator notes below were written for this pilot. They appeared only
          in the fourth setup.
        </p>
      )}
      {!pair && !pilot.writing && board.type === 'copy' && (
        <p>
          The test fixture used literal backslash-n separators in the example captions. Here they
          appear as line breaks. The drafts are unchanged.
        </p>
      )}
      <div className="fd-note-list">
        {board.refs.map((x, i) => (
          <div key={i}>
            {x.image ? <img src={x.image} alt={'Reference ' + (i + 1)} /> : <Quote />}
            <div>
              <p>{x.byline ? x.byline.title : x.note || 'No note was attached.'}</p>
              {x.byline && (
                <small>
                  {board.writer} · {x.byline.publication}
                  <br />
                  {x.byline.url}
                </small>
              )}
              {x.credit && (
                <small>
                  {x.credit.title} · D&amp;AD on Pinterest
                  <br />
                  {x.credit.pin}
                </small>
              )}
            </div>
          </div>
        ))}
      </div>
      {!pair && board.type === 'photo' && <PhotoRequests board={board} round={round} />}
      <details>
        <summary>How the automatic lookup performed</summary>
        {pair ? (
          <p>
            {board.drafts.find((d) => d.setup === 'kit')?.evidence.rightOnly
              ? 'The enabled session returned the expected examples.'
              : 'The enabled session did not return the exact expected set.'}
          </p>
        ) : (
          <p>
            Across these {boards.length} galleries, {count((e) => e.rightOnly)} of {enabled.length}{' '}
            enabled sessions returned exactly the target set. In {count((e) => e.otherPrinted)}, a
            separate file inspection also surfaced an unrelated enabled note. The disabled example
            was left out of the project.
          </p>
        )}
        <p>
          A match is evidence that the session found the material. Your ratings measure whether the
          work feels right.
        </p>
        <p>
          <b>Task phrases </b>
          {board.scopes}
        </p>
        <pre>{pilot.rule}</pre>
      </details>
      {!pair && (
        <details>
          <summary>Read the earlier skill used in this test</summary>
          <Method source={pilot.previousSkill || firstMethod} />
        </details>
      )}
      {(pair || pilot.writing) && (
        <details>
          <summary>
            {pilot.writing
              ? 'Read the adaptation skill used in this test'
              : 'Read the current skill'}
          </summary>
          <Method source={pilot.writing ? readingMethod : undefined} />
        </details>
      )}
    </section>
  );
}

function How() {
  const pilot = useContext(Edition),
    { pair } = pilot;
  return (
    <div className="inner fd-info">
      <p>
        <b>Would this have saved you another round?</b> Treat the gallery as the target. Compare
        each first draft with the examples and the brief. A draft can feel close and still need a
        change.
      </p>
      <ol>
        <li>
          <b>Choose Yes or No.</b> Would you use this as delivered? That’s enough to finish a round.
          Ties are fine.
          {pilot.boards.some((b) => b.type === 'motion') &&
            ' In an interactive round, choose “Didn’t run” if the draft won’t play. It’s excluded from the scores.'}
        </li>
        <li>
          <b>Optionally rate the fit.</b> Use 1 for unrelated, 3 for partly there or 5 for work that
          belongs. Tap a number again to clear it.
        </li>
        <li>
          <b>Reveal when ready.</b> Setups are shuffled separately for each gallery. You can rate
          all galleries before opening any labels. Revealing a round locks its votes.
        </li>
      </ol>
      <h3>What stayed the same</h3>
      {pair ? (
        <>
          <p>
            {one} Both sessions received the same user brief. One ran in an empty project and one in
            a copy of the project kit.
          </p>
          <p>
            The references come from the lookup on the original brief. They may differ from what
            Codex asked for. The output is the first image or first final answer.
          </p>
        </>
      ) : pilot.writing ? (
        <>
          <p>
            {one}{' '}
            {pilot.sonnets
              ? 'Both rounds use the same three excerpts from Shakespeare. The first asks for short prose, the second for a poem. Neither prompt names him.'
              : 'The first two rounds use the same request. The other two ask for a poem and a column on the same subject. The briefs name neither writer.'}{' '}
            Each reference is an excerpt from a published work.
          </p>
          <p>
            Compare voice, syntax, imagery and where a thought turns. A reference can inspire a new
            piece without supplying its subject. The setups are the brief alone, a gallery, the
            earlier five questions and the new worked example.
          </p>
        </>
      ) : (
        <>
          <p>
            {one} Every setup received the brief you see. All four photography setups used the same
            product prompt across every photo gallery. The agent received no reminder in the user
            prompt.
          </p>
          <p>
            The comparison covers a brief alone, a gallery, a gallery with a five-question method
            and the same method with example notes. The last three had a standing project rule. No
            notes came from a human judge.
          </p>
          <p>
            Photos are the first ImageGen outputs, shown at review size. Captions are the first
            replies. Code comes from the first turn, which could include its own checks and edits.
          </p>
        </>
      )}
      <p>
        {pilot.client} · {pilot.model} · {pilot.effort}. Other available skills can vary. One
        attempt per setup and gallery gives a small pilot. Different samples may change the result.
      </p>
      <p>
        Scores stay on this device. Download a copy to keep them. This offline file hides labels in
        the interface. Anyone inspecting the source can read them.
      </p>
    </div>
  );
}

function Similarity({ review }) {
  const pilot = useContext(Edition),
    { boards, pair } = pilot,
    conditions = conditionsFor(pilot);
  const photos = boards.filter(
    (b) =>
      b.type === 'photo' &&
      review.rounds[b.id].open &&
      b.drafts.every((d) => Number.isFinite(d.distance)),
  );
  if (!photos.length || pair) return null;
  const distance = (b, s) => b.drafts.find((d) => d.setup === s).distance;
  return (
    <details className="fd-measure">
      <summary>
        Optional image similarity check · {photos.length}{' '}
        {photos.length === 1 ? 'photo gallery' : 'photo galleries'}
      </summary>
      <p>
        These values do not affect your scores. Apple Vision compared each first photo to every
        image in that gallery. A lower average distance means more visual similarity under this
        measure.
      </p>
      <div className="fd-table-window">
        <table>
          <thead>
            <tr>
              <th>Gallery</th>
              {conditions.map((s) => (
                <th key={s}>{labels[s]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {photos.map((b) => (
              <tr key={b.id}>
                <th>{b.name}</th>
                {conditions.map((s) => (
                  <td key={s}>{distance(b, s).toFixed(3)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <th>Closer than brief</th>
              <td>—</td>
              {conditions.slice(1).map((s) => (
                <td key={s}>
                  {photos.filter((b) => distance(b, s) < distance(b, 'plain')).length} of{' '}
                  {photos.length}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        All the brief-only photos were nearest to the same board. Shared subjects, colors and
        backgrounds can outweigh a subtle stylistic choice. The check uses the display JPEGs, Vision
        feature prints revision 2 and scale-to-fit. Each gallery has one sample per setup.
      </p>
    </details>
  );
}
function Results({ review, openMany, select, back, save }) {
  const pilot = useContext(Edition),
    { boards } = pilot,
    conditions = conditionsFor(pilot);
  const { rows, totals } = scorecard(pilot, review);
  const done = boards.filter((b) => complete(review.rounds[b.id]) && !review.rounds[b.id].open);
  const next = boards.find((b) => !complete(review.rounds[b.id]));
  return (
    <section className="fd-results">
      <div className="fd-line">
        <button className="light mini" onClick={back}>
          <ArrowLeft />
          Back to drafts
        </button>
        <button className="light mini" onClick={save}>
          <Download />
          Download scores
        </button>
      </div>
      <div className="fd-result-head">
        <Ribbon id="score-flare" />
        <div>
          <h1>Your scorecard</h1>
          <p>
            {rows.length} of {boards.length} galleries revealed. Only your revealed scores enter the
            comparison.
          </p>
        </div>
      </div>
      {done.length > 0 && (
        <div className="fd-callout">
          <div>
            <b>
              {done.length} {done.length === 1 ? 'gallery is' : 'galleries are'} ready to reveal.
            </b>
            <p>Showing the setups locks those votes.</p>
          </div>
          <button className="primary" onClick={() => openMany(done.map((b) => b.id))}>
            <Eye />
            Reveal completed
          </button>
        </div>
      )}
      {!rows.length && !done.length && (
        <div className="fd-callout">
          <p>Rate all the drafts in a gallery to compare the setups.</p>
        </div>
      )}
      {!!rows.length && (
        <>
          <h2>Would you use it on the first try?</h2>
          <div className="fd-table-window">
            <table aria-label="First draft acceptance">
              <thead>
                <tr>
                  <th>Setup</th>
                  <th>Use as is</th>
                  <th>Only this setup</th>
                  <th>Only the brief</th>
                  <th>Both Yes</th>
                  <th>Both No</th>
                </tr>
              </thead>
              <tbody>
                {totals.map((t) => (
                  <tr key={t.setup}>
                    <th scope="row">{t.name}</th>
                    <td>
                      <b>{t.n ? t.ready + ' of ' + t.n : '—'}</b>
                      {t.unavailable > 0 && <small> · {t.unavailable} excluded</small>}
                    </td>
                    {['onlySetup', 'onlyBrief', 'bothYes', 'bothNo'].map((k) => (
                      <td key={k}>{t.paired?.n ? t.paired[k] : '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            “Only this setup” counts galleries where you said Yes to this draft and No to the brief
            alone. “Only the brief” is the reverse. “Use as is” counts each playable draft. A
            comparison needs both drafts to work.
          </p>
          {totals.some((t) => t.fitN > 0) && (
            <>
              <h2>How closely did it fit?</h2>
              <div className="fd-table-window">
                <table aria-label="Optional gallery fit">
                  <thead>
                    <tr>
                      <th>Setup</th>
                      <th>Mean fit</th>
                      <th>vs. brief</th>
                      <th>Closer / tied / further</th>
                    </tr>
                  </thead>
                  <tbody>
                    {totals.map((t) => (
                      <tr key={t.setup}>
                        <th>{t.name}</th>
                        <td>
                          {t.average == null ? (
                            '—'
                          ) : (
                            <>
                              <b>{t.average.toFixed(2)}</b> / 5 <small>({t.fitN})</small>
                            </>
                          )}
                        </td>
                        <td>{t.setup === 'plain' || !t.pairs ? '—' : signed(t.difference)}</td>

                        <td>
                          {t.setup === 'plain' || !t.pairs
                            ? '—'
                            : [t.closer, t.same, t.further].join(' / ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Averages use only the fit scores you gave. Differences compare drafts you scored in
                the same gallery with the brief alone.
              </p>
            </>
          )}
          <h2>By gallery</h2>
          <div className="fd-table-window">
            <table>
              <thead>
                <tr>
                  <th>Gallery</th>
                  {conditions.map((s) => (
                    <th key={s}>{labels[s]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th>
                      <button className="inline" onClick={() => select(row.id)}>
                        {row.gallery}
                        <ChevronRight />
                      </button>
                    </th>
                    {conditions.map((s) => (
                      <td key={s}>
                        {row.results[s].fit != null && <b>{row.results[s].fit}/5 · </b>}
                        {row.results[s].unavailable
                          ? 'Didn’t run'
                          : row.results[s].ready
                            ? 'Yes'
                            : 'No'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            One first draft per setup in each gallery.
            {boards.some((b) => b.type === 'motion') &&
              ' “Didn’t run” tracks playback failures separately.'}
          </p>
          <Similarity review={review} />
        </>
      )}
      <div className="fd-links">
        {boards.map((b) => (
          <button type="button" key={b.id} className="light" onClick={() => select(b.id)}>
            {b.name}{' '}
            <small>
              {review.rounds[b.id].open
                ? 'Revealed'
                : countRated(review.rounds[b.id]) + ' / ' + b.drafts.length}
            </small>
          </button>
        ))}
      </div>
      {next && (
        <button type="button" className="primary" onClick={() => select(next.id)}>
          Continue with {next.name}
          <ArrowRight />
        </button>
      )}
    </section>
  );
}

export function FirstDrafts({ study = defaultPilot, ...props }) {
  return (
    <Edition.Provider value={study}>
      <Review key={study.id} {...props} />
    </Edition.Provider>
  );
}
function Review({ close, copyGallery, diagnostics, switchStudy, sailboats }) {
  const pilot = useContext(Edition);
  const { boards, pair } = pilot;
  const kind = {
    photo: pair ? 'Image' : 'Product photography',
    copy: 'Writing',
    motion: 'Interaction',
  };
  const switchLabel = pilot.writing ? 'Original rounds' : 'Reading room';
  const votesFile = pilot.sonnets
    ? 'Tastecue-sonnets-scores.json'
    : pilot.writing
      ? 'Tastecue-writing-scores.json'
      : 'Tastecue-scores.json';
  const [review, setReview] = useState(null),
    last = useRef(null),
    pending = useRef(Promise.resolve()),
    skip = useRef(false);
  const [warning, setWarning] = useState(''),
    [error, setError] = useState(''),
    [popup, setPopup] = useState(''),
    [file, setFile] = useState(null);
  const [at, setAt] = useState(null),
    [results, setResults] = useState(false),
    [saving, setSaving] = useState(false);
  const scroller = useRef(),
    picker = useRef();
  const [edition, setEdition] = useState(0);
  const [solo, setSolo] = useState(true);
  const [pond, setPond] = useState(0);
  const [restart, setRestart] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      let initial;
      try {
        initial = await loadReview(pilot);
      } catch {
        skip.current = true;
        initial = startReview(pilot);
        if (!cancelled)
          setWarning('Could not restore local scores. Save a download before closing this review.');
      }
      if (!cancelled) {
        last.current = initial;
        setReview(initial);
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);
  const commit = (v) => {
    const next = { ...v, revision: last.current.revision + 1 };
    last.current = next;
    setReview(next);
    if (skip.current) return;
    setSaving(true);
    pending.current = pending.current
      .then(() => (skip.current ? null : saveReview(pilot, next)))
      .catch((e) => {
        skip.current = true;
        setWarning(String(e.message || e) + ' Download a copy before closing.');
      })
      .finally(() => {
        if (last.current === next) setSaving(false);
      });
  };
  const top = () => {
    if (scroller.current) scroller.current.scrollTop = 0;
  };
  const save = async () => {
    try {
      setError('');
      if (await download(exportReview(pilot, last.current), votesFile, 'application/json'))
        setPopup('');
    } catch (e) {
      setError(String(e.message || e));
    }
  };
  const readFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setError('');
    try {
      if (f.size > 200000) throw Error('Choose a Tastecue scores file under 200 KB.');
      const v = validateReview(pilot, JSON.parse(await f.text()));
      setFile(v);
      setPopup('restore');
    } catch {
      setError(
        'Choose a scores file for this edition and these galleries. Your review is unchanged.',
      );
    }
  };
  function select(id) {
    setPond(0);
    commit({ ...last.current, active: id });
    setResults(false);
    top();
  }
  const showScores = () => {
    setResults(true);
    top();
  };
  if (!review)
    return (
      <div className="loading">
        <img alt="Opening the review" src={mark} />
      </div>
    );
  const board = boards.find((b) => b.id === review.active);
  const round = review.rounds[board.id],
    n = countRated(round);
  const answer = (id, v) => commit(rate(last.current, board.id, id, v));
  const done = boards.filter((b) => complete(review.rounds[b.id])).length;
  const openCount = boards.filter((b) => review.rounds[b.id].open).length;
  const next = [
    ...boards.slice(boards.indexOf(board) + 1),
    ...boards.slice(0, boards.indexOf(board)),
  ].find((b) => !complete(review.rounds[b.id]));
  const closePopup = () => {
    setPopup('');
    setError('');
  };
  const makeReview = (raw) => {
    commit(raw);
    setEdition((v) => v + 1);
    setFile(null);
    setResults(false);
    closePopup();
    top();
  };
  const openMany = (ids) => commit(reveal(last.current, ids));
  return (
    <div
      className={
        'fd-root' +
        (pair ? ' fd-pair' : '') +
        (pilot.writing ? ' fd-literary' : '') +
        (board.id === 'poem' ? ' fd-long' : '')
      }
      ref={scroller}
    >
      <header className="fd-head" tabIndex={-1} data-focus>
        <div className="fd-wrap fd-line">
          <div className="fd-sign">
            <img alt="" src={mark} />
            <b>Tastecue</b>
            <span>{pilot.writing ? 'Reading room' : 'First drafts'}</span>
          </div>
          <div className="fd-actions">
            {switchStudy && (
              <button
                disabled={saving}
                className="fd-learn fd-switch-study"
                aria-label={switchLabel}
                title={switchLabel}
                onClick={switchStudy}
              >
                {pilot.writing ? <GalleryHorizontalEnd /> : <BookOpen />}
                <span>{switchLabel}</span>
              </button>
            )}
            <button
              className="fd-learn"
              aria-label="How to judge"
              title="How to judge"
              onClick={() => setPopup('help')}
            >
              <CircleHelp />
              <span>How to judge</span>
            </button>
            <button className="light mini fd-scores" aria-label="Scorecard" onClick={showScores}>
              <ChartNoAxesColumn />
              <span>Scorecard</span>
              <b>
                {done}/{boards.length}
              </b>
            </button>
            <IconButton label="Review options" onClick={() => setPopup('options')}>
              <Ellipsis />
            </IconButton>
            {close && (
              <IconButton label="Close review" onClick={close}>
                <X />
              </IconButton>
            )}
          </div>
        </div>
      </header>
      <div className="fd-wrap fd-content">
        {warning && (
          <p role="alert" className="fd-warn">
            {warning}{' '}
            <button className="inline" onClick={save}>
              Download scores
            </button>
          </p>
        )}
        {error && !popup && (
          <p role="alert" className="fd-warn">
            {error}
          </p>
        )}
        {results ? (
          <Results
            {...{ review, openMany, select, save }}
            back={() => {
              setResults(false);
              top();
            }}
          />
        ) : (
          <>
            {boards.length > 1 && (
              <nav
                aria-label={pair ? 'Briefs' : 'Taste profiles'}
                className="fd-tabs"
                style={{ '--tabs': boards.length }}
              >
                {boards.map((b) => (
                  <button
                    type="button"
                    className="fd-tab"
                    key={b.id}
                    aria-label={b.name}
                    onClick={() => select(b.id)}
                    aria-current={b.id === board.id ? 'page' : undefined}
                  >
                    {b.refs[0].image ? (
                      <img alt="" src={b.refs[0].image} />
                    ) : (
                      <i>
                        <Quote />
                      </i>
                    )}
                    <span>{b.name}</span>
                    {review.rounds[b.id].open ? (
                      <Eye />
                    ) : complete(review.rounds[b.id]) ? (
                      <Check />
                    ) : null}
                  </button>
                ))}
              </nav>
            )}
            <div
              className={
                'fd-stage fd-' +
                board.type +
                (board.portrait ? ' fd-portrait' : '') +
                (pair &&
                board.portrait &&
                board.refs.length >= 4 &&
                board.refs.length <= 8 &&
                board.refs.every((item) => item.image)
                  ? ' fd-strip'
                  : '')
              }
              key={board.id + '-' + edition}
            >
              <section
                className={'fd-target' + (board.refs.length > 3 ? ' fd-whole' : '')}
                aria-label="Gallery and brief"
              >
                <Ribbon id="fd-glint" />
                <div className="fd-brief">
                  <span className="fd-kind">
                    <GalleryHorizontalEnd /> {kind[board.type]} · {board.refs.length}{' '}
                    {board.refs.length === 1 ? 'reference' : 'references'}
                    {pair && board.total > board.refs.length
                      ? ' matched out of ' + board.total
                      : ''}
                  </span>
                  <h1>{board.name}</h1>
                  {!pair && !pilot.writing && board.type === 'copy' && (
                    <small className="fd-byline">
                      Original pilot · fictional sample captions
                      {switchStudy && (
                        <>
                          {' '}
                          ·{' '}
                          <button className="inline" disabled={saving} onClick={switchStudy}>
                            Try Shakespeare
                          </button>
                        </>
                      )}
                    </small>
                  )}
                  {pilot.writing && <small className="fd-byline">{board.attribution}</small>}
                  <p>
                    <q>{board.brief}</q>
                  </p>
                </div>
                <div
                  className={'fd-samples' + (board.refs.length === 2 ? ' two' : '')}
                  style={{ '--refs': board.refs.length }}
                  role={board.refs.length > 3 ? 'region' : undefined}
                  aria-label={board.refs.length > 3 ? 'All matching references' : undefined}
                  tabIndex={board.refs.length > 3 ? 0 : undefined}
                >
                  {board.refs.map((x, i) => (
                    <Media
                      item={x}
                      label={'Reference ' + (i + 1)}
                      key={i}
                      zoom={() => setAt({ refs: true, i })}
                    />
                  ))}
                </div>
              </section>
              <div className="fd-question fd-line">
                <div>
                  <h2>{round.open ? 'The setups' : 'How close is each first draft?'}</h2>
                  <p>
                    {round.open
                      ? 'Your scores are locked. Open a draft’s session details to check the lookup.'
                      : 'Choose Yes or No. Fit is optional · 1 = unrelated · 5 = belongs here'}
                  </p>
                </div>
                <span className="fd-state">
                  {round.open ? (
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
              </div>
              {board.type === 'motion' && (
                <div className="fd-play">
                  <p className="fd-instruction">
                    <MousePointer2 />
                    Press, drag and release. Blank or frozen? Choose “Watch a drag”.
                  </p>
                  {solo && (
                    <div className="pond-tabs" role="group" aria-label="Play a draft">
                      {round.order.map((id, i) => (
                        <button
                          key={id}
                          className="light mini"
                          aria-label={'Play draft ' + letters[i]}
                          aria-pressed={pond === i}
                          onClick={() => setPond(i)}
                        >
                          {letters[i]} {rated(round.votes[id]) && <Check />}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="fd-actions">
                    <button className="light mini" onClick={() => setRestart((v) => v + 1)}>
                      <RotateCcw />
                      Restart
                    </button>
                    <button className="light mini" onClick={() => setSolo((v) => !v)}>
                      {solo ? 'Show all four' : 'One at a time'}
                    </button>
                  </div>
                </div>
              )}
              <div className={'fd-grid' + (board.type === 'motion' && solo ? ' fd-single' : '')}>
                {round.order.map((id, index) =>
                  board.type === 'motion' && solo && index !== pond ? null : (
                    <Card
                      key={id + '-' + restart}
                      {...{ board, round, id, index, answer }}
                      paused={!!(at || popup)}
                      zoom={() => setAt({ refs: false, i: index })}
                    />
                  ),
                )}
              </div>
              <div className="fd-bar fd-line">
                <div className="fd-progress" role="status">
                  <div>
                    {round.order.map((id) => (
                      <i key={id} className={rated(round.votes[id]) ? 'full' : ''} />
                    ))}
                  </div>
                  <span>
                    {n} of {board.drafts.length} rated
                  </span>
                  {!warning && (
                    <small>
                      {saving
                        ? 'Saving…'
                        : review.revision > 0
                          ? 'Saved locally'
                          : 'Scores stay here'}
                    </small>
                  )}
                </div>
                <div className="fd-actions">
                  {round.open ? (
                    <button className="light" onClick={showScores}>
                      <ChartNoAxesColumn />
                      Scorecard
                    </button>
                  ) : (
                    <button
                      className={boards.length === 1 ? 'primary' : 'light'}
                      disabled={!complete(round)}
                      title="Revealing locks this gallery’s votes"
                      onClick={() => openMany([board.id])}
                    >
                      <Eye />
                      Reveal round
                    </button>
                  )}
                  {next ? (
                    <button
                      className={complete(round) ? 'primary' : 'light'}
                      onClick={() => select(next.id)}
                    >
                      {pair ? 'Next brief' : 'Next gallery'}
                      <ArrowRight />
                    </button>
                  ) : !round.open && boards.length > 1 ? (
                    <button className="primary" onClick={showScores}>
                      Review scores
                      <ArrowRight />
                    </button>
                  ) : null}
                </div>
              </div>
              {round.open ? (
                <>
                  <Explanation board={board} round={round} />
                  {copyGallery && (board.source === 'Original' || pilot.sonnets) && (
                    <button className="primary fd-make" onClick={() => copyGallery(board)}>
                      <Plus />
                      Use this gallery in a project
                    </button>
                  )}
                </>
              ) : (
                <p className="fd-foot">{one} Revealing locks this round’s scores.</p>
              )}
            </div>
          </>
        )}
      </div>
      {at && (
        <Inspect
          board={board}
          round={round}
          at={at}
          setAt={setAt}
          answer={answer}
          close={() => setAt(null)}
        />
      )}
      {popup === 'help' && (
        <Dialog title="How to judge" onClose={closePopup}>
          <How />
        </Dialog>
      )}
      {popup === 'options' && (
        <Dialog title="Review options" onClose={closePopup}>
          <div className="inner fd-info">
            <p>
              {done} of {boards.length} galleries rated · {openCount} revealed. Scores and comments
              stay here. Your download contains no images.
            </p>
            <div className="fd-menu">
              <button className="light" onClick={save}>
                <Download />
                Download scores
              </button>
              <button className="light" onClick={() => picker.current.click()}>
                <FileUp />
                Restore scores
              </button>
              <input type="file" accept=".json" hidden ref={picker} onChange={readFile} />
              <button className="light" onClick={() => setPopup('help')}>
                <CircleHelp />
                How to judge
              </button>
              {switchStudy && (
                <button className="light" disabled={saving} onClick={switchStudy}>
                  <BookOpen />
                  {pilot.writing
                    ? 'Return to the original study'
                    : 'Try Shakespeare in the reading room'}
                </button>
              )}
              {sailboats && (
                <button className="light" disabled={saving} onClick={sailboats}>
                  <GalleryHorizontalEnd />
                  Two ways to see sublime
                </button>
              )}
              {diagnostics && (
                <button className="light" onClick={diagnostics}>
                  <BookOpen />
                  Earlier Codex lookup tests
                </button>
              )}
              <button
                className="light"
                onClick={() => {
                  setError('');
                  setPopup('reset');
                }}
              >
                <RotateCcw />
                New reviewer
              </button>
            </div>
            {error && (
              <p role="alert" className="err">
                {error}
              </p>
            )}
          </div>
        </Dialog>
      )}
      {(popup === 'reset' || popup === 'restore') && (
        <Dialog
          title={popup === 'restore' ? 'Restore scores?' : 'Start another review?'}
          onClose={closePopup}
        >
          <div className="inner fd-info">
            <p>
              This replaces the scores and comments on this device.{' '}
              {popup === 'reset'
                ? 'The next reviewer will see a new shuffle.'
                : 'The order and revealed rounds come from your file.'}
            </p>
            <footer>
              <button className="light" onClick={closePopup}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => makeReview(popup === 'reset' ? startReview(pilot) : file)}
              >
                {popup === 'reset' ? 'Start over' : 'Restore'}
              </button>
            </footer>
          </div>
        </Dialog>
      )}
    </div>
  );
}
