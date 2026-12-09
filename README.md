# Potli

Potli is a family locker by Furrysh: one safe place for a family's PINs, passwords,
bank, DEMAT and insurance details. It runs in the browser and installs like an app
on iPhone and Android. Data stays on the family's own storage (their Google Drive
or the device), encrypted on the device before it is saved. There is no Potli server.

> **Never put real family secrets in this repository, in issues, or in test data.**
> Use the made-up family in `src/data/fakeFamily.ts` and `example.com` addresses only.

## Status

Day 1 clickable mock-up (fake data, no real encryption yet). The real app is built
on top of it, keeping the logic in `src/logic/`.

## Run it on a computer

```sh
npm ci        # installs the exact pinned versions from package-lock.json
npm run dev   # opens a local preview
npm test      # runs the tests
npm run build # makes the files that get published
```

## Folders

- `src/` the app (Vite + React + TypeScript, Astryx design system with the `potli` theme)
- `src/logic/` duplicate checks, auto-lock, device log, rollback check, six-word check
- `branding/` logo and icon files (English, Hindi/Marathi, Bengali)
- `docs/` the mock-up plan

## Security rules for this repo

- Every dependency is pinned to an exact version; GitHub Actions are pinned to a commit.
- Changes reach `main` only through a pull request that passes the checks.
- See [SECURITY.md](SECURITY.md) to report a problem.

## Licence

Not decided yet. All rights reserved by Furrysh until a licence is added.

## Design

The UI follows the Stitch design system. Before changing any screen, read [docs/design/UI-RULES.md](docs/design/UI-RULES.md).
