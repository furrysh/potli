import {useEffect, useState} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';
import {LookProvider, type LookMode} from './app/look';
import {LockProvider, useLock} from './app/lock';
import {NavProvider, useNav} from './app/nav';
import {StoreProvider} from './app/store';
import {Splash} from './screens/Splash';
import {LockScreen} from './screens/LockScreen';
import {Home} from './screens/Home';
import {ItemList} from './screens/ItemList';
import {ItemDetail} from './screens/ItemDetail';
import {AddFlow} from './screens/add/AddFlow';
import {Register} from './screens/Register';
import {Family} from './screens/Family';
import {AddPhone} from './screens/AddPhone';
import {Removed} from './screens/Removed';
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
    case 'addPhone':
      return <AddPhone />;
    case 'removed':
      return <Removed deviceName={route.deviceName} memberId={route.memberId} />;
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

function Gate() {
  const {isLocked} = useLock();
  // Locking unmounts every open screen, so nothing revealed survives it.
  if (isLocked) return <LockScreen />;
  return (
    <NavProvider>
      <CurrentScreen />
    </NavProvider>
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
        <StoreProvider>
          <LockProvider>{isSplash ? <Splash /> : <Gate />}</LockProvider>
        </StoreProvider>
      </LookProvider>
    </Theme>
  );
}
