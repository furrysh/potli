import {useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Icon} from '@astryxdesign/core/Icon';
import {useToast} from '@astryxdesign/core/Toast';
import {EyeIcon, EyeSlashIcon, ExclamationTriangleIcon, ClipboardIcon} from '@heroicons/react/24/outline';
import type {Item} from '../logic/types';

export const REVEAL_SECONDS = 30;

export function spaced(pin: string): string {
  return pin.split('').join(' ');
}

type Secret = Item['secrets'][number];

/**
 * A secret stays hidden until tapped, shows for 30 seconds, then hides.
 * PINs are shown in large spaced digits and are never copied (review F8);
 * only long website passwords get Copy, with a plain warning.
 */
export function SecretReveal({secret, isCompact = false, hasWarning}: {secret: Secret; isCompact?: boolean; hasWarning?: boolean}) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const showToast = useToast();
  const isShown = secondsLeft > 0;

  useEffect(() => {
    if (!isShown) return;
    // One timer hides it for sure; the other only moves the countdown bar.
    const hide = setTimeout(() => setSecondsLeft(0), REVEAL_SECONDS * 1000);
    const tick = setInterval(() => setSecondsLeft(s => (s > 1 ? s - 1 : s)), 1000);
    return () => {
      clearTimeout(hide);
      clearInterval(tick);
    };
  }, [isShown]);

  const isPin = secret.kind === 'pin';
  const canCopy = secret.kind === 'password' && secret.value.length >= 12;

  const showButton = (
    <Button
      label={`Show ${secret.label}`}
      variant="primary"
      size="lg"
      width="100%"
      icon={<Icon icon={EyeIcon} />}
      onClick={() => setSecondsLeft(REVEAL_SECONDS)}
    />
  );
  // Several secrets on one entry: one row each (name on the left, Show on the right).
  if (isCompact && !isShown) {
    return (
      <HStack gap={3} vAlign="center">
        <StackItem size="fill">
          <Text size="lg" weight="semibold">
            {secret.label}
          </Text>
        </StackItem>
        <StackItem size="static">
          <Button label="Show" aria-label={`Show ${secret.label}`} variant="primary" size="lg" icon={<Icon icon={EyeIcon} />} onClick={() => setSecondsLeft(REVEAL_SECONDS)} />
        </StackItem>
      </HStack>
    );
  }
  return (
    <VStack gap={2}>
      <Text size="lg" weight="semibold" color="secondary">
        {secret.label}
      </Text>
      {isShown ? (
        <VStack gap={2}>
          <Text type={isPin ? 'display-1' : 'large'} weight="bold" hasTabularNumbers wordBreak="break-all">
            {isPin ? spaced(secret.value) : secret.value}
          </Text>
          <ProgressBar
            label={`Hides in ${secondsLeft} seconds`}
            value={secondsLeft}
            max={REVEAL_SECONDS}
          />
          <HStack gap={2} wrap="wrap">
            <Button label="Hide now" size="lg" icon={<Icon icon={EyeSlashIcon} />} onClick={() => setSecondsLeft(0)} />
            {canCopy && (
              <Button
                label="Copy password"
                size="lg"
                icon={<Icon icon={ClipboardIcon} />}
                onClick={() => {
                  void navigator.clipboard?.writeText(secret.value);
                  showToast({
                    body: 'Copied. Paste it straight away: your phone may keep copied text.',
                  });
                }}
              />
            )}
          </HStack>
        </VStack>
      ) : (
        showButton
      )}
      {(hasWarning ?? isPin) && (
        <HStack gap={1} vAlign="start">
          <Icon icon={ExclamationTriangleIcon} color="warning" />
          <Text type="supporting">Banks never ask for this. Never read it out on a phone call.</Text>
        </HStack>
      )}
    </VStack>
  );
}

export function PinWarning() {
  return (
    <HStack gap={1} vAlign="start">
      <Icon icon={ExclamationTriangleIcon} color="warning" />
      <Text type="supporting">Banks never ask for these. Never read them out on a phone call.</Text>
    </HStack>
  );
}
