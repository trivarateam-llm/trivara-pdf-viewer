// PDF.js needs these at runtime for non-embedded fonts, Asian text and JPEG2000/JBIG2 scans.
// They ship inside the app so nothing is ever downloaded.
import { cpSync, rmSync } from 'node:fs';
rmSync('public/pdfjs', { recursive: true, force: true });
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true });
}
