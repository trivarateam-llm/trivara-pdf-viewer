import { createRoot } from 'react-dom/client';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';
import './app.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
