import { createRoot } from 'react-dom/client';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';
import '@fontsource-variable/montserrat';
import './app.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
