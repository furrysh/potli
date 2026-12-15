import {useEffect, useState} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';
import {LookProvider, type LookMode} from './app/look';
import {LockProvider} from './app/lock';
import {NavProvider, useNav} from './app/nav';
import {DraftProvider} from './app/draft';
import {StoreProvider, useStore} from './app/store';
import {RenewWhileLocked, SyncProvider, useSync} from './app/sync';
import type {ReactNode} from 'react';
import type {Vault} from './vault/vault';
import {VaultProvider, useVault} from './app/vault';
import {Splash} from './screens/Splash';
import {ErasedScreen, LockScreen} from './screens/LockScreen';
import {Setup} from './screens/Setup';
import {Broken} from './screens/Broken';
import {Home} from './screens/Home';
import {ItemList} from './screens/ItemList';
import {ItemDetail} from './screens/ItemDetail';
import {AddFlow} from './screens/add/AddFlow';
import {Register} from './screens/Register';
import {Family} from './screens/Family';
import {AddPhone} from './screens/AddPhone';
import {Settings} from './screens/Settings';
import {Bin} from './screens/Bin';
import {About} from './screens/About';
import {PrintList} from './screens/PrintList';
import {RecoverySheet} from './screens/RecoverySheet';
import {LostPhone} from './screens/LostPhone';
import {Recover} from './screens/Recover';
import {takeRecoveryLink} from './app/recoveryLink';
import {ScreenMotion} from './components/Motion';
import {UpdatedNote} from './components/AppUpdate';
import {useLanguage} from './i18n';
import {AstryxWords} from './app/astryxWords';
import {FAMILY_LABEL, hasSeveralFamilies} from './vault/families';

/** The open screen, sliding in from the side it came from (components/Motion.tsx). */
function CurrentScreen() {
  const {route, depth, direction} = useNav();
  return (
    <ScreenMotion key={`${depth}-${JSON.stringify(route)}`} direction={direction}>
      <ScreenFor route={route} />
    </ScreenMotion>
  );
}

function ScreenFor({route}: {route: ReturnType<typeof useNav>['route']}) {
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'list':
      return <ItemList category={route.category} />;
    case 'item':
      return <ItemDetail id={route.id} />;
    case 'add':
      return <AddFlow category={route.category} />;
    case 'register':
      return <Register />;
    case 'family':
      return <Family />;
    case 'addPhone':
      return <AddPhone />;
    case 'settings':
      return <Settings />;
    case 'bin':
      return <Bin />;
    case 'about':
      return <About />;
    case 'print':
      return <PrintList memberId={route.memberId} />;
    case 'recoverySheet':
      return <RecoverySheet />;
    case 'lostPhone':
      return <LostPhone />;
    default:
      // A page from an older version (kept in a draft across an update) opens Home instead.
      return <Home />;
  }
}

/** Family copy in Drive: quietly updated after each change while Google access is still fresh. */
function WithSync({vault, children}: {vault: Vault; children: ReactNode}) {
  const store = useStore();
  const v = useVault();
  return (
    <SyncProvider session={v.session!} vault={vault} onChanged={() => void store.reload()} onRemoved={() => void v.eraseRemoved()}>
      <AutoSync />
      <FamilyLabel />
      {children}
    </SyncProvider>
  );
}

/**
 * Keeps this family's name readable for the family switch, but only while this
 * phone holds two families or more; with one family nothing readable is kept.
 */
function FamilyLabel() {
  const {profile} = useStore();
  const v = useVault();
  const name = profile?.name?.trim() ?? '';
  const vault = v.vault;
  useEffect(() => {
    if (!vault) return;
    void (async () => {
      const want = hasSeveralFamilies() ? name : '';
      if (((await vault.setting<string>(FAMILY_LABEL)) ?? '') !== want) await vault.saveSetting(FAMILY_LABEL, want);
    })().catch(() => undefined);
  }, [vault, name]);
  return null;
}

function AutoSync() {
  const {items, members} = useStore();
  const {syncNow} = useSync();
  useEffect(() => {
    const t = setTimeout(() => void syncNow(false), 1500);
    return () => clearTimeout(t);
  }, [items, members, syncNow]);
  return null;
}

function Gate({isSplash}: {isSplash: boolean}) {
  const v = useVault();
  // A new language re-draws every screen below, keeping the open page and the unlocked locker.
  useLanguage();
  // A recovery sheet's link opens the family list for the person who takes over, on any phone.
  const [heirLink, setHeirLink] = useState(takeRecoveryLink);
  if (isSplash) return <Splash />;
  if (heirLink) return <Recover start={heirLink} onBack={() => setHeirLink(null)} />;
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
        <StoreProvider key={v.session.identity.deviceId} session={v.session}>
          <WithSync vault={v.vault!}>
            <DraftProvider session={v.session}>
              <NavProvider>
                <UpdatedNote />
                <CurrentScreen />
              </NavProvider>
            </DraftProvider>
          </WithSync>
        </StoreProvider>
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
