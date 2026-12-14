import type {ReactNode} from 'react';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {ArrowLeftIcon} from '@heroicons/react/24/outline';
import {CONTENT_WIDTH} from './Screen';
import {t} from '../i18n';

/**
 * Setup and joining steps (Stitch): Back top-left with the title beside it,
 * "Step 1 of 3" with a bar, the questions, then the main button at the bottom.
 */
export function SetupFrame({
  title,
  onBack,
  isBackDisabled,
  step,
  stepNote,
  children,
  footer,
  isPaper,
}: {
  title: string;
  onBack?: () => void;
  isBackDisabled?: boolean;
  step?: [number, number];
  stepNote?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Only while printing: leaves Back, the step bar and the buttons off the paper. */
  isPaper?: boolean;
}) {
  return (
    <Layout
      height="auto"
      contentWidth={CONTENT_WIDTH}
      header={
        <LayoutHeader padding={5} role="banner">
          <HStack gap={3} vAlign="center">
            {onBack && !isPaper && (
              <StackItem size="static">
                <Button label={t('Back')} size="lg" variant="secondary" icon={<Icon icon={ArrowLeftIcon} />} isDisabled={isBackDisabled} onClick={onBack} />
              </StackItem>
            )}
            <StackItem size="fill">
              <Heading level={1}>{title}</Heading>
            </StackItem>
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent role="main" padding={5}>
          <VStack gap={6} paddingBlockEnd={10} minHeight="calc(100dvh - 140px)">
            {step && !isPaper && (
              <VStack gap={2}>
                <HStack gap={2} vAlign="center">
                  <StackItem size="fill">
                    <Text weight="semibold">{t('Step {n} of {n2}', {n: step[0], n2: step[1]})}
                    </Text>
                  </StackItem>
                  {stepNote && <Text color="secondary">{stepNote}</Text>}
                </HStack>
                <ProgressBar label={t('Step {n} of {n2}', {n: step[0], n2: step[1]})} isLabelHidden value={step[0]} max={step[1]} />
              </VStack>
            )}
            <StackItem size="fill">
              <VStack gap={5}>{children}</VStack>
            </StackItem>
            {footer && !isPaper && <VStack gap={3}>{footer}</VStack>}
          </VStack>
        </LayoutContent>
      }
    />
  );
}
