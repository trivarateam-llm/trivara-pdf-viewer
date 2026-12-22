import { useState } from 'react';
import { EllipsisVerticalIcon, FolderOpenIcon, ShareIcon, TrashIcon } from '@heroicons/react/24/outline';
import { DocumentTextIcon } from '@heroicons/react/24/solid';
import { shareFailed, sharePdf } from './lib/files';
import type { RecentPdf } from './lib/library';
import { Dialog } from './Dialog';
import { Sheet, SheetItem } from './Sheet';

const fileSize = (bytes: number) =>
  bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;

/** Lets long names wrap after underscores and hyphens instead of in the middle of a word. */
const wrappable = (name: string) => name.replace(/([_-])/g, '$1\u200b');

const progress = (pdf: RecentPdf) =>
  pdf.pages ? Math.max(1, Math.round(((pdf.position?.page ?? 1) / pdf.pages) * 100)) : null;

/** The first page drawn like the app's logo: folded corner, with a red tab showing how far you've read. */
function Cover({ pdf }: { pdf: RecentPdf }) {
  const read = progress(pdf);
  return (
    <span className="cover">
      <span className="cover-page">{pdf.cover ? <img src={pdf.cover} alt="" /> : <DocumentTextIcon />}</span>
      {read !== null && <span className="cover-tab">{read}%</span>}
    </span>
  );
}

export function Home(props: {
  recents: RecentPdf[] | null;
  notify: (message: string) => void;
  onPick: () => void;
  onOpen: (pdf: RecentPdf) => void;
  onDelete: (ids: string[]) => void;
}) {
  const { recents } = props;
  const [clearing, setClearing] = useState(false);
  const [menu, setMenu] = useState<RecentPdf | null>(null);
  const [latest, ...others] = recents ?? [];

  return (
    <main className="home">
      <div className="home-body">
        <header className="hero">
          <div className="hero-top">
            <img src="/logo.png" alt="" />
            <h1>Trivara PDF</h1>
          </div>
          {latest && (
            <div className="reading">
              <button className="recent" onClick={() => props.onOpen(latest)} aria-label={`Open ${latest.name}`}><Cover pdf={latest} /></button>
              <div className="reading-text">
                <h2>{wrappable(latest.name)}</h2>
                <p>{latest.pages ? `Page ${latest.position?.page ?? 1} of ${latest.pages}` : fileSize(latest.size)}</p>
                <div className="reading-actions">
                  <button className="hero-button" onClick={() => props.onOpen(latest)}>Keep reading</button>
                  <button className="icon-button" aria-label={`Options for ${latest.name}`} onClick={() => setMenu(latest)}><EllipsisVerticalIcon /></button>
                </div>
              </div>
            </div>
          )}
        </header>

        {recents?.length === 0 && (
          <div className="empty">
            <img src="/logo.png" alt="" />
            <h2>Open your first PDF</h2>
            <p>Choose a file from your phone, or tap a PDF in another app and pick Trivara PDF Viewer.</p>
          </div>
        )}

        {latest && (
          <section className="shelf">
            <div className="shelf-head">
              <h2>Earlier</h2>
              <button className="text-button" onClick={() => setClearing(true)}>Clear all</button>
            </div>
            {others.length === 0 && <p className="shelf-empty">Other PDFs you open will be kept here.</p>}
            <ul>
              {others.map((pdf) => (
                <li key={pdf.id}>
                  <button className="recent" onClick={() => props.onOpen(pdf)}>
                    <Cover pdf={pdf} />
                    <span className="shelf-name">{wrappable(pdf.name.replace(/\.pdf$/i, ''))}</span>
                  </button>
                  <div className="shelf-meta">
                    <span>{pdf.pages ? `${pdf.pages} ${pdf.pages === 1 ? 'page' : 'pages'}` : fileSize(pdf.size)}</span>
                    <button className="icon-button" aria-label={`Options for ${pdf.name}`} onClick={() => setMenu(pdf)}><EllipsisVerticalIcon /></button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="home-foot">
        <button className="solid-button big" onClick={props.onPick}><FolderOpenIcon />Open a PDF</button>
      </div>

      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <SheetItem icon={ShareIcon} label="Share" onPick={() => sharePdf(menu.id).catch(shareFailed(props.notify))} />
          <SheetItem icon={TrashIcon} label="Remove from this list" onPick={() => props.onDelete([menu.id])} />
        </Sheet>
      )}

      {clearing && (
        <Dialog
          title="Clear all PDFs from this list?"
          action="Clear all"
          onCancel={() => setClearing(false)}
          onSubmit={() => {
            setClearing(false);
            props.onDelete(recents!.map((r) => r.id));
          }}
        >
          <p>This removes the app's saved copies and your reading positions. Your original files stay where they are.</p>
        </Dialog>
      )}
    </main>
  );
}
