import {useState} from 'react';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon, LanguageIcon} from '@heroicons/react/24/outline';
import {LANGS, setLanguage, t, useLanguage, type Lang} from '../i18n';

function nameOf(code: Lang): string {
  return LANGS.find(l => l.code === code)?.name ?? code;
}

/** "Language" in the language shown, with the English word beside it so anyone can find it. */
function languageWord(lang: Lang): string {
  return lang === 'en' ? t('Language') : `${t('Language')} (Language)`;
}

/**
 * The day-to-day switch: the family's home language and English side by side, each written
 * in its own script (Kshitij, 14 Dec: a family needs only these two). Changing it keeps the
 * open page.
 */
export function LanguagePicker({langs}: {langs: Lang[]}) {
  const lang = useLanguage();
  return (
    <SegmentedControl label={languageWord(lang)} size="lg" layout="fill" value={lang} onChange={v => setLanguage(v as Lang)}>
      {langs.map(code => (
        <SegmentedControlItem key={code} value={code} label={nameOf(code)} />
      ))}
    </SegmentedControl>
  );
}

/**
 * Every language Potli speaks, for choosing one: a button showing the chosen language that
 * opens a sheet with one big button per language, each in its own script. Used on the
 * welcome screen (this phone's language) and for the family's home language.
 */
export function LanguageChooser({value, onChange, sheetTitle, buttonLabel, english = 'English'}: {value: Lang; onChange: (lang: Lang) => void; sheetTitle: string; buttonLabel: string; /** What English is called in this list ("English only" for the family). */ english?: string}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button label={buttonLabel} size="lg" width="100%" icon={<Icon icon={LanguageIcon} />} onClick={() => setOpen(true)} />
      <BottomSheet label={sheetTitle} isOpen={isOpen} onOpenChange={setOpen} height="auto">
        <VStack gap={3}>
          {LANGS.map(l => (
            <Button
              key={l.code}
              label={l.code === 'en' ? english : l.name === l.english ? l.name : `${l.name} (${l.english})`}
              variant={l.code === value ? 'primary' : 'secondary'}
              size="lg"
              width="100%"
              icon={l.code === value ? <Icon icon={CheckCircleIcon} /> : undefined}
              onClick={() => {
                setOpen(false);
                if (l.code !== value) onChange(l.code);
              }}
            />
          ))}
          <Button label={t('Cancel')} variant="ghost" size="lg" width="100%" onClick={() => setOpen(false)} />
        </VStack>
      </BottomSheet>
    </>
  );
}

/** This phone's language, chosen from every language Potli speaks (the welcome screen). */
export function PhoneLanguageChooser() {
  const lang = useLanguage();
  return <LanguageChooser value={lang} onChange={setLanguage} sheetTitle={languageWord(lang)} buttonLabel={`${languageWord(lang)}: ${nameOf(lang)}`} />;
}
