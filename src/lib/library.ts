import { Preferences } from '@capacitor/preferences';
import { removePdf, type StoredPdf } from './files';

export interface Position {
  page: number;
  left?: number;
  top?: number;
}

export interface RecentPdf extends StoredPdf {
  openedAt: number;
  pages?: number;
  position?: Position;
  /** First page as a small JPEG. Stored under its own key so saving a position stays cheap. */
  cover?: string;
  /** Address this came from via "Open with"; lets us fall back to the saved copy. */
  source?: string;
}

const KEY = 'recent-pdfs';
const coverKey = (id: string) => `cover-${id}`;
const LIMIT = 30;
let cache: RecentPdf[] | null = null;

export async function loadRecents(): Promise<RecentPdf[]> {
  if (!cache) {
    try {
      cache = JSON.parse((await Preferences.get({ key: KEY })).value ?? '[]') as RecentPdf[];
      for (const pdf of cache) pdf.cover = (await Preferences.get({ key: coverKey(pdf.id) })).value ?? undefined;
    } catch {
      cache = [];
    }
  }
  return cache;
}

async function save(list: RecentPdf[]) {
  cache = list;
  await Preferences.set({ key: KEY, value: JSON.stringify(list.map(({ cover, ...rest }) => rest)) });
}

/** Moves a PDF to the top of the list, keeping its reading position. */
export async function touchRecent(pdf: StoredPdf, source?: string): Promise<RecentPdf> {
  const list = await loadRecents();
  const known = list.find((r) => r.id === pdf.id);
  const entry: RecentPdf = { ...known, ...pdf, openedAt: Date.now(), source: source ?? known?.source };
  const next = [entry, ...list.filter((r) => r.id !== pdf.id)];
  for (const old of next.slice(LIMIT)) await forget(old.id);
  await save(next.slice(0, LIMIT));
  return entry;
}

async function forget(id: string) {
  await removePdf(id).catch(() => {});
  await Preferences.remove({ key: coverKey(id) });
}

export async function saveCover(id: string, cover: string) {
  await Preferences.set({ key: coverKey(id), value: cover });
  await updateRecent(id, { cover });
}

export async function updateRecent(id: string, patch: Partial<RecentPdf>) {
  const list = await loadRecents();
  if (list.some((r) => r.id === id)) await save(list.map((r) => (r.id === id ? { ...r, ...patch } : r)));
}

export async function deleteRecents(ids: string[]) {
  const list = await loadRecents();
  for (const id of ids) await forget(id);
  await save(list.filter((r) => !ids.includes(r.id)));
}
