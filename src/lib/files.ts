import { Capacitor, registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { FilePicker } from '@capawesome/capacitor-file-picker';

/** A PDF saved in the app's private storage. `id` is the SHA-256 of its contents. */
export interface StoredPdf {
  id: string;
  name: string;
  size: number;
}

/** Implemented in android/app/src/main/java/com/trivara/pdfviewer/PdfFilesPlugin.java */
interface PdfFilesPlugin {
  importPdf(options: { uri: string }): Promise<StoredPdf>;
  readRange(options: { id: string; begin: number; end: number }): Promise<{ data: string }>;
  getUri(options: { id: string }): Promise<{ uri: string }>;
  remove(options: { id: string }): Promise<void>;
}

const PdfFiles = registerPlugin<PdfFilesPlugin>('PdfFiles');
const native = Capacitor.isNativePlatform();

// In a desktop browser (development only) files live in memory.
const memory = new Map<string, File>();

async function importInBrowser(file: File): Promise<StoredPdf> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  const id = Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('');
  memory.set(id, file);
  return { id, name: file.name, size: file.size };
}

/** Opens the system file picker. Resolves to null if the user backs out. */
export async function pickPdf(onChosen: () => void): Promise<StoredPdf | null> {
  let picked;
  try {
    picked = (await FilePicker.pickFiles({ types: ['application/pdf'], limit: 1 })).files[0];
  } catch (error) {
    if (/cancel/i.test(String((error as Error)?.message))) return null;
    throw error;
  }
  if (!picked) return null;
  onChosen();
  if (native) return PdfFiles.importPdf({ uri: picked.path! });
  return importInBrowser(new File([picked.blob!], picked.name));
}

export const importFromUri = (uri: string) => PdfFiles.importPdf({ uri });

export async function readRange(id: string, begin: number, end: number): Promise<Uint8Array> {
  if (!native) {
    const file = memory.get(id);
    if (!file) throw new Error('missing');
    return new Uint8Array(await file.slice(begin, end).arrayBuffer());
  }
  const binary = atob((await PdfFiles.readRange({ id, begin, end })).data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function removePdf(id: string) {
  if (native) await PdfFiles.remove({ id });
  else memory.delete(id);
}

export async function sharePdf(id: string) {
  const { uri } = await PdfFiles.getUri({ id });
  await Share.share({ files: [uri] });
}

/** Backing out of the share screen is not a failure. */
export const shareFailed = (notify: (message: string) => void) => (error: unknown) => {
  if (!/cancel/i.test(String((error as Error)?.message))) notify("Couldn't share this PDF.");
};
