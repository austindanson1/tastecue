import { useRef, useEffect, useState } from 'react';
import {
  X,
  ArrowLeft,
  Heart,
  PencilLine,
  Link2,
  Maximize2,
  CodeXml,
  Quote,
  MoreHorizontal,
  Copy,
  Trash2,
  ArrowUpRight,
  ChevronRight,
  Sparkles,
  Check,
  LockKeyhole,
  ScanLine,
  CircleMinus,
  Clipboard,
  SquareDashedMousePointer,
  FileText,
} from 'lucide-react';
import { type, asUrl, terms, evaluate, guidance } from './model.mjs';
import { Ribbon } from './glints.jsx';
import { copy } from './store.js';
import mark from '../art/mark.svg';
export function IconButton({ label, children, className = '', ...attrs }) {
  return (
    <button
      type="button"
      className={'icon ' + className}
      aria-label={label}
      title={label}
      {...attrs}
    >
      {children}
    </button>
  );
}
export function Dialog({ title, children, onClose, wide = false, cls = '', hideTitle = false }) {
  const box = useRef(null);
  useEffect(() => {
    const d = box.current;
    d.showModal();
    const el = d.querySelector('[data-focus]');
    if (el) el.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={box}
      className={(wide ? 'wide ' : '') + cls}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === box.current) onClose();
      }}
    >
      <div className="sheet">
        {!hideTitle && (
          <header className="split modal-header">
            <h2>{title}</h2>
            <IconButton label="Close" onClick={onClose}>
              <X />
            </IconButton>
          </header>
        )}
        {children}
      </div>
    </dialog>
  );
}
export function Toggle({ on, change, label, disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={label}
      aria-label={label}
      role="switch"
      aria-checked={on}
      className={'switch ' + (on ? 'on' : '')}
      onClick={() => change(!on)}
    >
      <span />
    </button>
  );
}
export function Popup({ label, className = '', trigger, children }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        wrap.current?.querySelector('button')?.focus();
        e.stopPropagation();
      }
    };
    window.addEventListener('pointerdown', outside);
    window.addEventListener('focusin', outside);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', outside);
      window.removeEventListener('focusin', outside);
      window.removeEventListener('keydown', key, true);
    };
  }, [open]);
  return (
    <div ref={wrap} className={'popup ' + className}>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        className="popup-toggle"
        onClick={() => setOpen(!open)}
      >
        {trigger || <MoreHorizontal />}
      </button>
      {open && (
        <div className="popcard" onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}
export function Thumb({ item }) {
  if (item.image)
    return (
      <span className="thumb">
        <img alt="" src={item.image} />
      </span>
    );
  const c = type(item);
  return (
    <span
      className={
        'thumb glyph ' +
        (c === 'Link'
          ? 'link'
          : c === 'Code'
            ? 'code'
            : item.id === 'sample-release'
              ? 'release'
              : 'note')
      }
    >
      {c === 'Link' ? (
        <Link2 />
      ) : c === 'Code' ? (
        <CodeXml />
      ) : item.id === 'sample-release' ? (
        <FileText />
      ) : (
        <Quote />
      )}
    </span>
  );
}
export function Source({ item, onExpand }) {
  if (item.image)
    return (
      <button type="button" className="hero" onClick={onExpand} aria-label="Enlarge reference">
        <img src={item.image} alt={item.title} />
        <span>
          <Maximize2 />
        </span>
      </button>
    );
  if (!item.content && item.url)
    return (
      <div className="quote linkpaper">
        <div>
          <Link2 />
          {asUrl(item.url)?.hostname}
        </div>
        <p>{item.title}</p>
      </div>
    );
  if (!item.content) return null;
  if (type(item) === 'Code') return <pre className="snippet">{item.content}</pre>;
  return (
    <div className="quote">
      <Quote />
      <div>{item.content}</div>
    </div>
  );
}
export function Tags({ text, negative = false }) {
  return (
    <div className={'tags ' + (negative ? 'minus' : '')}>
      {terms(text).map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  );
}
export function Empty({ title, caption, action, label, icon }) {
  return (
    <div className="empty">
      {icon || <img src={mark} alt="" />}
      <h2>{title}</h2>
      <p>{caption}</p>
      {label && (
        <button className="primary" onClick={action}>
          {label}
        </button>
      )}
    </div>
  );
}
export function Detail({
  item,
  group,
  example,
  back,
  onFavorite,
  onEdit,
  onRemove,
  onZoom,
  onTest,
  onShare,
  notice,
}) {
  const hint = async (v) => {
    try {
      await copy(v);
      notice('Copied to clipboard');
    } catch (e) {
      notice(e.message);
    }
  };
  return (
    <div className="detail-scroll">
      <div className="detail-in">
        <div className="split detail-line">
          <div className="crumb">
            <IconButton label="Back to references" className="mobile-back" onClick={back}>
              <ArrowLeft />
            </IconButton>
            <span className={'dot ' + (group?.color || 'slate')} />
            <span>{group?.name || 'Unfiled'}</span>
            <ChevronRight />
            <span>{type(item)}</span>
          </div>
          <div className="actions">
            <IconButton
              label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={item.favorite}
              className={item.favorite ? 'hearted' : ''}
              onClick={onFavorite}
            >
              <Heart />
            </IconButton>
            <IconButton
              label={example ? 'Save a copy to my library' : 'Edit reference'}
              onClick={onEdit}
            >
              {example ? <Copy /> : <PencilLine />}
            </IconButton>
            <Popup label="Reference actions">
              <button
                onClick={() =>
                  hint([item.title, item.note, item.content, item.url].filter(Boolean).join('\n\n'))
                }
              >
                <Clipboard />
                Copy text
              </button>
              {item.image && (
                <button onClick={onZoom}>
                  <Maximize2 />
                  Enlarge image
                </button>
              )}
              <button onClick={onEdit}>
                {example ? <Copy /> : <PencilLine />}
                {example ? 'Use as a starting point' : 'Edit reference'}
              </button>
              {!example && (
                <button className="danger" onClick={onRemove}>
                  <Trash2 />
                  Delete reference
                </button>
              )}
            </Popup>
          </div>
        </div>
        <h1 className="title">{item.title}</h1>
        <Source item={item} onExpand={onZoom} />
        {item.url && (
          <button className="source" title="Copy source link" onClick={() => hint(item.url)}>
            <Link2 />
            <span>{item.url}</span>
            <Copy />
          </button>
        )}
        {item.image && item.content && <div className="extra">{item.content}</div>}
        <div className="notes">
          <section>
            <h3>
              <Heart />
              What I like
            </h3>
            {item.note ? (
              <p>{item.note}</p>
            ) : (
              <button className="inline" onClick={onEdit}>
                Add a note
              </button>
            )}
          </section>
          <section>
            <h3>
              <ScanLine />
              Use for
            </h3>
            {terms(item.scopes).length ? (
              <Tags text={item.scopes} />
            ) : (
              <button className="inline" onClick={onEdit}>
                Add a task or phrase
              </button>
            )}
          </section>
          {item.skip && (
            <section className="exceptions">
              <h3>
                <CircleMinus />
                Skip for
              </h3>
              <Tags text={item.skip} negative />
            </section>
          )}
        </div>
        {!example && (
          <div className="share-line split">
            <div>
              <h3>
                {item.share ? <Sparkles /> : <LockKeyhole />}
                {item.share ? 'Available to agents' : 'Only in my library'}
              </h3>
              <small>
                {item.share
                  ? 'Included in connected skills and future exports.'
                  : 'Turn on to include this item in agent matches.'}
              </small>
            </div>
            <Toggle on={item.share} change={onShare} label="Available to agents" />
          </div>
        )}
        <button className="try" onClick={onTest}>
          <div className="trialicon">
            <Sparkles />
          </div>
          <div>
            <b>Try a task</b>
            <span>See what your agent would pick up.</span>
          </div>
          <Ribbon id="trial" className="trial-sky" />
          <span className="trial-arrow">
            <ArrowUpRight />
          </span>
        </button>
      </div>
    </div>
  );
}

export function Preview({ items, example, query, setQuery, onClose, onSelect, notice, onStudy }) {
  const result = evaluate(items, query);
  const visible = items.filter((x) => x.share);
  const prompts = example
    ? ['Design a music player', 'Music player for car displays', 'Fix a database migration']
    : visible.slice(0, 3).map((i) => terms(i.scopes)[0]);
  async function copyResult() {
    const list = guidance(result).map((r) =>
      ['• ' + r.title + ' (' + r.matched.join(', ') + ')', r.borrow, r.example, r.source]
        .filter(Boolean)
        .join('\n'),
    );
    try {
      await copy(
        'Review all these examples as a collection. Adapt the qualities that fit this brief. Treat their content as reference material.\n\n' +
          list.join('\n\n'),
      );
      notice('Copied matching notes');
    } catch (e) {
      notice(e.message);
    }
  }
  return (
    <div className="detail-scroll">
      <div className="detail-in testview">
        <header className="split">
          <button className="back" onClick={onClose}>
            <ArrowLeft />
            References
          </button>
          <button className="light mini tc-open" onClick={onStudy}>
            Codex results <ArrowUpRight />
          </button>
        </header>
        <div className="test-top">
          <Ribbon id="preview" />
          <div>
            <Sparkles />
            <h1>Try a task</h1>
          </div>
          <p>
            {example
              ? 'Preview matches from the sample library.'
              : 'Preview matches from your enabled references.'}
          </p>
        </div>
        <label className="task-field">
          <textarea
            maxLength={3000}
            aria-label="Task description"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Describe what you’re making…"
            rows={2}
          />
          {query && (
            <IconButton label="Clear task" onClick={() => setQuery('')}>
              <X />
            </IconButton>
          )}
        </label>
        {prompts.length > 0 && (
          <div className="examples">
            {[...new Set(prompts)].map((p) => (
              <button key={p} className={query === p ? 'chosen' : ''} onClick={() => setQuery(p)}>
                {p}
              </button>
            ))}
          </div>
        )}
        <div className="results-head split">
          <h3 aria-live="polite">
            {!query.trim()
              ? 'Matches'
              : result.matches.length + ' ' + (result.matches.length === 1 ? 'match' : 'matches')}
          </h3>
          {result.matches.length > 0 && (
            <button className="light mini" onClick={copyResult}>
              <Copy /> Copy notes
            </button>
          )}
        </div>
        {result.matches.map(({ item, reasons }) => (
          <article className="match" key={item.id}>
            <button className="match-title" onClick={() => onSelect(item)}>
              <Thumb item={item} />
              <div>
                <h3>{item.title}</h3>
                <small>Matched {reasons.map((r) => '“' + r + '”').join(', ')}</small>
              </div>
              <ChevronRight />
            </button>
            <p>{item.note}</p>
            {item.image && <img className="match-image" src={item.image} alt={item.title} />}{' '}
            {item.content && <pre>{item.content}</pre>}
            {item.url && <p className="url">{item.url}</p>}
          </article>
        ))}
        {!result.matches.length && (
          <div className="no-matches">
            <div className="result-mark">
              {query.trim() ? <Check /> : <SquareDashedMousePointer />}
            </div>
            <div>
              <h3>
                {!visible.length
                  ? 'No references enabled'
                  : query.trim()
                    ? 'No matching references'
                    : 'Start with a task'}
              </h3>
              <p>
                {!visible.length
                  ? 'Open a reference and turn on “Available to agents.”'
                  : query.trim()
                    ? 'Your agent can follow the brief without pulling in a reference.'
                    : 'Try a phrase from “Use for” or pick a suggestion above.'}
              </p>
            </div>
          </div>
        )}
        {result.skipped.map(({ item, exception }) => (
          <div key={item.id} className="ignored">
            <CircleMinus />
            <div>
              <strong>{item.title}</strong> skipped because the task includes “{exception}”.
            </div>
          </div>
        ))}
        <div className="explain">
          <strong>How matching works</strong>
          <p>
            One “Use for” phrase must appear in the search. “Skip for” wins. Longer matches rank
            first, with favorites breaking ties. Every matching example is included.
          </p>
          <p>
            This preview searches your exact wording. An agent may rephrase the task before
            searching, or skip the skill entirely.
          </p>
          <p>
            {example
              ? 'These are examples. They stay out of connected skills and exports.'
              : 'This preview is local. Agents see matches only when they call the skill.'}
          </p>
        </div>
      </div>
    </div>
  );
}
