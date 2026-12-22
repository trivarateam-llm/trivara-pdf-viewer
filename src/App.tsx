import { useCallback, useEffect, useRef, useState } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { goBack } from './lib/back';
import { importFromUri, pickPdf, type StoredPdf } from './lib/files';
import { deleteRecents, loadRecents, touchRecent, type RecentPdf } from './lib/library';
import { Home } from './Home';
import { Viewer } from './Viewer';

export function App() {
  const [recents, setRecents] = useState<RecentPdf[] | null>(null);
  const [open, setOpen] = useState<RecentPdf | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(0);

  const notify = useCallback((message: string) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(''), 4000);
  }, []);

  const refresh = useCallback(async () => setRecents([...(await loadRecents())]), []);

  const show = useCallback(async (pdf: StoredPdf, source?: string) => {
    setOpen(await touchRecent(pdf, source));
  }, []);

  useEffect(() => {
    void refresh();
    if (!Capacitor.isNativePlatform()) return;

    const back = NativeApp.addListener('backButton', () => {
      if (!goBack()) void NativeApp.minimizeApp();
    });
    // Fires for "Open with", both when the app is starting and when it is already running.
    const incoming = NativeApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith('content://')) return;
      setBusy(true);
      try {
        await show(await importFromUri(url), url);
      } catch {
        // Android may replay an old request after the other app's permission has expired.
        const saved = (await loadRecents()).find((r) => r.source === url);
        if (saved) await show(saved);
        else notify("Couldn't open that file. Try opening it again from the other app.");
      } finally {
        setBusy(false);
      }
    });
    return () => {
      void back.then((l) => l.remove());
      void incoming.then((l) => l.remove());
    };
  }, [refresh, show, notify]);

  async function pick() {
    try {
      const pdf = await pickPdf(() => setBusy(true));
      if (pdf) await show(pdf);
    } catch {
      notify("Couldn't read that file. Check there is enough free space and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open ? (
        <Viewer
          key={open.id}
          pdf={open}
          notify={notify}
          onClose={() => {
            setOpen(null);
            void refresh();
          }}
        />
      ) : (
        <Home
          recents={recents}
          notify={notify}
          onPick={pick}
          onOpen={(pdf) => void show(pdf)}
          onDelete={async (ids) => {
            await deleteRecents(ids);
            await refresh();
          }}
        />
      )}
      {busy && (
        <div className="busy" role="status">
          <span className="spinner" /> Opening PDF
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
