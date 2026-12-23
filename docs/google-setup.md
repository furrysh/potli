# Google sign-in setup (one time, by Furrysh)

Potli keeps a locked copy of the family's data in one member's Google Drive.
Google only lets registered apps reach Drive, so Furrysh registers Potli once.
Families never do this.

1. Sign in to <https://console.firebase.google.com> with the Furrysh Google account and use the Firebase project **potli-furrysh** (Google Cloud project number 793499490082). Its free Firebase Hosting address, `potli-furrysh.firebaseapp.com`, is where Potli is published, because Google sign-in accepts that address only in its own project (it refused github.io and Firebase addresses from another project). Under **Authentication → Sign-in method**, Google is switched on only so that Google creates the project's web client; Potli does not use Firebase sign-in and keeps no list of users.
2. **APIs & Services → Library**: turn on **Google Drive API** and **Google Picker API**.
3. **Google Auth Platform → Branding**: app name Potli, support email potli@furrysh.com, home page `https://furrysh.com/potli/`, privacy policy `https://furrysh.com/potli/privacy`, terms `https://furrysh.com/potli/terms`, authorized domains `furrysh.com` and `potli-furrysh.firebaseapp.com`. **Audience**: External, keep it in Testing, add each pilot family member's Gmail as a test user.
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
pinned Firebase command-line tool. No key file is stored anywhere: GitHub gives the
publish job a short-lived token, and Google swaps it for about an hour's access to one
service account, only when its trust rule matches.

- Repository secret `POTLI_GOOGLE_API_KEY`: the API key from step 6
  (Settings → Secrets and variables → Actions → Secrets).
- Repository variables (same page → Variables), not secret:
  - `GCP_WORKLOAD_IDENTITY_PROVIDER`: `projects/793499490082/locations/global/workloadIdentityPools/github/providers/potli`
  - `GCP_SERVICE_ACCOUNT`: `potli-publish@potli-furrysh.iam.gserviceaccount.com`
- GitHub environment `firebase` (Settings → Environments), limited to tags `v.*`.

Google side (project potli-furrysh), made once in Cloud Shell:

```sh
gcloud config set project potli-furrysh
gcloud services enable drive.googleapis.com picker.googleapis.com firebasehosting.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com
gcloud iam service-accounts create potli-publish --display-name="Publishes Potli to Firebase Hosting"
gcloud projects add-iam-policy-binding potli-furrysh \
  --member="serviceAccount:potli-publish@potli-furrysh.iam.gserviceaccount.com" \
  --role="roles/firebasehosting.admin" --condition=None
gcloud iam workload-identity-pools create github --location=global --display-name="GitHub"
gcloud iam workload-identity-pools providers create-oidc potli \
  --location=global --workload-identity-pool=github --display-name="furrysh/potli releases" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition="assertion.repository_id == '1487458742' && assertion.repository_owner_id == '343647038' && assertion.event_name == 'release' && assertion.environment == 'firebase' && assertion.workflow_ref.startsWith('furrysh/potli/.github/workflows/publish.yml@refs/tags/')"
gcloud iam service-accounts add-iam-policy-binding potli-publish@potli-furrysh.iam.gserviceaccount.com \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/793499490082/locations/global/workloadIdentityPools/github/attribute.repository_id/1487458742"
```

The rule names the repository and its owner by GitHub's fixed numbers, so a renamed or
re-created repository with the same name gets nothing. Pull requests never match it.
