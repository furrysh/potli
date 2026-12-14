import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Spinner} from '@astryxdesign/core/Spinner';
import {HStack} from '@astryxdesign/core/HStack';
import {BrandMark, LockFrame} from '../components/LockFrame';
import {APP_VERSION} from '../app/version';
import {t} from '../i18n';

/** Opening screen (Stitch): the mark, the name, "Opening your locker…" and the version. */
export function Splash() {
  return (
    <LockFrame>
      <BrandMark size={140} />
      <VStack gap={1} hAlign="center">
        <Heading level={1} justify="center">
          {t('Potli')}
        </Heading>
        <Text color="secondary" justify="center">
          {t('family locker by Furrysh')}
        </Text>
      </VStack>
      <VStack gap={2} hAlign="center">
        <HStack gap={2} vAlign="center">
          <Spinner size="sm" />
          <Text color="secondary">{t('Opening your locker…')}</Text>
        </HStack>
        <Badge variant="neutral" label={t('Version {APP_VERSION}', {APP_VERSION})} />
      </VStack>
    </LockFrame>
  );
}
