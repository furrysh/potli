import {useEffect, useRef, useState} from 'react';
import {useLook} from './look';

/**
 * Every printout is laid out for A4 (Kshitij, 14 Dec). The page box is A4 with a
 * 12 mm margin; the content is kept a little narrower and shorter than that box, so
 * phones whose print dialog keeps its own margins (Safari) still fit it unscaled.
 */
export const PAPER_WIDTH = '180mm';
const MM = 96 / 25.4;
/** The height one page of content may use, in CSS pixels. */
export const PAPER_PAGE_PX = 260 * MM;

/**
 * One paper entry (an account, a policy) never splits across two sheets (Kshitij,
 * 14 Dec): the pages are filled here, entry by entry, from their measured heights.
 * The type is never made smaller to fit (Kshitij, 14 Dec), so an entry taller than a
 * whole sheet, which a family is unlikely to have, starts a sheet and runs onto the next.
 */
export function pagesFor(head: number, blocks: number[], gap: number, page: number = PAPER_PAGE_PX): number[][] {
  const pages: number[][] = [];
  const room = page - head - gap;
  let used = 0;
  blocks.forEach((h, i) => {
    const last = pages.at(-1);
    if (last && used + gap + h <= room) {
      last.push(i);
      used += gap + h;
      return;
    }
    pages.push([i]);
    used = h;
  });
  return pages;
}

/**
 * Print rules no component offers: the A4 page itself, and keeping each page and
 * each entry whole. Astryx has no print styles, and Potli keeps no .css files, so
 * these few lines live here and are on the page only while printing.
 */
const PRINT_RULES = [
  '@page { size: A4; margin: 12mm; }',
  '@media print {',
  '  html, body { background: white !important; }',
  '  [data-paper-page] { break-after: page; break-inside: avoid; }',
  '  [data-paper-page]:last-child { break-after: auto; }',
  '  [data-paper-keep] { break-inside: avoid; }',
  '}',
].join('\n');

function addPrintRules(): () => void {
  const style = document.createElement('style');
  style.dataset.potliPaper = '';
  style.textContent = PRINT_RULES;
  document.head.appendChild(style);
  return () => style.remove();
}

/**
 * Printing a screen as paper (large-print list, recovery sheet, the recovered family
 * list): while printing, the screen leaves off Back, the look switch and Lock, and
 * uses dark ink on white even when the phone uses the dark look (UI audit, 14 Dec).
 * The screen then shows its A4 pages (components/PaperPages.tsx), which are laid out
 * before the print dialog opens. `onPrinted` runs once the print dialog closes.
 */
export function usePaper(onPrinted?: () => void): {isPaper: boolean; print(): void} {
  const look = useLook();
  const [paper, setPaper] = useState<{mode: typeof look.mode} | null>(null);
  const latest = useRef({setMode: look.setMode, onPrinted});
  useEffect(() => {
    latest.current = {setMode: look.setMode, onPrinted};
  });
  useEffect(() => {
    if (!paper) return;
    const removeRules = addPrintRules();
    let isGone = false;
    let frame = 0;
    const done = () => {
      removeRules();
      latest.current.setMode(paper.mode);
      setPaper(null);
      latest.current.onPrinted?.();
    };
    window.addEventListener('afterprint', done, {once: true});
    // The pages are measured and laid out first: wait for the fonts and two frames.
    void document.fonts.ready.then(() => {
      if (isGone) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => window.print());
      });
    });
    return () => {
      isGone = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', done);
      removeRules();
    };
  }, [paper]);
  return {
    isPaper: !!paper,
    print: () => {
      setPaper({mode: look.mode});
      if (look.isDark) look.setMode('light');
    },
  };
}
