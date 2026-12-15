import {describe, expect, it} from 'vitest';
import {isFramed, showFramedNote} from './framed';

describe('Potli inside another page', () => {
  it('knows when it is its own page', () => {
    expect(isFramed()).toBe(false);
  });

  it('shows only plain text when framed', () => {
    document.body.innerHTML = '<div id="root">app</div>';
    showFramedNote('<b>Open Potli in its own tab</b>');
    expect(document.body.children.length).toBe(1);
    expect(document.body.textContent).toBe('<b>Open Potli in its own tab</b>');
    expect(document.body.querySelector('b')).toBeNull();
  });
});
