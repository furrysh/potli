import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {BrandMark, LockFrame} from '../components/LockFrame';
import {t} from '../i18n';

/** Shown when this browser blocks the storage Potli needs (for example a private window). */
export function Broken() {
  return (
    <LockFrame>
      <BrandMark size={110} />
      <Heading level={1} justify="center">
        {t('Potli cannot open in this window')}
      </Heading>
      <Text justify="center">
        {t('This browser did not let Potli start. Update the browser, and open Potli in a normal window, not a private or incognito one.')}
      </Text>
    </LockFrame>
  );
}
