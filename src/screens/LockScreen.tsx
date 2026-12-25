import {useEffect, useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {ArrowPathIcon, ArrowsRightLeftIcon, FingerPrintIcon, UserGroupIcon} from '@heroicons/react/24/outline';
import {PasswordInput} from '../components/PasswordInput';
import {APP_VERSION} from '../app/version';
import {BrandMark, LockFrame} from '../components/LockFrame';
import {Card} from '@astryxdesign/core/Card';
import {attemptState, MAX_PASSWORD_TRIES} from '../logic/attempts';
import {useVault} from '../app/vault';
import {familyLabel, OpenOtherFamily} from '../components/FamilySwitch';
import {t} from '../i18n';
import {phrase} from '../i18n/phrase';

const PASSKEY_PROBLEM: Record<string, string> = {
  cancelled: phrase('Fingerprint was cancelled. Try again, or use your password.'),
  unsupported: phrase('This phone cannot use fingerprint unlock for Potli. Use your password.'),
  'no-prf': phrase('This phone cannot use fingerprint unlock for Potli. Use your password.'),
  failed: phrase('Fingerprint unlock did not work this time. Try again, or use your password.'),
};

/**
 * Fingerprint or face is the main way in (review F3: passkey with PRF, key held
 * by the phone's security chip). The password is the fallback; 3 wrong
 * passwords erase Potli from this phone once the family has a safe copy in
 * Google Drive, and until then make it wait. Fingerprint failures never count.
 */
export function LockScreen() {
  const v = useVault();
  const [usePassword, setUsePassword] = useState(!v.hasPasskey);
  const [password, setPassword] = useState('');
  const [isChecking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const wrong = v.wrongPasswords;
  const state = attemptState(wrong);
  // With no safe copy yet, wrong passwords make the phone wait instead of erasing it.
  const isSafe = v.safeCopy;
  const [now, setNow] = useState(() => Date.now());
  const isWaiting = !isSafe && v.waitUntil > now;
  const minutes = Math.max(1, Math.ceil((v.waitUntil - now) / 60_000));
  useEffect(() => {
    if (!isWaiting) return;
    const tick = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(tick);
  }, [isWaiting]);
  // Two families or more on this phone: say which one this is, and offer the others.
  const open = v.families.filter(f => f.isSetUp).length > 1 ? v.families.find(f => f.isOpen) : undefined;
  const isSeveral = !!open;
  // An invite link opened on a phone that already has Potli: it can join that family as another one here.
  const [hasInvite] = useState(() => location.hash.startsWith('#join='));

  const tryPassword = async () => {
    if (!password.trim() || isChecking || isWaiting) return;
    setChecking(true);
    setProblem(null);
    const r = await v.unlockWithPassword(password);
    setPassword('');
    setNow(Date.now());
    if (!r.ok) setChecking(false);
  };

  const tryFingerprint = async (isAutomatic = false) => {
    setChecking(true);
    setProblem(null);
    const r = await v.unlockWithPasskey();
    if (r.ok) return true;
    setChecking(false);
    // An automatic ask that the phone refused or the person closed stays quiet:
    // the button is still there.
    if ('passkey' in r && !isAutomatic) {
      setProblem(t(PASSKEY_PROBLEM[r.passkey]));
      setUsePassword(true);
    }
    return false;
  };

  // Ask for the fingerprint or face straight away when Potli opens or comes back to the
  // front, so there is nothing to tap first. The phone's own prompt shows where its sensor is.
  // iPhone refuses the ask while the page is not yet focused (it is shown before it gets
  // focus when the app comes back), so wait for focus; the button below stays as a fallback.
  const asked = useRef(false);
  useEffect(() => {
    if (!v.hasPasskey) return;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let retried = false;
    const ask = () => {
      if (asked.current || document.visibilityState !== 'visible') return;
      if (!document.hasFocus()) {
        // Focus usually follows within a moment; ask then (or after a short wait anyway).
        if (wait === undefined) wait = setTimeout(() => ((wait = undefined), go()), 1200);
        return;
      }
      go();
    };
    const go = () => {
      if (wait !== undefined) clearTimeout(wait);
      wait = undefined;
      if (asked.current || document.visibilityState !== 'visible') return;
      asked.current = true;
      const at = Date.now();
      void tryFingerprint(true).then(ok => {
        // Refused at once (not by the person: no prompt showed): try once more when focused.
        if (ok || retried || Date.now() - at > 600) return;
        retried = true;
        asked.current = false;
        if (document.hasFocus()) go();
      });
    };
    const onVisible = () => {
      if (document.visibilityState === 'hidden') asked.current = false;
      else ask();
    };
    const onFocus = () => {
      if (!asked.current && document.visibilityState === 'visible') go();
    };
    const onShow = (e: PageTransitionEvent) => {
      // Back from the phone's page cache: a fresh ask.
      if (e.persisted) asked.current = false;
      ask();
    };
    ask();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onShow);
    return () => {
      if (wait !== undefined) clearTimeout(wait);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onShow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.hasPasskey]);

  return (
    <LockFrame hasLookSwitch>
      <BrandMark size={120} alt={t('Potli')} />
      <VStack gap={1} hAlign="center">
        {open && <Text size="lg" weight="semibold" justify="center">{familyLabel(v.families, open)}</Text>}
        <Heading level={1} justify="center">{v.memberName ? t('Hello, {name}', {name: v.memberName}) : t('Hello')}
        </Heading>
        <Text color="secondary" justify="center">
          {t('Potli is locked.')}
        </Text>
      </VStack>
      <VStack gap={3} width="100%">
        {v.hasPasskey && (
          <Button
            label={t('Unlock with fingerprint or face')}
            variant="primary"
            size="lg"
            width="100%"
            isLoading={isChecking && !usePassword}
            icon={<Icon icon={FingerPrintIcon} />}
            onClick={() => void tryFingerprint()}
          />
        )}
        {problem && <Banner status="info" title={problem} />}
        {usePassword ? (
          <Card padding={4}>
          <VStack gap={3}>
            <PasswordInput label={t('Your password')} description={t('The words you chose when you set up Potli.')} value={password} onChange={setPassword} onEnter={tryPassword} hasAutoFocus={!v.hasPasskey} />
            {isSafe && state === 'warn' && <Banner status="warning" title={t('That password did not work.')} description={t('{n} tries left.', {n: MAX_PASSWORD_TRIES - wrong})} />}
            {isSafe && state === 'last' && (
              <Banner status="error" title={isSeveral ? t('One more wrong password erases this family from this phone.') : t('One more wrong password erases Potli from this phone.')} description={v.hasPasskey ? t('If you are not sure, use your fingerprint instead.') : t('If you are not sure, stop and ask a family member.')} />
            )}
            {isWaiting && <Banner status="warning" title={t('Please wait a little before trying again.')} description={minutes === 1 ? t('You can try again in 1 minute.') : t('You can try again in {n} minutes.', {n: minutes})} />}
            {!isSafe && !isWaiting && wrong > 0 && (
              <Banner
                status="warning"
                title={t('That password did not work.')}
                description={wrong === MAX_PASSWORD_TRIES - 1 ? t('After one more wrong password, Potli asks you to wait a minute.') : v.hasPasskey ? t('If you are not sure, use your fingerprint instead.') : t('If you are not sure, stop and ask a family member.')}
              />
            )}
            <Button label={isChecking ? t('Checking…') : t('Unlock')} variant={v.hasPasskey ? 'secondary' : 'primary'} size="lg" width="100%" isLoading={isChecking} isDisabled={isWaiting} onClick={tryPassword} />
          </VStack>
          </Card>
        ) : (
          <Button label={t('Use my password instead')} variant="ghost" size="lg" width="100%" onClick={() => setUsePassword(true)} />
        )}
      </VStack>
      {hasInvite && (
        <Card padding={4} width="100%">
          <VStack gap={3}>
            <Heading level={2}>{t('This is an invite to join a family')}</Heading>
            <Text>{t('If it is for another family, like your in-laws\', Potli can keep both families on this phone. Each has its own password.')}</Text>
            <Button label={t('Join as another family')} size="lg" width="100%" icon={<Icon icon={UserGroupIcon} />} onClick={() => void v.addAnotherFamily()} />
          </VStack>
        </Card>
      )}
      <OpenOtherFamily />
      <Text type="supporting" color="secondary" justify="center">
        {!isSafe
          ? t('After {MAX_PASSWORD_TRIES} wrong passwords, Potli asks you to wait before trying again.', {MAX_PASSWORD_TRIES})
          : isSeveral
            ? t('After {MAX_PASSWORD_TRIES} wrong passwords, Potli erases this family from this phone. The other families stay.', {MAX_PASSWORD_TRIES})
            : t('After {MAX_PASSWORD_TRIES} wrong passwords, Potli erases itself from this phone.', {MAX_PASSWORD_TRIES})}
      </Text>
      <Badge variant="warning" label={t('Test version: use made-up data only')} />
      <Text type="supporting" color="secondary" justify="center">{t('Version {APP_VERSION}', {APP_VERSION})}
      </Text>
    </LockFrame>
  );
}

export function ErasedScreen() {
  const v = useVault();
  return (
    <LockFrame gap={5}>
      <BrandMark size={110} />
      <Heading level={1} justify="center">
        {v.othersStay ? t('This family\'s Potli was erased from this phone') : t('Potli was erased from this phone')}
      </Heading>
      <Text justify="center">
        {v.erasedWhy === 'removed' ? t('A family member took this phone out of the family, so Potli removed everything it kept on this phone.') : t('The password was wrong {MAX_PASSWORD_TRIES} times, so Potli removed everything it kept on this phone to keep it safe.', {MAX_PASSWORD_TRIES})}
      </Text>
      <Banner status="info" title={t('Your family\'s copy is still safe')} description={t('A family member can add this phone again from Family and phones, and everything comes back.')} />
      {v.othersStay && <Text weight="semibold" justify="center">{t('Your other family Potlis on this phone are not touched.')}</Text>}
      <Button
        label={v.othersStay ? t('Open my other family') : t('Start again')}
        variant="primary"
        size="lg"
        width="100%"
        icon={<Icon icon={v.othersStay ? ArrowsRightLeftIcon : ArrowPathIcon} />}
        onClick={() => void v.erase().then(() => location.replace(location.pathname))}
      />
    </LockFrame>
  );
}
