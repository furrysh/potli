import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {useStore} from '../app/store';
import {useVault} from '../app/vault';
import {memberName} from '../app/family';
import {dateLocale, t} from '../i18n';

/** The recovery sheet's lock this phone last knew about (security audit finding 2). */
const SEEN_KEY = 'recoverySeen';
const NONE = 'none';

function madeOn(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'long', year: 'numeric'});
}

/**
 * Tells this phone when another family phone makes a new Family Recovery Sheet.
 * A new sheet changes who can open the heir's copy, so nobody should find out
 * only by chance. Shown once per new sheet; a sheet made on this phone is not shown.
 */
export function RecoveryChanged() {
  const {recovery} = useStore();
  const {vault, session} = useVault();
  // undefined while reading; then the lock this phone last knew about.
  const [seen, setSeen] = useState<string | undefined>(undefined);
  const current = recovery?.publicKey ?? NONE;
  const mine = !!recovery && recovery.madeOnDevice === session?.identity.deviceId;

  useEffect(() => {
    if (!vault) return;
    let live = true;
    void vault.setting<string>(SEEN_KEY).then(async v => {
      // The first time, take what is there now as known.
      if (v === undefined) {
        await vault.saveSetting(SEEN_KEY, current);
        v = current;
      }
      if (live) setSeen(v);
    });
    return () => {
      live = false;
    };
    // Read once; changes after that are what this banner is for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vault]);

  const markSeen = () => {
    setSeen(current);
    void vault?.saveSetting(SEEN_KEY, current);
  };

  // A sheet made on this phone needs no news.
  useEffect(() => {
    if (seen !== undefined && seen !== current && mine) markSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, current, mine]);

  if (seen === undefined || !recovery || seen === current || mine) return null;
  const name = memberName(recovery.madeBy);
  return (
    <Banner
      status="warning"
      title={t('{name} made a new recovery sheet on {date}', {name, date: madeOn(recovery.madeAt)})}
      description={t('The old paper no longer opens new copies. If nobody expected this, ask {name} about it.', {name})}
      isDismissable
      onDismiss={markSeen}
    />
  );
}
