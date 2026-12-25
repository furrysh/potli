import {useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {CountdownRing} from './CountdownRing';
import {Icon} from '@astryxdesign/core/Icon';
import {Card} from '@astryxdesign/core/Card';
import {RiseIn} from './Motion';
import {useToast} from './useMessage';
import {
  EyeIcon,
  EyeSlashIcon,
  ShieldExclamationIcon,
  ClipboardIcon,
  KeyIcon,
  BanknotesIcon,
  DevicePhoneMobileIcon,
  CreditCardIcon,
  QrCodeIcon,
  ChartBarIcon,
  UserCircleIcon,
  HashtagIcon,
} from '@heroicons/react/24/outline';
import type {ComponentType, ReactNode, SVGProps} from 'react';
import type {Item} from '../logic/types';
import {credentialLook, type Use} from '../logic/credentials';
import {KindChip, type Tone} from './KindChip';
import {t} from '../i18n';

export const REVEAL_SECONDS = 30;

export function spaced(pin: string): string {
  return pin.split('').join(' ');
}

type Secret = Item['secrets'][number];

const USE_ICON: Record<Use, ComponentType<SVGProps<SVGSVGElement>>> = {
  login: KeyIcon,
  send: BanknotesIcon,
  app: DevicePhoneMobileIcon,
  atm: CreditCardIcon,
  upi: QrCodeIcon,
  shares: ChartBarIcon,
  id: UserCircleIcon,
  own: KeyIcon,
};

/** Pink for PINs and blue for passwords, as on Home; purple for a user ID, which is not secret. */
const KIND_TONE: Record<Secret['kind'], Tone> = {pin: 'pink', password: 'blue', text: 'purple'};

/** "PIN · To open the bank app": the kind word first, then what it is for. */
export function purposeLine(secret: Secret): string {
  const look = credentialLook(secret);
  return look.use ? `${t(look.kindWord)} · ${t(look.use)}` : t(look.kindWord);
}

/** The tile at the start of each row: its colour and icon tell the kinds apart. */
function CredentialChip({secret}: {secret: Secret}) {
  const look = credentialLook(secret);
  const icon = look.icon === 'own' && secret.kind === 'pin' ? HashtagIcon : USE_ICON[look.icon];
  return <KindChip icon={icon} tone={KIND_TONE[secret.kind]} />;
}

/** The label and its grey use line, beside the tile. */
function CredentialHead({secret, children}: {secret: Secret; children?: ReactNode}) {
  return (
    <HStack gap={3} vAlign="start">
      <StackItem size="static">
        <CredentialChip secret={secret} />
      </StackItem>
      <StackItem size="fill">
        <VStack gap={2} hAlign="start">
          <VStack gap={0.5}>
            <Text size="lg" weight="semibold">
              {t(secret.label)}
            </Text>
            <Text color="secondary">{purposeLine(secret)}</Text>
          </VStack>
          {children}
        </VStack>
      </StackItem>
    </HStack>
  );
}

/**
 * A user ID is not a secret, so it is shown as it is, with nothing to tap
 * (Kshitij, 25 Dec). Only real passwords and PINs stay hidden.
 */
export function PlainCredential({secret}: {secret: Secret}) {
  return (
    <CredentialHead secret={secret}>
      <Text type="code" size="xl" weight="bold" wordBreak="break-all">
        {secret.value}
      </Text>
    </CredentialHead>
  );
}

/**
 * A secret stays hidden until tapped, shows for 30 seconds, then hides.
 * PINs are shown in large spaced digits and are never copied (review F8);
 * only long website passwords get Copy, with a plain warning.
 */
export function SecretReveal(props: {secret: Secret; isCompact?: boolean; hasWarning?: boolean}) {
  if (props.secret.kind === 'text') return <PlainCredential secret={props.secret} />;
  return <HiddenSecret {...props} />;
}

function HiddenSecret({secret, isCompact = false, hasWarning}: {secret: Secret; isCompact?: boolean; hasWarning?: boolean}) {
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

  const show = <Button label={t('Show')} aria-label={t('Show {label}', {label: t(secret.label)})} variant="primary" size="lg" icon={<Icon icon={EyeIcon} />} onClick={() => setSecondsLeft(REVEAL_SECONDS)} />;
  return (
    <VStack gap={3}>
      <CredentialHead secret={secret}>
        {isShown ? (
          <VStack gap={2}>
            <RiseIn>
              <Text type="code" size={isPin ? '3xl' : 'xl'} weight="bold" hasTabularNumbers wordBreak="break-all">
                {isPin ? spaced(secret.value) : secret.value}
              </Text>
            </RiseIn>
            <HStack gap={3} wrap="wrap" vAlign="center">
              <CountdownRing secondsLeft={secondsLeft} total={REVEAL_SECONDS} label={t('Hides in {secondsLeft} seconds', {secondsLeft})} />
              <Button label={t('Hide now')} size="lg" icon={<Icon icon={EyeSlashIcon} />} onClick={() => setSecondsLeft(0)} />
              {canCopy && (
                <Button
                  label={t('Copy password')}
                  size="lg"
                  icon={<Icon icon={ClipboardIcon} />}
                  onClick={() => {
                    void navigator.clipboard?.writeText(secret.value);
                    showToast({
                      body: t('Copied. Paste it straight away: your phone may keep copied text.'),
                    });
                  }}
                />
              )}
            </HStack>
          </VStack>
        ) : (
          show
        )}
      </CredentialHead>
      {!isCompact && (hasWarning ?? isPin) && <PinWarning one />}
    </VStack>
  );
}

/** The plain safety note under a PIN or password, in its own outlined box (Stitch). */
export function PinWarning({one = false}: {one?: boolean}) {
  return (
    <Card variant="transparent" padding={3}>
      <HStack gap={2} vAlign="start">
        <Icon icon={ShieldExclamationIcon} color="warning" />
        <Text>{one ? t('Banks never ask for this. Never read it out on a phone call.') : t('Banks never ask for these. Never read them out on a phone call.')}</Text>
      </HStack>
    </Card>
  );
}
