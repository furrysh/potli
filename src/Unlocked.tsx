import {useEffect, type ReactNode} from 'react';
import {NavProvider, useNav} from './app/nav';
import {DraftProvider} from './app/draft';
import {StoreProvider, useStore} from './app/store';
import {SyncProvider, useSync} from './app/sync';
import type {Vault} from './vault/vault';
import {useVault} from './app/vault';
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
import {FamilyNote} from './screens/FamilyNote';
import {ScreenMotion} from './components/Motion';
import {UpdatedNote} from './components/AppUpdate';
import {FAMILY_LABEL, hasSeveralFamilies} from './vault/families';

/**
 * Everything Potli shows once it is unlocked, in its own file (Google Safe Browsing
 * review, 22 Dec). The first page a new visitor or Google's checker opens no longer
 * carries the add-an-entry forms, whose labels name every PIN and password an entry
 * can hold. The offline copy keeps this file too, and the lock screen fetches it
 * early, so unlocking stays instant.
 */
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
    case 'note':
      return <FamilyNote memberId={route.memberId} />;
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

export default function Unlocked() {
  const v = useVault();
  return (
    <StoreProvider key={v.session!.identity.deviceId} session={v.session!}>
      <WithSync vault={v.vault!}>
        <DraftProvider session={v.session!}>
          <NavProvider>
            <UpdatedNote />
            <CurrentScreen />
          </NavProvider>
        </DraftProvider>
      </WithSync>
    </StoreProvider>
  );
}
