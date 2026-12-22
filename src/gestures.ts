import type { PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';

const TAP_GAP = 280;

/** Pinch to zoom, double-tap to zoom, single tap to show or hide the bars. */
export function attachGestures(box: HTMLDivElement, viewer: PDFViewer, onTap: () => void) {
  const zoomTo = (scale: number, origin: number[], pan?: number[]) => {
    const target = Math.min(12, Math.max(0.2, scale));
    // PDFViewer measures the origin from the top-left of the reading area, not the screen.
    const { left, top } = box.getBoundingClientRect();
    origin = [origin[0] - left, origin[1] - top];
    // drawingDelay stretches the page instantly, then redraws it sharply once the fingers stop.
    viewer.updateScale({ drawingDelay: 300, scaleFactor: target / viewer.currentScale, origin, pan } as never);
  };

  let pinch: { distance: number; scale: number; x: number; y: number } | null = null;
  let lastPinch = 0;
  const measure = ([a, b]: TouchList | Touch[]) => ({
    distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
  });

  const start = (e: TouchEvent) => {
    if (e.touches.length !== 2 || !viewer.pdfDocument) return void (pinch = null);
    e.preventDefault();
    pinch = { ...measure(e.touches), scale: viewer.currentScale };
  };
  const move = (e: TouchEvent) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const now = measure(e.touches);
    zoomTo((pinch.scale * now.distance) / pinch.distance, [now.x, now.y], [pinch.x - now.x, pinch.y - now.y]);
    pinch.x = now.x;
    pinch.y = now.y;
    lastPinch = Date.now();
  };
  const end = () => void (pinch = null);

  let tap: { at: number; x: number; y: number; timer: number } | null = null;
  const click = (e: MouseEvent) => {
    if ((e.target as Element).closest('a, button, input, .popup') || Date.now() - lastPinch < 400) return;
    if (getSelection()?.toString()) return;
    if (tap && Date.now() - tap.at < TAP_GAP && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 40) {
      clearTimeout(tap.timer);
      tap = null;
      if (viewer.currentScaleValue === 'page-width') zoomTo(viewer.currentScale * 2.2, [e.clientX, e.clientY]);
      else viewer.currentScaleValue = 'page-width';
      return;
    }
    tap = { at: Date.now(), x: e.clientX, y: e.clientY, timer: window.setTimeout(onTap, TAP_GAP) };
  };

  box.addEventListener('touchstart', start, { passive: false });
  box.addEventListener('touchmove', move, { passive: false });
  box.addEventListener('touchend', end);
  box.addEventListener('touchcancel', end);
  box.addEventListener('click', click);
  return () => {
    clearTimeout(tap?.timer);
    box.removeEventListener('touchstart', start);
    box.removeEventListener('touchmove', move);
    box.removeEventListener('touchend', end);
    box.removeEventListener('touchcancel', end);
    box.removeEventListener('click', click);
  };
}
