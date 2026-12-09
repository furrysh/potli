---
name: "Potli — Family Locker Design System"
description: "Warm, high-legibility, bilingual-ready design system for Potli, an offline-first Indian family locker."
---

## Overview

Potli ("family locker by Furrysh") is designed to feel like a trusted household keepsake—warm, calm, and unmistakably safe. Because it is used by multi-generational Indian families (including aging parents and smartphone beginners with weaker eyesight or less steady fingers), every surface prioritizes large tap targets (minimum 48px), generous text sizes, high WCAG AA contrast, and plain everyday language.

The visual direction pairs **Tonal Layering** with **Pill-Forward Softness**: soft linen surfaces in light mode and warm plum-charcoal in dark mode, anchored by rich burgundy-plum and burnished brass. Every action is a visible labeled button; Back is always top-left, and Lock is always top-right.

## Colors

The palette uses a rich burgundy-plum primary (`#4F102C` light / `#FFB0C9` dark) for trust and gravity, paired with burnished brass (`#805600` light / `#F7BC60` dark) for secondary highlights. Five distinct category color families distinguish entry types at a glance, always paired with an icon and text label.

### Light & Dark Palettes (Side-by-Side Tokens)

| Token Role | Light Mode | Dark Mode | Purpose |
| :--- | :--- | :--- | :--- |
| Page (`background`) | `#FFF8F8` | `#181114` | Root canvas background |
| Surface (`surface`) | `#FFF8F8` | `#181114` | Base screen surface |
| Surface Low (`surface-container-low`) | `#FFF0F3` | `#211A1C` | Grouped list or inset area |
| Surface Card (`surface-container`) | `#F9EAEE` | `#251E20` | Default card & row surface |
| Surface High (`surface-container-high`) | `#F3E5E8` | `#30282A` | Raised sheet, header, or dialog |
| Text Primary (`on-surface`) | `#211A1C` | `#EDDFE2` | Headlines, body, primary values |
| Text Secondary (`on-surface-variant`) | `#524347` | `#D7C1C6` | Subtitles, helper text, metadata |
| Primary Action (`primary`) | `#4F102C` | `#FFB0C9` | Main CTA button fill |
| On Primary (`on-primary`) | `#FFFFFF` | `#581833` | Text & icon on primary action |
| Secondary Action (`secondary`) | `#805600` | `#F7BC60` | Secondary accent & highlights |
| On Secondary (`on-secondary`) | `#FFFFFF` | `#442C00` | Text & icon on secondary |
| Destructive (`error`) | `#B4271F` | `#FFB4AA` | Delete, lock warning, errors |
| On Destructive (`on-error`) | `#FFFFFF` | `#690003` | Text & icon on destructive |
| Success (`success`) | `#006D42` | `#77DAA1` | Saved, synced, verified states |
| Warning (`warning`) | `#8A5100` | `#FFB86E` | Backup needed, caution banners |
| Info (`info`) | `#006497` | `#92CCFF` | Helpful tips, offline notice |
| Border (`outline-variant`) | `#D7C1C6` | `#524347` | Card & input hairlines |
| Focus Ring (`focus-ring`) | `#4F102C` | `#FFB0C9` | 3px keyboard/switch focus ring |
| Category: PINs & Cards (`cat-pins`) | `#984062` | `#FFB0C9` | Card PINs, UPI PINs |
| Category: Passwords (`cat-passwords`) | `#1D5FA6` | `#A5C8FF` | Website & app logins |
| Category: Bank & Deposits (`cat-bank`) | `#006D42` | `#77DAA1` | Bank, DEMAT, FD, loans |
| Category: Insurance (`cat-insurance`) | `#8C5000` | `#FFB873` | Health, life, vehicle policies |
| Category: Documents (`cat-docs`) | `#714C9F` | `#D9B9FF` | Scanned family papers |

```yaml
colors:
  light:
    primary: "#4F102C"
    on-primary: "#FFFFFF"
    primary-container: "#6B2742"
    on-primary-container: "#EA90AE"
    secondary: "#805600"
    on-secondary: "#FFFFFF"
    secondary-container: "#FDC265"
    on-secondary-container: "#754E00"
    tertiary: "#0F2E2B"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#264440"
    on-tertiary-container: "#91B1AC"
    error: "#B4271F"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#910809"
    background: "#FFF8F8"
    on-background: "#211A1C"
    surface: "#FFF8F8"
    surface-dim: "#E5D6DA"
    surface-bright: "#FFF8F8"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF0F3"
    surface-container: "#F9EAEE"
    surface-container-high: "#F3E5E8"
    surface-container-highest: "#EDDFE2"
    on-surface: "#211A1C"
    surface-variant: "#F4DDE2"
    on-surface-variant: "#524347"
    outline: "#857277"
    outline-variant: "#D7C1C6"
    focus-ring: "#4F102C"
    inverse-surface: "#372E31"
    inverse-on-surface: "#FCEDF0"
    inverse-primary: "#FFB0C9"
    success: "#006D42"
    on-success: "#FFFFFF"
    success-container: "#93F7BB"
    on-success-container: "#002111"
    warning: "#8A5100"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCBD"
    on-warning-container: "#2C1600"
    info: "#006497"
    on-info: "#FFFFFF"
    info-container: "#CCE5FF"
    on-info-container: "#001E31"
    cat-pins: "#984062"
    on-cat-pins: "#FFFFFF"
    cat-pins-container: "#FFD9E3"
    on-cat-pins-container: "#3E001E"
    cat-passwords: "#1D5FA6"
    on-cat-passwords: "#FFFFFF"
    cat-passwords-container: "#D4E3FF"
    on-cat-passwords-container: "#001C3A"
    cat-bank: "#006D42"
    on-cat-bank: "#FFFFFF"
    cat-bank-container: "#93F7BB"
    on-cat-bank-container: "#002111"
    cat-insurance: "#8C5000"
    on-cat-insurance: "#FFFFFF"
    cat-insurance-container: "#FFDCBF"
    on-cat-insurance-container: "#2D1600"
    cat-docs: "#714C9F"
    on-cat-docs: "#FFFFFF"
    cat-docs-container: "#EEDBFF"
    on-cat-docs-container: "#2A0054"
  dark:
    primary: "#FFB0C9"
    on-primary: "#581833"
    primary-container: "#6B2742"
    on-primary-container: "#EA90AE"
    secondary: "#F7BC60"
    on-secondary: "#442C00"
    secondary-container: "#8A5D00"
    on-secondary-container: "#FFDFB5"
    tertiary: "#ADCDC8"
    on-tertiary: "#173532"
    tertiary-container: "#264440"
    on-tertiary-container: "#91B1AC"
    error: "#FFB4AA"
    on-error: "#690003"
    error-container: "#910809"
    on-error-container: "#FFDAD5"
    background: "#181114"
    on-background: "#EDDFE2"
    surface: "#181114"
    surface-dim: "#181114"
    surface-bright: "#40373A"
    surface-container-lowest: "#130C0F"
    surface-container-low: "#211A1C"
    surface-container: "#251E20"
    surface-container-high: "#30282A"
    surface-container-highest: "#3B3335"
    on-surface: "#EDDFE2"
    surface-variant: "#524347"
    on-surface-variant: "#D7C1C6"
    outline: "#9F8C90"
    outline-variant: "#524347"
    focus-ring: "#FFB0C9"
    inverse-surface: "#EDDFE2"
    inverse-on-surface: "#372E31"
    inverse-primary: "#914661"
    success: "#77DAA1"
    on-success: "#003920"
    success-container: "#005230"
    on-success-container: "#93F7BB"
    warning: "#FFB86E"
    on-warning: "#492900"
    warning-container: "#693C00"
    on-warning-container: "#FFDCBD"
    info: "#92CCFF"
    on-info: "#003351"
    info-container: "#004B73"
    on-info-container: "#CCE5FF"
    cat-pins: "#FFB0C9"
    on-cat-pins: "#5E1134"
    cat-pins-container: "#7B294A"
    on-cat-pins-container: "#FFD9E3"
    cat-passwords: "#A5C8FF"
    on-cat-passwords: "#00315E"
    cat-passwords-container: "#004785"
    on-cat-passwords-container: "#D4E3FF"
    cat-bank: "#77DAA1"
    on-cat-bank: "#003920"
    cat-bank-container: "#005230"
    on-cat-bank-container: "#93F7BB"
    cat-insurance: "#FFB873"
    on-cat-insurance: "#4B2800"
    cat-insurance-container: "#6A3B00"
    on-cat-insurance-container: "#FFDCBF"
    cat-docs: "#D9B9FF"
    on-cat-docs: "#411B6D"
    cat-docs-container: "#583485"
    on-cat-docs-container: "#EEDBFF"
```

## Typography

**Outfit** provides warm, open-counter geometric headings that stay friendly at large sizes. **Instrument Sans** handles all body copy, buttons, and labels with high x-height legibility. **Spline Sans Mono** renders PINs, account numbers, and codes with clear digit distinction.

Line heights are intentionally generous (1.35–1.55) to accommodate future Hindi (Devanagari), Marathi, and Bengali scripts, whose ascenders and matras need extra vertical breathing room. The smallest text (`small-note`) is `14px` so aging parents can read every note without straining.

```yaml
typography:
  display:
    fontFamily: "Outfit"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-mobile:
    fontFamily: "Outfit"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  page-title:
    fontFamily: "Outfit"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.2px
  section-title:
    fontFamily: "Outfit"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body:
    fontFamily: "Instrument Sans"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  label:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0.1px
  small-note:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  mono-code:
    fontFamily: "Spline Sans Mono"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 2px
```

## Layout & Spacing

Potli uses a **Single-Column Fluid Layout** on mobile (390px–480px) with `20px` page margins, expanding to a **Centered Reading Column** (max-width `640px`) on tablet and laptop browsers so lists never stretch into hard-to-scan wide lines. A strict `4px` / `8px` base scale ensures every touch target is at least `48px` tall (with `52px`–`56px` for primary buttons and inputs) and leaves horizontal room for longer translated labels in Hindi, Marathi, and Bengali.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  4xl: 48px
```

## Elevation & Depth

Potli uses **Tonal Surface Layering** with zero drop shadows. Instead of floating cards with heavy shadows, hierarchy comes from stepping between `surface`, `surface-container-low`, `surface-container`, and `surface-container-high`, reinforced by crisp `1px` `outline-variant` borders. Modals and sheets use a `scrim` backdrop (`40%` opacity) and a `surface-container-high` panel. No decorative grain or busy patterns are used behind text, keeping legibility effortless for weaker eyesight.

## Shapes

Potli uses **Pill-Forward Softness**: `20px` rounded corners on cards, dialogs, and QR panels; `14px` on text/PIN/search fields; and `9999px` full-pill shapes on primary, secondary, quiet, destructive, and segmented-choice buttons so interactive controls are immediately distinct from static cards.

```yaml
rounded:
  sm: 8px
  DEFAULT: 14px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is calm, predictable, and purposeful—giving clear physical confirmation without startling or disorienting users. All animations use `transform` and `opacity` only. When `prefers-reduced-motion: reduce` is active, spatial slides and scales are replaced by an instant `1ms` state change or gentle `100ms` opacity fade.

| Animation | Duration | Easing | Reduced-Motion Version |
| :--- | :--- | :--- | :--- |
| Button press | `90ms` | `cubic-bezier(0.2, 0, 0, 1)` | Instant opacity change (`1ms`), no scale |
| Push to deeper screen | `260ms` | `cubic-bezier(0.2, 0, 0, 1)` | `100ms` opacity crossfade, no slide |
| Slide back | `220ms` | `cubic-bezier(0.3, 0, 0.8, 0.15)` | `100ms` opacity crossfade, no slide |
| Open dialog or sheet | `240ms` | `cubic-bezier(0.2, 0, 0, 1)` | `100ms` opacity fade, no translate/scale |
| Toast appearing | `200ms` | `cubic-bezier(0.2, 0, 0, 1)` | `100ms` opacity fade, no translate |
| Hidden PIN revealed | `180ms` | `cubic-bezier(0.2, 0, 0, 1)` | Instant swap (`1ms`), no vertical shift |

```yaml
motion:
  button-press:
    duration: 90ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  screen-push:
    duration: 260ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  screen-back:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 0.8, 0.15)
  dialog-open:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  toast-appear:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  pin-reveal:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  reduced-motion:
    duration: 1ms
    delay: 0ms
    timingFunction: linear
```

## Voice & Content Strategy

- **Tone of voice:** Plain, matter-of-fact, reassuring, and respectful. Never use technical jargon like "encrypted", "syncing blob", "hash", "vault", or "metadata". Say "Locked on this phone", "Saved to family Google Drive", "Show PIN", "Hide PIN".
- **Capitalisation:** Sentence case everywhere—page titles, section headers, buttons, and labels ("Unlock locker", "Add new entry", "Back", "Lock").
- **Terminology:** Always use "Potli" or "Family locker", "Entry" (not "record" or "credential"), "Lock" (not "Sign out"), "Back" (not "Cancel" when navigating up).
- **Button labels:** Every action is a visible button with a clear verb-first text label ("Lock", "Back", "Show PIN", "Undo", "Delete entry").
- **Empty & error states:** Explain calmly what happened and give one clear next step ("No entries in Insurance yet. Tap Add entry to save a policy.").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Banner** → `@components/banner.html` — `banner-info`, `banner-with-action`, `banner-dismissible`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Header** → `@components/header.html` — `header-default`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Toast** → `@components/toast.html` — `toast-success`
- **Tokens** → `@components/tokens.html` — `tokens-default`
