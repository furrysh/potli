import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {StackItem} from '@astryxdesign/core/Stack';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon} from '@heroicons/react/24/solid';
import {DocumentIcon} from '@heroicons/react/24/outline';
import {t} from '../i18n';

/**
 * A drawing of Google's file page, shown before it opens, so older members know
 * the two things to do there: tick the Potli file, then press Select. Google
 * needs this pick once per Google account; Potli cannot skip it. Nothing in the
 * drawing can be pressed, so it holds no button-like shapes; the numbers and icons keep
 * their size on a narrow phone (UI audit, 14 Dec).
 */
export function GooglePickPicture({many}: {many?: boolean}) {
  return (
    <Card padding={4} variant="blue">
      <VStack gap={3}>
        <Text weight="semibold">{t('What to do on Google’s page')}</Text>
        <HStack gap={3} vAlign="center">
          <StackItem>
            <HStack gap={2} vAlign="center">
              <Text weight="semibold">1.</Text>
              <Icon icon={CheckCircleIcon} color="success" size="lg" />
              <Icon icon={DocumentIcon} color="secondary" size="lg" />
            </HStack>
          </StackItem>
          <StackItem size="fill">
            <Text>{many ? t('Tick each file whose name starts with Potli.') : t('Tick the file whose name starts with Potli.')}</Text>
          </StackItem>
        </HStack>
        <HStack gap={3} vAlign="center">
          <StackItem>
            <Text weight="semibold">2.</Text>
          </StackItem>
          <StackItem size="fill">
            <Text>{t('Then press Select. Potli comes back here by itself.')}</Text>
          </StackItem>
        </HStack>
      </VStack>
    </Card>
  );
}
