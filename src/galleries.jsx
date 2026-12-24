import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Download,
  Folder,
  ArrowLeft,
  FolderHeart,
  ImagePlus,
  Images,
  Library,
  LockKeyhole,
  Pencil,
  Plus,
  Quote,
  ScanLine,
  Settings2,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import pilot from 'tastecue:pilot';
import { Dialog, IconButton, Thumb, Toggle } from './parts.jsx';
import { WordFolder, ProjectWords } from './words.jsx';
import { GalleryHome, Start } from './gallery-home.jsx';
import { withWords } from './word-model.mjs';
import pics from './photos.js';
import { Sublime } from './sublime.jsx';
import sonnets from '../evals/writing/sonnets.json';
import { Method } from './method.jsx';
import { Ribbon } from './glints.jsx';
import { blank, evaluate, terms, projectItems } from './model.mjs';
import {
  copy,
  connectFolder,
  exportProject,
  exportTest,
  fromFile,
  fromText,
  isMac,
  native,
} from './store.js';
import mark from '../art/mark.svg';
import './galleries.css';
import {
  IslandChoice,
  IslandPrompt,
  IslandResults,
  CopyPrompt,
  isExample,
  newIsland,
  rockPrompt,
  sampleName,
} from './sunberry.jsx';

const highNoon = pilot.boards.find((b) => b.id === 'pool' && b.source === 'Original');
const starters = [highNoon, sonnets];
// These phrases are for new project copies only. Pilot records keep the scopes actually tested.
const photoTerms =
  'Editorial style photos, Editorial style photography, Editorial style photographs, Editorial images';
const waterTerms = 'Water look, Water graphics, Game water, Water rendering, Water shader';
const starterTerms = (board) =>
  [board.scopes, board.type === 'photo' ? photoTerms : board.type === 'motion' ? waterTerms : '']
    .filter(Boolean)
    .join(', ');
const guide = [
  [
    'Product photos',
    'Product photos, Product photography, Editorial product, Still life, Product shots, Studio product photos',
  ],
  ['Game assets', '3D assets, Game assets, 3D models, Game props, Low poly'],
  ['Water', 'Interactive water, Water study, Water effects, Ripples, ' + waterTerms],
  [
    'Editorial',
    'Editorial photos, Editorial photography, Magazine spread, Editorial portraits, ' + photoTerms,
  ],
  [
    'Graphics',
    'Graphic design, Graphics, Posters, Cover design, Illustrations, Graphic treatments',
  ],
  ['Writing', 'Captions, Product copy, Writing, Headlines'],
  ['Interfaces', 'Interface design, Mobile app, Dashboard, Website, UI design'],
];
const uniqueName = (list, base) => {
  let value = base,
    i = 2;
  while (list.some((x) => x.name.toLowerCase() === value.toLowerCase()))
    value = base.slice(0, 46) + ' ' + i++;
  return value;
};
const freshItem = (props) => ({
  ...blank(),
  ...props,
  id: crypto.randomUUID(),
  include: true,
  share: false,
  collection: '',
  scopes: '',
  skip: '',
  favorite: false,
});
function fromBoard(board) {
  return board.refs.map((r, i) =>
    freshItem({
      title: r.title || 'Study ' + (i + 1),
      url: r.url || '',
      image: r.image || '',
      content: r.text?.replaceAll('\\n', '\n') || '',
      note: r.note,
    }),
  );
}
const usable = (x) => !!(x.image || x.note.trim() || x.content.trim());
const count = (n, what) => n + ' ' + what + (n === 1 ? '' : 's');
const word = (s) => s.trim().split(/\n/)[0].slice(0, 65);
function useProtect(dirty) {
  useEffect(() => {
    if (!dirty) return;
    if (isMac) {
      native('draft', { active: 'yes' }).catch(() => {});
      return () => {
        native('draft', { active: 'no' }).catch(() => {});
      };
    }
    const before = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [dirty]);
}
function Form({
  title,
  dirty,
  close,
  busy,
  children,
  submit,
  label,
  remove,
  canSave = true,
  cls = '',
  error,
}) {
  const [confirm, setConfirm] = useState('');
  useProtect(dirty);
  const exit = () => {
    if (busy) return;
    if (confirm) setConfirm('');
    else if (dirty) setConfirm('discard');
    else close();
  };
  return (
    <Dialog
      title={
        confirm
          ? confirm === 'discard'
            ? 'Discard changes?'
            : 'Remove ' + remove.kind + '?'
          : title
      }
      onClose={exit}
      cls={'pg-sheet ' + cls}
    >
      {confirm ? (
        <div className="inner">
          <p>
            {confirm === 'discard'
              ? 'This draft has unsaved changes.'
              : remove.explain + ' Copies already exported will stay where you put them.'}
          </p>
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button type="button" disabled={busy} className="light" onClick={() => setConfirm('')}>
              Keep editing
            </button>
            <button
              type="button"
              disabled={busy}
              className="primary"
              onClick={confirm === 'discard' ? close : remove.run}
            >
              {confirm === 'discard' ? 'Discard' : 'Remove'}
            </button>
          </footer>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave && !busy) submit();
          }}
        >
          <div className="inner fields">{children}</div>
          <footer>
            {remove && (
              <IconButton
                className="push danger"
                label={'Remove ' + remove.kind}
                onClick={() => setConfirm('remove')}
              >
                <Trash2 />
              </IconButton>
            )}
            {error && (
              <p role="alert" className="err">
                {error}
              </p>
            )}
            <button type="button" className="light" onClick={exit} disabled={busy}>
              Cancel
            </button>
            <button className="primary" type="submit" disabled={busy || !canSave}>
              {label}
            </button>
          </footer>
        </form>
      )}
    </Dialog>
  );
}
function Setup({ modal, projects, project, gallery, save, remove, common }) {
  const edit = modal.kind === 'settings',
    seed = modal.seed;
  const [isNew, setNew] = useState(modal.kind === 'new' || !project);
  const [name, setName] = useState(
    edit ? project.name : seed ? uniqueName(projects, seed.name) : '',
  );
  const [title, setTitle] = useState(
    edit ? gallery.name : seed ? uniqueName(project?.galleries || [], seed.name) : '',
  );
  const [scopes, setScopes] = useState(edit ? gallery.scopes : seed ? starterTerms(seed) : '');
  const [skip, setSkip] = useState(
    edit ? gallery.skip : seed?.type === 'photo' ? 'Passport photos, Medical diagrams' : '',
  );
  const [dirty, setDirty] = useState(false);
  const input = (setter) => (e) => {
    setDirty(true);
    setter(e.target.value);
  };
  const target = edit ? project.name : isNew ? name : project?.name;
  const canSave = !!target?.trim() && !!title.trim() && !!terms(scopes || title).length;
  return (
    <Form
      {...common}
      title={
        edit
          ? 'Gallery settings'
          : seed
            ? 'Start from ' + seed.name
            : isNew
              ? 'New project'
              : 'New gallery'
      }
      dirty={dirty}
      label={edit ? 'Save changes' : isNew ? 'Create project' : 'Add gallery'}
      canSave={canSave}
      remove={
        edit
          ? {
              kind: project.galleries.length === 1 ? 'project' : 'gallery',
              explain:
                project.galleries.length === 1
                  ? 'This is the last gallery in “' +
                    project.name +
                    '”. Removing the project deletes all of its local references.'
                  : 'Remove “' +
                    gallery.name +
                    '” and its ' +
                    count(gallery.items.length, 'reference') +
                    ' from this project?',
              run: remove,
            }
          : null
      }
      submit={() => save({ isNew, name, title, scopes: scopes.trim() || title.trim(), skip, seed })}
    >
      {seed && (
        <div className="pg-seed">
          <Strip board={seed} />
          <small>
            {seed.id === 'sonnets'
              ? 'Three excerpts from William Shakespeare. Each comes with its source link.'
              : 'Copy these examples and any notes. You can change any part of the gallery before exporting it.'}
          </small>
        </div>
      )}
      {!edit && seed && project && (
        <div className="pg-seed-choice">
          <button type="button" aria-pressed={isNew} onClick={() => setNew(true)}>
            New project
          </button>
          <button type="button" aria-pressed={!isNew} onClick={() => setNew(false)}>
            Add to {project.name}
          </button>
        </div>
      )}
      {isNew || edit ? (
        <label>
          Project name
          <input
            data-focus
            value={name}
            onChange={input(setName)}
            placeholder="Orbit Studio"
            aria-label="Project name"
            maxLength={60}
          />
        </label>
      ) : (
        <p>
          In <b>{project.name}</b>. Each gallery can match a different kind of work.
        </p>
      )}
      <label>
        Gallery name
        <input
          aria-label="Gallery name"
          data-focus={isNew ? undefined : ''}
          value={title}
          onChange={input(setTitle)}
          maxLength={52}
          placeholder="Editorial photography"
        />
      </label>
      {!edit && !seed && (
        <div className="pg-chips">
          {guide.map(([n, t]) => (
            <button
              type="button"
              key={n}
              onClick={() => {
                setDirty(true);
                setTitle(n);
                setScopes(t);
              }}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      <label>
        Use for <span>· optional synonyms</span>
        <textarea
          aria-label="Gallery task phrases"
          value={scopes}
          maxLength={400}
          rows={2}
          placeholder={title || 'Editorial photos, portraits, magazine covers'}
          onChange={input(setScopes)}
        />
        <small>Separate phrases with commas. Leave this blank to use the gallery name.</small>
      </label>
      <label>
        Skip for <span>· optional</span>
        <input
          aria-label="Gallery exceptions"
          value={skip}
          maxLength={300}
          placeholder="Passport photos, team directory"
          onChange={input(setSkip)}
        />
      </label>
      {edit && project.galleries.length > 1 && (
        <p>
          Changing the project name applies to all its galleries. Remove a gallery to delete only
          its own local copies.
        </p>
      )}
    </Form>
  );
}

function Teach({ value, change, hasImage, cancel }) {
  const qs = hasImage
    ? [
        [
          'What is this, and what is it made of?',
          'A single chair, centered against blue. One small, messy mark.',
        ],
        [
          'What do you notice first, and then what?',
          'The careful lighting draws me in. Then I spot the mess.',
        ],
        [
          'Why might that work for this audience?',
          'People here recognize the seagull joke. A messy room would ruin it.',
        ],
        [
          'What could your version be?',
          'Maybe an immaculate dog bed. A rat got there before the dog.',
        ],
      ]
    : [
        [
          'What is this, and what is it made of?',
          'One long, polite sentence followed by three short words.',
        ],
        [
          'What do you expect, and where does it change?',
          'I expect a compliment. The very last word undoes it.',
        ],
        ['Why might that work for this reader?', 'They know the ritual. They can hear the pause.'],
        ['What could your version be?', 'Maybe a gracious thank-you that turns on the last noun.'],
      ];
  const [answers, setAnswers] = useState(() => qs.map(() => '')),
    [step, setStep] = useState(0);
  const suggestion = [value.trim(), ...answers.map((s) => s.trim())].filter(Boolean).join('\n');
  return (
    <div className="pg-teach">
      <div className="fd-line">
        <b>
          <Sparkles /> Find the preference
        </b>
        <small>
          {step < qs.length ? 'Question ' + (step + 1) + ' of ' + qs.length : 'Your words'}
        </small>
      </div>
      {step < qs.length ? (
        <label key={step}>
          {qs[step][0]}
          <textarea
            aria-label="Answer"
            value={answers[step]}
            rows={2}
            maxLength={375}
            placeholder={qs[step][1]}
            onChange={(e) => setAnswers(answers.map((s, i) => (i === step ? e.target.value : s)))}
          />
        </label>
      ) : (
        <>
          <p className="pg-note-preview">{suggestion || 'Answer a question to start a note.'}</p>
          {suggestion.length > 1200 && <small>Shorten your answers to fit 1,200 characters.</small>}
        </>
      )}
      <div className="fd-line">
        <button type="button" className="inline" onClick={cancel}>
          Cancel exercise
        </button>
        <div className="fd-actions">
          {step > 0 && (
            <button type="button" className="inline" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          {step < qs.length ? (
            <button type="button" className="light mini" onClick={() => setStep(step + 1)}>
              {!answers[step].trim() ? 'Skip' : step === qs.length - 1 ? 'Review note' : 'Next'}
              <ArrowRight />
            </button>
          ) : (
            <button
              type="button"
              className="light mini"
              disabled={!suggestion || suggestion.length > 1200}
              onClick={() => change(suggestion)}
            >
              Use this note
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function EditItem({ modal, common, remove, save }) {
  const existing = !!modal.item;
  const [draft, setDraft] = useState(() => modal.item || freshItem({}));
  const [dirty, setDirty] = useState(false),
    [teach, setTeach] = useState(false);
  function set(patch) {
    setDraft({ ...draft, ...patch });
    setDirty(true);
  }
  const field = (key) => ({ value: draft[key], onChange: (e) => set({ [key]: e.target.value }) });
  return (
    <Form
      {...common}
      cls="pg-detail"
      title={existing ? 'Edit reference' : 'Add writing or a note'}
      dirty={dirty || teach}
      canSave={usable(draft) && !teach}
      remove={
        existing
          ? {
              kind: 'reference',
              explain: 'This removes “' + draft.title + '” from this gallery.',
              run: remove,
            }
          : null
      }
      label={existing ? 'Save reference' : 'Add reference'}
      submit={() =>
        save({
          ...draft,
          title: draft.title.trim() || word(draft.content) || word(draft.note) || 'Untitled image',
        })
      }
    >
      {draft.image && <img className="pg-detail-img" src={draft.image} alt={draft.title} />}
      <label>
        Title
        <input
          maxLength={100}
          {...field('title')}
          placeholder="A title to remember it by"
          aria-label="Reference title"
        />
      </label>
      {(!draft.image || draft.content) && (
        <label>
          Example text
          <textarea
            data-focus
            aria-label="Example text"
            rows={4}
            maxLength={8000}
            {...field('content')}
            placeholder="Paste a passage, a script or a description of how something moves."
          />
        </label>
      )}
      {!!draft.url && (
        <p>
          Source link included in the export
          <br />
          {draft.url}
        </p>
      )}
      {teach ? (
        <Teach
          value={draft.note}
          hasImage={!!draft.image}
          cancel={() => setTeach(false)}
          change={(note) => {
            set({ note });
            setTeach(false);
          }}
        />
      ) : (
        <>
          <label>
            What should carry over? <span>· optional</span>
            <textarea
              data-focus={draft.image ? '' : undefined}
              aria-label="What to borrow"
              rows={3}
              maxLength={1200}
              {...field('note')}
              placeholder="I like where the light catches the edge. Leave the color behind."
            />
          </label>
          <button type="button" className="pg-help inline" onClick={() => setTeach(true)}>
            <Sparkles />
            Help me put it into words
          </button>
        </>
      )}
      <div className="fd-line">
        <div>
          <b>Include in this project’s kit</b>
          <small>Only a folder connection or an export makes a copy for Codex.</small>
        </div>
        <Toggle label="Include in kit" on={draft.include} change={(include) => set({ include })} />
      </div>
    </Form>
  );
}

function Strip({ board }) {
  if (board.type === 'copy')
    return (
      <div className="pg-strip text">
        <Quote />
        <p>{board.refs[0].text.replaceAll('\\n', '\n')}</p>
      </div>
    );
  return (
    <div className="pg-strip">
      {board.refs.map((r, i) =>
        r.image ? (
          <img alt="" draggable="false" key={i} src={r.image} />
        ) : (
          <span key={i}>{r.text.replaceAll('\\n', ' ')}</span>
        ),
      )}
    </div>
  );
}
function Borrow({ items, apply, common }) {
  const [chosen, setChosen] = useState([]);
  const available = items.filter(usable);
  return (
    <Form
      {...common}
      title="Copy from My library"
      label="Add copies"
      dirty={!!chosen.length}
      canSave={!!chosen.length}
      submit={() => apply(chosen.map((id) => freshItem(available.find((x) => x.id === id))))}
    >
      <p>
        Copies are independent. This gallery sets when they apply. The originals and their agent
        settings stay as they are.
      </p>
      {available.map((x) => (
        <button
          key={x.id}
          type="button"
          className="pg-borrow"
          aria-pressed={chosen.includes(x.id)}
          onClick={() =>
            setChosen(
              chosen.includes(x.id) ? chosen.filter((id) => id !== x.id) : [...chosen, x.id],
            )
          }
        >
          <Thumb item={x} />
          <b>{x.title}</b>
          {chosen.includes(x.id) && <Check />}
        </button>
      ))}
    </Form>
  );
}

function Overlap({ project, task }) {
  if (!task.trim() || project.galleries.length < 2) return null;
  // Distinguish overlapping project galleries from personal word associations.
  const matching = project.galleries.filter((g) => {
    if (g.id.startsWith('word-photo-')) return false;
    const item = g.items.find((i) => i.include);
    return (
      item &&
      evaluate([{ ...item, share: true, scopes: g.scopes, skip: g.skip }], task).matches.length > 0
    );
  });
  if (matching.length < 2) return null;
  return (
    <p className="pg-overlap" role="status">
      <b>More than one gallery matches.</b> {matching.map((g) => g.name).join(' · ')}. If they point
      in different directions, narrow the task phrases or separate the projects.
    </p>
  );
}
function CompareDrafts({ project, gallery, close }) {
  const rows = useMemo(() => projectItems(project), [project]);
  const [brief, setBrief] = useState(isExample(gallery) ? rockPrompt : ''),
    [format, setFormat] = useState(gallery.items.some((i) => i.image) ? 'photo' : 'copy');
  const [only, setOnly] = useState(false),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const { matches, skipped } = evaluate(rows, brief);
  const ids = matches.map((m) => m.item.id);
  const owner = (item) => project.galleries.find((g) => g.items.some((x) => x.id === item.id)).name;
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      if (await exportTest(project, { brief, format, targets: ids, only })) setDone(true);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };
  const command = (s, label) => (
    <button
      className="pg-copy-command"
      aria-label={'Copy ' + label}
      type="button"
      onClick={async () => {
        try {
          await copy(s);
          setCopied(label);
        } catch {
          setCopied('manual');
        }
      }}
    >
      <code>{s}</code>
      {copied === label ? <Check /> : <Copy />}
    </button>
  );
  if (done)
    return (
      <Dialog title="Your comparison is packed" cls="pg-kit pg-ready" onClose={close}>
        <div className="inner">
          <p>
            Unzip the test outside other projects. Open a terminal in its <b>Tastecue</b> folder.
            Use Node.js 22+, Git and a signed-in Codex CLI.
          </p>
          <h3>1. Check the test locally</h3>
          {command('node Tests/compare.cjs', 'preview command')}
          <p>
            The preview confirms the number of matches and the new results folder. It doesn’t
            contact Codex.
          </p>
          <h3>2. Make the two drafts</h3>
          {command('node Tests/compare.cjs --run', 'run command')}
          <p>
            This sends your brief twice and uses your Codex quota. The gallery session can send all{' '}
            {only ? ids.length : rows.length} included examples. Only run your own trusted kit.
          </p>
          <h3>3. Open Review.html</h3>
          <p>
            Find it in the new results folder next to Tastecue. Rate the shuffled pair before
            revealing which one used the project.
          </p>
          {copied === 'manual' && (
            <p className="err" role="alert">
              Select a command to copy it by hand.
            </p>
          )}
        </div>
        <footer>
          <button className="light" onClick={() => setDone(false)}>
            Edit brief
          </button>
          <button className="primary" onClick={close}>
            Done
          </button>
        </footer>
      </Dialog>
    );
  return (
    <Form
      title="Compare first drafts"
      cls="pg-compare"
      dirty={!!brief}
      close={close}
      busy={busy}
      submit={submit}
      error={error}
      canSave={ids.length > 0}
      label="Download test"
    >
      <p>
        Give two fresh Codex sessions the same brief. One starts empty. One has your project rule
        and gallery. You judge which draft belongs.
      </p>
      <div className="pg-seed-choice" role="group" aria-label="Output">
        <button type="button" aria-pressed={format === 'photo'} onClick={() => setFormat('photo')}>
          <Images />
          Image
        </button>
        <button type="button" aria-pressed={format === 'copy'} onClick={() => setFormat('copy')}>
          <Quote />
          Writing
        </button>
      </div>
      <label>
        Your usual prompt
        <textarea
          aria-label="Your usual prompt"
          rows={3}
          maxLength={3000}
          data-focus
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder={
            format === 'photo'
              ? 'Make an editorial product photo of a portable espresso maker.'
              : 'Write a caption for a florist’s last bouquet of the evening.'
          }
        />
      </label>
      <div className="pg-lookup">
        <b>
          What you’ll judge against
          {matches.length > 0 ? ' · ' + count(matches.length, 'reference') : ''}
        </b>
        <Overlap project={project} task={brief} />
        {matches.length ? (
          matches.map(({ item, reasons }) => (
            <div key={item.id}>
              <Thumb item={item} />
              <div>
                <b>{item.title}</b>
                <small>
                  {owner(item)} · {reasons[0]}
                </small>
              </div>
            </div>
          ))
        ) : (
          <p>
            {!rows.length
              ? 'Include at least one reference in the project kit.'
              : skipped.length
                ? 'A gallery exception ruled out the matches.'
                : brief
                  ? 'No matches yet. Check your gallery phrases.'
                  : 'Enter a prompt to see every match.'}
          </p>
        )}
        <small>
          You’ll judge against the full set of matches. After you reveal the drafts, check which
          images Codex opened.
        </small>
      </div>
      {rows.length > ids.length && ids.length > 0 && (
        <div className="fd-line">
          <div>
            <b>Pack only the matches</b>
            <small>
              {only
                ? 'Other project items stay out of the test.'
                : 'Include all ' + rows.length + ' checked items to test selection.'}
            </small>
          </div>
          <Toggle label="Pack only the matches" on={only} change={setOnly} />
        </div>
      )}
      <small>
        The ZIP includes your prompt and selected material. Nothing runs until you start the test in
        a terminal. Running uses your Codex account and quota.
      </small>
    </Form>
  );
}

function ProjectKit({ project, gallery, close }) {
  const rows = useMemo(() => projectItems(project), [project]);
  const [task, setTask] = useState(
    isExample(gallery) ? rockPrompt : terms(gallery.scopes)[0] || '',
  );
  const [msg, setMsg] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const { matches, skipped } = evaluate(rows, task);
  const owner = (item) =>
    project.galleries.find((g) => g.items.some((x) => x.id === item.id))?.name;
  const connect = async (remove) => {
    setBusy(true);
    setMsg('');
    setError('');
    try {
      setMsg(await connectFolder(project, remove));
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    setBusy(true);
    setMsg('');
    setError('');
    try {
      if (await exportProject(project))
        setMsg(
          'Saved. Unzip the kit, then open its Tastecue folder as a new local project in Codex.',
        );
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog title="Use in Codex" cls="pg-kit" onClose={() => !busy && close()}>
      <div className="inner">
        <h3>
          {project.name} · {count(rows.length, 'reference')}
        </h3>
        <p>
          For each matching gallery, Codex is asked to review every checked reference and adapt the
          overall feel to your brief. Uncheck anything you want to leave out. Codex can send any
          file in the kit to its model provider.
        </p>
        <details className="pg-included">
          <summary>See everything in the kit</summary>
          {rows.map((item) => (
            <div key={item.id}>
              <Thumb item={item} />
              <div>
                <b>{item.title}</b>
                <small>{owner(item)}</small>
                {item.note && <p>{item.note}</p>}
                {item.content && <p>{item.content}</p>}
                {item.url && <p>{item.url}</p>}
              </div>
            </div>
          ))}
        </details>
        <div className="pg-lookup">
          <div className="fields">
            <label>
              Preview a task
              <input
                aria-label="Preview a project task"
                value={task}
                onChange={(e) => setTask(e.target.value)}
                maxLength={3000}
              />
            </label>
          </div>
          {matches.length ? (
            matches.map(({ item, reasons }) => (
              <div key={item.id}>
                <Thumb item={item} />
                <div>
                  <b>{item.title}</b>
                  <small>
                    {owner(item)} · {reasons[0]}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <p>
              {skipped.length
                ? 'A gallery exception ruled out these matches.'
                : 'No matches. Try a phrase from a gallery.'}
            </p>
          )}
          <Overlap project={project} task={task} />
          {isExample(gallery) && (
            <section className="sb-try">
              <span>
                {isMac
                  ? 'Connect a folder or open the unzipped kit in Codex. Send the prompt in a new chat.'
                  : 'Download the kit, unzip it and open its Tastecue folder in Codex. Send the prompt in a new chat.'}
              </span>
              <CopyPrompt text={task} key={task} />
            </section>
          )}
          <small>
            {matches.length > 0 && count(matches.length, 'reference') + ' matched. '}Codex can
            rephrase a request.
          </small>
        </div>
        {isMac && (
          <section className="pg-link">
            <h3>Connect a folder</h3>
            <p>
              Choose your Codex project. Check the folder and the standing rule before you confirm.
              Choose the same folder again to update it. The skill uses Node.js 18 or newer.
            </p>
            <div className="fd-actions">
              <button
                className="primary"
                disabled={busy || !rows.length}
                onClick={() => connect(false)}
              >
                <Folder />
                Choose folder…
              </button>
              <button className="inline" disabled={busy} onClick={() => connect(true)}>
                Remove from folder…
              </button>
            </div>
          </section>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {msg && (
          <p className="ok" role="status">
            {msg}
          </p>
        )}
        <h3>{isMac ? 'Or use a portable kit' : 'For a new project'}</h3>
        <p>
          Unzip the download. Open its Tastecue folder in Codex and start a fresh chat. It includes
          the local skill and a standing rule in <code>AGENTS.md</code>. Node.js 18 or newer is
          required.
        </p>
        <details>
          <summary>Connect an existing project from a terminal</summary>
          <p>
            Keep the unzipped folder outside your project. In a terminal in that folder, preview the
            connection with your project’s path.
          </p>
          <pre>node connect.cjs "/path/to/project"</pre>
          <p>
            Review the target folder and rule. To install, run the same command with{' '}
            <code>--apply</code>. It appends the rule once and adds the project skill. Start a fresh
            local chat after installation.
          </p>
        </details>
        <details>
          <summary>Test your own gallery</summary>
          <p>
            Save an image or writing brief as <code>brief.txt</code> in the unzipped kit. With
            Node.js 22+, Git and a signed-in Codex CLI, preview your test in a terminal there.
          </p>
          <pre>
            node Tests/compare.cjs --brief brief.txt --format photo --out "/path/to/new-folder"
          </pre>
          <p>
            For writing, use <code>--format copy</code>. Choose a new output folder outside any
            repository. Only <code>--run</code> starts the two sessions, using your Codex
            permissions and quota. Use trusted tasks. Open the resulting <code>Review.html</code> to
            judge both drafts blind.
          </p>
        </details>
        <details>
          <summary>View project rule</summary>
          <pre>{pilot.rule}</pre>
        </details>
        <p className="pg-warning">
          This is a snapshot. Refresh the folder or export again to update it. Keep private examples
          out of shared version control.
        </p>
      </div>
      <footer>
        <button className="light" onClick={close} disabled={busy}>
          Done
        </button>
        <button
          className={isMac ? 'light' : 'primary'}
          onClick={download}
          disabled={busy || !rows.length}
        >
          <Download />
          Download kit
        </button>
      </footer>
    </Dialog>
  );
}

function Tile({ it, edit, update, busy }) {
  return (
    <article className={'pg-tile' + (it.include ? '' : ' pg-excluded')}>
      <button
        className="pg-pic"
        type="button"
        onClick={(event) => {
          if (event.detail && !it.image && window.getSelection()?.isCollapsed === false) return;
          edit();
        }}
        aria-label={'Edit ' + it.title}
      >
        {it.image ? (
          <img src={it.image} alt={it.title} draggable="false" />
        ) : (
          <div>
            <Quote />
            <p>{it.content || it.note}</p>
          </div>
        )}
        <i>
          <Pencil />
        </i>
      </button>
      <div className="pg-tile-body">
        <div className="fd-line">
          <button type="button" className="pg-item-name" title={it.title} onClick={edit}>
            {it.title}
          </button>
          <IconButton
            label={'Prioritize ' + it.title}
            aria-pressed={it.favorite}
            disabled={busy}
            onClick={() => update({ favorite: !it.favorite })}
          >
            <Star />
          </IconButton>
        </div>
        {it.note && (it.image || it.content) ? (
          <button className="pg-note" type="button" onClick={edit}>
            {it.note}
          </button>
        ) : (
          <button type="button" className="pg-note empty" onClick={edit}>
            {it.note ? 'Edit note' : 'Add a note'}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          className="pg-include"
          role="checkbox"
          aria-checked={it.include}
          aria-label={'Include ' + it.title}
          onClick={() => update({ include: !it.include })}
        >
          <i>{it.include && <Check />}</i>
          {it.include ? 'In project kit' : 'Keep private'}
        </button>
      </div>
    </article>
  );
}

async function folderEntries(dir) {
  const reader = dir.createReader(),
    selected = [];
  for (;;) {
    const entries = await new Promise((ok, fail) => reader.readEntries(ok, fail));
    if (!entries.length) break;
    for (const entry of entries) {
      if (
        entry.isFile &&
        !entry.name.startsWith('.') &&
        /\.(jpe?g|png|webp|gif|avif)$/i.test(entry.name)
      ) {
        selected.push(await new Promise((ok, fail) => entry.file(ok, fail)));
        if (selected.length > 48) throw Error('Choose up to 48 images at a time.');
      }
    }
  }
  if (!selected.length) throw Error('No supported images at the top level of that folder.');
  return selected.sort((a, b) => a.name.localeCompare(b.name));
}

export function Galleries({
  projects,
  library,
  words,
  saveWords,
  initial,
  startWords,
  welcome,
  close,
  save,
  busy,
  review,
}) {
  const [firstVisit, setFirstVisit] = useState(() => {
    if (!welcome) return false;
    try {
      return localStorage.getItem('tastecue-welcome-v1') !== 'seen';
    } catch {
      return true;
    }
  });
  const finishWelcome = () => {
    setFirstVisit(false);
    try {
      localStorage.setItem('tastecue-welcome-v1', 'seen');
    } catch {
      // Declining browser storage should never block a choice.
    }
  };
  const [projectId, setProject] = useState(initial ? projects[0]?.id || '' : ''),
    [galleryId, setGallery] = useState('');
  const project = projects.find((p) => p.id === projectId);
  const gallery = project?.galleries.find((g) => g.id === galleryId) || project?.galleries[0];
  // Show the outer dialog before opening a nested dialog from a deep link or study.
  // Otherwise showModal() stacks the project browser on top of the requested sheet.
  useEffect(() => {
    if (initial) setModal({ kind: 'seed', seed: initial });
    else if (startWords) setModal({ kind: 'words' });
  }, [initial, startWords]);
  const [modal, setModal] = useState(null),
    [err, setErr] = useState(''),
    [notice, setNotice] = useState('');
  const [reading, setReading] = useState(false),
    [over, setOver] = useState(false);
  const picker = useRef(),
    depth = useRef(0),
    lock = useRef(false),
    panel = useRef();
  const active = busy || reading;
  const open = (v) => {
    setModal(v);
    setErr('');
    setOver(false);
    depth.current = 0;
    setNotice('');
  };
  const hide = () => open(null);
  const goTo = (p, g) => {
    setProject(p?.id || '');
    setGallery(g?.id || '');
    hide();
    if (panel.current) panel.current.scrollTop = 0;
  };
  const run = async (fn) => {
    if (lock.current) return;
    lock.current = true;
    setErr('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setErr(e.message || String(e));
    } finally {
      lock.current = false;
      setReading(false);
    }
  };
  const island = projects.find((p) => p.galleries.some(isExample));
  const startIsland = (showDrafts = false) =>
    run(async () => {
      const p = newIsland(uniqueName(projects, sampleName));
      await save([p, ...projects]);
      goTo(p, p.galleries[0]);
      if (showDrafts) {
        finishWelcome();
        open({ kind: 'island', fromStart: true });
      }
    });
  const openSample = (board) => {
    if (!board) return startIsland();
    return run(async () => {
      const g = {
        id: 'sample-' + board.id,
        name: board.name,
        scopes: starterTerms(board),
        skip: board.type === 'photo' ? 'Passport photos, Medical diagrams' : '',
        items: fromBoard(board),
      };
      const p = { id: crypto.randomUUID(), name: uniqueName(projects, board.name), galleries: [g] };
      await save([p, ...projects]);
      goTo(p, g);
    });
  };
  const changeProject = async (p) => save(projects.map((x) => (x.id === p.id ? p : x)));
  const changeGallery = async (g) =>
    changeProject({ ...project, galleries: project.galleries.map((x) => (x.id === g.id ? g : x)) });
  const changeItems = async (items) => changeGallery({ ...gallery, items });
  const newItems = async (items) => {
    await changeItems([...items, ...gallery.items]);
    hide();
    setNotice('Added ' + count(items.length, 'reference') + ' to ' + gallery.name + '.');
  };
  const update = (it, patch) =>
    run(async () => {
      await changeItems(gallery.items.map((i) => (i.id === it.id ? { ...i, ...patch } : i)));
    });
  const setup = ({ isNew, name, title, scopes, skip, seed }) =>
    run(async () => {
      const edit = modal.kind === 'settings';
      if (
        (edit || isNew) &&
        projects.some(
          (p) =>
            p.name.toLowerCase() === name.trim().toLowerCase() && (!edit || p.id !== project.id),
        )
      )
        throw Error('Choose a unique project name.');
      const g = {
        id: edit ? gallery.id : crypto.randomUUID(),
        name: title.trim(),
        scopes,
        skip,
        items: edit ? gallery.items : seed ? fromBoard(seed) : [],
      };
      const p = isNew
        ? { name: name.trim(), id: crypto.randomUUID(), galleries: [g] }
        : {
            ...project,
            name: edit ? name.trim() : project.name,
            galleries: edit
              ? project.galleries.map((x) => (x.id === g.id ? g : x))
              : [...project.galleries, g],
          };
      if (isNew) await save([p, ...projects]);
      else await changeProject(p);
      goTo(p, g);
    });
  const remove = () =>
    run(async () => {
      const remaining = project.galleries.filter((x) => x.id !== gallery.id);
      if (remaining.length) {
        await changeProject({ ...project, galleries: remaining });
        goTo(project, remaining[0]);
      } else {
        const other = projects.filter((x) => x.id !== project.id);
        await save(other);
        goTo(other[0]);
      }
    });
  async function loadFiles(files) {
    if (!files.length) throw Error('Choose one or more images or text files.');
    if (files.length > 48) throw Error('Choose up to 48 images at a time.');
    setReading(true);
    const rows = [];
    let length = 0;
    for (const f of files) {
      const parsed = await fromFile(f);
      if (parsed.video)
        throw Error('Choose a still. For a video, keep a frame in My library and copy it here.');
      if (parsed.url)
        throw Error('Paste a passage or an image. Save web links with notes in My library.');
      const v = freshItem(parsed);
      length += v.image.length + v.content.length;
      if (length > 48 * 1024 * 1024)
        throw Error('This group exceeds 48 MB. Use fewer or smaller images.');
      rows.push(v);
    }
    await newItems(rows);
  }
  function receive(transfer) {
    if (active || modal || !gallery) return;
    const files = [...transfer.files],
      items = [...transfer.items];
    const entries = items.map((x) => x.webkitGetAsEntry?.()).filter(Boolean);
    const dirs = entries.filter((x) => x.isDirectory);
    const raw = transfer.getData('text/plain');
    run(async () => {
      if (dirs.length) {
        if (dirs.length !== 1 || entries.length !== 1)
          throw Error('Drop a single folder of images at a time.');
        setReading(true);
        await loadFiles(await folderEntries(dirs[0]));
      } else if (files.length) await loadFiles(files);
      else {
        const x = fromText(raw);
        if (x.url)
          throw Error('Paste the image or a passage, or save a link with a note in My library.');
        await newItems([freshItem(x)]);
      }
    });
  }
  useEffect(() => {
    function paste(e) {
      if (modal || !project || e.target.closest?.('input,textarea,[contenteditable]')) return;
      e.preventDefault();
      receive(e.clipboardData);
    }
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  });
  const common = { busy: active, error: err, close: hide };
  const action = (it) => open({ kind: 'item', item: it });
  const forAgent = useMemo(() => withWords(project, words, pics), [project, words]);
  const changeWords = (book) => run(() => saveWords(book));
  const included = useMemo(() => (forAgent ? projectItems(forAgent).length : 0), [forAgent]);
  const hasLibrary = library.some(usable);
  const triggers = gallery ? terms(gallery.scopes) : [];
  const shown = gallery
    ? [...gallery.items].sort((a, b) => Number(b.favorite) - Number(a.favorite))
    : [];
  return (
    <Dialog
      title="Project galleries"
      hideTitle
      cls="pg-panel"
      onClose={() => !modal && !active && close()}
    >
      <div
        className="pg-root"
        ref={panel}
        onDragEnter={(e) => {
          if (!gallery || modal || active) return;
          e.preventDefault();
          e.stopPropagation();
          depth.current++;
          setOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (gallery && !modal) e.dataTransfer.dropEffect = 'copy';
        }}
        onDragLeave={(e) => {
          e.stopPropagation();
          if (--depth.current <= 0) {
            depth.current = 0;
            setOver(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          depth.current = 0;
          setOver(false);
          receive(e.dataTransfer);
        }}
      >
        <header className="fd-head" data-focus tabIndex={-1}>
          <div className="fd-wrap fd-line">
            <div className="fd-sign">
              <img alt="" src={mark} />
              <b>Tastecue</b>
              {project && (
                <button
                  className="fd-learn gh-back"
                  type="button"
                  disabled={active}
                  onClick={() => goTo()}
                  aria-label="Back to Gallery"
                >
                  <ArrowLeft /> Gallery
                </button>
              )}
            </div>
            <div className="fd-actions">
              {project && (
                <button
                  type="button"
                  className="fd-learn wc-nav"
                  aria-label="My words"
                  title="My words"
                  disabled={active}
                  onClick={() => open({ kind: 'words' })}
                >
                  <FolderHeart />
                  <span>My words</span>
                </button>
              )}
              <button
                type="button"
                className="fd-learn"
                aria-label="Read the skill"
                title="Read the skill"
                disabled={active}
                onClick={() => open({ kind: 'method' })}
              >
                <BookOpen />
                <span>Read the skill</span>
              </button>
              <button className="light mini" disabled={active} onClick={review}>
                <ScanLine />
                First drafts
              </button>
              <button
                type="button"
                className="fd-learn pg-to-library"
                aria-label="Reference library"
                title="Reference library"
                onClick={close}
                disabled={active}
              >
                <Library />
                <span>Library</span>
              </button>
            </div>
          </div>
        </header>
        <div className="fd-wrap pg-workspace">
          {project ? (
            <>
              <div className="pg-project fd-line">
                <div className="fd-actions pg-switcher">
                  <Folder />
                  <select
                    aria-label="Current project"
                    disabled={active}
                    value={project.id}
                    onChange={(e) => goTo(projects.find((x) => x.id === e.target.value))}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
                <div className="fd-actions">
                  <button
                    className="light"
                    disabled={active}
                    onClick={() => open({ kind: 'compare' })}
                  >
                    <ScanLine />
                    Compare drafts
                  </button>
                  <button
                    className="primary"
                    onClick={() => open({ kind: 'kit' })}
                    disabled={active}
                  >
                    <Download />
                    Use in Codex
                  </button>
                </div>
              </div>
              <ProjectWords
                book={words}
                project={project}
                busy={active}
                open={() => open({ kind: 'words' })}
                change={changeWords}
              />
              <nav className="pg-tabs" aria-label="Project galleries">
                {project.galleries.map((g) => (
                  <button
                    type="button"
                    key={g.id}
                    aria-current={g.id === gallery.id ? 'page' : undefined}
                    disabled={active}
                    aria-label={'Gallery ' + g.name}
                    onClick={() => goTo(project, g)}
                  >
                    <span>{g.name}</span>
                    <small>{g.items.length}</small>
                  </button>
                ))}
                <button
                  type="button"
                  className="pg-new"
                  onClick={() => open({ kind: 'add' })}
                  disabled={active}
                >
                  <Plus />
                  New gallery
                </button>
                <button
                  type="button"
                  className="pg-new"
                  onClick={() => open({ kind: 'samples' })}
                  disabled={active}
                >
                  <Sparkles />
                  Samples
                </button>
              </nav>
              <div className="pg-summary">
                <Ribbon id="shelf" />
                <div className="fd-line">
                  <div>
                    <h1>{gallery.name}</h1>
                    <div className="pg-triggers">
                      <span>Use for</span>
                      {triggers.slice(0, 3).map((x) => (
                        <b key={x}>{x}</b>
                      ))}
                      {triggers.length > 3 && (
                        <button
                          type="button"
                          className="inline"
                          onClick={() => open({ kind: 'settings' })}
                        >
                          +{triggers.length - 3} more
                        </button>
                      )}
                    </div>
                    {gallery.skip && <p>Skip for {gallery.skip}</p>}
                  </div>
                  <IconButton
                    label="Gallery settings"
                    onClick={() => open({ kind: 'settings' })}
                    disabled={active}
                  >
                    <Settings2 />
                  </IconButton>
                </div>
                {isExample(gallery) && <IslandPrompt view={() => open({ kind: 'island' })} />}
              </div>
              <div className="pg-operations fd-line">
                <div>
                  <b>{count(gallery.items.length, 'reference')}</b>
                  <small>{count(included, 'item')} in the project kit</small>
                </div>
                <div className="fd-actions">
                  {hasLibrary && (
                    <button
                      type="button"
                      disabled={active}
                      className="light mini"
                      onClick={() => open({ kind: 'borrow' })}
                    >
                      <Library />
                      My library
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={active}
                    className="light mini"
                    onClick={() => action(null)}
                  >
                    <Quote />
                    Add text
                  </button>
                  <button
                    type="button"
                    disabled={active}
                    className="light mini"
                    onClick={() => picker.current.click()}
                  >
                    <ImagePlus />
                    Add files
                  </button>
                  <input
                    hidden
                    type="file"
                    multiple
                    ref={picker}
                    accept="image/png,image/jpeg,image/webp,image/avif,image/gif,.md,.txt,.css,.js,.ts,.py,.swift"
                    onChange={(e) => {
                      const files = [...e.target.files];
                      e.target.value = '';
                      if (files.length) run(() => loadFiles(files));
                    }}
                  />
                </div>
              </div>
              {!modal && err && (
                <div className="fd-warn" role="alert">
                  {err}
                </div>
              )}
              {reading && (
                <p className="pg-message" role="status">
                  Reading the selection…
                </p>
              )}
              {notice && (
                <p className="pg-message" role="status">
                  {notice}
                </p>
              )}
              <div className="pg-grid">
                {shown.map((it) => (
                  <Tile
                    it={it}
                    key={it.id}
                    edit={() => action(it)}
                    busy={active}
                    update={(patch) => update(it, patch)}
                  />
                ))}
                <button
                  className={'pg-drop' + (!gallery.items.length ? ' pg-empty' : '')}
                  disabled={active}
                  type="button"
                  onClick={() => picker.current.click()}
                >
                  <span>
                    <Images />
                  </span>
                  <b>Drop images or a folder</b>
                  <small>Or paste an image or text. Folder drops keep top-level images only.</small>
                </button>
              </div>
              <p className="pg-foot">
                <LockKeyhole />
                No live sharing. A kit includes the checked items across this project. Star
                favorites to put them first when matches tie.
              </p>
            </>
          ) : (
            <>
              {!modal && err && (
                <div className="fd-warn" role="alert">
                  {err}
                </div>
              )}
              {firstVisit ? (
                <Start
                  busy={active}
                  photo={highNoon.refs[0].image}
                  passage={sonnets.refs[0].text.split(/\\n|\n/)[0]}
                  demo={() => startIsland(true)}
                  create={() => {
                    finishWelcome();
                    open({ kind: 'new' });
                  }}
                  skip={finishWelcome}
                />
              ) : (
                <GalleryHome
                  {...{ projects, highNoon, sonnets, words }}
                  busy={active}
                  create={() => open({ kind: 'new' })}
                  start={openSample}
                  openProject={goTo}
                  game={() => open({ kind: 'words', start: true })}
                />
              )}
            </>
          )}
        </div>
        {over && (
          <div className="pg-over">
            <div>
              <ImagePlus />
              <b>Add to {gallery.name}</b>
              <small>The original files stay where they are.</small>
            </div>
          </div>
        )}
        {['new', 'add', 'settings', 'seed'].includes(modal?.kind) && (
          <Setup {...{ modal, project, projects, gallery, common, remove }} save={setup} />
        )}
        {modal?.kind === 'island' && (
          <IslandResults
            fromStart={modal.fromStart}
            close={hide}
            useKit={() => open({ kind: 'kit' })}
          />
        )}
        {modal?.kind === 'samples' && (
          <Dialog title="Sample galleries" cls="pg-choose" onClose={hide}>
            <div className="inner pg-examples">
              <IslandChoice
                start={() => startIsland()}
                busy={active}
                reopen={island ? () => goTo(island, island.galleries.find(isExample)) : null}
              />
              {err && <p role="alert">{err}</p>}
              {starters.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => open({ kind: 'seed', seed: board })}
                >
                  <Strip board={board} />
                  <div className="fd-line">
                    <b>{board.name}</b>
                    <Plus />
                  </div>
                </button>
              ))}
            </div>
          </Dialog>
        )}
        {modal?.kind === 'sublime' && (
          <Dialog
            title="Two ways to see sublime"
            hideTitle
            cls="fd-panel"
            onClose={() => open({ kind: 'words', start: false })}
          >
            <Sublime close={() => open({ kind: 'words', start: false })} />
          </Dialog>
        )}
        {modal?.kind === 'words' && (
          <WordFolder
            test={() => open({ kind: 'sublime' })}
            book={words}
            save={saveWords}
            project={project}
            busy={active}
            close={hide}
            start={modal.start}
          />
        )}
        {modal?.kind === 'method' && (
          <Dialog title="The Tastecue skill" cls="pg-method" onClose={hide}>
            <Method />
          </Dialog>
        )}
        {modal?.kind === 'borrow' && (
          <Borrow common={common} items={library} apply={(items) => run(() => newItems(items))} />
        )}
        {modal?.kind === 'compare' && (
          <CompareDrafts project={forAgent} gallery={gallery} close={hide} />
        )}
        {modal?.kind === 'kit' && <ProjectKit project={forAgent} gallery={gallery} close={hide} />}
        {modal?.kind === 'item' && (
          <EditItem
            {...{ modal, common }}
            remove={() =>
              run(async () => {
                await changeItems(gallery.items.filter((x) => x.id !== modal.item.id));
                hide();
              })
            }
            save={(it) =>
              run(async () => {
                if (modal.item) {
                  await changeItems(gallery.items.map((x) => (x.id === it.id ? it : x)));
                  hide();
                } else await newItems([it]);
              })
            }
          />
        )}
      </div>
    </Dialog>
  );
}
