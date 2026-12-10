import {useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowPathIcon} from '@heroicons/react/24/outline';
import {applyUpdate, checkForUpdate, takeUpdatedFrom} from '../app/update';
import {APP_VERSION} from '../app/version';

/**
 * Settings > About: "Check for updates". The button spins while it looks; then a toast
 * says Potli is up to date, or a dialog offers the new version (Update now / Later).
 * Updates also arrive by themselves while Potli is locked or opening (app/update.ts).
 */
export function CheckForUpdates() {
  const showToast = useToast();
  const [isChecking, setChecking] = useState(false);
  const [ready, setReady] = useState<string | null>(null);
  const [isAsking, setAsking] = useState(false);
  const [isUpdating, setUpdating] = useState(false);

  const check = async () => {
    setChecking(true);
    const r = await checkForUpdate().catch(() => ({state: 'failed'}) as const);
    setChecking(false);
    if (r.state === 'ready') {
      setReady(r.version);
      setAsking(true);
    } else if (r.state === 'latest') showToast({body: `Potli is up to date. You have the latest version, ${APP_VERSION}.`});
    else showToast({body: 'Could not check for updates. Connect to the internet and try again.', type: 'error'});
  };
  const update = async () => {
    setAsking(false);
    setUpdating(true);
    if (!(await applyUpdate().catch(() => false))) {
      setUpdating(false);
      showToast({body: 'Could not update just now. Try again in a minute.', type: 'error'});
    }
  };

  const version = ready && ready !== 'new' ? ` ${ready}` : '';
  return (
    <>
      {ready && !isAsking ? (
        <Button label={`Update to version${version} now`} size="lg" width="100%" icon={<Icon icon={ArrowPathIcon} />} isLoading={isUpdating} onClick={() => void update()} />
      ) : (
        <Button label={isChecking ? 'Checking for updates…' : 'Check for updates'} size="lg" width="100%" icon={<Icon icon={ArrowPathIcon} />} isLoading={isChecking} onClick={() => void check()} />
      )}
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        title={`Update to version${version}?`}
        description="Takes a few seconds. Potli opens again and asks you to unlock, then carries on where you were. Nothing is lost."
        actionVariant="primary"
        actionLabel="Update now"
        cancelLabel="Later"
        onAction={() => void update()}
      />
    </>
  );
}

/** After an update: one toast once Potli is unlocked, saying it worked. */
export function UpdatedNote() {
  const showToast = useToast();
  useEffect(() => {
    const from = takeUpdatedFrom();
    if (from === null) return;
    showToast({body: from === APP_VERSION ? `Potli is up to date. You have the latest version, ${APP_VERSION}.` : `Potli is updated to version ${APP_VERSION}.`});
  }, [showToast]);
  return null;
}
