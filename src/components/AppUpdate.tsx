import {useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {useToast} from './useMessage';
import {ArrowPathIcon, SparklesIcon} from '@heroicons/react/24/outline';
import {markNewsSeen, seenNews, unseenNews, type NewsLine} from '../app/whatsNew';
import {applyUpdate, checkForUpdate, takeUpdatedFrom} from '../app/update';
import {APP_VERSION} from '../app/version';
import {t} from '../i18n';

/**
 * Settings > About: "Check for updates". The button spins while it looks; a new
 * version is put in straight away (no question: Kshitij, 10 Dec), and a toast after
 * unlocking says it worked. Otherwise a toast says Potli is up to date. Updates
 * also arrive by themselves while Potli is locked or opening (app/update.ts).
 */
export function CheckForUpdates() {
  const showToast = useToast();
  const [state, setState] = useState<'idle' | 'checking' | 'updating'>('idle');

  const check = async () => {
    setState('checking');
    const r = await checkForUpdate().catch(() => ({state: 'failed'}) as const);
    if (r.state === 'ready') {
      setState('updating');
      if (await applyUpdate().catch(() => false)) return;
      showToast({body: t('Could not update just now. Try again in a minute.'), type: 'error'});
    } else if (r.state === 'latest') showToast({body: t('Potli is up to date. You have the latest version, {version}.', {version: APP_VERSION})});
    else showToast({body: t('Could not check for updates. Connect to the internet and try again.'), type: 'error'});
    setState('idle');
  };

  return (
    <Button
      label={state === 'checking' ? t('Checking for updates…') : state === 'updating' ? t('Updating Potli…') : t('Check for updates')}
      size="lg"
      width="100%"
      icon={<Icon icon={ArrowPathIcon} />}
      isLoading={state !== 'idle'}
      onClick={() => void check()}
    />
  );
}

/**
 * After an update, once Potli is unlocked: "What's new" (app/whatsNew.ts), a short
 * sheet with what changed in plain words and one OK button. An update with nothing
 * new to tell gets the one toast saying it worked, as before.
 */
export function UpdatedNote() {
  const showToast = useToast();
  const [news, setNews] = useState<NewsLine[]>([]);
  useEffect(() => {
    const from = takeUpdatedFrom();
    const lines = unseenNews(seenNews(), from !== null && from !== APP_VERSION);
    // A fresh install starts with every line counted as shown.
    if (!lines.length) markNewsSeen();
    if (lines.length) setNews(lines);
    else if (from !== null) showToast({body: from === APP_VERSION ? t('Potli is up to date. You have the latest version, {version}.', {version: APP_VERSION}) : t('Potli is updated to version {version}.', {version: APP_VERSION})});
  }, [showToast]);
  if (!news.length) return null;
  const close = () => {
    markNewsSeen();
    setNews([]);
  };
  return (
    <BottomSheet label={t("What's new in Potli {version}", {version: APP_VERSION})} isOpen onOpenChange={o => !o && close()} height="auto">
      <VStack gap={4}>
        {news.map(n => (
          <HStack key={n.id} gap={3} vAlign="start">
            <Icon icon={SparklesIcon} size="lg" color="accent" />
            <StackItem size="fill">
              <Text size="lg">{t(n.text)}</Text>
            </StackItem>
          </HStack>
        ))}
        <Button label={t('OK')} variant="primary" size="lg" width="100%" onClick={close} />
      </VStack>
    </BottomSheet>
  );
}
