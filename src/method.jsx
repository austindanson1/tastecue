import { useState } from 'react';
import { Clipboard, Check, Sparkles } from 'lucide-react';
import skill from '../skills/tastecue/SKILL.md';
import { copy } from './store.js';

// Keep the readable walkthrough and the downloaded skill in sync. No raw HTML.
const questions = (source) =>
  Array.from(source.matchAll(/^\d\. \*\*([^*]+)\*\* (.+)$/gm), (m) => m.slice(1));

function Passage({ section, source }) {
  const blocks = source.split('### ' + section + '\n')[1]?.split(/\n#{2,3} /)[0] || '';
  return blocks
    .trim()
    .split(/\n+/)
    .map((line, i) => {
      const [, name, body] = /^(?:- )?\*\*(.+?)\*\* (.+)/.exec(line) || [];
      return (
        <p className={line.startsWith('- ') ? 'fd-detail' : ''} key={i}>
          {name ? (
            <>
              <b>{name}</b> {body}
            </>
          ) : (
            line
          )}
        </p>
      );
    });
}

export function Method({ source = skill }) {
  const [status, setStatus] = useState('');
  const current = source.includes('### Brighton to New York');
  const whole = source.includes('### What holds the gallery together?');
  return (
    <section className="fd-method">
      <h2>{current ? 'What is my version?' : 'The earlier five questions'}</h2>
      <p>
        {whole
          ? 'Look at every included example in each matching gallery. What feels consistent across them? Which choices create that feeling, and what would do the same job here?'
          : current
            ? 'Take the reference apart. Trace what happens as you experience it. Then make a new choice for each part of your own brief.'
            : 'This is the method that the original sessions received.'}
      </p>
      {whole && (
        <details className="fd-case">
          <summary>What holds the gallery together?</summary>
          <Passage source={source} section="What holds the gallery together?" />
        </details>
      )}
      {current && (
        <details className="fd-case">
          <summary>Worked example · Brighton to New York</summary>
          <Passage source={source} section="Brighton to New York" />
        </details>
      )}
      <ol>
        {questions(source).map(([name, body]) => (
          <li key={name}>
            <b>{name}</b>
            <p>{body}</p>
          </li>
        ))}
      </ol>
      {current && (
        <>
          <details className="fd-case">
            <summary>Pictures, prose, 3D and interaction</summary>
            <Passage source={source} section="How to take a reference apart" />
          </details>
          <div className="fd-tip">
            <Sparkles />
            <div>
              <Passage source={source} section="When a person wants to teach you" />
            </div>
          </div>
        </>
      )}
      <details>
        <summary>Read the full SKILL.md</summary>
        <button
          type="button"
          className="light mini"
          onClick={async () => {
            try {
              await copy(source);
              setStatus('Copied');
            } catch {
              setStatus('Select the text to copy');
            }
          }}
        >
          {status === 'Copied' ? <Check /> : <Clipboard />}
          {status || 'Copy skill text'}
        </button>
        <pre>{source}</pre>
      </details>
    </section>
  );
}
