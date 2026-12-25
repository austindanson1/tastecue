import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Download,
  FileDown,
  FileUp,
  Folder,
  Plug,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Dialog, Thumb } from './parts.jsx';
import { isMac, native, parseBackup, backup, exportSkill, copy } from './store.js';
import { mergeLibrary } from './model.mjs';
import mark from '../art/mark.svg';
import { CodexHint } from './study.jsx';

const agents = [
  { id: 'codex', label: 'Codex', path: '~/.agents/skills/' },
  { id: 'claude', label: 'Claude Code', path: '~/.claude/skills/' },
];
export function Connections({ state, onClose, status, refresh, manage, onAdd, onStudy }) {
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [done, setDone] = useState('');
  const [confirm, setConfirm] = useState(null);
  const enabled = state.items.filter((x) => x.share);
  const count = enabled.length;
  useEffect(() => {
    if (isMac) refresh().catch((e) => setError(String(e)));
  }, []);
  async function run(op) {
    if (waiting) return;
    setWaiting(true);
    setError('');
    setDone('');
    try {
      await op();
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setWaiting(false);
    }
  }
  const sync = async (agent, disconnect) => {
    await native(disconnect ? 'disconnect' : 'connect', { agent: agent.id });
    const now = await refresh();
    if (now[agent.id] !== (disconnect ? 'off' : 'on'))
      throw Error('Could not confirm this connection.');
    setDone(
      disconnect
        ? 'Disconnected ' + agent.label + '.'
        : 'Connected ' + agent.label + '. Open a fresh local chat to try it.',
    );
    setConfirm(null);
  };
  return (
    <Dialog title="Connect agents" onClose={onClose} cls="connection">
      <div className="inner">
        {confirm ? (
          <div className="connect-confirm">
            <h3>
              {confirm.disconnect ? 'Disconnect ' : 'Connect '}
              {confirm.agent.label}?
            </h3>
            <p>
              {confirm.disconnect
                ? 'This removes the Tastecue skill installed by this app. Your personal library will stay intact. Existing chats may still hold references they received.'
                : 'Install the personal Tastecue skill for local projects on this Mac. The skill will follow changes to your enabled references, even when this app is closed.'}
            </p>
            <code>{confirm.agent.path}tastecue/</code>
            {!confirm.disconnect && (
              <>
                <p>
                  Matches can include images, notes, examples and source links. Your agent may send
                  them to its model provider.
                </p>
                <p>
                  Only enable content you want your agents to read. This setting filters the skill
                  output and does not restrict other tools with file access.
                </p>
              </>
            )}
            <footer>
              <button className="light" disabled={waiting} onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={waiting}
                onClick={() => run(() => sync(confirm.agent, confirm.disconnect))}
              >
                {confirm.disconnect ? 'Disconnect' : 'Install skill'}
              </button>
            </footer>
          </div>
        ) : (
          <>
            <p>
              The skill asks Codex to review every match before making a draft. Choose which
              references to share. Requires Node.js 18 or newer.
            </p>
            <div className="ready">
              <div className="split">
                <b>
                  <Sparkles />
                  {count} {count === 1 ? 'reference' : 'references'} enabled
                </b>
                {state.items.length > 0 ? (
                  <button className="inline" onClick={manage}>
                    Review <ChevronRight />
                  </button>
                ) : (
                  <button className="inline" onClick={onAdd}>
                    Add your first <Plus />
                  </button>
                )}
              </div>
              <small>
                {count
                  ? 'Includes notes, images, text and links. The agent may send these to its model provider.'
                  : 'Enable “Available to agents” on a personal reference. Samples are always excluded.'}
              </small>
              {count > 0 && (
                <div className="summary">
                  {enabled.map((i) => (
                    <span key={i.id}>
                      <Thumb item={i} />
                      {i.title}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {isMac ? (
              <div className="agents">
                {agents
                  .filter((a) => a.id === 'codex' || ['on', 'previous'].includes(status[a.id]))
                  .map((a) => {
                    const prior = status[a.id] === 'previous',
                      live = prior || status[a.id] === 'on',
                      conflict = status[a.id] === 'foreign';
                    return (
                      <div key={a.id} className="agent">
                        <div>
                          <b>
                            {a.label}
                            {live && (
                              <span className="live">
                                <i />
                                Connected
                              </span>
                            )}
                          </b>
                          <small>
                            {conflict
                              ? 'Another copy occupies this location. No files changed.'
                              : prior
                                ? 'Earlier skill · Disconnect and reconnect to read all matches.'
                                : a.path + 'tastecue/'}
                          </small>
                        </div>
                        <button
                          className="light mini"
                          disabled={waiting || !status[a.id] || conflict || (!live && !count)}
                          onClick={() => {
                            setError('');
                            setDone('');
                            setConfirm({ agent: a, disconnect: live });
                          }}
                        >
                          {live ? 'Disconnect' : 'Connect'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            ) : null}
            <button
              className="primary full"
              disabled={waiting || !count}
              onClick={() =>
                run(async () => {
                  if (await exportSkill(state.items))
                    setDone('Exported a snapshot. Replace it after you change your library.');
                })
              }
            >
              <Download />
              Export portable skill
            </button>
            <CodexHint onOpen={onStudy} />
            <details open={!isMac}>
              <summary>How to use a portable skill</summary>
              <p>
                Unzip the file and place its <code>tastecue</code> folder in your personal Codex
                skill directory.
              </p>
              {agents
                .filter((a) => a.id === 'codex')
                .map((a) => (
                  <p key={a.id}>
                    <b>{a.label}</b> <code>{a.path}</code>
                  </p>
                ))}
              <p>
                Open a new local chat. Add the standing project rule for ordinary requests, or
                mention <code>$tastecue</code> directly. Automatic selection depends on the client
                and prompt.
              </p>
              <p>The ZIP is a snapshot. Replace it after editing or unsharing a reference.</p>
            </details>
          </>
        )}
        {done && (
          <p role="status" className="ok">
            {done}
          </p>
        )}
        {error && (
          <p role="alert" className="err">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
export function Settings({ state, onClose, onImport, onConnect, onSwitch, busy }) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [proposal, setProposal] = useState();
  const [summary, setSummary] = useState('');
  function importQuestion(next) {
    const additions = [
      [next.items.length - state.items.length, 'personal reference'],
      [next.projects.length - state.projects.length, 'project'],
      [next.words.entries.length - state.words.entries.length, 'word choice'],
    ]
      .filter(([n]) => n > 0)
      .map(([n, what]) => n + ' new ' + what + (n === 1 ? '' : 's'));
    return additions.length
      ? 'Import ' + new Intl.ListFormat('en').format(additions) + '?'
      : 'Merge this backup?';
  }
  const file = useRef();
  async function run(action) {
    setError('');
    setStatus('');
    try {
      await action();
    } catch (e) {
      setError(e.message || String(e));
    }
  }
  return (
    <Dialog title="Library settings" onClose={onClose} cls="settings">
      <div className="inner">
        {proposal ? (
          <div className="connect-confirm">
            <h3>{importQuestion(proposal)}</h3>
            <p>
              Existing IDs are skipped. New items start with agent access and project export turned
              off.
            </p>
            {summary && <p>{summary}</p>}
            <footer>
              <button className="light" onClick={() => setProposal(null)}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() => run(() => onImport(proposal))}
              >
                Import
              </button>
            </footer>
          </div>
        ) : (
          <>
            <div className="app-id">
              <img src={mark} alt="" />
              <div>
                <b>Tastecue</b>
                <small>0.6.1 · {isMac ? 'Mac' : 'Browser'} edition</small>
              </div>
            </div>
            <p>
              {isMac
                ? 'Your personal library lives on this Mac in Library › Application Support › Tastecue.'
                : 'Your personal library lives in this browser. Clearing site data can remove it. Download a backup to keep your work.'}{' '}
              A backup contains every personal item, including private notes, media and project
              galleries, plus the associations in My words. Download review scores separately from
              First drafts.
            </p>
            <div className="settings-list">
              <button onClick={() => onSwitch(state.mode === 'examples' ? 'personal' : 'examples')}>
                <Folder />
                {state.mode === 'examples' ? 'Open my library' : 'Browse examples'}
                <ChevronRight />
              </button>
              <button onClick={onConnect}>
                <Plug />
                Connect agents
                <ChevronRight />
              </button>
              <button
                onClick={() =>
                  run(async () => {
                    if (await backup(state)) setStatus('Backup exported.');
                  })
                }
              >
                <FileDown />
                Back up my library
                <Download />
              </button>
              <button onClick={() => file.current.click()}>
                <FileUp />
                Import backup or reviews
                <Upload />
              </button>
              <input
                type="file"
                ref={file}
                hidden
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files[0];
                  if (f)
                    run(async () => {
                      const incoming = await parseBackup(f);
                      setSummary(incoming.summary);
                      const next = mergeLibrary(state, incoming.data);
                      if (
                        next.items.length === state.items.length &&
                        next.collections.length === state.collections.length &&
                        next.projects.length === state.projects.length &&
                        next.words.entries.length === state.words.entries.length &&
                        next.words.step === state.words.step &&
                        next.words.hidden === state.words.hidden
                      ) {
                        setStatus('Everything in that backup is already here.');
                        return;
                      }
                      setProposal(next);
                    });
                  e.target.value = '';
                }}
              />
            </div>
            <details>
              <summary>Importing saved reviews</summary>
              <p>
                Choose a Creative Reference Studio notes export. Kept judgments become private
                notes. “Where it fits” becomes the starting list of task phrases. Check those
                phrases before sharing. Add the original image or link separately.
              </p>
            </details>
            <details>
              <summary>Keyboard shortcuts</summary>
              <p>
                ⌘ N to add · ⌘ K to search · ⌘ J to try a task · ↑ and ↓ to browse · Escape to go
                back. Use Ctrl on Windows or Linux.
              </p>
              <p>Paste a screenshot, a link or a snippet anywhere outside a text field.</p>
            </details>
            <details>
              <summary>Storage and credits</summary>
              <p>
                Images are saved as local previews up to 2,048 pixels. Video imports keep one frame.
                The library limit in this preview is 48 MB.
              </p>
              <p>These examples are fictional. No personal media is included.</p>
              <pre>{document.querySelector('#notices')?.content.textContent}</pre>
            </details>
          </>
        )}
        {error && (
          <p role="alert" className="err">
            {error}
          </p>
        )}
        {status && (
          <p role="status" className="ok">
            {status}
          </p>
        )}
      </div>
    </Dialog>
  );
}
