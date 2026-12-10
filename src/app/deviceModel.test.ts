import {describe, expect, it} from 'vitest';
import {deviceModel, phoneName} from './deviceModel';

const nav = (userAgent: string, extra: object = {}) => ({userAgent, maxTouchPoints: 0, ...extra}) as unknown as Navigator;

describe('deviceModel', () => {
  it('uses the model Chrome gives', async () => {
    const n = nav('Mozilla/5.0 (Linux; Android 10; K) Mobile', {userAgentData: {getHighEntropyValues: async () => ({model: 'Pixel 8'})}});
    expect(await deviceModel(n)).toBe('Pixel 8');
  });
  it('reads an older Android user agent', async () => {
    expect(await deviceModel(nav('Mozilla/5.0 (Linux; Android 9; SM-G960F Build/PPR1) Mobile'))).toBe('SM-G960F');
  });
  it('falls back to the kind of device', async () => {
    expect(await deviceModel(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'))).toBe('iPhone');
    expect(await deviceModel(nav('Mozilla/5.0 (Linux; Android 10; K) Mobile'))).toBe('Android phone');
    expect(await deviceModel(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', {maxTouchPoints: 5}))).toBe('iPad');
  });
  it('names the phone after its person', () => {
    expect(phoneName(' Nikka ', 'Pixel 8')).toBe("Nikka's Pixel 8");
  });
});
