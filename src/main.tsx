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
import './app/motion.css';
import App from './App';
import {registerOfflineCopy} from './app/install';
import {wakeGoogle} from './google/auth';

void wakeGoogle().then(leaving => {
  if (leaving) return;
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

if (import.meta.env.PROD) registerOfflineCopy();
