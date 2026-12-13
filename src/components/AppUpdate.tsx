import {useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowPathIcon} from '@heroicons/react/24/outline';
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

/** After an update: one toast once Potli is unlocked, saying it worked. */
export function UpdatedNote() {
  const showToast = useToast();
  useEffect(() => {
    const from = takeUpdatedFrom();
    if (from === null) return;
    showToast({body: from === APP_VERSION ? t('Potli is up to date. You have the latest version, {version}.', {version: APP_VERSION}) : t('Potli is updated to version {version}.', {version: APP_VERSION})});
  }, [showToast]);
  return null;
}
