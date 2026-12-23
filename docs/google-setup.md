# Google sign-in setup (one time, by Furrysh)

Potli keeps a locked copy of the family's data in one member's Google Drive.
Google only lets registered apps reach Drive, so Furrysh registers Potli once.
Families never do this.

1. Sign in to <https://console.cloud.google.com> with the Furrysh Google account and create a project named **Potli** (Organization: "No organization" is fine).
2. **APIs & Services → Library**: turn on **Google Drive API** and **Google Picker API**.
3. **Google Auth Platform → Branding**: app name Potli, support email. **Audience**: External, keep it in Testing, add each pilot family member's Gmail as a test user.
4. **Data Access**: add only the scope `https://www.googleapis.com/auth/drive.file`.
5. **Clients**: create a **Web application** client (any name, e.g. "Potli web"); Authorized JavaScript origins: `https://potli-furrysh.github.io`; Authorized redirect URIs: `https://potli-furrysh.github.io/potli/google.html` (Google sign-in happens on its own full page and comes back there).
6. **APIs & Services → Credentials**: create an **API key**, restricted to the **Google Picker API** and the **Google Drive API**, and to the websites `https://potli-furrysh.github.io/*` and `https://docs.google.com/*`. The Drive API on the key lets the recovery sheet's link download the family's locked link copy on a phone with no Google sign-in.

The Client ID, API key and project number are public identifiers, not secrets.
They go in `.env.production` as `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY`
and `VITE_GOOGLE_APP_ID`. Until they are set, Potli says Google sign-in is not
set up and keeps everything on the phone.

Why `drive.file` and not "anyone with the link": a link lets people open files
but not let an app write them, and an editable link lets anyone who gets it
delete the family's files. `drive.file` only reaches files Potli created or a
member picked, so each member confirms the Potli files once when joining.
