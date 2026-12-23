# Google sign-in setup (one time, by Furrysh)

Potli keeps a locked copy of the family's data in one member's Google Drive.
Google only lets registered apps reach Drive, so Furrysh registers Potli once.
Families never do this.

1. Sign in to <https://console.firebase.google.com> with the Furrysh Google account and use the Firebase project **potli-furrysh** (Google Cloud project number 793499490082). Its free Firebase Hosting address, `potli-furrysh.firebaseapp.com`, is where Potli is published, because Google sign-in accepts that address only in its own project (it refused github.io and Firebase addresses from another project). Under **Authentication → Sign-in method**, Google is switched on only so that Google creates the project's web client; Potli does not use Firebase sign-in and keeps no list of users.
2. **APIs & Services → Library**: turn on **Google Drive API** and **Google Picker API**.
3. **Google Auth Platform → Branding**: app name Potli, support email. **Audience**: External, keep it in Testing, add each pilot family member's Gmail as a test user.
4. **Data Access**: add only the scope `https://www.googleapis.com/auth/drive.file`.
5. **Clients**: use **Web client (auto created by Google Service)**; Authorized JavaScript origins: `https://potli-furrysh.firebaseapp.com`; Authorized redirect URIs: `https://potli-furrysh.firebaseapp.com/google.html` (Google sign-in happens on its own full page and comes back there).
6. **APIs & Services → Credentials**: create an **API key**, restricted to the **Google Picker API** and the **Google Drive API**, and to the websites `https://potli-furrysh.firebaseapp.com/*` and `https://docs.google.com/*`. The Drive API on the key lets the recovery sheet's link download the family's locked link copy on a phone with no Google sign-in.

The Client ID, API key and project number are public identifiers, not secrets.
The Client ID and project number go in `.env.production` as `VITE_GOOGLE_CLIENT_ID` and
`VITE_GOOGLE_APP_ID`. The API key is kept as the repository secret `POTLI_GOOGLE_API_KEY`
(Settings → Secrets and variables → Actions), which the publish workflow adds at build time. Until they are set, Potli says Google sign-in is not
set up and keeps everything on the phone.

Why `drive.file` and not "anyone with the link": a link lets people open files
but not let an app write them, and an editable link lets anyone who gets it
delete the family's files. `drive.file` only reaches files Potli created or a
member picked, so each member confirms the Potli files once when joining.

## Publishing (Firebase Hosting)

A published GitHub release builds Potli and sends it to Firebase Hosting with the
pinned Firebase command-line tool. It needs two repository secrets
(Settings → Secrets and variables → Actions → New repository secret):

- `POTLI_GOOGLE_API_KEY`: the API key from step 6.
- `FIREBASE_SERVICE_ACCOUNT`: the whole JSON key file of a service account in the
  potli-furrysh project with the **Firebase Hosting Admin** role (Google Cloud →
  IAM & Admin → Service accounts → Create service account → Keys → Add key → JSON).
