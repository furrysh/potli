import type {ReactNode} from 'react';
import {InternationalizationProvider} from '@astryxdesign/core/i18n';
import {phrase} from '../i18n/phrase';
import {SPEECH, t, useLanguage} from '../i18n';

/**
 * The few words Astryx writes itself (the "Optional" beside a box, the clear ×,
 * close and dismiss buttons), put in the chosen language through Potli's own
 * catalogues, so a Hindi screen never shows a stray English word (UI audit, 14 Dec).
 */
const ASTRYX_WORDS: Record<string, string> = {
  '@astryx.field.optional': phrase('Optional'),
  '@astryx.step.optional': phrase('Optional'),
  '@astryx.field.required': phrase('Required'),
  '@astryx.inputClearButton.tooltip': phrase('Clear'),
  '@astryx.textInput.clearLabel': phrase('Clear {label}'),
  '@astryx.selector.clearLabel': phrase('Clear {label}'),
  '@astryx.selector.placeholder': phrase('Choose one'),
  '@astryx.selector.searchPlaceholder': phrase('Search…'),
  '@astryx.selector.searchOptions': phrase('Search…'),
  '@astryx.selector.empty': phrase('Nothing to choose'),
  '@astryx.selector.emptySearchResults': phrase('Nothing found'),
  '@astryx.dialog.close': phrase('Close'),
  '@astryx.banner.dismiss': phrase('Close'),
  '@astryx.toast.dismiss': phrase('Close'),
  '@astryx.button.loading': phrase('Please wait'),
  '@astryx.spinner.loading': phrase('Please wait'),
  '@astryx.switch.loading': phrase('Please wait'),
};

export function AstryxWords({children}: {children: ReactNode}) {
  const lang = useLanguage();
  const locale = lang === 'en' ? 'en' : SPEECH[lang];
  const words = Object.fromEntries(Object.entries(ASTRYX_WORDS).map(([k, v]) => [k, t(v, undefined, lang)]));
  return (
    <InternationalizationProvider locale={locale} overrides={{[locale]: words}}>
      {children}
    </InternationalizationProvider>
  );
}
