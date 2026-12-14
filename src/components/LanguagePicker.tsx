import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {LANGS, setLanguage, t, useLanguage, type Lang} from '../i18n';

/**
 * The four languages side by side, each written in its own script, so anyone can
 * find theirs even when Potli is showing another. Changing it keeps the open page.
 */
export function LanguagePicker() {
  const lang = useLanguage();
  return (
    <SegmentedControl
      label={lang === 'en' ? t('Language') : `${t('Language')} (Language)`}
      size="lg"
      layout="fill"
      value={lang}
      onChange={v => setLanguage(v as Lang)}
    >
      {LANGS.map(l => (
        <SegmentedControlItem key={l.code} value={l.code} label={l.name} />
      ))}
    </SegmentedControl>
  );
}
