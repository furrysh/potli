import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon} from '@heroicons/react/24/solid';
import {DocumentIcon} from '@heroicons/react/24/outline';
import {t} from '../i18n';

/**
 * A drawing of Google's file page, shown before it opens, so older members know
 * the two things to do there: tick the Potli file, then press Select. Google
 * needs this pick once per Google account; Potli cannot skip it. Nothing in the
 * drawing can be pressed.
 */
export function GooglePickPicture({many}: {many?: boolean}) {
  return (
    <Card padding={4} variant="blue">
      <VStack gap={3}>
        <Text weight="semibold">{t('What to do on Google’s page')}</Text>
        <HStack gap={3} vAlign="center">
          <Badge variant="info" label="1" />
          <Icon icon={CheckCircleIcon} color="success" size="lg" />
          <Icon icon={DocumentIcon} color="secondary" size="lg" />
          <Text>{many ? t('Tick each file whose name starts with Potli.') : t('Tick the file whose name starts with Potli.')}</Text>
        </HStack>
        <HStack gap={3} vAlign="center">
          <Badge variant="info" label="2" />
          <Badge variant="neutral" label={t('Select')} />
          <Text>{t('Then press Select. Potli comes back here by itself.')}</Text>
        </HStack>
      </VStack>
    </Card>
  );
}
