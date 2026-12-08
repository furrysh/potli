import {describe, expect, it} from 'vitest';
import {platform} from './install';

describe('platform', () => {
  it('tells iPhone, iPad, Android and computers apart', () => {
    expect(platform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari', 5)).toBe('iphone');
    expect(platform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5)).toBe('iphone');
    expect(platform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0)).toBe('other');
    expect(platform('Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140', 5)).toBe('android');
    expect(platform('Mozilla/5.0 (Windows NT 10.0) Chrome/140', 0)).toBe('other');
  });
});
