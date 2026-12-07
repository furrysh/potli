# Potli Day 1 clickable mock-up: design and implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native; Kshitij said "go ahead with the coding", so the approach below is taken as approved). Steps use checkbox syntax.

**Goal:** A clickable, phone-first React mock-up of Potli with fake data that a parent can tap through on Day 2, and that already follows the security review's must-fixes where a mock-up can.

**Architecture:** Vite + React + TypeScript single-page app. Screens are plain components switched by a tiny in-app navigation stack (no router library, fewer dependencies per F2). All data is fake and lives only in memory; locking drops it. Logic that matters later (identity cleaning, duplicate check, auto-lock, PIN reveal timer, device log, rollback check) lives in small pure modules with Vitest tests, so Day 3 code can reuse them.

**Tech Stack:** React 19, TypeScript, Vite, Astryx 0.7.19 (`@astryxdesign/core`, theme extending `neutral`), `@heroicons/react`, `@fontsource/mukta` (self-hosted font, no CDN), Vitest. All MIT/Apache/OFL, versions pinned exactly.

**Spec:** Product plan https://claude.ai/artifact/PH9rShm2g4xcdZ2cJChMe8, security review https://claude.ai/artifact/EPPmnPUMvyPn6QLYuvrvyh, brand sheet https://claude.ai/artifact/5xmFGYTYsJBBH9oA1JUSaL.

## Design (short)

Why: let the family feel the app before real code, and catch every hesitation from a parent (plan: "find UPI PIN in under 10 seconds without asking anyone").

Approaches considered:
1. **Real React + Astryx app with fake data (chosen).** Same stack as the product, so screens and logic carry into Day 3; can also test fingerprint (passkey PRF) support on the family's real phones, which the review asks for on Day 2.
2. Static picture mock-ups (Canva/Figma style). Faster to draw but cannot test passkeys or the 30-second PIN hide, and is thrown away.
3. Single HTML file prototype. Easy to share but drifts from the Astryx component set the user asked for.

Screens (one task per screen, big Back in the same place, no swipes or long-press):
1. **Opening screen**: Potli logo, "by Furrysh" with small icon at the bottom (brand rule).
2. **Lock screen**: big "Unlock with fingerprint" (passkey is primary, F3); small "Use my password instead" (fallback; four words); "3 wrong passwords erase this phone's copy" note (changed 7 Dec; fingerprint failures do not count). No Furrysh logo here.
3. **Home**: one big search box "Type a bank, card, app or website", four big tiles (PINs and cards, Website and app passwords, Bank and deposits, Insurance), a Family register tile, and an always-visible Lock button.
4. **List / search results**: rows with a coloured initials badge (no real bank logos), item name, owner ("Mom's SBI debit card").
5. **Item detail**: family-visible fields; secret hidden until "Show PIN"; PIN in large spaced digits, hides after 30 s with a countdown; warning "Banks never ask for this. Never read it out on a phone call."; no Copy for PINs (F8), Copy only for long website passwords with a clipboard warning. Edit and Delete ("You can bring it back for 30 days").
6. **Add flow**, one question per screen: what kind → identity first (e.g. bank + last 4 digits) → live duplicate check replaces the form with "Dad's HDFC card ending 4421 is already saved. Open it / Update it", no "save anyway" → remaining fields → done with Undo. Card form stores first 4 + last 4 + PINs and says plainly "Never the CVV or full card number" (no CVV field exists).
7. **Family register**: per person (incl. Grandpa as a managed profile with caretaker Kshitij) counts of accounts, deposits, policies; flags for "no nominee" and "premium due soon"; note that the app does not make anyone a legal heir.
8. **Family and devices**: members, each device; "Remove lost phone" → confirm → "Family key changed. 42 items locked again with the new key." plus a checklist of PINs worth changing (F6). "Add a phone" → QR invite → both screens show the same 6 words, "Do the words match?" (F4) → "New device added: Mom's iPad" notice to all. Device history list shows each entry "approved by Dad's Pixel, checked in person" (signed log, F4).
9. **Sync status** (in Settings): "Family copy is up to date (copy number 128)"; demo button shows what happens when Drive holds an older copy: "An older family copy was found in Google Drive and ignored." (F5).
10. **Settings / About**: app version with release fingerprint and "Matches the published release" (F1), "New version available, install?" prompt demo; Phone check: "Test fingerprint unlock on this phone" which really tries a passkey with PRF and reports Works / Not supported (F3 Day 2 test); Bin (30 days); About with full Furrysh logo.

Auto-lock: app locks and clears in-memory data on every close or switch away (visibilitychange hidden, pagehide), after 1 minute of no use, and on reload (F13).

Non-goals: real encryption, Drive, real passkey-gated unlock, languages other than English, PWA install/offline (Day 3).
Anti-goals: any real secret, any network call to a third party, words like vault/encryption/sync on screen.

## Global Constraints

- Brand locked: name Potli, logo SVGs from `branding/potli-final/`, colours gradient `#FF7F00`→`#E25209`, button `#F26A06`, ink `#1B1B1D`, cream `#FFF4E8`, font Mukta. Furrysh never on lock screen or item lists.
- Text at least 18 px base, buttons at least 48 px tall, contrast AA.
- Plain words: "Lock", "Show PIN", "Family"; never "vault", "encryption", "sync".
- Dependencies pinned exactly (no ^ or ~), lockfile committed; nothing loaded from other websites (fonts self-hosted).
- CSP meta: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`. No eval, no inline scripts.
- Secrets never written to localStorage/IndexedDB/sessionStorage in the mock-up; never logged.
- Fake data only.
- Astryx rules: templates first, no raw div/span, no hex/px in page code (theme carries colours).

## Review Focus

1. App hidden mid-PIN-reveal → on return it must be locked and the PIN gone (test in autoLock + PinReveal).
2. Duplicate typed with spaces, dashes, case or a URL with www/https → still detected (normalise tests).
3. Two people in the family own "the same" card type at the same bank, different last 4 → NOT a duplicate (duplicate test).
4. Older Drive copy number than last seen → refused; equal → accepted (rollback test).
5. Device log entry not approved by a known device → rejected and shown as a warning (device log test).

---

### Task 1: Project setup, brand theme, fonts, CSP

**Files:** `index.html`, `src/main.tsx`, `src/themes/potli/potliTheme.ts` (+ `.doc.mjs`), `src/astryx-themes.ts`, `public/brand/*` (copied logo SVGs and icons), `package.json`.
- [ ] Copy brand files; install `@fontsource/mukta`, `vitest` pinned exactly.
- [ ] Theme `potli` extends neutral: accent `#F26A06` with on-accent ink `#1B1B1D`, body font Mukta, base type 18, bigger control heights; build it with `astryx theme build`, `astryx theme add potli`.
- [ ] CSP meta in `index.html`; favicon/apple-touch-icon from brand files.
- [ ] `npm run build` passes.

### Task 2: Logic modules with tests (TDD)

**Files:** `src/logic/normalise.ts`, `src/logic/duplicates.ts`, `src/logic/autoLock.ts`, `src/logic/deviceLog.ts`, `src/logic/rollback.ts`, tests beside each as `*.test.ts`.
**Interfaces (produced):**
- `normaliseSite(input: string): string` — `"https://www.HDFCbank.com/login"` → `"hdfcbank.com"`.
- `normaliseNumber(input: string): string` — strip spaces/dashes, leading zeros, upper case: `" 00 12-34 ab"` → `"1234AB"`.
- `identityKey(rec: DraftRecord): string | null` — type-specific identity per plan table (card: issuer+last4; bank: IFSC+account; UPI: UPI id; demat: BO ID; insurance: insurer+policy; login: site+username).
- `findDuplicate(draft: DraftRecord, existing: Item[]): Item | null`.
- `createAutoLock(opts: {idleMs: number; onLock: () => void}): {touch(): void; hidden(): void; dispose(): void}`; default idle 60000.
- `verifyDeviceLog(entries: DeviceEntry[]): {ok: boolean; badIndex?: number}` — each entry's `prevHash` must equal previous entry's `hash`, and `approvedBy` must be a device already in the log (first entry is the founder).
- `checkFamilyCopy(lastSeen: number, incoming: number): 'accept' | 'older'`.
- [ ] Write failing tests including the Review Focus cases 2–5, run (`npx vitest run`) → FAIL.
- [ ] Implement, run → PASS. Commit.

### Task 3: Fake data and app shell

**Files:** `src/data/fakeFamily.ts`, `src/app/Nav.tsx` (stack navigation + browser back), `src/app/LockContext.tsx`, `src/App.tsx`.
- `fakeFamily` exports `members`, `devices`, `items` (cards, UPI, logins, bank, DEMAT, insurance, FD, loan, document location), all clearly fake numbers.
- Shell: phone-width centred column, top bar with Back (left) and Lock (right) on every screen after unlock.
- LockContext: `locked` state; `lock()` clears decrypted view state; wires `createAutoLock` to `visibilitychange`/`pagehide`/pointer and key events.

### Task 4: Opening, lock, home, list, search

**Files:** `src/screens/Splash.tsx`, `Lock.tsx`, `Home.tsx`, `ItemList.tsx`.
- Start from `astryx template library` frame for Home/List; tiles as ClickableCard; search as TextInput with large size filtering across name, owner, bank.
- [ ] Manual check: UPI PIN reachable in Home → type "upi" → tap → Show PIN (3 taps).

### Task 5: Item detail with PIN reveal

**Files:** `src/screens/ItemDetail.tsx`, `src/components/PinReveal.tsx`, test `src/components/PinReveal.test.tsx` (hides after 30 s with fake timers; hides on lock).

### Task 6: Add flow with live duplicate check

**Files:** `src/screens/add/*` (ChooseType, Identity, Duplicate, Details, Done).
- Uses `findDuplicate` on the identity step; duplicate card offers Open it / Update it only. Card form: issuer, first 4, last 4, ATM PIN; helper text "Never the CVV or full card number".

### Task 7: Family register, family and devices, settings

**Files:** `src/screens/Register.tsx`, `Family.tsx`, `AddPhone.tsx`, `RemovePhone.tsx`, `Settings.tsx`, `PhoneCheck.tsx`, `Bin.tsx`, `About.tsx`, `src/logic/sixWords.ts`.
- PhoneCheck calls `navigator.credentials.create` with `extensions: {prf: {}}` and reports `clientExtensionResults.prf.enabled`; any error → "Not supported here" with plain reason.

### Task 8: Verify and publish

- [ ] `npx vitest run`, `npm run build`, `npx astryx doctor --built dist` all pass.
- [ ] Click through at 390×844 in a browser; screenshot key screens.
- [ ] Publish `dist/` as a private artifact; copy source to project files `potli-mockup/`.

## Addendum (Kshitij, 7 Dec, during build)

"Use skeletal loading screens, dynamic button sizes reacting to touch and swipe making them intuitive."
- Skeletons: Home, lists, Family register and Family show a skeleton the first time each opens after unlocking (stands in for opening the locked data). Cleared on every lock.
- Press feedback: every Button and tile shrinks slightly under the finger and springs back (theme `components`, uses Astryx's touch press system).
- Swipe: on item rows, swipe right to open, left to delete (goes to Bin with Undo); on phone rows, swipe left to remove (still asks to confirm).
- Ruling: the plan's rule "no hidden menus, swipes or long-presses" is kept in spirit: swipe is only a shortcut, every swipe action also has a visible button, so a parent never has to swipe.
