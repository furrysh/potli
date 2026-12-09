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
}: {
  title: string;
  onBack?: () => void;
  isBackDisabled?: boolean;
  step?: [number, number];
  stepNote?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Layout
      height="auto"
      contentWidth={CONTENT_WIDTH}
      header={
        <LayoutHeader padding={4} role="banner">
          <HStack gap={3} vAlign="center">
            {onBack && (
              <StackItem size="static">
                <Button label="Back" size="lg" variant="secondary" icon={<Icon icon={ArrowLeftIcon} />} isDisabled={isBackDisabled} onClick={onBack} />
              </StackItem>
            )}
            <StackItem size="fill">
              <Heading level={1}>{title}</Heading>
            </StackItem>
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent role="main" padding={4}>
          <VStack gap={6} paddingBlockEnd={10} minHeight="calc(100dvh - 140px)">
            {step && (
              <VStack gap={2}>
                <HStack gap={2} vAlign="center">
                  <StackItem size="fill">
                    <Text weight="semibold">
                      Step {step[0]} of {step[1]}
                    </Text>
                  </StackItem>
                  {stepNote && <Text color="secondary">{stepNote}</Text>}
                </HStack>
                <ProgressBar label={`Step ${step[0]} of ${step[1]}`} isLabelHidden value={step[0]} max={step[1]} />
              </VStack>
            )}
            <StackItem size="fill">
              <VStack gap={5}>{children}</VStack>
            </StackItem>
            {footer && <VStack gap={3}>{footer}</VStack>}
          </VStack>
        </LayoutContent>
      }
    />
  );
}
