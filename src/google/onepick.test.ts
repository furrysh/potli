import {describe, expect, it} from 'vitest';
import {fullPagePick, googleAnswer, pickedFiles} from './onepick';

const A = 'aaaaaaaaaaaaaaaa1';
const B = 'bbbbbbbbbbbbbbbb2';

describe('choosing the Potli files on Google’s own page', () => {
  it('asks Google to show only the family’s files, several at once', () => {
    expect(fullPagePick([A, B])).toEqual({prompt: 'consent', trigger_onepick: 'true', allow_multiple: 'true', file_ids: `${A},${B}`});
  });
  it('reads the answer from after # and after ?', () => {
    const q = googleAnswer(`#access_token=T&state=n&picked_file_ids=${A}`, `?picked_file_ids=${B}&scope=x`);
    expect(q.get('access_token')).toBe('T');
    expect(q.get('picked_file_ids')).toBe(A);
    expect(q.get('scope')).toBe('x');
  });
  it('keeps only the Potli files that were asked for', () => {
    const q = new URLSearchParams({picked_file_ids: `${A},someoneelsesfile123,${A},bad id`});
    expect(pickedFiles(q, [A, B])).toEqual([A]);
    expect(pickedFiles(new URLSearchParams(), [A])).toEqual([]);
  });
});
