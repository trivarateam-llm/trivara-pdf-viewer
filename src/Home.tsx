import { useState } from 'react';
import type { RecentPdf } from './lib/library';
import { Dialog } from './Dialog';
import { Icon } from './icons';

export const fileSize = (bytes: number) =>
  bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;

export function Home(props: {
  recents: RecentPdf[] | null;
  onPick: () => void;
  onOpen: (pdf: RecentPdf) => void;
  onDelete: (ids: string[]) => void;
}) {
  const { recents } = props;
  const [clearing, setClearing] = useState(false);

  return (
    <main className="home">
      <header className="home-head">
        <h1>Trivara <span>PDF</span></h1>
      </header>

      <div className="home-body">
        {recents?.length === 0 && (
          <div className="empty">
            <div className="empty-page"><Icon name="file" /></div>
            <h2>Open your first PDF</h2>
            <p>Choose a file from your phone, or tap a PDF in another app and pick Trivara PDF Viewer.</p>
          </div>
        )}
        {!!recents?.length && (
          <>
            <div className="list-head">
              <h2>Recent</h2>
              <button className="text-button" onClick={() => setClearing(true)}>Clear all</button>
            </div>
            <ul className="recents">
              {recents.map((r) => (
                <li key={r.id}>
                  <button className="recent" onClick={() => props.onOpen(r)}>
                    <span className="thumb">{r.thumb ? <img src={r.thumb} alt="" /> : <Icon name="file" />}</span>
                    <span className="recent-text">
                      <span className="recent-name">{r.name}</span>
                      <span className="recent-meta">
                        {r.pages ? `Page ${r.position?.page ?? 1} of ${r.pages}, ` : ''}{fileSize(r.size)}
                      </span>
                      {!!r.pages && (
                        <span className="progress">
                          <span style={{ width: `${((r.position?.page ?? 1) / r.pages) * 100}%` }} />
                        </span>
                      )}
                    </span>
                  </button>
                  <button className="icon-button" aria-label={`Remove ${r.name} from recent`} onClick={() => props.onDelete([r.id])}>
                    <Icon name="close" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="home-foot">
        <button className="solid-button big" onClick={props.onPick}>Open a PDF</button>
      </div>

      {clearing && (
        <Dialog
          title="Clear recent PDFs?"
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
