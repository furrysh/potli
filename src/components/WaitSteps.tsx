import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon} from '@heroicons/react/24/solid';
import {EllipsisHorizontalCircleIcon} from '@heroicons/react/24/outline';
import {RiseIn} from './Motion';
import {t} from '../i18n';

export interface WaitStep {
  label: string;
  /** A short grey line under the step that is running now. */
  note?: string;
}

/**
 * Steps of a job that waits on another phone or on Google (joining, adding a
 * phone): done steps get a tick, the running one turns, so it is clear
 * something is happening and what comes next.
 */
export function WaitSteps({steps, at}: {steps: WaitStep[]; at: number}) {
  return (
    <Card padding={4}>
      <VStack gap={3} role="list" aria-live="polite">
        {steps.map((s, i) => (
          <HStack key={s.label} gap={3} vAlign="start" role="listitem">
            {i < at ? (
              <Icon icon={CheckCircleIcon} color="success" size="lg" aria-label={t('Done')} />
            ) : i === at ? (
              <Spinner size="lg" aria-label={t('Working on it')} />
            ) : (
              <Icon icon={EllipsisHorizontalCircleIcon} color="secondary" size="lg" aria-label={t('Next')} />
            )}
            <VStack gap={0}>
              <Text weight={i === at ? 'semibold' : 'normal'} color={i > at ? 'secondary' : undefined}>
                {s.label}
              </Text>
              {i === at && s.note && (
                <RiseIn>
                  <Text color="secondary">{s.note}</Text>
                </RiseIn>
              )}
            </VStack>
          </HStack>
        ))}
      </VStack>
    </Card>
  );
}
