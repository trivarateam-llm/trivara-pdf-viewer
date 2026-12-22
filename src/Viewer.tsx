import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { openDocument, pdfjs, type PDFDocumentProxy } from './lib/pdf';
import { EventBus, FindState, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import { useBack } from './lib/back';
import { shareFailed, sharePdf } from './lib/files';
import { deleteRecents, saveCover, updateRecent, type Position, type RecentPdf } from './lib/library';
import { attachGestures } from './gestures';
import { Dialog } from './Dialog';
import { PagesPanel, renderThumb } from './PagesPanel';
import { Sheet, SheetItem } from './Sheet';
import {
  ArrowLeftIcon, ArrowPathIcon, ArrowsPointingOutIcon, ChevronDownIcon, ChevronUpIcon, EllipsisVerticalIcon,
  ExclamationTriangleIcon, MagnifyingGlassIcon, MoonIcon, ShareIcon, Squares2X2Icon,
} from '@heroicons/react/24/outline';

const NIGHT_KEY = 'night-reading';
const readNight = () => {
  try { return localStorage.getItem(NIGHT_KEY) === '1'; } catch { return false; }
};

interface Engine {
  viewer: PDFViewer;
  bus: EventBus;
  links: PDFLinkService;
}

export function Viewer({ pdf, notify, onClose }: {
  pdf: RecentPdf;
  notify: (message: string) => void;
  onClose: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [bars, setBars] = useState(true);
  const [night, setNight] = useState(readNight);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(false);
  const [goTo, setGoTo] = useState<string | null>(null);
  const [password, setPassword] = useState<{ wrong: boolean; submit: (value: string) => void } | null>(null);
  const [passwordText, setPasswordText] = useState('');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState({ current: 0, total: 0, state: -1 });

  useBack(true, onClose);
  useBack(searching, closeSearch);

  useEffect(() => {
    const abort = new AbortController();
    const box = container.current!;
    const bus = new EventBus();
    const links = new PDFLinkService({ eventBus: bus, externalLinkTarget: 2 });
    const find = new PDFFindController({ eventBus: bus, linkService: links });
    const viewer = new PDFViewer({
      container: box,
      eventBus: bus,
      linkService: links,
      findController: find,
      removePageBorders: true,
      annotationMode: pdfjs.AnnotationMode.ENABLE,
      // Caps memory per page; zoomed-in areas are redrawn sharply on a separate detail layer.
      maxCanvasPixels: 2 ** 23,
      abortSignal: abort.signal,
    } as ConstructorParameters<typeof PDFViewer>[0]);
    links.setViewer(viewer);
    engine.current = { viewer, bus, links };

    let position: Position | undefined;
    let timer = 0;
    const savePosition = () => {
      clearTimeout(timer);
      if (position) void updateRecent(pdf.id, { position });
    };

    bus.on('pagesinit', () => {
      viewer.currentScaleValue = 'page-width';
      const last = pdf.position;
      if (last && last.page <= viewer.pagesCount) {
        viewer.scrollPageIntoView({
          pageNumber: last.page,
          destArray: last.top == null ? undefined : [null, { name: 'XYZ' }, last.left, last.top, null],
          allowNegativeOffset: true,
        });
      }
    });
    bus.on('pagechanging', (e: { pageNumber: number }) => setPage(e.pageNumber));
    bus.on('updateviewarea', ({ location: l }: { location: { pageNumber: number; left: number; top: number } }) => {
      // Rotation isn't remembered, so exact coordinates only make sense on upright pages.
      position = viewer.pagesRotation ? { page: viewer.currentPageNumber } : { page: l.pageNumber, left: l.left, top: l.top };
      clearTimeout(timer);
      timer = window.setTimeout(savePosition, 500);
    });
    type Count = { matchesCount: { current: number; total: number } };
    bus.on('updatefindmatchescount', (e: Count) => setMatches((m) => ({ ...m, ...e.matchesCount })));
    bus.on('updatefindcontrolstate', (e: Count & { state: number }) => setMatches({ ...e.matchesCount, state: e.state }));
    document.addEventListener('visibilitychange', savePosition, { signal: abort.signal });

    const detach = attachGestures(box, viewer, () => setBars((b) => !b));
    let width = box.clientWidth;
    const resize = new ResizeObserver(() => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      if (viewer.currentScaleValue === 'page-width') viewer.currentScaleValue = 'page-width';
    });
    resize.observe(box);

    const fail = (e: unknown) => {
      if (abort.signal.aborted) return;
      setPassword(null);
      const damaged = (e as Error)?.name === 'InvalidPDFException';
      if (damaged) void deleteRecents([pdf.id]);
      setError(
        damaged
          ? "This file is damaged or isn't really a PDF, so it can't be shown."
          : "This PDF couldn't be read. Go back and open it again from your files.",
      );
    };
    const task = openDocument(pdf, fail);
    task.onPassword = (submit: (value: string) => void, reason: number) => {
      setPasswordText('');
      setPassword({ wrong: reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD, submit });
    };
    task.promise.then(async (loaded) => {
      if (abort.signal.aborted) return;
      setPassword(null);
      setDoc(loaded);
      viewer.setDocument(loaded);
      links.setDocument(loaded, null);
      await updateRecent(pdf.id, { pages: loaded.numPages });
      if (!pdf.cover) {
        await viewer.onePageRendered;
        const canvas = document.createElement('canvas');
        await renderThumb(loaded, 1, 240, canvas);
        await saveCover(pdf.id, canvas.toDataURL('image/jpeg', 0.7));
      }
    }).catch(fail);

    return () => {
      savePosition();
      abort.abort();
      detach();
      resize.disconnect();
      viewer.setDocument(null as never);
      links.setDocument(null);
      void task.destroy();
    };
  }, [pdf]);

  // Hiding the bars makes the page area taller. Shift the scroll so the text doesn't jump.
  const firstLayout = useRef(true);
  useLayoutEffect(() => {
    if (firstLayout.current) firstLayout.current = false;
    else container.current!.scrollTop += bars ? 56 : -56;
  }, [bars]);

  function find(type: '' | 'again', text = query, findPrevious = false) {
    engine.current?.bus.dispatch('find', {
      source: null, type, query: text, findPrevious,
      caseSensitive: false, entireWord: false, highlightAll: true, matchDiacritics: false,
    });
  }
  function closeSearch() {
    setSearching(false);
    setQuery('');
    setMatches({ current: 0, total: 0, state: -1 });
    engine.current?.bus.dispatch('findbarclose', { source: null });
  }
  function jump(to: number) {
    if (doc && to >= 1 && to <= doc.numPages) engine.current!.viewer.currentPageNumber = to;
  }
  function toggleNight() {
    setNight(!night);
    try { localStorage.setItem(NIGHT_KEY, night ? '0' : '1'); } catch { /* not essential */ }
  }

  const matchLabel =
    !query ? '' :
    matches.total ? `${matches.current}/${matches.total}` :
    matches.state === FindState.PENDING ? 'Searching' :
    matches.state === FindState.NOT_FOUND ? 'No matches' : '';

  return (
    <main className={`viewer${night ? ' night' : ''}`}>
      {searching ? (
        <header className="bar">
          <button className="icon-button" aria-label="Close search" onClick={closeSearch}><ArrowLeftIcon /></button>
          <input
            className="find" autoFocus type="search" enterKeyHint="search" placeholder="Find in this PDF" value={query}
            onChange={(e) => { setQuery(e.target.value); find('', e.target.value); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { find('again'); e.currentTarget.blur(); } }}
          />
          <span className="find-count" role="status">{matchLabel}</span>
          <button className="icon-button" aria-label="Previous match" disabled={!matches.total} onClick={() => find('again', query, true)}><ChevronUpIcon /></button>
          <button className="icon-button" aria-label="Next match" disabled={!matches.total} onClick={() => find('again')}><ChevronDownIcon /></button>
        </header>
      ) : bars && (
        <header className="bar">
          <button className="icon-button" aria-label="Back to recent PDFs" onClick={onClose}><ArrowLeftIcon /></button>
          <h1 className="doc-name">{pdf.name}</h1>
          <button className="icon-button" aria-label="Search" disabled={!doc} onClick={() => { setBars(true); setSearching(true); }}><MagnifyingGlassIcon /></button>
          <button className="icon-button" aria-label="More options" aria-expanded={menu} disabled={!doc} onClick={() => setMenu(true)}><EllipsisVerticalIcon /></button>
        </header>
      )}

      <div className="stage">
        <div ref={container} className="pdf-container" tabIndex={0}>
          <div className="pdfViewer" />
        </div>
        {!doc && !error && !password && <div className="stage-note"><span className="spinner" /></div>}
        {error && (
          <div className="stage-note">
            <ExclamationTriangleIcon className="note-icon" />
            <p>{error}</p>
            <button className="solid-button" onClick={onClose}>Back to recent PDFs</button>
          </div>
        )}
      </div>

      {bars && doc && (
        <footer className="bar foot">
          <button className="icon-button" aria-label="Pages and contents" onClick={() => setPanel(true)}><Squares2X2Icon /></button>
          {doc.numPages > 1 ? (
            <input
              className="scrub" type="range" min={1} max={doc.numPages} value={page} aria-label="Page"
              style={{ '--at': `${((page - 1) / (doc.numPages - 1)) * 100}%` } as React.CSSProperties}
              onChange={(e) => jump(Number(e.target.value))}
            />
          ) : <span className="scrub" />}
          <button className="page-pill" aria-label={`Page ${page} of ${doc.numPages}. Go to page`} onClick={() => setGoTo('')}>
            <b>{page}</b> / {doc.numPages}
          </button>
        </footer>
      )}

      {menu && (
        <Sheet title={pdf.name} onClose={() => setMenu(false)}>
          <SheetItem icon={MoonIcon} label="Night reading" on={night} onPick={toggleNight} />
          <SheetItem icon={ArrowsPointingOutIcon} label="Fit to width" onPick={() => { engine.current!.viewer.currentScaleValue = 'page-width'; }} />
          <SheetItem
            icon={ArrowPathIcon} label="Rotate pages"
            onPick={() => {
              const { viewer } = engine.current!;
              const current = viewer.currentPageNumber;
              viewer.pagesRotation += 90;
              viewer.scrollPageIntoView({ pageNumber: current });
            }}
          />
          <SheetItem icon={ShareIcon} label="Share" onPick={() => sharePdf(pdf.id).catch(shareFailed(notify))} />
        </Sheet>
      )}

      {panel && doc && (
        <PagesPanel
          doc={doc} page={page} onClose={() => setPanel(false)}
          onPage={(p) => { setPanel(false); jump(p); }}
          onDest={(dest) => { setPanel(false); if (dest) void engine.current!.links.goToDestination(dest); }}
        />
      )}

      {goTo !== null && doc && (
        <Dialog
          title="Go to page" action="Go" onCancel={() => setGoTo(null)}
          onSubmit={() => {
            const target = Number(goTo);
            if (!Number.isInteger(target) || target < 1 || target > doc.numPages) return;
            setGoTo(null);
            jump(target);
          }}
        >
          <input
            autoFocus className="field" inputMode="numeric" placeholder={`1 to ${doc.numPages}`} aria-label="Page number"
            value={goTo} onChange={(e) => setGoTo(e.target.value.replace(/\D/g, ''))}
          />
          {Number(goTo) > doc.numPages && <p className="field-error">This PDF has {doc.numPages} pages.</p>}
        </Dialog>
      )}

      {password && (
        <Dialog
          title="This PDF is locked" action="Unlock" onCancel={onClose}
          onSubmit={() => { if (passwordText) password.submit(passwordText); }}
        >
          <input
            autoFocus className="field" type="password" placeholder="Password" aria-label="Password" autoComplete="off"
            value={passwordText} onChange={(e) => setPasswordText(e.target.value)}
          />
          {password.wrong && <p className="field-error">That password didn't work. Try again.</p>}
        </Dialog>
      )}
    </main>
  );
}
