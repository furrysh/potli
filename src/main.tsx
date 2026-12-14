import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fontsource/spline-sans-mono/600.css';
// Hindi and Marathi (Mukta) and Bengali (Hind Siliguri): Potli's brand fonts for these scripts.
// Only the script's own letters, loaded when a screen shows them.
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import '@fontsource/hind-siliguri/bengali-400.css';
import '@fontsource/hind-siliguri/bengali-600.css';
import '@fontsource/hind-siliguri/bengali-700.css';
import App from './App';
import {registerOfflineCopy} from './app/install';
import {wakeGoogle, PENDING_KEY} from './google/auth';
import {updateOnOpen} from './app/update';

// A new release that came in the background takes over first (app/update.ts), then Google is renewed.
const leave = async () => (!sessionStorage.getItem(PENDING_KEY) && (await updateOnOpen())) || (await wakeGoogle());
void leave().then(leaving => {
  if (leaving) return;
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

if (import.meta.env.PROD) registerOfflineCopy();
