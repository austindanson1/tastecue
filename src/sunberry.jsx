import { useState } from 'react';
import { ArrowRight, Check, Columns2, Copy } from 'lucide-react';
import { blank } from './model.mjs';
import { copy } from './store.js';
import { Dialog } from './parts.jsx';
import sample from '../art/sunberry/project.json';
import island from '../art/sunberry/island.png';
import before from '../art/sunberry/without.png';
import after from '../art/sunberry/with.png';
import slab from '../art/sunberry/sloping-slab.webp';
import spires from '../art/sunberry/twin-spires.webp';
import arch from '../art/sunberry/sea-arch.webp';
import windward from '../art/sunberry/windward.webp';
import orchard from '../art/sunberry/orchard.webp';
import cottage from '../art/sunberry/cliff-cottage.webp';
import lighthouse from '../art/sunberry/lighthouse.webp';
import waves from '../art/sunberry/whitecaps.webp';
import tidePool from '../art/sunberry/tide-pool.webp';
import './sunberry.css';

const images = {
  'sloping-slab.webp': slab,
  'twin-spires.webp': spires,
  'sea-arch.webp': arch,
  'windward.webp': windward,
  'orchard.webp': orchard,
  'cliff-cottage.webp': cottage,
  'lighthouse.webp': lighthouse,
  'whitecaps.webp': waves,
  'tide-pool.webp': tidePool,
};
export const sampleName = sample.name;
export const rockPrompt = sample.prompt;
// Gallery IDs are scoped to their project. They preserve the link to the
// recorded example after renaming a copy, without relying on user-entered names.
export const isExample = (gallery) => gallery?.id === sample.galleries[0].id;

export function newIsland(name) {
  return {
    id: crypto.randomUUID(),
    name,
    galleries: sample.galleries.map(({ id, name, scopes, items }) => ({
      id,
      name,
      scopes,
      skip: '',
      items: items.map(({ title, asset }) => ({
        ...blank(),
        title,
        image: images[asset],
        include: true,
      })),
    })),
  };
}

export function IslandChoice({ start, reopen, busy }) {
  return (
    <div className="sb-choice">
      <img alt="" src={island} />
      <div>
        <b>Sunberry Isle</b>
        <small>Rocks, Trees, Houses and Water · 9 images</small>
        <div className="sb-actions">
          {reopen && (
            <button type="button" className="light mini" onClick={reopen} disabled={busy}>
              Open my copy
            </button>
          )}
          <button type="button" className="primary mini" onClick={start} disabled={busy}>
            {reopen ? 'Make a fresh copy' : 'Add Sunberry Isle'}
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}

export function CopyPrompt({ text = rockPrompt }) {
  const [copied, setCopied] = useState('');
  return (
    <button
      type="button"
      className="light mini"
      disabled={!text.trim()}
      onClick={async () => {
        try {
          await copy(text);
          setCopied('Copied');
        } catch {
          setCopied('Select text to copy');
        }
      }}
      aria-live="polite"
    >
      {copied === 'Copied' ? <Check /> : <Copy />}
      {copied || 'Copy prompt'}
    </button>
  );
}

export function IslandPrompt({ view }) {
  return (
    <div className="sb-prompt">
      <span>{rockPrompt}</span>
      <div className="sb-actions">
        <CopyPrompt />
        <button type="button" className="light mini" onClick={view}>
          <Columns2 /> See both drafts
        </button>
      </div>
    </div>
  );
}

export function IslandResults({ close, useKit }) {
  return (
    <Dialog title="One prompt, two first drafts" cls="sb-results" onClose={close}>
      <div className="inner">
        <blockquote>{rockPrompt}</blockquote>
        <div className="sb-pair">
          <figure>
            <img src={before} alt="Gray rock with a broad staircase" />
            <figcaption>Without a gallery</figcaption>
          </figure>
          <figure>
            <img src={after} alt="Carved steps curving up pink and cream sandstone" />
            <figcaption>With Sunberry Isle</figcaption>
          </figure>
        </div>
        <p>
          Two fresh Codex sessions used the same prompt. The second opened all three Rocks images on
          its own. None had steps.
        </p>
        <p>
          These are the original results. Edit your galleries or drop in new art, then use your copy
          in a fresh Codex chat. Your result will vary.
        </p>
      </div>
      <footer>
        <CopyPrompt />
        <button type="button" className="primary" onClick={useKit}>
          Use in Codex <ArrowRight />
        </button>
      </footer>
    </Dialog>
  );
}
