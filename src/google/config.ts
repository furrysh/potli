/**
 * Furrysh's free Google sign-in app (Google Cloud project). These values are
 * public by design: they identify the app, they are not secrets. They come
 * from the committed .env.production file at build time; empty until the
 * Google Cloud project is set up, and Potli then says Drive is not ready.
 */
export const GOOGLE = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
  apiKey: import.meta.env.VITE_GOOGLE_API_KEY ?? '',
  /** Google Cloud project number (used by the file picker). */
  appId: import.meta.env.VITE_GOOGLE_APP_ID ?? '',
};

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export function googleReady(): boolean {
  return !!(GOOGLE.clientId && GOOGLE.apiKey && GOOGLE.appId);
}
