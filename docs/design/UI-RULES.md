# Potli UI rules (the design blueprint)

Every new screen and every change to an existing one follows this page. It
turns the Stitch design (v0.3.0, December 2026) into rules for this codebase.

- **Source of the look:** [stitch-design-system.md](stitch-design-system.md) (colours, type, shapes, motion) and
  [stitch-screen-map.md](stitch-screen-map.md) (every screen, its buttons and where they lead).
- **Source of the parts:** Astryx 0.7.19 (see `AGENTS.md`). The Stitch look lives in one theme,
  `src/themes/potli/potliTheme.ts`. Screens never restyle Astryx parts on their own.
- **Who decides the look:** Kshitij designs in Google Stitch. Don't invent new colours, fonts or styles.
  If a feature needs something Stitch has not drawn, build it from the parts below. If it still doesn't fit, ask
  him to draw it in Stitch first.

## 1. Who it is for

Aging parents and first-time smartphone users in Indian families. Every rule below serves them:
big text, big buttons, plain words, one obvious next step, nothing hidden behind a gesture.

## 2. Hard rules (checked before every merge)

1. **No text under 18 px.** This is Kshitij's rule and it holds everywhere, including badges, captions and helper text.
2. **WCAG AA contrast** in light and dark. Every screen is checked in both.
3. **Touch targets at least 48 px**, and 52–56 px for main buttons. Every action is a visible, labelled
   button. Swipes are only shortcuts that duplicate a button. One exception, Kshitij's call (9 Dec): removing another
   family phone starts with a swipe right, so it is not tapped by mistake; a grey line under the phones says how. The swipe only
   asks: a dialog over the dimmed page (`RemovePhoneDialog` in `Family.tsx`) holds the visible Remove and Keep it buttons.
4. **Back is always top-left and Lock is always top-right**, on every inner screen. `Screen` does this for you.
5. **Plain words.** Write "Move to the Bin", not "Delete record". Write "Family copy in Google Drive", not "sync".
   Buttons say what happens. Never put real PINs or passwords in examples or tests.
6. **Fewer settings.** Choose a sensible default instead of adding an option (Kshitij's standing preference).
7. **Security behaviour never changes for looks.** Auto-lock, reveal timers, the CSP and Trusted Types stay as they are.
8. **Astryx rules apply:** no raw `<div>`/`<span>`, no `.css` files, no hex or px in screens. Use components, props and tokens.

## 3. Frames: start every screen from one

| Frame | Use for | File |
| :-- | :-- | :-- |
| `Screen` | All inner screens. Gives Back, the look switch and Lock, a 20 px margin, a 640 px max width and the page slide | `src/components/Screen.tsx` |
| `SetupFrame` | Numbered steps (setup, join). Gives Back, "Step x of y" with a bar, and a footer for the main button | `src/components/SetupFrame.tsx` |
| `LockFrame` + `BrandMark` | Splash, Lock, Erased, Broken: centred, logo on top | `src/components/LockFrame.tsx` |

Inside a frame, stack the content with `VStack gap={4}` between sections and `gap={3}` inside a card.

## 4. Building blocks

| Need | Use | Notes |
| :-- | :-- | :-- |
| A group of related things | `Card padding={4}` (20 px corners, tinted surface) | Start the card with `Heading level={2}`. One topic per card |
| A row that opens a page | `List` + `ListItem` (white cell) with a chevron, or `ClickableCard` | Label on top, short grey line under it |
| Kind of entry | `KindChip` / `TypeChip` / `ItemBadge` from `itemMeta.tsx` | Colour comes from `CATEGORY_TONE`: pink PINs, blue logins, green money, orange insurance, purple documents. Always shown with an icon and a word |
| Highlight card | `Card variant="yellow"` (Family Potli) or a tone variant (`pink`, `blue`, `green`, `orange`, `purple`) | Tints only, no extra borders |
| Main action | `Button variant="primary" size="lg" width="100%"` (plum pill) | **At most one per screen** |
| Home | Greeting card with the search box, then exactly two big doors: "Add something new" (pink `ClickableCard`) and "Family Potli" (yellow), then Family and phones and Settings. **No kind buttons on Home**: typing a kind ("insurance", "bank", "pin") in search lists those things and offers that kind's Add button | Older members tapped kinds to add (Kshitij, 10 Dec) |
| Adding from a list page | Every kind's page starts with its own primary Add button ("Add an insurance policy"), opening Add something with only that kind's choices; a grey line says where scans go | People look for Add where the things are (Kshitij, 10 Dec) |
| Other actions | `Button size="lg"` (secondary pill) or `variant="ghost"` for a quiet text-style action | |
| Remove one row or thing | Swipe the row to the LEFT (`createSwipe` trailing), then confirm in a dialog; grey hint line under the list. `Button variant="danger-soft"` only where a row has no swipe | Every delete swipes right to left (Kshitij, 10 Dec) |
| Erase, Delete, anything that can't be undone | `Button variant="destructive"` (solid red), then confirm with `AlertDialog` | Erase also needs typing ERASE; Erase leaves a signed note so the other phones take this phone off the list (src/sync/leaving.ts), and a phone that joins again replaces its old entry on Allow |
| Status messages | `Banner status="success|info|warning|error"` | One sentence. Success after saving, error with what to do next |
| Small state | `Badge` (`success` "This phone", `warning`, `error`, `neutral`) | Counts and short states only |
| Undo after a delete | `useDeleteWithUndo` (toast with Undo) | Undo in a toast is `Button variant="primary" size="lg"`: a light pill with dark plum text (set in the theme's `toast`) |
| Choices from a sheet | `BottomSheet` with full-width buttons, Cancel last as ghost | See `FamilyPhotoInput.tsx` |
| On/off | `Switch` with a label and a grey line saying what "off" means | |
| Secrets | `SecretReveal` (hidden by default, Show, 30 s auto-hide shown as a `CountdownRing`: round, seconds in the middle, red for the last 5) | Never show a secret without a tap. Ring like authenticator apps (Kshitij, 10 Dec) |
| Loading | `HomeSkeleton` / `RowsSkeleton`, through `Screen`'s `skeleton` prop | No spinners on whole pages |
| Waiting on another phone or on Google | `WaitSteps` (`src/components/WaitSteps.tsx`): ticks for done steps, a spinner on the running one, a grey note under it | Joining and Add a phone |
| Typing boxes | `TextInput` with a label and, when needed, a grey `description`. **No placeholder text or example numbers inside boxes** | Example numbers confused older members (Kshitij, 10 Dec) |
| Choosing the Potli password (setup, joining) | `PasswordInput isAlwaysShown`: one box, words visible as typed, no Show button, no "Type it again" | Done at home with family helping (Kshitij, 10 Dec). The lock screen and saved secrets keep Show/Hide |
| A screen that waits for another phone (Add a phone code) | `useHoldOpen(until)` from `app/lock.tsx`: stays unlocked and the screen stays on until then; keep its state in the draft so a lock resumes it | A code works for an hour |
| A decision that must not be missed (allow a new phone) | `Dialog variant="fullscreen" purpose="required"`: icon, `Heading level={1}`, one primary button and a secondary Cancel at the bottom | Only for in-person approvals |
| A sub-topic inside a card | `Divider`, then `Heading level={3}` | Never a card inside a card |
| Long lists that are not needed every visit (phones, Google accounts, history) | `Fold` (`src/components/Fold.tsx`): `Heading level={2}` trigger, a grey line under it, and a big raised round arrow button at the end | Starts closed. Not Astryx `Collapsible`: its small chevron was hard to press (Kshitij, 10 Dec) |
| Person or family | `Avatar` (filled plum initials) / `FamilyBadge` | |
| Change a photo | `Overlay` (no scrim, bottom end) holding a primary `IconButton` pencil over a 180 px `Avatar`; the pencil opens the `BottomSheet` | See `FamilyPhotoInput.tsx`. Never a button inside the avatar (nested controls) |
| Short result of a tap (up to date, saved to Downloads) | `useToast()` from `src/components/useMessage.tsx` (never Astryx's own) | Errors as `type: 'error'`. One layout: icon, words, Undo pill and close cross on one centre line; 56 px high, 28 px corners |
| Settings page | Up front only what a parent needs: Language, Unlock, the rows Family and phones, Bin, Family recovery sheet and About Potli, then Backup in Google Drive. Everything else (second backup, made-up examples, other families, updates and version, Erase) sits in one closed `Fold` card, "Advanced settings", as sections split by `Divider` + `Heading level={3}`. Something that needs the person comes out of the fold: the switch to the second backup when the family copy is lost, and the family list when this phone holds several families. A new setting goes in Advanced settings unless a parent needs it | "Keeping only important settings upfront" (Kshitij, 25 Dec) |
| Language | `LanguagePicker` (each language in its own script); in Settings it sits in its own card under `Heading level={2}` "Language" | Every screen word goes through `t()`; Astryx's own words ("Optional", clear, close) are translated in `src/app/astryxWords.tsx` |
| A row with a date coming up | The date `Badge` goes under the row's grey line, never at the end: the chevron stays | Long names and Indian languages need the width |
| A page made for paper (large-print list, recovery sheet, recovered family list) | `usePaper()` (app/paper.ts) gives `isPaper` and `print`; while printing the screen shows only its A4 layout: `PaperPages` (a heading with the page number on every sheet, then whole entries as `PaperEntry`, never split across sheets, type never shrunk) or `PaperOnePage` (the recovery sheet: always one sheet, scaled down only if needed) | See `PrintList.tsx`, `RecoverySheet.tsx`, `Recover.tsx`. The A4 page rule and the keep-whole rules are the one print stylesheet, added by `usePaper` only while printing, because Astryx has no print styles (Kshitij, 14 Dec) |
| New version of Potli | No question: Check for updates installs it at once (button spins, "Updating Potli…"). After unlocking, "What's new": a `BottomSheet` with up to three plain lines and one OK button; with nothing new, a toast says it worked. **A change the family would notice adds one line to `NEWS` in `src/app/whatsNew.ts`, with the next number, in the same pull request** | Kshitij, 10 Dec; What's new from the plan |
| Scanning a paper | `PaperScanner`: dark full screen, a frame that takes the paper's own shape once seen (upright, sideways, card, long receipt; white corners, green when well placed), paper found by the learned finder (scanic-ml, served by Potli and kept on the phone for offline use), sharpest of 4 frames kept, ONE instruction at a time from `docs/guide.ts` with a big arrow over the camera, spoken aloud (speaker `IconButton` turns voice off, kept on this phone), a buzz when the photo is taken by itself | Directions for older hands (Kshitij, 10 Dec) |
| A person's "If something happens to me" note | `FamilyNote.tsx`: four fixed questions in one card (`TextInput`, label and grey line, nothing typed inside), one primary Save button. Others read it as a `MetadataList`. Opens from the top of each person's card on Family Potli, and once from a Home banner | Takes options away: no blank page, no settings (Kshitij, 15 Dec). Prints first on the large-print list and the recovered family list |
| Take a document out of Potli | "Share or save" button: phone share sheet, else downloads (`shareOrSave` in `docs/pages.ts`) | |

## 5. Type, spacing and shape (set in the theme, don't override)

- Type scale, ratio 1.125 from an 18 px floor: body 18, large 20, h3 20, h2 22, h1 26, display 32.
  Fonts: Outfit (headings), Instrument Sans (text), Spline Sans Mono (codes and PINs), and the logo's Mukta (Hindi,
  Marathi) and Hind Siliguri (Bengali) for those scripts' letters; Mukta Malar (Tamil), Hind Guntur (Telugu),
  Noto Sans Kannada, Noto Sans Malayalam, Mukta Vaani (Gujarati), Mukta Mahee (Punjabi) and Noto Sans Oriya (Odia)
  for the other home languages, all self-hosted.
- Spacing comes from Astryx steps: page margin `padding={5}` (20 px), card `padding={4}`, section gap 4, inside gap 2–3.
- Shapes: buttons are pills, cards 20 px, fields 14 px, chips 16 px.

## 6. Motion (Astryx only)

- The page slide is already in `App.tsx` (`ScreenMotion`): push goes right to left, Back goes left to right, 260 ms.
- Small reveals (a shown PIN, a new row) use `RiseIn` from `src/components/Motion.tsx`.
- Button press comes from Astryx (`data-astryx-press`, scale 0.98). **Never add `:active` CSS**, because it fires while scrolling.
- Timings and easing live in the theme's motion tokens. Reduced motion is handled by Astryx; don't add your own animation paths.

## 7. Checklist for a new or changed screen

1. Is there a matching screen in `stitch-screen-map.md`? Follow it. If not, compose it from sections 3–4.
2. Pick the frame. One primary button. Back, Lock and the plain-word title are in place.
3. No new colours, fonts, sizes or CSS. If the theme lacks a pattern, add a variant to `potliTheme.ts`,
   run `npx astryx theme build src/themes/potli/potliTheme.ts` and record it in this page's table.
4. Check it in light and dark at 390×844: no text under 18 px and zero axe contrast violations
   (`scripts/ui-audit/README.md`).
5. Run `npx vitest run`, `npm run lint`, `npm run build` and `npx astryx doctor`.
6. Bump `src/app/version.ts` only when cutting a release. Kshitij prefers one release per batch.
