import {useEffect, useState} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';
import {LookProvider, type LookMode} from './app/look';
import {LockProvider} from './app/lock';
import {NavProvider, useNav} from './app/nav';
import {StoreProvider} from './app/store';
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
import {Settings} from './screens/Settings';
import {PhoneCheck} from './screens/PhoneCheck';
import {Bin} from './screens/Bin';
import {About} from './screens/About';

function CurrentScreen() {
  const {route} = useNav();
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'list':
      return <ItemList category={route.category} />;
    case 'item':
      return <ItemDetail id={route.id} />;
    case 'add':
      return <AddFlow />;
    case 'register':
      return <Register />;
    case 'family':
      return <Family />;
    case 'settings':
      return <Settings />;
    case 'phoneCheck':
      return <PhoneCheck />;
    case 'bin':
      return <Bin />;
    case 'about':
      return <About />;
  }
}

function Gate({isSplash}: {isSplash: boolean}) {
  const v = useVault();
  if (isSplash || v.phase === 'starting') return <Splash />;
  if (v.phase === 'broken') return <Broken />;
  if (v.phase === 'erased') return <ErasedScreen />;
  if (v.phase === 'new') return <Setup />;
  const isLocked = v.phase !== 'open' || !v.session;
  return (
    <LockProvider isLocked={isLocked} onLock={v.lock}>
      {/* Locking unmounts every open screen and the decrypted store, so nothing revealed survives it. */}
      {isLocked || !v.session ? (
        <LockScreen />
      ) : (
        <StoreProvider key={v.session.identity.deviceId} session={v.session}>
          <NavProvider>
            <CurrentScreen />
          </NavProvider>
        </StoreProvider>
      )}
    </LockProvider>
  );
}

export default function App() {
  const [isSplash, setSplash] = useState(true);
  const [look, setLook] = useState<LookMode>('system');
  useEffect(() => {
    const t = setTimeout(() => setSplash(false), 1200);
    return () => clearTimeout(t);
  }, []);
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={look}>
      <LookProvider mode={look} setMode={setLook}>
        <VaultProvider>
          <Gate isSplash={isSplash} />
        </VaultProvider>
      </LookProvider>
    </Theme>
  );
}
