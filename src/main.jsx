import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  X,
  Plus,
  Heart,
  PanelLeft,
  Search,
  Folder,
  ChevronsUpDown,
  Sparkles,
  Plug,
  LayoutGrid,
  ArrowDownUp,
  Check,
  BookOpen,
  Ellipsis,
  Inbox,
  GalleryHorizontalEnd,
  Columns2,
  ImagePlus,
  Settings,
} from 'lucide-react';
import { defaults, terms, sorted, shareable } from './model.mjs';
import { samples } from './samples.js';
import { isMac, native, readLibrary, saveLibrary, fromTransfer } from './store.js';
import { IconButton, Popup, Thumb, Empty, Detail, Preview, Dialog } from './parts.jsx';
import { Ribbon } from './glints.jsx';
import { Editor, GroupEditor } from './editor.jsx';
import { Settings as LibrarySettings, Connections } from './settings.jsx';
import mark from '../art/mark.svg';
import './style.css';
import './detail.css';
import './sheets.css';
import './responsive.css';
import { Study } from './study.jsx';
import { FirstDrafts } from './first.jsx';
import readingRoom from '../evals/writing/index.json';
import sonnets from '../evals/writing/sonnets.json';
import { Galleries } from './galleries.jsx';
import { Sublime } from './sublime.jsx';

function App() {
  const [state, setState] = useState(null),
    [fatal, setFatal] = useState('');
  const [status, setStatus] = useState({});
  const [filter, setFilter] = useState('all'),
    [query, setQuery] = useState(''),
    [sort, setSort] = useState('new');
  const [selected, setSelected] = useState(''),
    [task, setTask] = useState(null);
  const [mobile, setMobile] = useState('list'),
    [collapsed, setCollapsed] = useState(false);
  const [drag, setDrag] = useState(false),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState('');
  const timer = useRef(),
    dragDepth = useRef(0),
    writing = useRef(false);
  const [modal, setModal] = useState(null);
  const search = useRef(),
    list = useRef();
  const example = state?.mode === 'examples';
  const groups = example ? defaults : state?.collections || [];
  const items = example
    ? samples.map((i) => ({ ...i, favorite: state.stars[i.id] ?? i.favorite }))
    : state?.items || [];
  const matches = sorted(items, query, filter, sort, groups);
  const item = matches.find((x) => x.id === selected) || matches[0];
  const group = (id) => groups.find((c) => c.id === id);
  const label =
    filter === 'all'
      ? 'All references'
      : filter === 'fav'
        ? 'Favorites'
        : filter === 'share'
          ? 'For agents'
          : group(filter)?.name || 'Unfiled';
  const hasAgent = [status.codex, status.claude].some((v) => v === 'on' || v === 'previous');
  const notice = (message) => {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3200);
  };
  const changeMobile = (mode) => {
    setMobile(mode);
    if (mode === 'nav') setToast('');
  };
  const hide = () => setModal(null);
  const refresh = async () => {
    if (!isMac) return {};
    const next = await native('status');
    setStatus(next);
    return next;
  };
  const save = async (patch) => {
    if (writing.current) throw Error('A save is still in progress.');
    writing.current = true;
    setBusy(true);
    try {
      const data = await saveLibrary({ ...state, ...patch });
      setState(data);
      return data;
    } catch (e) {
      throw Error(e.message || String(e));
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  const attempt = async (action) => {
    try {
      await action();
    } catch (e) {
      notice(e.message || String(e));
    }
  };
  const navigate = (next = 'all', id = '') => {
    setQuery('');
    setFilter(next);
    setSelected(id);
    setTask(null);
    changeMobile(id ? 'detail' : 'list');
    list.current?.scrollTo(0, 0);
  };
  const select = (i) => {
    setSelected(i.id);
    setTask(null);
    changeMobile('detail');
  };
  const changeMode = (mode) =>
    attempt(async () => {
      if (mode !== state.mode) await save({ mode });
      navigate();
      hide();
    });
  const favorite = (i) =>
    attempt(async () => {
      if (example) await save({ stars: { ...state.stars, [i.id]: !i.favorite } });
      else
        await save({
          items: state.items.map((x) => (x.id === i.id ? { ...x, favorite: !i.favorite } : x)),
        });
    });
  const add = (seed = {}) => {
    setDrag(false);
    dragDepth.current = 0;
    setModal({
      name: 'edit',
      seed: { collection: state.collections.some((c) => c.id === filter) ? filter : '', ...seed },
    });
  };
  const edit = () => {
    if (example)
      add({
        ...item,
        collection: state.collections.some((c) => c.id === item.collection) ? item.collection : '',
        id: crypto.randomUUID(),
        share: false,
      });
    else setModal({ name: 'edit', seed: item, existing: true });
  };
  const tryTask = (useSelection = false) => {
    const phrase = terms(item?.scopes)[0];
    setTask(
      example && (!useSelection || item?.id === 'sample-player')
        ? 'Design a music player'
        : useSelection && phrase
          ? phrase
          : '',
    );
    changeMobile('detail');
  };
  const focusSearch = () => {
    changeMobile('list');
    setTask(null);
    requestAnimationFrame(() => {
      search.current?.focus();
      search.current?.select();
    });
  };
  const transfer = (data) =>
    attempt(async () => {
      const seed = await fromTransfer(data);
      if (seed) add(seed);
    });
  const connect = () => setModal({ name: 'connect' });
  const settings = () => setModal({ name: 'settings' });
  const openCollection = (initial) => setModal({ name: 'group', initial });

  useEffect(() => {
    readLibrary()
      .then((data) => {
        setState(data);
        if (location.hash === '#sublime') setModal({ name: 'sublime' });
        else if (location.hash === '#drafts' || location.hash === '#reading')
          setModal({ name: 'review', reading: location.hash === '#reading' });
        else if (
          location.hash !== '#library' &&
          (data.revision === 0 ||
            data.projects.length ||
            data.words.hidden ||
            data.words.step ||
            location.hash === '#projects' ||
            location.hash === '#words')
        )
          setModal({
            name: 'galleries',
            words: location.hash === '#words',
            welcome: !location.hash && data.revision === 0 && data.projects.length === 0,
          });
        refresh().catch((e) => notice(String(e)));
      })
      .catch((e) => setFatal(e.message || String(e)));
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (modal) {
      setDrag(false);
      dragDepth.current = 0;
    }
  }, [modal]);
  // A native menu command can arrive as soon as an editor closes, before passive effects run.
  useLayoutEffect(() => {
    if (!state) return;
    const paste = (e) => {
      if (modal || e.target.closest?.('input,textarea,[contenteditable]')) return;
      e.preventDefault();
      transfer(e.clipboardData);
    };
    const key = (e) => {
      if (modal || e.defaultPrevented || e.isComposing) return;
      const cmd = e.metaKey || e.ctrlKey;
      const v = e.key.toLowerCase(),
        typing = e.target.closest?.('input,textarea,select,[contenteditable]');
      if (cmd && ['n', 'k', 'j', ','].includes(v)) {
        e.preventDefault();
        if (v === 'n') add();
        if (v === 'k') focusSearch();
        if (v === 'j') tryTask();
        if (v === ',') settings();
        return;
      }
      if (v === 'escape') {
        if (task !== null) {
          setTask(null);
          changeMobile('list');
        } else if (query) {
          setQuery('');
          search.current?.blur();
        } else changeMobile('list');
        return;
      }
      if (!cmd && v === '/' && !typing) {
        e.preventDefault();
        focusSearch();
      }
      if (v === 'enter' && e.target === search.current && item) {
        e.preventDefault();
        search.current.blur();
        select(item);
      }
      if (task !== null || !item || (typing && e.target !== search.current) || cmd || e.altKey)
        return;
      if (v === 'arrowdown' || v === 'arrowup') {
        e.preventDefault();
        const pos = matches.indexOf(item),
          n = matches[pos + (v === 'arrowdown' ? 1 : -1)];
        if (n) {
          setSelected(n.id);
          list.current
            ?.querySelector('[data-item="' + n.id + '"]')
            ?.scrollIntoView({ block: 'nearest' });
        }
      }
    };
    window.tastecueAction = (a) => {
      if (modal) return;
      if (a === 'new') add();
      if (a === 'search') focusSearch();
      if (a === 'try') tryTask();
      if (a === 'settings') settings();
    };
    window.addEventListener('paste', paste);
    window.addEventListener('keydown', key);
    return () => {
      delete window.tastecueAction;
      window.removeEventListener('paste', paste);
      window.removeEventListener('keydown', key);
    };
  });
  if (fatal)
    return (
      <Empty
        title="Couldn’t open this library"
        caption={fatal}
        label="Try again"
        action={() => location.reload()}
      />
    );
  if (!state)
    return (
      <div className="loading">
        <img src={mark} alt="Opening Tastecue" />
      </div>
    );
  const nav = (id, text, icon, count) => (
    <button
      key={id}
      className={'navbtn ' + (filter === id && task === null ? 'active' : '')}
      onClick={() => navigate(id)}
      aria-current={filter === id && task === null ? 'page' : undefined}
    >
      {icon}
      <span>{text}</span>
      {count !== undefined && <small>{count}</small>}
    </button>
  );
  const selectedGroup = group(item?.collection);
  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    dragDepth.current = 0;
    if (!modal) transfer(e.dataTransfer);
  };
  const favCount = items.filter((x) => x.favorite).length;
  return (
    <div
      className={'app mobile-' + mobile + (collapsed ? ' collapsed' : '')}
      onDragEnter={(e) => {
        e.preventDefault();
        if (!modal) {
          dragDepth.current++;
          setDrag(true);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!modal) e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={() => {
        if (--dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDrag(false);
        }
      }}
      onDrop={onDrop}
    >
      {mobile === 'nav' && (
        <button className="scrim" aria-label="Hide sidebar" onClick={() => changeMobile('list')} />
      )}
      <aside className="side">
        <header className="brand">
          <img src={mark} alt="" />
          <strong>Tastecue</strong>
          <IconButton
            label="Collapse sidebar"
            className="collapser"
            onClick={() => setCollapsed(true)}
          >
            <PanelLeft />
          </IconButton>
          <IconButton
            label="Close sidebar"
            className="nav-close"
            onClick={() => changeMobile('list')}
          >
            <X />
          </IconButton>
        </header>
        <button
          className="add primary"
          aria-label="Add reference"
          aria-keyshortcuts="Meta+N Control+N"
          onClick={() => add()}
        >
          <Plus />
          <span>Add reference</span>
          <kbd>⌘ N</kbd>
        </button>
        <nav>
          {nav('all', 'All references', <LayoutGrid />, items.length)}
          {nav('fav', 'Favorites', <Heart />, favCount)}
          <button
            className="navbtn pg-launch"
            aria-label="Project galleries"
            onClick={() => setModal({ name: 'galleries' })}
          >
            <GalleryHorizontalEnd />
            <span>Project galleries</span>
          </button>
          <button className="navbtn fd-launch" onClick={() => setModal({ name: 'review' })}>
            <Columns2 />
            <span>First drafts</span>
          </button>
          <button
            className={'navbtn testnav ' + (task !== null ? 'active' : '')}
            onClick={() => tryTask()}
          >
            <Sparkles />
            <span>Try a task</span>
          </button>
        </nav>
        <div className="groups">
          <div className="split side-label">
            <span>Collections</span>
            <IconButton label="New collection" onClick={() => openCollection()}>
              <Plus />
            </IconButton>
          </div>
          <div className="folders">
            {groups.map((g) => (
              <div key={g.id} className="folder-row">
                {nav(
                  g.id,
                  g.name,
                  <Folder className={g.color} />,
                  items.filter((x) => x.collection === g.id).length,
                )}
                {!example && (
                  <IconButton
                    label={'Edit ' + g.name}
                    className="folder-edit"
                    onClick={() => openCollection(g)}
                  >
                    <Ellipsis />
                  </IconButton>
                )}
              </div>
            ))}
            {items.some((i) => !i.collection) &&
              nav('', 'Unfiled', <Inbox />, items.filter((i) => !i.collection).length)}
          </div>
        </div>
        <div className="air">
          <Ribbon />
          <button className="drop-mini" onClick={() => add()}>
            <ImagePlus /> Drop or paste here
          </button>
        </div>
        <div className="bottom">
          <button className="navbtn" onClick={connect}>
            <Plug />
            <span>Connect agents</span>
            {hasAgent && <i className="online" aria-label="Connected" />}
          </button>
          <button className="navbtn" onClick={settings}>
            <Settings />
            <span>Settings</span>
          </button>
          <Popup
            className="profile"
            label="Switch library"
            trigger={
              <>
                <div className="avatar">{example ? <GalleryHorizontalEnd /> : <BookOpen />}</div>
                <div>
                  <b>{example ? 'Sample library' : 'My library'}</b>
                  <small>{example ? 'Explore examples' : 'Saved locally'}</small>
                </div>
                <ChevronsUpDown />
              </>
            }
          >
            <button onClick={() => changeMode('personal')}>
              <BookOpen /> My library{!example && <Check />}
            </button>
            <button onClick={() => changeMode('examples')}>
              <GalleryHorizontalEnd /> Samples{example && <Check />}
            </button>
          </Popup>
        </div>
      </aside>
      <section className="middle" aria-label="References">
        <div className="list-head">
          <div className="split list-line">
            <IconButton
              label="Open sidebar"
              className="opener"
              onClick={() => {
                setCollapsed(false);
                changeMobile('nav');
              }}
            >
              <PanelLeft />
            </IconButton>
            <h2>{label}</h2>
            <IconButton label="New reference" className="quickadd" onClick={() => add()}>
              <Plus />
            </IconButton>
            <Popup className="order" label="Sort references" trigger={<ArrowDownUp />}>
              {[
                ['new', 'Newest first'],
                ['old', 'Oldest first'],
                ['name', 'Title A–Z'],
              ].map(([k, v]) => (
                <button key={k} onClick={() => setSort(k)}>
                  {v}
                  {sort === k && <Check />}
                </button>
              ))}
            </Popup>
          </div>
          <div className="search">
            <Search />
            <input
              placeholder="Search references"
              aria-label="Search references"
              value={query}
              ref={search}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected('');
                setTask(null);
                list.current?.scrollTo(0, 0);
              }}
            />
            {query ? (
              <IconButton
                label="Clear search"
                onClick={() => {
                  setQuery('');
                  focusSearch();
                }}
              >
                <X />
              </IconButton>
            ) : (
              <kbd>⌘ K</kbd>
            )}
          </div>
        </div>
        <div className="list" ref={list}>
          {matches.map((i) => (
            <button
              data-item={i.id}
              title={i.title}
              type="button"
              key={i.id}
              className={'row ' + (i === item && task === null ? 'selected' : '')}
              aria-current={i === item && task === null ? 'true' : undefined}
              onClick={() => select(i)}
            >
              <Thumb item={i} />
              <div className="row-info">
                <b>{i.title}</b>
                <small>{group(i.collection)?.name || 'Unfiled'}</small>
              </div>
              {i.favorite ? (
                <Heart className="minifav" />
              ) : !example && i.share ? (
                <Sparkles className="minishare" />
              ) : null}
            </button>
          ))}
          {!matches.length && (
            <Empty
              icon={<Search />}
              title={
                query
                  ? 'No matches'
                  : filter === 'fav'
                    ? 'No favorites yet'
                    : filter === 'share'
                      ? 'No enabled items'
                      : 'No references yet'
              }
              caption={
                query
                  ? 'Try another search.'
                  : filter === 'fav'
                    ? 'Tap the heart on a reference.'
                    : filter === 'share'
                      ? 'Turn on agent access on a reference.'
                      : 'Drop something you like here.'
              }
              label={
                query
                  ? 'Clear search'
                  : filter === 'fav' || filter === 'share'
                    ? 'All references'
                    : 'Add reference'
              }
              action={() =>
                query ? setQuery('') : filter === 'fav' || filter === 'share' ? navigate() : add()
              }
            />
          )}
        </div>
      </section>
      <main className="right" aria-label={task !== null ? 'Agent preview' : 'Reference details'}>
        {task !== null ? (
          <Preview
            items={items}
            example={example}
            query={task}
            setQuery={setTask}
            onStudy={() => setModal({ name: 'study' })}
            onClose={() => {
              setTask(null);
              changeMobile('list');
            }}
            onSelect={(i) => navigate('all', i.id)}
            notice={notice}
          />
        ) : item ? (
          <Detail
            key={item.id}
            item={item}
            group={selectedGroup}
            example={example}
            back={() => changeMobile('list')}
            onFavorite={() => favorite(item)}
            onTest={() => tryTask(true)}
            onEdit={edit}
            onRemove={() => setModal({ name: 'delete', item })}
            onZoom={() => setModal({ name: 'zoom', item })}
            notice={notice}
            onShare={(share) => {
              if (!shareable(item)) return edit();
              attempt(async () => {
                await save({
                  items: state.items.map((x) => (x.id === item.id ? { ...x, share } : x)),
                });
                notice(share ? 'Included in agent matches' : 'Removed from future matches');
              });
            }}
          />
        ) : (
          <Empty
            title={!items.length ? 'What catches your eye?' : 'No reference selected'}
            caption={
              !items.length
                ? 'Drop an image, paste a snippet or save a link. Give your agent one thing to borrow and say when it fits.'
                : 'Choose a different collection or add a reference.'
            }
            label={!items.length ? 'Add your first reference' : 'All references'}
            action={() => (!items.length ? add() : navigate())}
          />
        )}
      </main>
      {modal?.name === 'edit' && (
        <Editor
          seed={modal.seed}
          existing={modal.existing}
          onClose={hide}
          collections={state.collections}
          busy={busy}
          onSave={async (x, newGroup) => {
            const next = modal.existing
              ? state.items.map((i) => (i.id === x.id ? x : i))
              : [x, ...state.items];
            await save({
              mode: 'personal',
              items: next,
              collections: newGroup ? [...state.collections, newGroup] : state.collections,
            });
            hide();
            navigate('all', x.id);
            notice(modal.existing ? 'Changes saved' : 'Saved to My library');
          }}
        />
      )}
      {modal?.name === 'group' && (
        <GroupEditor
          initial={modal.initial}
          busy={busy}
          collections={state.collections}
          onClose={hide}
          onSave={async (c) => {
            await save({
              mode: 'personal',
              collections: modal.initial
                ? state.collections.map((g) => (g.id === c.id ? c : g))
                : [...state.collections, c],
            });
            hide();
            navigate(c.id);
            notice('Collection saved to My library');
          }}
          onDelete={async (c) => {
            await save({
              collections: state.collections.filter((g) => g.id !== c.id),
              items: state.items.map((i) => (i.collection === c.id ? { ...i, collection: '' } : i)),
            });
            hide();
            navigate();
            notice('Collection removed');
          }}
        />
      )}
      {modal?.name === 'delete' && (
        <Dialog title="Delete reference?" onClose={hide} cls="small">
          <div className="inner">
            <p>
              Remove “{modal.item.title}” from My library and any live connections? Exported copies
              will stay where you saved them.
            </p>
            <footer>
              <button className="light" onClick={hide}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  attempt(async () => {
                    await save({ items: state.items.filter((i) => i.id !== modal.item.id) });
                    hide();
                    changeMobile('list');
                    notice('Reference deleted');
                  })
                }
              >
                Delete reference
              </button>
            </footer>
          </div>
        </Dialog>
      )}
      {modal?.name === 'zoom' && (
        <Dialog title={modal.item.title} hideTitle cls="zoom" onClose={hide}>
          <button className="big-image" onClick={hide} aria-label="Close image">
            <img src={modal.item.image} alt={modal.item.title} />
            <X />
          </button>
        </Dialog>
      )}
      {modal?.name === 'galleries' && (
        <Galleries
          projects={state.projects}
          words={state.words}
          saveWords={(words) => save({ words })}
          library={state.items}
          initial={modal.seed}
          startWords={modal.words}
          welcome={modal.welcome}
          save={(projects) => save({ projects })}
          busy={busy}
          close={hide}
          review={() => setModal({ name: 'review', fromGallery: true })}
        />
      )}
      {modal?.name === 'sublime' && (
        <Dialog
          title="Two ways to see sublime"
          hideTitle
          cls="fd-panel"
          onClose={() => setModal(modal.previous || { name: 'galleries' })}
        >
          <Sublime close={() => setModal(modal.previous || { name: 'galleries' })} />
        </Dialog>
      )}
      {modal?.name === 'review' && (
        <Dialog
          title="First drafts"
          hideTitle
          cls="fd-panel"
          onClose={modal.fromGallery ? () => setModal({ name: 'galleries' }) : hide}
        >
          <FirstDrafts
            study={modal.reading ? readingRoom : undefined}
            switchStudy={() => setModal({ ...modal, reading: !modal.reading })}
            sailboats={() => setModal({ name: 'sublime', previous: modal })}
            close={modal.fromGallery ? () => setModal({ name: 'galleries' }) : hide}
            copyGallery={(seed) =>
              setModal({ name: 'galleries', seed: modal.reading ? sonnets : seed })
            }
            diagnostics={() => setModal({ name: 'study', fromReview: true })}
          />
        </Dialog>
      )}
      {modal?.name === 'study' && (
        <Dialog
          title="Codex evaluations"
          hideTitle
          cls="tc-panel"
          onClose={
            modal.fromConnect
              ? connect
              : modal.fromReview
                ? () => setModal({ name: 'review' })
                : hide
          }
        >
          <Study
            close={
              modal.fromConnect
                ? connect
                : modal.fromReview
                  ? () => setModal({ name: 'review' })
                  : hide
            }
          />
        </Dialog>
      )}
      {modal?.name === 'connect' && (
        <Connections
          onStudy={() => setModal({ name: 'study', fromConnect: true })}
          state={state}
          status={status}
          refresh={refresh}
          onClose={hide}
          manage={() =>
            attempt(async () => {
              if (example) await save({ mode: 'personal' });
              hide();
              navigate('share');
            })
          }
          onAdd={() => add()}
        />
      )}
      {modal?.name === 'settings' && (
        <LibrarySettings
          state={state}
          busy={busy}
          onClose={hide}
          onSwitch={changeMode}
          onConnect={connect}
          onImport={async (next) => {
            await save(next);
            hide();
            navigate();
            notice('Backup imported. Incoming items are private.');
          }}
        />
      )}
      {drag && !modal && (
        <div className="drop-layer">
          <div>
            <ImagePlus />
            <h2>Drop into My library</h2>
            <p>One example at a time</p>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);
