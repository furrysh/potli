import {fit, pageBytes, toPage} from './pages';
import {MAX_PAGES} from './lock';
// Vite gives the address of pdf.js's own worker file, bundled with Potli (Apache-2.0).
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

type TT = {createPolicy: (n: string, p: {createScriptURL: (s: string) => string}) => {createScriptURL: (s: string) => unknown}};
let policy: {createScriptURL: (s: string) => unknown} | null = null;

/** The PDF reader runs in a worker. Trusted Types (review F1) allow only this one worker file. */
function pdfWorker(): Worker {
  const abs = new URL(workerUrl, location.href).href;
  const tt = (window as Window & {trustedTypes?: TT}).trustedTypes;
  if (tt && !policy)
    policy = tt.createPolicy('potli-pdf', {
      createScriptURL: s => {
        if (s !== abs) throw new TypeError('Not Potli’s PDF reader');
        return s;
      },
    });
  return new Worker((policy ? policy.createScriptURL(abs) : abs) as string, {type: 'module'});
}

export interface ShrunkPdf {
  pages: string[];
  before: number;
  after: number;
  /** Pages past the limit that were left out. */
  skipped: number;
}

/**
 * A ready PDF made small: each page is drawn on the phone and kept as a JPEG
 * (sharp enough to read, usually a fraction of the size). Nothing is uploaded unlocked.
 */
export async function shrinkPdf(file: File, onPage?: (done: number, total: number) => void): Promise<ShrunkPdf> {
  if (file.type && file.type !== 'application/pdf') throw new Error('Not a PDF');
  const pdfjs = await import('pdfjs-dist');
  const worker = pdfWorker();
  pdfjs.GlobalWorkerOptions.workerPort = worker;
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    const task = pdfjs.getDocument({data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, enableXfa: false} as Parameters<typeof pdfjs.getDocument>[0]);
    const doc = await task.promise;
    const total = Math.min(doc.numPages, MAX_PAGES);
    const pages: string[] = [];
    for (let n = 1; n <= total; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({scale: 1});
      const viewport = page.getViewport({scale: Math.min(3, 1600 / Math.max(base.width, base.height))});
      const c = document.createElement('canvas');
      c.width = Math.ceil(viewport.width);
      c.height = Math.ceil(viewport.height);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({canvas: c, canvasContext: ctx, viewport} as Parameters<typeof page.render>[0]).promise;
      pages.push(toPage(fit(c)));
      page.cleanup();
      onPage?.(n, total);
    }
    await task.destroy();
    return {pages, before: file.size, after: pages.reduce((s, p) => s + pageBytes(p), 0), skipped: doc.numPages - total};
  } finally {
    worker.terminate();
    pdfjs.GlobalWorkerOptions.workerPort = null;
  }
}
