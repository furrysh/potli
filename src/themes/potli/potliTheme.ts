import {defineTheme} from '@astryxdesign/core/theme';
import {themePalette} from '@astryxdesign/core/palette';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * Potli theme, "silk potli" direction (Kshitij, 7 Dec: "redefine the colours,
 * gradients, button style and effects").
 *
 * Idea: a potli is a stitched silk pouch. So the app is made of the same things:
 *  - silk: a deep maroon to rust gradient for the welcome band,
 *  - zari: brass hairlines and dashed "stitch" borders on cards,
 *  - jewel tones: each kind of thing has its own colour (saffron PINs,
 *    peacock passwords, leaf-green bank, rose insurance) so parents can say
 *    "the green one",
 *  - buttons you can feel: a raised edge that sinks when pressed.
 * The logo (orange bag, black outline) and Mukta stay as locked.
 *
 * All colours live here (and only here); screens use tokens and variants.
 */
export const potliTheme = defineTheme({
  name: 'potli',
  extends: neutralTheme,
  palette: themePalette({
    accent: '#F26A06',
    neutral: '#8A6F5E',
    recipe: 'astryx-oklch-v2',
  }),
  typography: {
    scale: {base: 18, ratio: 1.22},
    body: {family: 'Mukta', fallbacks: 'system-ui, -apple-system, "Segoe UI", sans-serif'},
    heading: {weight: 'bold', weights: {1: 'bold', 2: 'bold'}},
  },
  radius: {base: 8, multiplier: 1.5},
  localTokens: {
    /* Silk band (welcome card): three stops, light and dark. Gradients are
       built from these colour tokens because light-dark() takes colours only. */
    '--potli-silk-a': ['#4A1426', '#2A0C16'],
    '--potli-silk-b': ['#6E1C2E', '#44121F'],
    '--potli-silk-c': ['#9A3324', '#6A2418'],
    '--potli-on-silk': ['#FFF4E8', '#FFF4E8'],
    /* Zari (brass) */
    '--potli-zari': ['#C79A5A', '#9C7A48'],
    '--potli-zari-soft': ['#E8D2AE', '#4A3828'],
    /* Raised edge under buttons */
    '--potli-edge-accent': ['#A63A00', '#7A2A00'],
    '--potli-edge-plain': ['#E2CCAE', '#120B0D'],
    '--potli-edge-danger': ['#E3A59C', '#3A1414'],
    /* Icon chip */
    '--potli-icon-chip': ['#FFFFFF', '#1A1114'],
    /* Jewel tints for the four kinds of things (top, bottom) */
    '--potli-saffron-a': ['#FFF4E4', '#3A2414'],
    '--potli-saffron-b': ['#FFE2BF', '#2B1A10'],
    '--potli-peacock-a': ['#E8F4F2', '#10302E'],
    '--potli-peacock-b': ['#CDE8E4', '#0B2321'],
    '--potli-leaf-a': ['#EEF5E6', '#1F2D14'],
    '--potli-leaf-b': ['#D9EACB', '#16210E'],
    '--potli-rose-a': ['#FCECEE', '#36161C'],
    '--potli-rose-b': ['#F6D5DA', '#281015'],
  },
  tokens: {
    '--color-accent': ['#F26A06', '#F26A06'],
    '--color-on-accent': ['#1B1B1D', '#1B1B1D'],
    '--color-background-body': ['#F6ECDF', '#140D10'],
    '--color-background-surface': ['#FFFBF5', '#21171B'],
    '--color-background-card': ['#FFFBF5', '#21171B'],
    '--color-background-muted': ['#F1E3D1', '#2C2024'],
    '--color-text-primary': ['#1B1B1D', '#FBEFE4'],
    '--color-text-secondary': ['#6A4F45', '#CDB6A8'],
    '--color-text-accent': ['#A63A00', '#FF9A4D'],
    '--color-border': ['#E6D3BB', '#3A2A2F'],
    '--color-border-control': ['#C79A5A', '#7E6347'],
    '--focus-outline-color': ['#1B1B1D', '#FFF4E8'],
    '--focus-outline-width': '3px',
    '--text-supporting-size': '1.125rem',
    '--text-label-size': '1.125rem',
    '--size-element-sm': '44px',
    '--size-element-md': '52px',
    '--size-element-lg': '60px',
  },
  components: {
    /* Warm paper page; safe-area padding so nothing hides under a notch. */
    layout: {
      base: {backgroundColor: 'var(--color-background-body)'},
      /* Only whole pages (height auto) fill the screen and keep clear of the
         notch; dialogs and sheets keep their own size. */
      'height:auto': {
        minHeight: '100dvh',
        boxSizing: 'border-box',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      },
    },
    /* A row of brass stitches under every screen title. */
    'layout-header': {
      base: {
        borderBottomWidth: '2px',
        borderBottomStyle: 'dashed',
        borderBottomColor: 'var(--potli-zari-soft)',
      },
    },
    /* Round icon chip with a brass ring. */
    'nav-icon': {
      base: {
        backgroundColor: 'var(--potli-icon-chip)',
        color: 'var(--color-text-accent)',
        boxShadow: 'inset 0 0 0 1.5px var(--potli-zari-soft), 0 2px 6px -3px rgba(74, 20, 38, 0.35)',
      },
    },
    /* Buttons you can feel: a raised edge that sinks when pressed. */
    button: {
      base: {
        /* 18 px floor for every word a parent has to read (no smaller text). */
        fontSize: '1.125rem',
        fontWeight: '700',
        transitionProperty: 'transform, box-shadow, background-color, filter',
        transitionDuration: '120ms',
        transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
      'variant:primary': {
        backgroundImage: 'linear-gradient(180deg, #FF9A3C 0%, #F57A12 45%, #E25209 100%)',
        color: '#1B1B1D',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.5), 0 4px 0 var(--potli-edge-accent), 0 10px 18px -8px rgba(166, 58, 0, 0.55)',
        ':active': {
          transform: 'translateY(3px)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 1px 0 var(--potli-edge-accent), 0 4px 8px -6px rgba(166, 58, 0, 0.5)',
        },
      },
      'variant:secondary': {
        backgroundColor: 'var(--color-background-surface)',
        color: 'light-dark(#1B1B1D, #FBEFE4)',
        boxShadow: 'inset 0 0 0 1.5px var(--potli-zari-soft), 0 3px 0 var(--potli-edge-plain)',
        ':active': {
          transform: 'translateY(2px)',
          boxShadow: 'inset 0 0 0 1.5px var(--potli-zari), 0 1px 0 var(--potli-edge-plain)',
        },
      },
      'variant:destructive': {
        boxShadow: '0 3px 0 var(--potli-edge-danger)',
        ':active': {transform: 'translateY(2px)', boxShadow: '0 1px 0 var(--potli-edge-danger)'},
      },
      'variant:ghost': {
        ':active': {transform: 'scale(0.97)'},
      },
    },
    /* Cards: soft paper with a brass hairline and a gentle lift. */
    card: {
      base: {
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--potli-zari-soft)',
        boxShadow: '0 12px 28px -20px rgba(74, 20, 38, 0.45)',
        /* A card placed on the silk band keeps normal ink. */
        color: 'light-dark(#1B1B1D, #FBEFE4)',
        '--color-text-primary': 'light-dark(#1B1B1D, #FBEFE4)',
        '--color-text-secondary': 'light-dark(#6A4F45, #CDB6A8)',
      },
      /* Saffron note card (e.g. "already saved"). */
      'variant:orange': {
        backgroundImage: 'linear-gradient(160deg, var(--potli-saffron-a) 0%, var(--potli-saffron-b) 100%)',
        borderColor: 'var(--potli-zari)',
      },
      /* Quiet panel (six words). */
      'variant:muted': {
        backgroundColor: 'var(--color-background-muted)',
        borderStyle: 'dashed',
        borderColor: 'var(--potli-zari)',
      },
      /* The silk welcome band. */
      'variant:purple': {
        backgroundImage: 'linear-gradient(140deg, var(--potli-silk-a) 0%, var(--potli-silk-b) 45%, var(--potli-silk-c) 100%)',
        backgroundColor: '#5B1A2B',
        borderColor: 'transparent',
        color: 'var(--potli-on-silk)',
        '--color-text-primary': 'var(--potli-on-silk)',
        '--color-text-secondary': '#F1D9C4',
        boxShadow: '0 18px 34px -22px rgba(74, 20, 38, 0.9)',
      },
    },
    /* Tappable tiles: dashed zari stitching, jewel tints, press to sink. */
    'clickable-card': {
      base: {
        borderWidth: '1.5px',
        borderStyle: 'dashed',
        borderColor: 'var(--potli-zari)',
        backgroundColor: 'var(--color-background-surface)',
        boxShadow: '0 4px 0 var(--potli-edge-plain), 0 14px 26px -20px rgba(74, 20, 38, 0.5)',
        transitionProperty: 'transform, box-shadow',
        transitionDuration: '140ms',
        transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        ':active': {transform: 'translateY(3px)', boxShadow: '0 1px 0 var(--potli-edge-plain), 0 6px 12px -10px rgba(74, 20, 38, 0.5)'},
      },
      'variant:orange': {backgroundImage: 'linear-gradient(160deg, var(--potli-saffron-a) 0%, var(--potli-saffron-b) 100%)'},
      'variant:teal': {backgroundImage: 'linear-gradient(160deg, var(--potli-peacock-a) 0%, var(--potli-peacock-b) 100%)'},
      'variant:green': {backgroundImage: 'linear-gradient(160deg, var(--potli-leaf-a) 0%, var(--potli-leaf-b) 100%)'},
      'variant:red': {backgroundImage: 'linear-gradient(160deg, var(--potli-rose-a) 0%, var(--potli-rose-b) 100%)'},
    },
    /* Fields: paper with a brass edge; saffron when typing. */
    'text-input': {
      base: {
        backgroundColor: 'var(--color-background-surface)',
        /* Fields keep normal ink even when placed on the silk band. */
        '--color-text-primary': 'light-dark(#1B1B1D, #FBEFE4)',
        '--color-text-secondary': 'light-dark(#6A4F45, #CDB6A8)',
      },
    },
    /* The photo picker field, like text fields: normal ink even on the silk band. */
    'file-input': {
      base: {
        backgroundColor: 'var(--color-background-surface)',
        '--color-text-primary': 'light-dark(#1B1B1D, #FBEFE4)',
        '--color-text-secondary': 'light-dark(#6A4F45, #CDB6A8)',
      },
    },
    /* Toasts ("Saved", Undo) keep the 18 px minimum. */
    toast: {
      base: {fontSize: '18px', lineHeight: '1.45'},
    },
    /* Info notes in peacock, not stock blue. */
    banner: {
      'status:info': {
        backgroundColor: 'light-dark(#E3F1EF, #10302E)',
        color: 'light-dark(#0B3D3B, #CDE8E4)',
        '--color-text-primary': 'light-dark(#0B3D3B, #CDE8E4)',
        '--color-text-secondary': 'light-dark(#1F4F4C, #B5D9D4)',
      },
    },
    /* Info badges in peacock, not stock blue. */
    badge: {
      'variant:info': {backgroundColor: 'light-dark(#0E6B68, #4FC1BA)', color: 'light-dark(#FFFFFF, #0B2321)'},
    },
    'segmented-control-item': {
      selected: {fontWeight: '700'},
    },
  },
  /* Reduced motion: nothing moves when tapped. More contrast: darker edges and text. */
  adaptations: {
    rules: [
      {
        when: {motion: 'reduce'},
        value: {
          components: {
            button: {base: {transitionProperty: 'background-color'}, 'variant:primary': {':active': {transform: 'none'}}, 'variant:secondary': {':active': {transform: 'none'}}, 'variant:destructive': {':active': {transform: 'none'}}, 'variant:ghost': {':active': {transform: 'none'}}},
            'clickable-card': {base: {transitionProperty: 'box-shadow', ':active': {transform: 'none'}}},
          },
        },
      },
      {
        when: {contrast: 'more'},
        value: {
          tokens: {
            '--color-border': ['#8A6F5E', '#B8A796'],
            '--color-text-secondary': ['#2E2A26', '#F0E6DA'],
          },
        },
      },
    ],
  },
});
