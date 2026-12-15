import {useEffect, useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {DocumentTextIcon, PrinterIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {RecoverySheetPage, RecoverySheetPaper} from '../components/RecoverySheetPaper';
import {useStore} from '../app/store';
import {ensureGoogle, useSync} from '../app/sync';
import {useNav} from '../app/nav';
import {usePaper} from '../app/paper';
import {useHoldOpen} from '../app/lock';
import {newRecoveryCode, recoveryPublicKey} from '../crypto/recovery';
import {dateLocale, t, homeOf} from '../i18n';

/** How long Potli stays open while the code is on screen. */
const HOLD_MS = 15 * 60_000;

function madeOn(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'long', year: 'numeric'});
}

/**
 * The Family Recovery Sheet (architecture plan): one printed page with a code and a
 * QR link that let someone outside the family open the register and the scanned
 * papers if the family cannot (older sheets also need the family's Potli file). The code can
 * never open PINs or passwords: it only opens a separate copy without them.
 *
 * The code exists only on this screen and on the paper. It is saved (as its public
 * half) when Print is pressed, so making a sheet and leaving does not stop the old one.
 */
export function RecoverySheet() {
  const {recovery, saveRecovery, profile} = useStore();
  const sync = useSync();
  const nav = useNav();
  const [code, setCode] = useState<{code: string; madeAt: Date; file?: string} | null>(null);
  const [isMaking, setMaking] = useState(false);
  const [holdUntil, setHoldUntil] = useState<number | null>(null);
  const [isAsking, setAsking] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [printed, setPrinted] = useState(false);
  useHoldOpen(holdUntil);

  const paper = usePaper(() => setPrinted(true));

  const connected = sync.status.state === 'idle' || sync.status.state === 'working' || sync.status.state === 'problem';
  const family = profile?.name ?? '';

  /**
   * The sheet's QR code is a link (Kshitij, 14 Dec) to a small locked copy in Google
   * Drive, so Potli first makes or reuses that file (a quick visit to Google when the
   * pass has run out, and back here). If Google refuses a link, the sheet works the
   * older way, with the family's Potli file.
   */
  const make = async () => {
    if (!ensureGoogle(5, {kind: 'recovery'})) return;
    setMaking(true);
    const file = await sync.recoveryFile().catch(() => null);
    setMaking(false);
    setPrinted(false);
    setCode({code: newRecoveryCode(), madeAt: new Date(), ...(file ? {file} : {})});
    setHoldUntil(Date.now() + HOLD_MS);
  };

  // Back from Google after pressing Make: carry on.
  const resumed = useRef(false);
  useEffect(() => {
    if (sync.backFrom !== 'recovery' || resumed.current || code) return;
    resumed.current = true;
    void make();
  });

  const print = async () => {
    if (!code) return;
    setAsking(false);
    const lock = recoveryPublicKey(code.code);
    if (recovery?.publicKey !== lock) {
      setSaving(true);
      const ok = await saveRecovery(lock, code.file);
      setSaving(false);
      if (!ok) return;
      void sync.syncNow(false);
    }
    paper.print();
  };

  const isSaved = !!code && recovery?.publicKey === recoveryPublicKey(code.code);

  // While printing, the paper gets only the A4 sheet.
  if (paper.isPaper && code) return <RecoverySheetPage code={code.code} family={family} madeAt={code.madeAt} home={homeOf(profile)} file={code.file} />;

  return (
    <Screen title={t('Family recovery sheet')}>
      <Text size="lg">{t('If the family cannot open Potli one day, this paper lets someone you trust see the family’s accounts, policies, nominees and scanned papers. It never opens PINs or passwords.')}</Text>
      {recovery && !code && <Banner status="info" title={t('Your family made a recovery sheet on {date}.', {date: madeOn(recovery.madeAt)})} description={t('Making a new sheet stops the old paper from working.')} />}
      {!connected && <Banner status="warning" title={t('Connect Google Drive first')} description={t('The recovery sheet works with the family’s Potli file in Google Drive. Connect it in Settings.')} />}
      {!code && (
        <Button
          label={recovery ? t('Make a new sheet') : t('Make the recovery sheet')}
          variant="primary"
          size="lg"
          width="100%"
          icon={<Icon icon={DocumentTextIcon} />}
          isDisabled={!connected}
          isLoading={isMaking}
          onClick={() => void make()}
        />
      )}
      {code && !printed && (
        <>
          <Banner status="warning" title={t('Print this sheet now. The code is shown only once.')} />
          {!code.file && <Banner status="info" title={t('Google did not allow a link for the family’s list, so the person who takes over will also need the family’s Potli file from Google Drive.')} />}
          <Button
            label={t('Print')}
            variant="primary"
            size="lg"
            width="100%"
            icon={<Icon icon={PrinterIcon} />}
            isLoading={isSaving}
            onClick={() => (recovery && !isSaved ? setAsking(true) : void print())}
          />
        </>
      )}
      {printed && (
        <>
          <Banner
            status="success"
            title={t('The recovery sheet is ready. Keep the paper safe, away from the phones.')}
            description={t('Keep it as safe as a passport: anyone with this paper, or a photo of it, can open the family’s list. Do not photograph it or send it to anyone.')}
          />
          <Button label={t('Print again')} size="lg" width="100%" icon={<Icon icon={PrinterIcon} />} onClick={() => void print()} />
          <Button label={t('Done')} variant="primary" size="lg" width="100%" onClick={() => nav.back()} />
        </>
      )}
      {code && <RecoverySheetPaper code={code.code} family={family} madeAt={code.madeAt} home={homeOf(profile)} file={code.file} />}
      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>{t('One more step in your Google account')}</Heading>
          <Text size="lg">{t('The person who takes over also needs the family’s Potli file. Google can send it to them if the Google account that keeps it is not used for some months.')}</Text>
          <Text size="lg">{t('In that Google account, open myaccount.google.com/inactive and follow the steps. Add the person you trust, and choose to share Google Drive with them.')}</Text>
        </VStack>
      </Card>
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        title={t('Replace the old recovery sheet?')}
        description={t('The paper made on {date} stops working. Tear it up once the new one is in its place.', {date: recovery ? madeOn(recovery.madeAt) : ''})}
        actionLabel={t('Replace and print')}
        cancelLabel={t('Not now')}
        onAction={() => void print()}
      />
    </Screen>
  );
}
