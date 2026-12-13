import {useEffect, useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowDownTrayIcon} from '@heroicons/react/24/outline';
import {canPromptInstall, isInstalled, onInstallChange, platform, promptInstall} from '../app/install';
import {t} from '../i18n';

/** True when Potli should ask to be put on the Home Screen first. */
export function useNeedsInstall(): boolean {
  const [, redraw] = useState(0);
  useEffect(() => onInstallChange(() => redraw(n => n + 1)), []);
  if (isInstalled()) return false;
  const p = platform();
  return p === 'iphone' || p === 'android' || canPromptInstall();
}

/**
 * How to put Potli on the Home Screen. On iPhone this must happen before setup:
 * the Home Screen app does not see what was saved in Safari.
 */
export function InstallSteps({level = 2}: {level?: 2 | 3}) {
  const [, redraw] = useState(0);
  useEffect(() => onInstallChange(() => redraw(n => n + 1)), []);
  if (isInstalled()) return null;
  const p = platform();

  if (p === 'iphone')
    return (
      <Card padding={4} width="100%">
        <VStack gap={3}>
          <Heading level={level}>{t('First, put Potli on your Home Screen')}</Heading>
          <Text>{t('1. In Safari, tap the Share button (a square with an arrow pointing up).')}</Text>
          <Text>{t('2. Tap “Add to Home Screen”, then tap Add.')}</Text>
          <Text>{t('3. Close Safari and open Potli from its new icon.')}</Text>
          <Text color="secondary">{t('Potli keeps your family’s locker inside the Home Screen app. Anything you set up here in Safari will not be there.')}</Text>
        </VStack>
      </Card>
    );

  if (canPromptInstall())
    return (
      <Card padding={4} width="100%">
        <VStack gap={3}>
          <Heading level={level}>{t('Put Potli on your Home Screen')}</Heading>
          <Text color="secondary">{t('Then Potli opens like any other app, even without internet.')}</Text>
          <Button label={t('Put Potli on Home Screen')} variant="primary" size="lg" width="100%" icon={<Icon icon={ArrowDownTrayIcon} />} onClick={() => void promptInstall()} />
        </VStack>
      </Card>
    );

  if (p === 'android')
    return (
      <Card padding={4} width="100%">
        <VStack gap={3}>
          <Heading level={level}>{t('Put Potli on your Home Screen')}</Heading>
          <Text>{t('1. In Chrome, tap the menu (three dots, top right).')}</Text>
          <Text>{t('2. Tap “Add to Home screen” or “Install app”.')}</Text>
          <Text>{t('3. Open Potli from its new icon.')}</Text>
        </VStack>
      </Card>
    );

  return null;
}
