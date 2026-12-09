# Potli — Complete Developer Specification & Screen Map

## 1. Design Tokens

### 1.1 Colour Palettes (Light & Dark)

| Token Name | CSS Variable | Light Value | Dark Value |
| :--- | :--- | :--- | :--- |
| `page` (`background`) | `--potli-page` | `#FFF8F8` | `#181114` |
| `surface` | `--potli-surface` | `#FFF8F8` | `#181114` |
| `surface-container-low` | `--potli-surface-low` | `#FFF0F3` | `#211A1C` |
| `surface-container` | `--potli-surface-card` | `#F9EAEE` | `#251E20` |
| `surface-container-high` | `--potli-surface-high` | `#F3E5E8` | `#30282A` |
| `surface-container-lowest` | `--potli-surface-lowest` | `#FFFFFF` | `#130C0F` |
| `on-surface` (Text primary) | `--potli-text-primary` | `#211A1C` | `#EDDFE2` |
| `on-surface-variant` (Text secondary) | `--potli-text-secondary` | `#524347` | `#D7C1C6` |
| `primary` | `--potli-primary` | `#4F102C` | `#FFB0C9` |
| `on-primary` | `--potli-on-primary` | `#FFFFFF` | `#581833` |
| `secondary` | `--potli-secondary` | `#805600` | `#F7BC60` |
| `on-secondary` | `--potli-on-secondary` | `#FFFFFF` | `#442C00` |
| `error` (Destructive) | `--potli-destructive` | `#B4271F` | `#FFB4AA` |
| `on-error` | `--potli-on-destructive` | `#FFFFFF` | `#690003` |
| `success` | `--potli-success` | `#006D42` | `#77DAA1` |
| `warning` | `--potli-warning` | `#8A5100` | `#FFB86E` |
| `info` | `--potli-info` | `#006497` | `#92CCFF` |
| `outline-variant` (Border) | `--potli-border` | `#D7C1C6` | `#524347` |
| `focus-ring` | `--potli-focus-ring` | `#4F102C` | `#FFB0C9` |
| `cat-pins` | `--potli-cat-pins` | `#984062` | `#FFB0C9` |
| `cat-passwords` | `--potli-cat-passwords` | `#1D5FA6` | `#A5C8FF` |
| `cat-bank` | `--potli-cat-bank` | `#006D42` | `#77DAA1` |
| `cat-insurance` | `--potli-cat-insurance` | `#8C5000` | `#FFB873` |
| `cat-docs` | `--potli-cat-docs` | `#714C9F` | `#D9B9FF` |

### 1.2 Type Scale

| Level | Font Family | Size | Line Height | Weight |
| :--- | :--- | :--- | :--- | :--- |
| `display` | Outfit | `36px` (`30px` mobile) | `46px` (`40px` mobile) | `700` |
| `page-title` | Outfit | `24px` | `34px` | `600` |
| `section-title` | Outfit | `18px` | `26px` | `600` |
| `body` | Instrument Sans | `17px` | `26px` | `400` |
| `label` | Instrument Sans | `15px` | `22px` | `600` |
| `small-note` | Instrument Sans | `14px` | `20px` | `400` |
| `mono-code` | Spline Sans Mono | `20px` | `28px` | `600` |

### 1.3 Spacing, Radii, Elevation, Breakpoints & Touch Targets

- **Spacing:** `xs=4px`, `sm=8px`, `md=12px`, `lg=16px`, `xl=20px`, `2xl=24px`, `3xl=32px`, `4xl=48px`.
- **Corner Radii:** `sm=8px`, `DEFAULT=14px` (inputs), `md=16px` (list rows), `lg=20px` (cards), `xl=24px` (dialogs), `full=9999px` (all pill buttons & segmented controls).
- **Elevation & Textures:** Zero drop shadows; depth via tonal surface steps (`surface` -> `surface-container-low` -> `surface-container` -> `surface-container-high`) + `1px` `outline-variant` borders. No background textures behind text.
- **Breakpoints:** Mobile `< 640px` (single column, `20px` page margin); Tablet/Laptop `>= 640px` (centered `640px` max-width reading column).
- **Touch Targets:** Minimum `48px` height (`48x48px` for icon buttons), `52px` for inputs, `56px` (`min-h-14`) for primary/destructive CTA buttons.

---

## 2. Component Specs

| Component | Anatomy | Sizes | States | Key Tokens |
| :--- | :--- | :--- | :--- | :--- |
| **Primary / Secondary / Quiet / Destructive Button** | Optional 20px icon + visible `label` text | `min-h-14` (56px) full-pill | Normal, Pressed (`scale(0.97)`), Focused (`3px` ring), Disabled (`opacity-55`), Loading (spinner + verb) | `--potli-primary`, `--potli-surface-high`, `--potli-destructive`, `--potli-focus-ring` |
| **Icon Button** | Centered 22px icon + `aria-label` | `48x48px` circle | Normal, Pressed, Focused, Disabled, Loading | `--potli-surface-high`, `--potli-text-primary` |
| **Screen Header** | Back (top-left) + Light/Dark switch + Lock (top-right) | `min-h-48px` buttons | Normal, Pressed, Focused | `--potli-surface-lowest`, `--potli-primary` |
| **Search / Text / PIN / Password Fields** | `label` above + `52px` input box + optional `Show/Hide` pill + helper/error text | `min-h-[52px]`, `52x56px` PIN boxes | Normal, Focused (`2px` primary + ring), Disabled, Error, Loading | `--potli-surface-lowest`, `--potli-border`, `--potli-warning`, `--potli-destructive` |
| **List Row & Card** | Category icon badge + title + subtitle + optional due/nominee badge + chevron | `min-h-[68px]`–`76px` rows, `20px` radius cards | Normal, Pressed, Focused, Disabled | `--potli-surface-card`, `--potli-cat-*-bg` |
| **Banner & Toast** | Icon + message + optional `Dismiss` / `Undo` pill | `16px` radius banners, `56px` pill toast | Visible, Dismissed | `--potli-info/success/warning/destructive-container` |
| **Confirm Dialog** | Title + plain-language consequence + `Keep it` + `Delete/Erase` | `max-w-[360px]`, `24px` radius | Closed, Open (`showModal()`) | `--potli-surface-high`, `--potli-destructive` |
| **Step Progress & Segmented Choice** | `Step X of Y` + pill bar segments; `2-3` pill options | `8px` bar, `44px` segments | Active, Inactive, Disabled | `--potli-primary`, `--potli-border` |

---

## 3. Motion Spec

| Animation | Trigger | What Moves | Duration | Easing | Reduced-Motion |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Button press** | Pointer down / tap | `transform: scale(0.97)` | `90ms` | `cubic-bezier(0.2, 0, 0, 1)` | `1ms` opacity only, no scale |
| **Push to deeper screen** | Tapping row or Next | Incoming screen `translateX(100% -> 0)` + `opacity` | `260ms` | `cubic-bezier(0.2, 0, 0, 1)` | `100ms` opacity crossfade |
| **Slide back** | Tapping Back / swipe | Outgoing screen `translateX(0 -> 100%)` | `220ms` | `cubic-bezier(0.3, 0, 0.8, 0.15)` | `100ms` opacity crossfade |
| **Open dialog or sheet** | Delete / Erase / Close | `scale(0.96 -> 1)` + `opacity` | `240ms` | `cubic-bezier(0.2, 0, 0, 1)` | `100ms` opacity fade |
| **Toast appearing** | Move to Bin / Save | `translateY(12px -> 0)` + `opacity` | `200ms` | `cubic-bezier(0.2, 0, 0, 1)` | `100ms` opacity fade |
| **Hidden PIN revealed** | Tapping `Show` | `opacity` + `translateY(4px -> 0)` | `180ms` | `cubic-bezier(0.2, 0, 0, 1)` | `1ms` instant swap |

---

## 4. Screen Map (All 22 Screens)

1. **Splash** → auto-advances to **Welcome** (first run) or **Lock Screen**.
2. **Welcome** → `Start a new family Potli` → **About you**; `Join my family's Potli` → **Join your family's Potli**; `Add Potli to Home Screen` (Android).
3. **About you (Step 1 of 3)** → `Next` → **Choose your password**; `Back` → **Welcome**.
4. **Choose your password (Step 2 of 3)** → `Next` → **Fingerprint unlock**; `Back` → **About you**.
5. **Fingerprint unlock (Step 3 of 3)** → `Turn on fingerprint unlock` / `Not now, use my password` → **Home**; `Back` → **Choose your password**.
6. **Join your family's Potli** → `Continue with Google` → **Join password**; `Back` → **Welcome**.
7. **Join password** → `Next` (after Allow) → **Fingerprint unlock**; `Back` → **Join your family's Potli**.
8. **Lock Screen** → `Unlock with fingerprint or face` / `Unlock` → **Home** (or **Erased** after 3 wrong tries).
9. **Erased** → `Start again` → **Welcome**.
10. **Home** → `Add something` → **Add something**; `Family register` → **Family register**; 4 Kind rows → **Kind list**; `Family and phones` → **Family and phones**; `Settings` → **Settings**; `Lock` → **Lock Screen**.
11. **Kind list** → Row tap → **Entry**; `Back` → **Home**; `Lock` → **Lock Screen**.
12. **Entry** → `Scan a paper` → **Paper scanner**; `Delete` → Confirm dialog → **Kind list** + Undo toast; `Back` → **Kind list**; `Lock` → **Lock Screen**.
13. **Add something** → `Save` → Done (`Open it` → **Entry**, `Add another` → Step 1); Duplicate found → `Open it` / `Update it` → **Entry**; `Back` → **Home**.
14. **Paper scanner** → `Done: X pages` / `Close` → **Entry**.
15. **Family register** → Entry row → **Entry**; `Print a large-print list for Nani` → Print view; `Back` → **Home**.
16. **Family and phones** → `Add a phone or laptop` → **Add a phone**; `Add someone without a phone` → inline form; `Back` → **Home**.
17. **Add a phone** → `Done` / `Allow` → **Family and phones**; `Open Settings` → **Settings**.
18. **Settings** → `Phone check` → **Phone check**; `Bin` → **Bin**; `About Potli` → **About Potli**; `Erase Potli from this phone` → Confirm dialog → **Erased**.
19. **Phone check** → `Check this phone` → result banner; `Back` → **Settings**.
20. **Bin** → `Bring back` → restores item + Undo; `Back` → **Settings**.
21. **About Potli** → `Book a setup call`; `Back` → **Settings**.
22. **Shared pieces** → Reference screen for loading skeleton, Undo toast, confirm dialog, and all 4 banners.

---

## 5. UX Rules for Future Screens

1. **One task per screen:** Never combine two unrelated decisions on one screen.
2. **Back top-left, Lock top-right:** Every inner screen uses the exact same header with Back (or Potli icon on Home), Light/Dark switch, and Lock.
3. **Every action has a visible text label:** Never rely on icon-only controls or swipe-only gestures.
4. **Plain everyday words:** Never use technical terms ("encrypt", "sync blob", "hash", "vault").
5. **Generous targets & bilingual room:** Minimum `48px` tap targets, `14px+` text, and `1.35–1.55` line height for Hindi, Marathi, and Bengali.
6. **Never save duplicates:** Always check identity fields and offer to open or update the existing entry.
