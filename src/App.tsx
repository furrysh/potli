import {lazy, Suspense, useEffect, useState} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';
import {LookProvider, type LookMode} from './app/look';
import {LockProvider} from './app/lock';
import {RenewWhileLocked} from './app/sync';
import {VaultProvider, useVault} from './app/vault';
import {Splash} from './screens/Splash';
import {ErasedScreen, LockScreen} from './screens/LockScreen';
import {Setup} from './screens/Setup';
import {Broken} from './screens/Broken';
import {takeRecoveryLink} from './app/recoveryLink';
import {useLanguage} from './i18n';
import {AstryxWords} from './app/astryxWords';

// The unlocked app and the heir's view each come in their own file (see Unlocked.tsx).
const loadUnlocked = () => import('./Unlocked');
const Unlocked = lazy(loadUnlocked);
const Recover = lazy(() => import('./screens/Recover').then(m => ({default: m.Recover})));

function Gate({isSplash}: {isSplash: boolean}) {
  const v = useVault();
  // A new language re-draws every screen below, keeping the open page and the unlocked locker.
  useLanguage();
  // A recovery sheet's link opens the family list for the person who takes over, on any phone.
  const [heirLink, setHeirLink] = useState(takeRecoveryLink);
  // Behind the lock screen, fetch the unlocked app early so it opens at once.
  const isSetUp = v.phase === 'locked' || v.phase === 'open';
  useEffect(() => {
    if (isSetUp) void loadUnlocked().catch(() => undefined);
  }, [isSetUp]);
  if (isSplash) return <Splash />;
  if (heirLink)
    return (
      <Suspense fallback={<Splash />}>
        <Recover start={heirLink} onBack={() => setHeirLink(null)} />
      </Suspense>
    );
  if (v.phase === 'starting') return <Splash />;
  if (v.phase === 'broken') return <Broken />;
  if (v.phase === 'erased') return <ErasedScreen />;
  if (v.phase === 'new') return <Setup />;
  const isLocked = v.phase !== 'open' || !v.session;
  return (
    <LockProvider isLocked={isLocked} onLock={v.lock}>
      {/* Locking unmounts every open screen and the decrypted store, so nothing revealed survives it. */}
      {isLocked || !v.session ? (
        <>
          <LockScreen />
          <RenewWhileLocked />
        </>
      ) : (
        <Suspense fallback={<Splash />}>
          <Unlocked />
        </Suspense>
      )}
    </LockProvider>
  );
}

export default function App() {
  const [isSplash, setSplash] = useState(true);
  // The look is not secret, so it is kept in this browser's storage and survives a restart.
  const [look, setLookState] = useState<LookMode>(() => {
    try {
      const saved = localStorage.getItem('potli-look');
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    } catch {
      return 'system';
    }
  });
  const setLook = (m: LookMode) => {
    setLookState(m);
    try {
      localStorage.setItem('potli-look', m);
    } catch {
      /* private mode: the choice lasts until Potli is closed */
    }
  };
  useEffect(() => {
    const t = setTimeout(() => setSplash(false), 1200);
    return () => clearTimeout(t);
  }, []);
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={look}>
      <LookProvider mode={look} setMode={setLook}>
        <VaultProvider>
          <AstryxWords>
            <Gate isSplash={isSplash} />
          </AstryxWords>
        </VaultProvider>
      </LookProvider>
    </Theme>
  );
}
