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
// The other Indian scripts use Mukta's sisters where there is one (Tamil, Gujarati, Gurmukhi),
// Hind Guntur for Telugu, and Noto Sans for Kannada, Malayalam and Odia.
// Only the script's own letters, loaded when a screen shows them.
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import '@fontsource/hind-siliguri/bengali-400.css';
import '@fontsource/hind-siliguri/bengali-600.css';
import '@fontsource/hind-siliguri/bengali-700.css';
import '@fontsource/mukta-malar/tamil-400.css';
import '@fontsource/mukta-malar/tamil-600.css';
import '@fontsource/mukta-malar/tamil-700.css';
import '@fontsource/hind-guntur/telugu-400.css';
import '@fontsource/hind-guntur/telugu-600.css';
import '@fontsource/hind-guntur/telugu-700.css';
import '@fontsource/noto-sans-kannada/kannada-400.css';
import '@fontsource/noto-sans-kannada/kannada-600.css';
import '@fontsource/noto-sans-kannada/kannada-700.css';
import '@fontsource/noto-sans-malayalam/malayalam-400.css';
import '@fontsource/noto-sans-malayalam/malayalam-600.css';
import '@fontsource/noto-sans-malayalam/malayalam-700.css';
import '@fontsource/mukta-vaani/gujarati-400.css';
import '@fontsource/mukta-vaani/gujarati-600.css';
import '@fontsource/mukta-vaani/gujarati-700.css';
import '@fontsource/mukta-mahee/gurmukhi-400.css';
import '@fontsource/mukta-mahee/gurmukhi-600.css';
import '@fontsource/mukta-mahee/gurmukhi-700.css';
import '@fontsource/noto-sans-oriya/oriya-400.css';
import '@fontsource/noto-sans-oriya/oriya-600.css';
import '@fontsource/noto-sans-oriya/oriya-700.css';
import App from './App';
import {registerOfflineCopy} from './app/install';
import {wakeGoogle, PENDING_KEY} from './google/auth';
import {updateBeforeLink, updateOnOpen} from './app/update';
import {isFramed, showFramedNote} from './app/framed';
import {language, loadLanguage, t} from './i18n';

// A new release that came in the background takes over first (app/update.ts), then Google is renewed.
// Opened from a QR link, Potli first makes sure it runs the newest release, which knows the link.
const leave = async () => (!sessionStorage.getItem(PENDING_KEY) && ((await updateOnOpen()) || (await updateBeforeLink()))) || (await wakeGoogle());
// Inside another website's page, Potli does not start at all (security audit finding 8).
if (isFramed()) showFramedNote(t('Potli only opens in its own tab. Open potli-furrysh.firebaseapp.com directly.'));
else {
  // This phone's language arrives with Potli's own files (offline too), before the first screen.
  void Promise.all([leave(), loadLanguage(language())]).then(([leaving]) => {
    if (leaving) return;
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
  if (import.meta.env.PROD) registerOfflineCopy();
}
