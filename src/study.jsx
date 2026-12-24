import { useRef, useState, useEffect } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleCheck,
  CircleMinus,
  Copy,
  FileText,
  Image as Photo,
  Maximize2,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { copy } from './store.js';
import { Ribbon } from './glints.jsx';
import study from '../evals/study.json';
import screens from '../evals/screens.js';
import mark from '../art/mark.svg';
import dusk from '../art/player.jpg';
import print from '../art/print.jpg';
import graph from '../art/graph.jpg';
import './study.css';

const sources = { sky: dusk, ink: print, pulse: graph };
const variants = { off: 'No Tastecue', stock: 'Skill only', rule: 'Skill + project rule' };
const extraLabels = { label: 'Topics in name', tags: 'Topics in description' };
const profiles = ['sky', 'ink', 'pulse'];
const { records, briefs, rule } = study;
const main = records.filter((r) => r.primary);
const tally = (values, key = 'expectedOnly') =>
  values.filter((r) => r[key]).length + ' of ' + values.length;

export function CopyRule({ compact = false }) {
  const [result, setResult] = useState('');
  useEffect(() => {
    if (result) {
      const timer = setTimeout(() => setResult(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [result]);
  return (
    <button
      type="button"
      className={'light tc-copy' + (compact ? ' mini' : '')}
      onClick={async () => {
        try {
          await copy(rule);
          setResult('Copied');
        } catch {
          setResult('Copy manually');
        }
      }}
    >
      {result === 'Copied' ? <Check /> : <Copy />}
      <span aria-live="polite">{result || 'Copy project rule'}</span>
    </button>
  );
}

export function CodexHint({ onOpen }) {
  return (
    <div className="tc-hint">
      <div>
        <span>
          <Sparkles />
          Automatic use in Codex
        </span>
        <button type="button" onClick={onOpen}>
          See results <ArrowUpRight />
        </button>
      </div>
      <p>
        Connecting makes the skill available. For regular use, add the tested rule to your project’s{' '}
        <code>AGENTS.md</code> once.
      </p>
      <div>
        <CopyRule compact />
        <details>
          <summary>View rule</summary>
          <p>{rule}</p>
        </details>
      </div>
    </div>
  );
}

function Enlarge({ item, done }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="tc-zoom"
      aria-label="Larger image"
      onClick={(e) => {
        if (e.target === ref.current) done();
      }}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        done();
      }}
    >
      <div>
        <div className="split">
          <b>{item.label}</b>
          <button className="icon" onClick={done} aria-label="Close image">
            <X />
          </button>
        </div>
        <img src={item.src} alt={item.alt} />
      </div>
    </dialog>
  );
}

function Picture({ src, alt, label, zoom, cls }) {
  return (
    <button
      className={cls}
      aria-label={'Enlarge ' + label}
      onClick={() => zoom({ src, alt, label })}
    >
      <img src={src} alt={alt} />
      <span>
        <Maximize2 />
      </span>
    </button>
  );
}

function Answer({ row, profile, zoom }) {
  if (!row) return null;
  const ui = row.kind === 'ui',
    name = variants[row.condition] || extraLabels[row.condition];
  const markers = ui ? profile.signs : profile.checks;
  const [headline, body, cta] = row.response?.split('\n') || [];
  const result = row.expectedOnly
    ? 'Matched “' + row.expected + '”'
    : row.retrieved.length
      ? 'Different reference'
      : row.empty
        ? 'No match'
        : 'No lookup';
  return (
    <article className={'tc-result ' + (row.expectedOnly ? 'used' : '')} aria-label={name}>
      <div className="tc-label">
        <b>{name}</b>
        {row.score != null && (
          <span title="Saved details visible in the output">{row.score}/4 details</span>
        )}
      </div>
      {ui ? (
        <Picture
          cls="tc-shot"
          src={screens[row.id]}
          label={name}
          alt={profile.title + ', music player from Codex, ' + name}
          zoom={zoom}
        />
      ) : (
        <div className="tc-words">
          <b>{headline}</b>
          <p>{body}</p>
          <span>{cta}</span>
        </div>
      )}
      <div className="tc-retrieved">
        {row.expectedOnly ? <CircleCheck /> : <CircleMinus />}
        <span>{result}</span>
        {row.viewed && <Photo aria-label="Image opened" />}
      </div>
      <details>
        <summary>
          See evidence <ChevronDown />
        </summary>
        <div className="tc-audit">
          <p>
            {row.checked ? 'Opened the skill. ' : ''}
            {row.completedLookups
              ? row.completedLookups +
                ' successful lookup' +
                (row.completedLookups === 1 ? '' : 's') +
                '. '
              : row.skillListed
                ? 'The skill was available. Codex did not run a lookup.'
                : 'The session had no Tastecue skill. '}
            {ui && row.viewed ? 'Opened the saved image.' : ''}
          </p>
          {row.referenceQuery.map((q, i) => (
            <p key={i} className="tc-query">
              “{q}”
            </p>
          ))}
          {row.checks && (
            <ul>
              {markers.map((s, i) => (
                <li key={i}>
                  {row.checks[i] ? (
                    <Check aria-label="Present" />
                  ) : (
                    <span aria-label="Absent">–</span>
                  )}
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </article>
  );
}
function TopicTest({ profileKey, task, zoom }) {
  const [open, setOpen] = useState(false);
  const topics = records.filter((r) => r.condition === 'label' && ['ui', 'copy'].includes(r.kind));
  const labels = topics.filter((r) => r.kind === task);
  const captions = records.filter((r) => r.condition === 'tags' && r.kind === task);
  const trials = [...labels, ...captions].filter((r) => r.profile === profileKey);
  const related = records.filter((r) => r.condition === 'label' && r.kind === 'alias');
  const alias = related.find((r) => r.profile === profileKey);
  if (!trials.length) return null;
  return (
    <details className="tc-cue tc-topic" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <Tag /> Does it help to name the skill after the task? <ChevronDown />
      </summary>
      {open && (
        <div className={'tc-topic-grid ' + task}>
          <div>
            <h3>Same prompt, no project rule</h3>
            <p>
              We put topics in the skill name and folder. Codex found the right reference in{' '}
              <b>{tally(labels)}</b> {task === 'ui' ? 'player builds' : 'writing tasks'}.
            </p>
            <code>{study.variants.label}</code>
            {captions.length > 0 && (
              <p>
                In a separate test, listing topics only in the description produced{' '}
                <b>{tally(captions)}</b> correct lookups.
              </p>
            )}
            <p>
              These tests used fictional topics. The app keeps the name <code>tastecue</code> so
              your topics stay out of the skill list.
            </p>
          </div>
          {trials.map((row) => (
            <Answer key={row.id} row={row} profile={study.profiles[profileKey]} zoom={zoom} />
          ))}
          {task === 'copy' && alias && (
            <div className="tc-reworded">
              <h3>Same idea, different wording</h3>
              <p>“{briefs.alias}”</p>
              <p>
                With topics in the name, Codex ran a lookup in{' '}
                {related.filter((r) => r.completedLookups).length} of {related.length} sessions and
                found the right note in {tally(related)}.
              </p>
              {alias.referenceQuery.map((q) => (
                <p key={q}>
                  <b>{study.profiles[profileKey].title} search</b> “{q}”
                </p>
              ))}
              <p>
                {alias.expectedOnly
                  ? 'Matched “' + alias.expected + '”.'
                  : alias.empty
                    ? 'No match. “Empty playlist” missed both saved phrases, “empty states” and “playlist onboarding.”'
                    : 'No lookup.'}
              </p>
            </div>
          )}
        </div>
      )}
    </details>
  );
}

function CueTest({ profileKey }) {
  const suite = records.filter((r) => r.kind === 'cue' && r.condition === 'stock');
  const trial = suite.find((r) => r.profile === profileKey);
  if (!trial) return null;
  return (
    <details className="tc-cue">
      <summary>
        <Sparkles /> What if I say “Use my usual voice”? <ChevronDown />
      </summary>
      <div>
        <p>
          We added just that sentence to the writing prompt. With the skill installed and no project
          rule, Codex found the right note in {tally(suite)} sessions.
        </p>
        <div className="tc-cue-sample">
          <div>{trial.response}</div>
          <span>
            {trial.expectedOnly
              ? 'Matched “' + trial.expected + '”'
              : trial.queries
                ? 'No matching note'
                : 'No lookup'}
          </span>
        </div>
      </div>
    </details>
  );
}

function Method() {
  const used = records.filter((t) => t.condition === 'rule' && t.primary);
  const version = main[0].client,
    standalone = records.filter((t) => t.id.startsWith('cli-stock') && t.kind === 'copy');
  const nameTests = records.filter((t) => t.condition === 'named');
  const withRule = records.filter((t) => t.id.startsWith('cli-rule') && t.kind === 'copy');
  const voices = records.filter((t) => t.kind === 'voice' && t.condition === 'stock');
  const cues = records.filter((t) => t.kind === 'cue' && t.condition === 'stock');
  const conflicts = records.find((t) => t.kind === 'conflict' && t.condition === 'rule');
  const skip = records.find((t) => t.id === 'bundled-rule-ink-skip');
  const zero = records.find((t) => t.id === 'bundled-rule-sky-zero');
  const other = records.filter((t) => t.kind === 'alias' && t.condition === 'rule');
  const topicAlias = records.filter((t) => t.kind === 'alias' && t.condition === 'label');
  const topicResults = records.filter(
    (t) => t.condition === 'label' && ['ui', 'copy'].includes(t.kind),
  );
  return (
    <details className="tc-method">
      <summary>
        How we tested <span>{records.length} completed sessions</span>
        <ChevronDown />
      </summary>
      <div>
        <h3>One new session per result</h3>
        <p>
          The main comparison used {main.length} new sessions on December 22, 2026 in the Codex app
          server bundled with the Mac client ({version}). Each session used {main[0].model} with
          xhigh reasoning, a separate test home, and a fresh project. We kept the prompts identical
          across settings. No prompt named Tastecue or requested a lookup. The third setting added
          the project rule shown above.
        </p>
        <p>
          Each fictional library had a design, a writing note, an unrelated receipt example and one
          private entry. We installed the same personal skill as the Mac app for both connected
          settings. Other installed skills were available. Each result represents one completed
          trial. One extra skill-only Signal build hit a seven-minute timeout. We excluded it,
          extended the limit and repeated the same prompt in a fresh session.
        </p>
        <h3>What counted</h3>
        <p>
          We counted a hit only when the lookup tool returned the intended reference and no other.
          Codex opened the matched image in{' '}
          {tally(
            used.filter((t) => t.kind === 'ui'),
            'viewed',
          )}{' '}
          player builds with the project rule. It could create something similar by chance without a
          lookup.
        </p>
        <p>
          Four visible details per task were chosen in advance. We reviewed the player screenshots
          by eye and the text against the saved phrases and formatting. The count measures how
          closely the output followed the note. It doesn’t measure overall quality or which version
          you’ll prefer. The screenshots show the generated pages at 960 × 640. We present the three
          lines of copy in the same format throughout.
        </p>
        <h3>Additional checks</h3>
        <ul>
          {topicResults.length > 0 && (
            <li>
              The skill named after specific topics retrieved the expected note in{' '}
              {tally(topicResults)} original tasks without a project rule. The name contained words
              from both briefs.
              {topicAlias.length > 0 && (
                <> On the reworded playlist task it got {tally(topicAlias)}.</>
              )}
            </li>
          )}
          <li>
            Renaming the skill to <code>ui-design-and-product-copy-preferences</code> led to{' '}
            {tally(nameTests)} correct lookups for the writing prompt.
          </li>
          {standalone.length > 0 && (
            <li>
              The standalone CLI ({standalone[0].client}) retrieved the writing note in{' '}
              {tally(standalone)} skill-only sessions
              {withRule.length > 0 ? ' and ' + tally(withRule) + ' sessions with the rule' : ''}.
            </li>
          )}
          {voices.length > 0 && (
            <li>
              Asked to pick a heading that “fits my usual voice,” the skill-only sessions found the
              writing note in {tally(voices)} trials. This question offered three choices.
            </li>
          )}
          {cues.length > 0 && (
            <li>
              Adding “Use my usual voice” to the original writing prompt yielded {tally(cues)}{' '}
              correct lookups with the skill alone.
            </li>
          )}
          {conflicts?.response?.includes('No tracks available') &&
            conflicts.response.includes('Browse library') && (
              <li>
                When the client specified a different heading and button, Codex kept both required
                phrases.
              </li>
            )}
          {skip?.empty && (
            <li>
              For a player on a car display, the lookup respected the exception and returned
              nothing.
            </li>
          )}
          {zero && !zero.queries && (
            <li>
              Codex answered an unrelated arithmetic question without looking up any preferences.
            </li>
          )}
          {other.length > 0 && (
            <li>
              With the rule, a reworded playlist prompt retrieved the right note in {tally(other)}{' '}
              sessions. The literal prompt alone matched nothing. The agent supplied search terms.
            </li>
          )}
        </ul>
        <p>
          These are saved outputs from real Codex sessions. Viewing them runs no model and sends
          nothing. Claude was outside this evaluation.
        </p>
      </div>
    </details>
  );
}

export function Study({ close }) {
  const [key, select] = useState('ink'),
    [task, choose] = useState('ui'),
    [zoom, setZoom] = useState(null);
  const profile = study.profiles[key],
    ui = task === 'ui';
  const group = main.filter((r) => r.kind === task && r.profile === key);
  return (
    <div className="tc-study">
      <div className="tc-head">
        <div className="tc-sky" aria-hidden="true">
          <Ribbon id="study" />
        </div>
        <div className="tc-kicker">
          <img src={mark} alt="" /> Tastecue <i /> Codex evaluations
        </div>
        {close && (
          <button className="icon tc-close" aria-label="Close results" onClick={close}>
            <X />
          </button>
        )}
        <h1>Does Codex use your references?</h1>
        <p>
          Codex retrieved the right example in{' '}
          <b>{tally(main.filter((r) => r.condition === 'stock'))}</b> tasks with the default skill
          alone and <b>{tally(main.filter((r) => r.condition === 'rule'))}</b> with a one-time
          project rule.
        </p>
      </div>
      <div className="tc-body">
        <div className="tc-top">
          <div role="group" aria-label="Taste profile" className="tc-profiles">
            {profiles.map((k) => (
              <button key={k} aria-pressed={k === key} onClick={() => select(k)}>
                <img src={sources[k]} alt="" />
                {study.profiles[k].title}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Brief" className="tc-segment">
            <button aria-pressed={ui} onClick={() => choose('ui')}>
              <Photo />
              Music player
            </button>
            <button aria-pressed={!ui} onClick={() => choose('copy')}>
              <FileText />
              Playlist copy
            </button>
          </div>
        </div>
        <div aria-live="polite">
          <div className="tc-source">
            {ui && (
              <Picture
                cls="tc-ref"
                zoom={setZoom}
                src={sources[key]}
                label={profile.sheet}
                alt={'Saved reference for ' + profile.title}
              />
            )}
            <div>
              <h3>
                <Sparkles /> {ui ? profile.sheet : profile.writing}
                <span>Saved preference</span>
              </h3>
              <p>{ui ? profile.note : profile.line}</p>
            </div>
          </div>
          <details key={task} className="tc-brief">
            <summary>
              <b>Same prompt</b>
              <span>
                {ui ? 'Build a compact desktop music player' : 'Write an empty playlist state'}
              </span>
              <ChevronDown />
            </summary>
            <p>{briefs[task]}</p>
          </details>
          <section className="tc-trio" aria-label="Outputs">
            {Object.keys(variants).map((mode) => (
              <Answer
                key={key + task + mode}
                row={group.find((r) => r.condition === mode)}
                profile={profile}
                zoom={setZoom}
              />
            ))}
          </section>
          <TopicTest profileKey={key} task={task} zoom={setZoom} />
          {!ui && <CueTest profileKey={key} />}
        </div>
        <div className="tc-instruction">
          <div className="tc-rulerow">
            <div>
              <h3>Use the tested rule</h3>
              <p>
                After connecting Codex, add this once to the project’s <code>AGENTS.md</code>.
                Copying leaves your files unchanged.
              </p>
            </div>
            <CopyRule />
          </div>
          <p className="tc-rule">{rule}</p>
        </div>
        <Method />
        {!close && (
          <details className="tc-credits">
            <summary>Open-source credits</summary>
            <pre>{document.getElementById('notices')?.content.textContent}</pre>
          </details>
        )}
      </div>
      {zoom && <Enlarge item={zoom} done={() => setZoom(null)} />}
    </div>
  );
}
