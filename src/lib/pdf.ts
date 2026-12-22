import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { readRange, type StoredPdf } from './files';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const asset = (dir: string) => new URL(`/pdfjs/${dir}/`, location.href).href;

/** Feeds PDF.js only the parts of the file it asks for, so large PDFs are never fully loaded. */
class StoredPdfTransport extends pdfjs.PDFDataRangeTransport {
  constructor(private pdf: StoredPdf, private onError: (error: unknown) => void) {
    super(pdf.size, null);
  }
  override requestDataRange(begin: number, end: number) {
    readRange(this.pdf.id, begin, end).then((chunk) => this.onDataRange(begin, chunk), this.onError);
  }
}

export function openDocument(pdf: StoredPdf, onReadError: (error: unknown) => void) {
  return pdfjs.getDocument({
    range: new StoredPdfTransport(pdf, onReadError),
    rangeChunkSize: 1 << 18,
    disableAutoFetch: true,
    disableStream: true,
    cMapUrl: asset('cmaps'),
    standardFontDataUrl: asset('standard_fonts'),
    wasmUrl: asset('wasm'),
    iccUrl: asset('iccs'),
  });
}

export { pdfjs };
export type PDFDocumentProxy = pdfjs.PDFDocumentProxy;
