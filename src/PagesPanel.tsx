import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from './lib/pdf';
import { useBack } from './lib/back';
import { XMarkIcon } from '@heroicons/react/24/outline';

type Outline = NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>;

// One thumbnail at a time keeps scrolling smooth on slower phones.
let queue: Promise<unknown> = Promise.resolve();

export async function renderThumb(doc: PDFDocumentProxy, number: number, width: number, canvas: HTMLCanvasElement) {
  const page = await doc.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
}

function Thumb(props: { doc: PDFDocumentProxy; number: number; current: boolean; onPick: () => void }) {
  const { doc, number } = props;
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let visible = false;
    let done = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible || done) return;
        queue = queue.then(async () => {
          if (!visible || done || !canvas.current) return;
          await renderThumb(doc, number, 220, canvas.current).then(() => (done = true), () => {});
        });
      },
      { rootMargin: '200px' },
    );
    observer.observe(button.current!);
    if (props.current) button.current!.scrollIntoView({ block: 'center' });
    return () => {
      visible = false;
      observer.disconnect();
    };
  }, [doc, number]);

  return (
    <button ref={button} className="page-thumb" aria-current={props.current} aria-label={`Page ${number}`} onClick={props.onPick}>
      <canvas ref={canvas} />
      <span>{number}</span>
    </button>
  );
}

function OutlineItems(props: { items: Outline; depth: number; onPick: (dest: Outline[number]['dest']) => void }) {
  return props.items.map((item, i) => (
    <div key={i}>
      <button
        className="outline-item"
        style={{ paddingLeft: 20 + props.depth * 18 }}
        disabled={!item.dest}
        onClick={() => props.onPick(item.dest)}
      >
        {item.title}
      </button>
      {!!item.items?.length && <OutlineItems items={item.items} depth={props.depth + 1} onPick={props.onPick} />}
    </div>
  ));
}

export function PagesPanel(props: {
  doc: PDFDocumentProxy;
  page: number;
  onPage: (page: number) => void;
  onDest: (dest: Outline[number]['dest']) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'pages' | 'contents'>('pages');
  const [outline, setOutline] = useState<Outline | null>(null);
  useBack(true, props.onClose);
  useEffect(() => {
    props.doc.getOutline().then((o) => setOutline(o ?? []), () => setOutline([]));
  }, [props.doc]);

  return (
    <section className="panel" aria-label="Pages and contents">
      <div className="bar">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'pages'} onClick={() => setTab('pages')}>Pages</button>
          <button role="tab" aria-selected={tab === 'contents'} onClick={() => setTab('contents')}>Contents</button>
        </div>
        <button className="icon-button" aria-label="Close" onClick={props.onClose}><XMarkIcon /></button>
      </div>
      {tab === 'pages' ? (
        <div className="thumb-grid">
          {Array.from({ length: props.doc.numPages }, (_, i) => (
            <Thumb key={i} doc={props.doc} number={i + 1} current={props.page === i + 1} onPick={() => props.onPage(i + 1)} />
          ))}
        </div>
      ) : (
        <div className="outline">
          {outline?.length === 0 && <p className="panel-empty">This PDF has no table of contents.</p>}
          {outline && <OutlineItems items={outline} depth={0} onPick={props.onDest} />}
        </div>
      )}
    </section>
  );
}
