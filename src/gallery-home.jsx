import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Folder, Gamepad2, Plus, Quote, Sparkles } from 'lucide-react';
import { Ribbon } from './glints.jsx';
import { prompts } from './word-model.mjs';
import { isExample, sampleName } from './sunberry.jsx';
import island from '../art/sunberry/island.png';
import phones from '../art/lilac.webp';
import pics from './photos.js';
import './gallery-home.css';

function TextCover({ text }) {
  return (
    <div className="gh-poem">
      <Quote aria-hidden="true" />
      <p>{text.replaceAll('\\n', '\n')}</p>
    </div>
  );
}

function PictureCover({ pictures, alt = '' }) {
  // Keep titles and billing visible in galleries of posters and book jackets.
  const [vertical, setVertical] = useState(false);
  return (
    <div className={'gh-photos gh-count-' + pictures.length + (vertical ? ' gh-vertical' : '')}>
      {pictures.map((image, i) => (
        <img
          key={i}
          src={image}
          draggable="false"
          alt={i === 0 ? alt : ''}
          onLoad={
            i === 0
              ? (event) => {
                  const img = event.currentTarget;
                  setVertical(img.naturalHeight > 1.2 * img.naturalWidth);
                }
              : undefined
          }
        />
      ))}
    </div>
  );
}

function Card({ title, label, description, sample = false, open, busy, children }) {
  return (
    <article
      className="gh-card"
      onClick={(event) => {
        if (event.target.closest('button') || busy || !window.getSelection()?.isCollapsed) return;
        open();
      }}
    >
      <div className="gh-cover">{children}</div>
      <button
        className="gh-caption"
        type="button"
        disabled={busy}
        onClick={open}
        aria-label={label}
      >
        <span>
          <span className="gh-title">
            {title}
            {sample && <small>Sample</small>}
          </span>
          <span className="gh-meta">{description}</span>
        </span>
        <ArrowUpRight />
      </button>
    </article>
  );
}

function SavedProject({ project, open, busy }) {
  const items = project.galleries.flatMap((g) => g.items);
  const images = items
    .filter((i) => i.image)
    .slice(0, 3)
    .map((i) => i.image);
  const writing = items.find((i) => i.content || i.note);
  const count = project.galleries.length;
  const summary =
    count +
    ' ' +
    (count === 1 ? 'gallery' : 'galleries') +
    ' · ' +
    items.length +
    ' ' +
    (items.length === 1 ? 'reference' : 'references');
  return (
    <Card
      title={project.name}
      label={'Open project ' + project.name}
      description={summary}
      open={open}
      busy={busy}
    >
      {images.length ? (
        <PictureCover pictures={images} />
      ) : writing ? (
        <TextCover text={writing.content || writing.note} />
      ) : (
        <div className="gh-empty">
          <Folder />
        </div>
      )}
    </Card>
  );
}

export function Start({ demo, create, skip, busy, photo, passage }) {
  return (
    <main className="gh-start">
      <h1>Where would you like to start?</h1>
      <div className="gh-options">
        <Ribbon id="first-visit" />
        <button type="button" onClick={demo} disabled={busy} aria-label="Try the demo">
          <span className="gh-land">
            <img src={island} alt="" />
          </span>
          <span className="gh-next">
            <strong>Try the demo</strong>
            <ArrowRight />
            <span>Compare two Codex drafts for Sunberry Isle.</span>
          </span>
        </button>
        <button type="button" onClick={create} disabled={busy} aria-label="Add my references">
          <span className="gh-paper" aria-hidden="true">
            <img src={photo} alt="" />
            <span>
              <Quote />
              {passage}
            </span>
            <img src={phones} alt="" />
            <b>
              <Plus />
            </b>
          </span>
          <span className="gh-next">
            <strong>Add my references</strong>
            <ArrowRight />
            <span>Start a project with images or writing.</span>
          </span>
        </button>
      </div>
      <button type="button" className="fd-learn" disabled={busy} onClick={skip}>
        Browse galleries <ArrowRight />
      </button>
    </main>
  );
}

export function GalleryHome({
  projects,
  highNoon,
  sonnets,
  words,
  openProject,
  start,
  create,
  game,
  busy,
}) {
  const projectsOf = (name) =>
    projects.find((p) =>
      p.galleries.some((g) => (name === sampleName ? isExample(g) : g.id === 'sample-' + name)),
    );
  const saved = projectsOf(sampleName);
  const sampleCard = (board, description, cover) =>
    projectsOf(board.id) ? null : (
      <Card
        title={board.name}
        label={'Open sample ' + board.name}
        description={description}
        sample
        open={() => start(board)}
        busy={busy}
      >
        {cover}
      </Card>
    );
  return (
    <main className="gh-home">
      <header className="gh-heading">
        <div>
          <h1>Gallery</h1>
          <p>Keep references together for each Codex project.</p>
        </div>
        <Ribbon id="gallery-home" />
      </header>
      <div className="gh-grid">
        <button type="button" className="gh-create" disabled={busy} onClick={create}>
          <Plus strokeWidth={1.5} />
          <span>Create project</span>
        </button>
        {projects.map((p) => (
          <SavedProject key={p.id} project={p} open={() => openProject(p)} busy={busy} />
        ))}
        {sampleCard(
          highNoon,
          'Product photography · 3 images',
          <PictureCover
            pictures={highNoon.refs.map((r) => r.image)}
            alt="Sunlit product photography beside a pool"
          />,
        )}
        {!saved && (
          <Card
            title={sampleName}
            label={'Open sample ' + sampleName}
            sample
            description="Game art · 4 galleries · 9 images"
            open={() => start(null)}
            busy={busy}
          >
            <PictureCover pictures={[island]} alt="A tree and a cottage on a pink sea arch" />
          </Card>
        )}
        {sampleCard(
          sonnets,
          'Writing · 3 Shakespeare excerpts',
          <TextCover text={sonnets.refs[0].text} />,
        )}
        <button
          type="button"
          className="gh-game"
          disabled={busy}
          aria-label="Word matching game"
          onClick={game}
        >
          <span className="gh-copy">
            <span className="gh-kicker">
              <Gamepad2 /> {words.enabled ? prompts.length + ' words' : 'Off'}
            </span>
            <b>Word matching game</b>
            <span>
              What does <em>sublime</em> look like to you? How about <em>crispy</em>?
            </span>
            <span className="gh-play">
              {!words.enabled
                ? 'My words'
                : words.entries.length
                  ? words.entries.length + ' saved'
                  : 'How to play'}
              <ArrowRight />
            </span>
          </span>
          <span className="gh-deck" aria-hidden="true">
            <img src={pics.aurora} alt="" draggable="false" />
            <img src={pics.mist} alt="" draggable="false" />
            <Sparkles />
          </span>
        </button>
      </div>
    </main>
  );
}
