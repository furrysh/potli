/**
 * A name for this phone that tells it apart in the family's list: the model
 * where the browser tells it (Android Chrome: "Pixel 8", "SM-S918B"), else the
 * kind of device. iPhones never give the model, so they stay "iPhone".
 */
export async function deviceModel(nav: Navigator = navigator): Promise<string> {
  const ua = nav.userAgent;
  const hints = (nav as Navigator & {userAgentData?: {getHighEntropyValues?(h: string[]): Promise<{model?: string}>}}).userAgentData;
  try {
    const model = (await hints?.getHighEntropyValues?.(['model']))?.model?.trim();
    if (model && model !== 'K') return model;
  } catch {
    /* no model on offer */
  }
  // Older Android browsers still put the model in the user agent ("Android 14; Pixel 8 Build/…").
  const m = /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?\)/.exec(ua);
  if (m && m[1] !== 'K' && !/^wv$/i.test(m[1])) return m[1].trim();
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows computer';
  return 'computer';
}

/** "Nikka's Pixel 8". */
export function phoneName(who: string, model: string): string {
  return who.trim() ? `${who.trim()}'s ${model}` : model;
}
