import { useState, useEffect, useRef } from 'react';
import {
  ImagePlus,
  Replace,
  X,
  Sparkles,
  Check,
  Plus,
  LockKeyhole,
  Trash2,
  Scissors,
} from 'lucide-react';
import { Dialog, Toggle, IconButton } from './parts.jsx';
import { fromTransfer, fromFile, drawFrame, isMac, native } from './store.js';
import { blank, normalizeItem, shareable, colors } from './model.mjs';

export const accepts =
  'image/png,image/jpeg,image/avif,image/webp,image/gif,video/mp4,video/quicktime,video/webm,.md,.txt,.js,.jsx,.ts,.tsx,.json,.css,.py,.rs,.swift,.go,.rb,.toml,.yaml,.sql';
function VideoFrame({ file, save, cancel, fail }) {
  const video = useRef();
  useEffect(() => {
    const url = URL.createObjectURL(file);
    video.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="clip">
      <video
        aria-label="Choose a frame"
        ref={video}
        controls
        muted
        playsInline
        preload="auto"
        onError={() =>
          fail('This video format is unsupported here. Try H.264 MP4 or a screenshot.')
        }
      />
      <div className="split">
        <small>Pause on the frame you want to keep. Only the still is saved.</small>
        <div className="actions">
          <button type="button" className="light mini" onClick={cancel}>
            Remove
          </button>
          <button
            type="button"
            className="primary mini"
            onClick={() => {
              try {
                video.current.pause();
                save(drawFrame(video.current));
              } catch {
                fail('Wait for the video to load, then pause on a frame.');
              }
            }}
          >
            <Scissors />
            Keep frame
          </button>
        </div>
      </div>
    </div>
  );
}

export function Editor({ seed, existing, collections, onClose, onSave, busy }) {
  const [draft, setDraft] = useState({ ...blank(), ...seed, video: undefined });
  const [video, setVideo] = useState(seed.video);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(Boolean(seed.url || seed.content));
  const [confirm, setConfirm] = useState(false);
  const [dirty, setDirty] = useState(
    !existing && Boolean(seed.title || seed.image || seed.content || seed.video),
  );
  const [adding, setAdding] = useState(false);
  const [collectionName, setCollectionName] = useState('');
  const file = useRef();
  function alter(props) {
    setDraft((v) => ({ ...v, ...props }));
    setError('');
    setDirty(true);
  }
  const field = (name) => ({
    value: draft[name],
    onChange: (e) => alter({ [name]: e.target.value }),
  });
  const close = () => {
    if (busy) return;
    if (confirm) {
      setConfirm(false);
      return;
    }
    if (dirty) {
      setConfirm(true);
      return;
    }
    onClose();
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    if (isMac) {
      native('draft', { active: 'yes' }).catch(() => {});
      return () => {
        native('draft', { active: 'no' }).catch(() => {});
      };
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  async function ingest(promise) {
    try {
      setLoading(true);
      setError('');
      const result = await promise;
      if (!result) return;
      const { video: inputVideo, title, ...rest } = result;
      setVideo(inputVideo);
      if (rest.content || rest.url) setMore(true);
      setDraft((prev) => ({ ...prev, ...rest, title: prev.title || title }));
      setDirty(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy || loading) return;
    try {
      if (video) throw Error('Keep a frame from the video or remove it.');
      let group;
      if (adding) {
        const name = collectionName.trim();
        if (!name) throw Error('Give the collection a name.');
        if (collections.some((c) => c.name.toLowerCase() === name.toLowerCase()))
          throw Error('That collection already exists.');
        group = {
          name,
          id: crypto.randomUUID(),
          color: colors[collections.length % colors.length],
        };
      }
      const title =
        draft.title.trim() ||
        (draft.url
          ? 'Saved link'
          : (draft.content || draft.note).trim().split('\n')[0].slice(0, 65));
      const next = normalizeItem(
        { ...draft, title, collection: group?.id || draft.collection },
        group ? [...collections, group] : collections,
      );
      await onSave(next, group);
    } catch (e) {
      setError(e.message);
    }
  }
  const ready = shareable(draft);
  return (
    <Dialog title={existing ? 'Edit reference' : 'Add reference'} onClose={close} cls="editor">
      {confirm ? (
        <div className="inner">
          <h3>Discard unsaved changes?</h3>
          <p>Your saved references will stay as they are.</p>
          <footer>
            <button className="light" onClick={() => setConfirm(false)}>
              Keep editing
            </button>
            <button className="primary" onClick={onClose}>
              Discard changes
            </button>
          </footer>
        </div>
      ) : (
        <form
          onSubmit={submit}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text/plain');
            const pastedInTitle =
              e.target.matches('[data-focus]') &&
              !draft.title &&
              (/^https?:\/\//i.test(text) || text.includes('\n'));
            if (
              e.clipboardData.files.length ||
              !e.target.matches('input,textarea') ||
              pastedInTitle
            ) {
              e.preventDefault();
              try {
                ingest(fromTransfer(e.clipboardData));
              } catch (err) {
                setError(err.message);
              }
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDrag(false);
            try {
              ingest(fromTransfer(e.dataTransfer));
            } catch (err) {
              setError(err.message);
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDrag(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false);
          }}
          className={drag ? 'drag-in' : ''}
        >
          <div className="inner fields">
            <input
              type="file"
              ref={file}
              hidden
              accept={accepts}
              onChange={(e) => {
                ingest(fromFile(e.target.files[0]));
                e.target.value = '';
              }}
            />
            {video ? (
              <VideoFrame
                file={video}
                save={(image) => {
                  setVideo(null);
                  alter({ image });
                }}
                cancel={() => setVideo(null)}
                fail={setError}
              />
            ) : draft.image ? (
              <div className="picked">
                <img src={draft.image} alt="Selected reference" />
                <div>
                  <IconButton label="Replace image" onClick={() => file.current.click()}>
                    <Replace />
                  </IconButton>
                  <IconButton label="Remove image" onClick={() => alter({ image: '' })}>
                    <X />
                  </IconButton>
                </div>
              </div>
            ) : (
              <button type="button" className="pick" onClick={() => file.current.click()}>
                <ImagePlus />
                <div>
                  <b>{loading ? 'Reading file…' : 'Drop, paste or choose a file'}</b>
                  <small>Image, video frame, text, code or link</small>
                </div>
              </button>
            )}
            <div className="formrow">
              <label>
                Title
                <input
                  data-focus
                  maxLength={100}
                  placeholder="A short name"
                  autoComplete="off"
                  {...field('title')}
                />
              </label>
              {adding ? (
                <label>
                  New collection
                  <div className="inlinefield">
                    <input
                      value={collectionName}
                      maxLength={40}
                      placeholder="Collection name"
                      autoFocus
                      onChange={(e) => {
                        setDirty(true);
                        setCollectionName(e.target.value);
                      }}
                    />
                    <IconButton label="Use existing collection" onClick={() => setAdding(false)}>
                      <X />
                    </IconButton>
                  </div>
                </label>
              ) : (
                <label>
                  Collection
                  <select
                    aria-label="Collection"
                    value={draft.collection}
                    onChange={(e) =>
                      e.target.value === '+'
                        ? setAdding(true)
                        : alter({ collection: e.target.value })
                    }
                  >
                    <option value="">Unfiled</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="+">+ New collection</option>
                  </select>
                </label>
              )}
            </div>
            {!more && (
              <button type="button" className="inline subtle" onClick={() => setMore(true)}>
                <Plus />
                Add text, code or source link
              </button>
            )}
            {more && (
              <>
                <label>
                  Example text or code
                  <textarea
                    rows={3}
                    spellCheck="false"
                    placeholder="Paste the original wording or code here"
                    maxLength={8000}
                    {...field('content')}
                  />
                </label>
                <label>
                  Source link
                  <input type="url" placeholder="https://…" maxLength={2048} {...field('url')} />
                </label>
              </>
            )}
            <label>
              What I like
              <textarea
                rows={2}
                maxLength={1200}
                placeholder="What should an agent borrow from this example?"
                {...field('note')}
              />
            </label>
            <label>
              Use for
              <input
                placeholder="Music players, audio controls"
                maxLength={400}
                {...field('scopes')}
              />
              <small>Separate phrases with commas. Any one can match a task.</small>
            </label>
            <label>
              Skip for <span>· optional</span>
              <input placeholder="Car displays, lock screens" maxLength={300} {...field('skip')} />
            </label>
            <div className="split enable">
              <div>
                <b>{draft.share ? <Sparkles /> : <LockKeyhole />}Available to agents</b>
                <small>
                  {draft.share
                    ? 'Includes the example, notes and source in connected skills and exports.'
                    : ready
                      ? 'Off keeps this in your personal library only.'
                      : 'Add an example or note and a use case to enable this.'}
                </small>
              </div>
              <Toggle
                label="Available to agents"
                disabled={!ready && !draft.share}
                on={draft.share}
                change={(share) => alter({ share })}
              />
            </div>
          </div>
          <footer>
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <button type="button" className="light" onClick={close}>
              Cancel
            </button>
            <button type="submit" disabled={loading || busy || Boolean(video)} className="primary">
              {busy ? 'Saving…' : existing ? 'Save changes' : 'Save reference'}
            </button>
          </footer>
        </form>
      )}
    </Dialog>
  );
}

export function GroupEditor({ initial, onClose, onSave, onDelete, collections, busy }) {
  const [name, setName] = useState(initial?.name || '');
  const [color, setColor] = useState(initial?.color || colors[collections.length % colors.length]);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      if (remove) return await onDelete(initial);
      if (!name.trim()) throw Error('Choose a collection name.');
      if (
        collections.some(
          (c) => c.id !== initial?.id && c.name.toLowerCase() === name.trim().toLowerCase(),
        )
      )
        throw Error('That collection already exists.');
      await onSave({ id: initial?.id || crypto.randomUUID(), name: name.trim(), color });
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <Dialog
      title={remove ? 'Remove collection?' : initial ? 'Edit collection' : 'New collection'}
      onClose={onClose}
      cls="small"
    >
      <form onSubmit={submit}>
        <div className="inner fields">
          {remove ? (
            <p>References in {initial.name} will remain in your library as unfiled items.</p>
          ) : (
            <>
              <label>
                Collection name
                <input
                  data-focus
                  placeholder="e.g. Game menus"
                  value={name}
                  required
                  maxLength={40}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <div className="swatches">
                {colors.map((c) => (
                  <button
                    key={c}
                    className={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                  >
                    {color === c && <Check />}
                  </button>
                ))}
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="err">
              {error}
            </p>
          )}
        </div>
        <footer>
          {initial && !remove && (
            <IconButton
              label="Remove collection"
              className="danger push"
              onClick={() => setRemove(true)}
            >
              <Trash2 />
            </IconButton>
          )}
          <button type="button" className="light" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={busy}>
            {remove ? 'Remove' : initial ? 'Save changes' : 'Create collection'}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
