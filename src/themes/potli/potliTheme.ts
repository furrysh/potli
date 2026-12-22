import type {CSSProperties} from 'react';
import {defineTheme} from '@astryxdesign/core/theme';
import {themePalette} from '@astryxdesign/core/palette';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * Potli theme, from the design Kshitij made in Google Stitch (9 Dec):
 * "Tonal layering with pill-forward softness".
 *
 *  - Colours: plum primary and brass secondary on soft linen (light) or
 *    plum-charcoal (dark). Every value below is Stitch's, light first, dark second.
 *  - Depth comes from stepping between surface tones plus a 1 px hairline.
 *    No drop shadows and no textures behind text.
 *  - Every button and segmented choice is a full pill; cards 20 px, fields 14 px.
 *  - Fonts: Outfit (headings), Instrument Sans (everything else), Mukta and
 *    Hind Siliguri for Hindi/Marathi and Bengali letters; Mukta Malar, Hind Guntur,
 *    Noto Sans Kannada, Noto Sans Malayalam, Mukta Vaani, Mukta Mahee and Noto Sans
 *    Oriya for Tamil, Telugu, Kannada, Malayalam, Gujarati, Punjabi and Odia letters,
 *    Spline Sans Mono (PINs and codes).
 *  - Type: Kshitij's rule is no text under 18 px. Stitch's body is 17 px, so the
 *    whole scale is set on a major-second modular scale (x1.125) starting at
 *    18 px: notes, labels and body 18; row titles 20; section titles 20-22;
 *    page titles 26; display 32. Each Stitch step keeps its place and roughly
 *    its ratio to the next one; the three smallest Stitch steps (14, 15, 17)
 *    all land on 18 and differ by weight and colour instead of size.
 *    Line heights stay 1.4-1.55, as Stitch and WCAG 1.4.12 ask.
 *  - Motion: Stitch's timings feed Astryx's motion tokens, so Astryx's own
 *    press, dialogs, toasts and the screen slide all share them.
 *
 * All colours live here (and only here); screens use tokens and variants.
 */

/* Stitch tokens, [light, dark]. */
const C = {
  page: ['#FFF8F8', '#181114'],
  surfaceLowest: ['#FFFFFF', '#130C0F'],
  surfaceLow: ['#FFF0F3', '#211A1C'],
  surfaceCard: ['#F9EAEE', '#251E20'],
  surfaceHigh: ['#F3E5E8', '#30282A'],
  surfaceHighest: ['#EDDFE2', '#3B3335'],
  /* Rows and fields that sit inside a card: white in light, one step up in dark. */
  row: ['#FFFFFF', '#30282A'],
  text: ['#211A1C', '#EDDFE2'],
  textSecondary: ['#524347', '#D7C1C6'],
  primary: ['#4F102C', '#FFB0C9'],
  onPrimary: ['#FFFFFF', '#581833'],
  primaryContainer: ['#6B2742', '#6B2742'],
  secondary: ['#805600', '#F7BC60'],
  onSecondary: ['#FFFFFF', '#442C00'],
  secondaryContainer: ['#FDC265', '#8A5D00'],
  onSecondaryContainer: ['#4A3200', '#FFDFB5'],
  error: ['#B4271F', '#FFB4AA'],
  onError: ['#FFFFFF', '#690003'],
  errorContainer: ['#FFDAD5', '#910809'],
  onErrorContainer: ['#910809', '#FFDAD5'],
  success: ['#006D42', '#77DAA1'],
  onSuccess: ['#FFFFFF', '#003920'],
  successContainer: ['#93F7BB', '#005230'],
  onSuccessContainer: ['#002111', '#93F7BB'],
  warning: ['#8A5100', '#FFB86E'],
  onWarning: ['#FFFFFF', '#492900'],
  warningContainer: ['#FFDCBD', '#693C00'],
  onWarningContainer: ['#2C1600', '#FFDCBD'],
  info: ['#006497', '#92CCFF'],
  onInfo: ['#FFFFFF', '#003351'],
  infoContainer: ['#CCE5FF', '#004B73'],
  onInfoContainer: ['#001E31', '#CCE5FF'],
  outline: ['#857277', '#9F8C90'],
  outlineVariant: ['#D7C1C6', '#524347'],
  inverseSurface: ['#372E31', '#EDDFE2'],
  inverseOnSurface: ['#FCEDF0', '#372E31'],
  inversePrimary: ['#FFB0C9', '#914661'],
  /* Kinds of entry: icon colour and its soft chip. */
  pins: ['#984062', '#FFB0C9'],
  pinsContainer: ['#FFD9E3', '#7B294A'],
  passwords: ['#1D5FA6', '#A5C8FF'],
  passwordsContainer: ['#D4E3FF', '#004785'],
  bank: ['#006D42', '#77DAA1'],
  bankContainer: ['#93F7BB', '#005230'],
  insurance: ['#8C5000', '#FFB873'],
  insuranceContainer: ['#FFDCBF', '#6A3B00'],
  docs: ['#714C9F', '#D9B9FF'],
  docsContainer: ['#EEDBFF', '#583485'],
} satisfies Record<string, [string, string]>;

/* Motion (Stitch's motion spec). */
const EASE_OUT = 'cubic-bezier(0.2, 0, 0, 1)';

const TEXT_TOKENS = {
  '--text-display-1-size': '2rem',
  '--text-display-1-leading': '1.3',
  '--text-heading-1-size': '1.625rem',
  '--text-heading-1-leading': '1.38',
  '--text-heading-2-size': '1.375rem',
  '--text-heading-2-leading': '1.36',
  '--text-heading-3-size': '1.25rem',
  '--text-heading-3-leading': '1.4',
  '--text-heading-4-size': '1.125rem',
  '--text-heading-4-leading': '1.45',
  '--text-body-size': '1.125rem',
  '--text-body-leading': '1.55',
  '--text-large-size': '1.25rem',
  '--text-large-leading': '1.45',
  '--text-label-size': '1.125rem',
  '--text-label-leading': '1.45',
  '--text-label-weight': '600',
  '--text-supporting-size': '1.125rem',
  '--text-supporting-leading': '1.45',
  '--text-code-size': '1.3125rem',
  '--text-code-leading': '1.4',
} as const;

export const potliTheme = defineTheme({
  name: 'potli',
  extends: neutralTheme,
  palette: themePalette({
    accent: '#4F102C',
    neutral: '#857277',
    recipe: 'astryx-oklch-v2',
  }),
  typography: {
    scale: {base: 18, ratio: 1.125},
    /* Mukta (Devanagari) and Hind Siliguri (Bengali) are the brand fonts of the Potli logo;
       they draw only the Hindi, Marathi and Bengali letters (UI audit, 14 Dec). The fonts
       after them draw only their own script's letters, for the other home languages. */
    body: {family: 'Instrument Sans', fallbacks: '"Mukta", "Hind Siliguri", "Mukta Malar", "Hind Guntur", "Noto Sans Kannada", "Noto Sans Malayalam", "Mukta Vaani", "Mukta Mahee", "Noto Sans Oriya", system-ui, -apple-system, "Segoe UI", sans-serif'},
    heading: {family: 'Outfit', fallbacks: '"Mukta", "Hind Siliguri", "Mukta Malar", "Hind Guntur", "Noto Sans Kannada", "Noto Sans Malayalam", "Mukta Vaani", "Mukta Mahee", "Noto Sans Oriya", system-ui, -apple-system, "Segoe UI", sans-serif', weight: 'semibold', weights: {1: 'bold', 2: 'semibold'}},
  },
  radius: {base: 14, multiplier: 1},
  /* Quick and calm, no overshoot (Stitch). Also times Astryx's springs, such as the screen slide. */
  motion: {tempo: 0.75, character: 'crisp'},
  localTokens: {
    '--potli-row': C.row,
    '--potli-surface-low': C.surfaceLow,
    '--potli-surface-high': C.surfaceHigh,
    '--potli-secondary': C.secondary,
    '--potli-secondary-container': C.secondaryContainer,
    '--potli-on-secondary-container': C.onSecondaryContainer,
    '--potli-inverse-surface': C.inverseSurface,
    '--potli-inverse-on-surface': C.inverseOnSurface,
    '--potli-inverse-primary': C.inversePrimary,
    '--potli-pins-container': C.pinsContainer,
    '--potli-passwords-container': C.passwordsContainer,
    '--potli-bank-container': C.bankContainer,
    '--potli-insurance-container': C.insuranceContainer,
    '--potli-docs-container': C.docsContainer,
  },
  tokens: {
    /* Surfaces */
    '--color-background-body': C.page,
    '--color-background-surface': C.row,
    '--color-background-card': C.surfaceCard,
    '--color-background-muted': C.surfaceHigh,
    '--color-background-popover': C.surfaceHigh,
    '--color-background-inverted': C.inverseSurface,
    '--color-skeleton': C.surfaceHighest,
    '--color-overlay': ['rgba(33, 26, 28, 0.4)', 'rgba(0, 0, 0, 0.55)'],
    /* Text and icons */
    '--color-text-primary': C.text,
    '--color-text-secondary': C.textSecondary,
    '--color-text-accent': C.primary,
    '--color-icon-primary': C.text,
    '--color-icon-secondary': C.textSecondary,
    '--color-icon-accent': C.primary,
    /* Actions */
    '--color-accent': C.primary,
    '--color-on-accent': C.onPrimary,
    '--color-accent-muted': C.surfaceHigh,
    /* Status */
    '--color-error': C.error,
    '--color-on-error': C.onError,
    '--color-error-muted': C.errorContainer,
    '--color-on-error-muted': C.onErrorContainer,
    '--color-text-error': C.error,
    '--color-icon-error': C.error,
    '--color-border-error': C.error,
    '--color-success': C.success,
    '--color-on-success': C.onSuccess,
    '--color-success-muted': C.successContainer,
    '--color-on-success-muted': C.onSuccessContainer,
    '--color-text-success': C.success,
    '--color-icon-success': C.success,
    '--color-border-success': C.success,
    '--color-warning': C.warning,
    '--color-on-warning': C.onWarning,
    '--color-warning-muted': C.warningContainer,
    '--color-on-warning-muted': C.onWarningContainer,
    '--color-text-warning': C.warning,
    '--color-icon-warning': C.warning,
    '--color-border-warning': C.warning,
    '--color-info': C.info,
    '--color-on-info': C.onInfo,
    '--color-info-muted': C.infoContainer,
    '--color-on-info-muted': C.onInfoContainer,
    '--color-text-info': C.info,
    '--color-icon-info': C.info,
    '--color-border-info': C.info,
    /* Kinds of entry, through the named colours: pink PINs, blue passwords,
       green bank, orange insurance, purple documents; yellow = brass. */
    '--color-icon-pink': C.pins,
    '--color-text-pink': C.pins,
    '--color-background-pink': C.pinsContainer,
    '--color-icon-blue': C.passwords,
    '--color-text-blue': C.passwords,
    '--color-background-blue': C.passwordsContainer,
    '--color-icon-green': C.bank,
    '--color-text-green': C.bank,
    '--color-background-green': C.bankContainer,
    '--color-icon-orange': C.insurance,
    '--color-text-orange': C.insurance,
    '--color-background-orange': C.insuranceContainer,
    '--color-icon-purple': C.docs,
    '--color-text-purple': C.docs,
    '--color-background-purple': C.docsContainer,
    '--color-icon-yellow': C.secondary,
    '--color-text-yellow': C.onSecondaryContainer,
    '--color-background-yellow': C.secondaryContainer,
    /* Lines */
    '--color-border': C.outlineVariant,
    '--color-border-control': C.outline,
    '--color-border-emphasized': C.outline,
    '--focus-outline-color': C.primary,
    '--focus-outline-width': '3px',
    /* No drop shadows: depth is tonal. */
    '--shadow-low': 'none',
    '--shadow-med': 'none',
    '--shadow-high': 'none',
    /* Fonts */
    '--font-family-code': '"Spline Sans Mono", ui-monospace, Menlo, monospace',
    /* Type scale (Stitch, with the 18 px floor). */
    ...TEXT_TOKENS,
    /* Motion (Stitch's motion spec, through Astryx's motion tokens):
       press 90 ms, PIN reveal 180, toast 200, back 220, dialog 240, push 260. */
    '--duration-fast-min': '90ms',
    '--duration-fast': '180ms',
    '--duration-fast-max': '220ms',
    '--duration-medium-min': '240ms',
    '--duration-medium': '260ms',
    '--duration-medium-max': '320ms',
    '--duration-exit': '200ms',
    '--ease-standard': EASE_OUT,
    '--ease-entrance': EASE_OUT,
    '--ease-move': EASE_OUT,
    '--ease-exit': 'cubic-bezier(0.3, 0, 0.8, 0.15)',
    /* Corners */
    '--radius-element': '14px',
    '--radius-container': '20px',
    '--radius-page': '24px',
    '--radius-inner': '16px',
    /* Touch targets: 48 minimum, 52 fields, 56 main buttons. */
    '--size-element-sm': '48px',
    '--size-element-md': '52px',
    '--size-element-lg': '56px',
  },
  components: {
    layout: {
      base: {backgroundColor: 'var(--color-background-body)'},
      /* Whole pages fill the screen and keep clear of the notch. */
      'height:auto': {
        minHeight: '100dvh',
        boxSizing: 'border-box',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      },
    },
    'layout-header': {
      base: {backgroundColor: 'var(--color-background-body)', borderBottomWidth: '0px'},
    },
    /* Round chip behind an entry's icon, tinted by its kind. */
    'nav-icon': {
      base: {
        backgroundColor: 'var(--color-background-muted)',
        color: 'var(--color-text-accent)',
        borderRadius: '9999px',
        boxShadow: 'none',
      },
    },
    /* Pills you can feel: a quick, small press. */
    button: {
      base: {
        borderRadius: '9999px',
        fontSize: '1.125rem',
        fontWeight: '600',
        boxShadow: 'none',
        /* No press rule here: Astryx's press model already shrinks a pressed
           button (to 0.98, against Stitch's 0.97) and, unlike :active, never
           fires while the finger is scrolling. */
      },
      'variant:primary': {
        backgroundColor: 'var(--color-accent)',
        color: 'var(--color-on-accent)',
      },
      'variant:secondary': {
        backgroundColor: 'var(--color-background-muted)',
        color: 'var(--color-text-primary)',
        boxShadow: 'inset 0 0 0 1px var(--color-border)',
      },
      'variant:ghost': {
        color: 'var(--color-text-accent)',
      },
      'variant:destructive': {
        backgroundColor: 'var(--color-error)',
        color: 'var(--color-on-error)',
      },      /* Stitch's soft red pill: "Remove" on a row, where a full red button
         would shout. The full red stays for Erase and Delete. */
      'variant:danger-soft': {
        backgroundColor: 'var(--color-error-muted)',
        color: 'var(--color-on-error-muted)',
      },
    },
    /* Member initials sit in a filled plum circle, as in Stitch. */
    'avatar-fallback': {
      base: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
    },
    /* Cards: one tonal step up from the page, a hairline, 20 px corners. */
    card: {
      base: {
        borderRadius: '20px',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--color-border)',
        boxShadow: 'none',
        backgroundColor: 'var(--color-background-card)',
      },
      /* Plain white panel (QR code, rows on their own). */
      'variant:default': {backgroundColor: 'var(--color-background-card)'},
      'variant:muted': {backgroundColor: 'var(--color-background-muted)'},
      'variant:yellow': {
        backgroundColor: 'var(--potli-secondary-container)',
        borderColor: 'transparent',
        '--color-text-primary': 'var(--potli-on-secondary-container)',
        '--color-text-secondary': 'var(--potli-on-secondary-container)',
      },
      /* Kind tiles and soft notes: tint only, no line. Orange doubles as the
         "already saved" note, so its text uses the warning ink. */
      'variant:pink': {backgroundColor: 'var(--color-background-pink)', borderColor: 'transparent'},
      'variant:blue': {backgroundColor: 'var(--color-background-blue)', borderColor: 'transparent'},
      'variant:green': {backgroundColor: 'var(--color-background-green)', borderColor: 'transparent'},
      'variant:purple': {backgroundColor: 'var(--color-background-purple)', borderColor: 'transparent'},
      'variant:orange': {
        backgroundColor: 'var(--color-background-orange)',
        borderColor: 'transparent',
        '--color-text-primary': 'var(--color-on-warning-muted)',
        '--color-text-secondary': 'var(--color-on-warning-muted)',
      },
    },
    /* Tappable cards: rows that sink a little when pressed. */
    'clickable-card': {
      base: {
        borderRadius: '20px',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--color-border)',
        backgroundColor: 'var(--potli-row)',
        boxShadow: 'none',
      },
      /* Family register: the brass card. */
      'variant:yellow': {
        backgroundColor: 'var(--potli-secondary-container)',
        borderColor: 'transparent',
        '--color-text-primary': 'var(--potli-on-secondary-container)',
        '--color-text-secondary': 'var(--potli-on-secondary-container)',
        '--color-icon-secondary': 'var(--potli-on-secondary-container)',
      },
      /* Quieter links (Family and phones, Settings). */
      'variant:muted': {backgroundColor: 'var(--color-background-card)'},
    },
    /* List rows: each one its own rounded white cell, a gap between them. */
    item: {
      base: {
        backgroundColor: 'var(--potli-row)',
        borderRadius: '16px',
        boxShadow: 'inset 0 0 0 1px var(--color-border)',
        minHeight: '68px',
        marginBlock: '6px',
      },
    },
    /* Dropdowns (insurer, bank, day, month, year): a rounded field like the
       text fields, a rounded list, and rows that tint softly when chosen. */
    selector: {
      base: {backgroundColor: 'var(--potli-row)', borderRadius: '14px'},
    },
    'selector-popup': {
      base: {
        borderRadius: '20px',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--color-border)',
        backgroundColor: 'var(--color-background-card)',
        boxShadow: 'var(--shadow-high)',
        padding: '6px',
      },
    },
    'selector-option-row': {
      base: {
        borderRadius: '14px',
        minHeight: '56px',
        fontSize: '1.125rem',
        transitionProperty: 'background-color, color',
        transitionDuration: 'var(--duration-fast)',
        transitionTimingFunction: 'var(--ease-standard)',
      },
      highlighted: {backgroundColor: 'var(--color-background-muted)'},
      selected: {backgroundColor: 'var(--color-accent-muted)', fontWeight: '600'},
    },
    /* An option is built from a list row: drop the row's own white cell inside the list. */
    'selector-option': {
      base: {backgroundColor: 'transparent', boxShadow: 'none', borderRadius: '0px', minHeight: '0px', marginBlock: '0px', '--text-body-size': '1.125rem', '--text-body-leading': '1.55'},
    },
    'selector-search': {
      base: {borderRadius: '14px', fontSize: '1.125rem'},
    },
    /* The agree box (first page): a box big enough for older fingers and eyes, with room
       before its words, and the box beside the first line of a long label, not its middle. */
    'checkbox-input': {
      base: {gap: '8px'},
    },
    'checkbox-indicator': {
      base: {width: '32px', height: '32px', borderWidth: '2px', borderRadius: '8px', flexShrink: '0'},
    },
    'text-input': {
      base: {
        backgroundColor: 'var(--potli-row)',
        borderRadius: '14px',
      },
    },
    'file-input': {
      base: {backgroundColor: 'var(--potli-row)', borderRadius: '14px'},
    },
    'segmented-control': {
      base: {borderRadius: '9999px', backgroundColor: 'var(--color-background-muted)'},
    },
    /* Narrow side padding so all four language names fit whole on a 390 px phone, even inside a card (UI audit, 14 Dec). */
    'segmented-control-item': {
      base: {borderRadius: '9999px', paddingInline: '4px'},
      selected: {fontWeight: '700', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
    },
    /* Toast: dark pill, Undo a light pill with dark plum text. */
    toast: {
      base: {
        fontSize: '18px',
        lineHeight: '1.45',
        /* Stitch's 56 px pill: one line reads as a pill, a longer message as a rounded card. */
        borderRadius: '28px',
        minHeight: '56px',
        paddingBlock: '8px',
        paddingInlineStart: '20px',
        paddingInlineEnd: '8px',
        backgroundColor: 'var(--potli-inverse-surface)',
        color: 'var(--potli-inverse-on-surface)',
        '--color-text-primary': 'var(--potli-inverse-on-surface)',
        '--color-accent': 'var(--potli-inverse-primary)',
        /* Undo is a solid pill: Astryx paints a toast's action buttons white, and the toast's
           inner part switches light-dark() colours to their dark side, which made the text white
           on white. The inner part flips the look, so the pair reads inverted here: dark plum on
           the white pill in the light look, white on the dark pill in the dark look (UI audit, 14 Dec). */
        '--color-on-accent': 'light-dark(#FFFFFF, #3E001E)',
      },
    },
    /* The × that empties a box (search on Home): a full 48 px touch area and a bigger cross (UI audit, 14 Dec). */
    'input-clear-button': {
      base: {minWidth: '48px', minHeight: '48px', marginInlineEnd: '-12px'},
    },
    'input-clear-icon': {
      base: {width: '24px', height: '24px'},
    },
    /* Its close button: the toast's own light text colour, with a full 48 px touch area. */
    'toast-close': {
      /* The toast's inner part flips the look, so the pair is written inverted (as Undo's text above). */
      base: {color: 'light-dark(#372E31, #FCEDF0)', '--color-text-accent': 'light-dark(#372E31, #FCEDF0)', '--color-icon-primary': 'light-dark(#372E31, #FCEDF0)', '--color-icon-secondary': 'light-dark(#372E31, #FCEDF0)', minWidth: '48px', minHeight: '48px'},
    },
    /* Overlay (only the family photo's pencil): the pencil may sit past the round photo's edge. */
    overlay: {base: {overflow: 'visible', borderRadius: '0'}},
    'overlay-scrim': {base: {overflow: 'visible', borderRadius: '0', padding: '0'}},
    'banner-frame': {
      base: {borderRadius: '16px', boxShadow: 'none'},
    },
    banner: {
      'status:info': {
        backgroundColor: 'var(--color-info-muted)',
        color: 'var(--color-on-info-muted)',
        '--color-text-primary': 'var(--color-on-info-muted)',
        '--color-text-secondary': 'var(--color-on-info-muted)',
      },
      'status:success': {
        backgroundColor: 'var(--color-success-muted)',
        color: 'var(--color-on-success-muted)',
        '--color-text-primary': 'var(--color-on-success-muted)',
        '--color-text-secondary': 'var(--color-on-success-muted)',
      },
      'status:warning': {
        backgroundColor: 'var(--color-warning-muted)',
        color: 'var(--color-on-warning-muted)',
        '--color-text-primary': 'var(--color-on-warning-muted)',
        '--color-text-secondary': 'var(--color-on-warning-muted)',
      },
      'status:error': {
        backgroundColor: 'var(--color-error-muted)',
        color: 'var(--color-on-error-muted)',
        '--color-text-primary': 'var(--color-on-error-muted)',
        '--color-text-secondary': 'var(--color-on-error-muted)',
      },
    },
    badge: {
      base: {borderRadius: '9999px', fontSize: '1.125rem'},
      'variant:warning': {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-on-warning-muted)'},
      'variant:info': {backgroundColor: 'var(--color-info-muted)', color: 'var(--color-on-info-muted)'},
      'variant:success': {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-on-success-muted)'},
      'variant:error': {backgroundColor: 'var(--color-error-muted)', color: 'var(--color-on-error-muted)'},
      'variant:neutral': {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-primary)'},
    },
  },
  /* Reduced motion is handled by Astryx itself (press and slides become fades).
     More contrast: stronger lines and text. */
  adaptations: {
    rules: [
      /* The neutral theme drops phones (touch, narrow) to a 16 px body. Potli
         keeps its 18 px floor on every screen (Kshitij's rule). */
      {
        when: {pointer: 'coarse', width: {below: 'lg'}},
        value: {typography: {scale: {base: 18, ratio: 1.125}}, tokens: {...TEXT_TOKENS}},
      },
      {
        when: {contrast: 'more'},
        value: {
          tokens: {
            '--color-border': C.outline,
            '--color-text-secondary': C.text,
          },
        },
      },
    ],
  },
});

/**
 * Hidden PINs and passwords are drawn as dots in an ordinary text box, not in a browser
 * password box. Chrome reports a site to Google Safe Browsing as possible phishing when
 * someone types a password it knows from another site (a bank, Gmail) into a password box
 * there, and keeping those passwords is what Potli is for (Safe Browsing flag, 20 Dec).
 * The property passes down to the box inside the field.
 */
export const hiddenTextStyle = {WebkitTextSecurity: 'disc'} as CSSProperties;
