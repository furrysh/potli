/**
 * Potli never runs inside another website's page (security audit finding 8).
 * A page that shows Potli in a frame could lay its own buttons over Potli's and
 * trick a tap. The rule that would stop this (frame-ancestors) cannot be set
 * from a page's own meta tag, and GitHub Pages sends no such header, so Potli
 * checks for itself before it starts.
 */
export function isFramed(): boolean {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
}

/** Replaces the page with one plain line, written as text only (nothing to run). */
export function showFramedNote(text: string): void {
  const p = document.createElement('p');
  p.textContent = text;
  p.style.fontSize = '1.25rem';
  p.style.lineHeight = '1.5';
  p.style.margin = '1.5rem';
  document.body.replaceChildren(p);
}
