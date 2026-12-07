import {defineTheme} from '@astryxdesign/core/theme';
import {themePalette} from '@astryxdesign/core/palette';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * Potli brand theme (locked brand: see branding/potli-final and the brand sheet).
 * Button orange #F26A06 with ink #1B1B1D on it, cloth cream #FFF4E8 page,
 * Mukta type. Sized for aging parents: 18 px body, tall controls.
 */
export const potliTheme = defineTheme({
  name: 'potli',
  extends: neutralTheme,
  palette: themePalette({
    accent: '#F26A06',
    neutral: '#8A7867',
    recipe: 'astryx-oklch-v2',
  }),
  typography: {
    scale: {base: 18, ratio: 1.22},
    body: {family: 'Mukta', fallbacks: 'system-ui, -apple-system, "Segoe UI", sans-serif'},
    heading: {weight: 'bold', weights: {1: 'bold', 2: 'bold'}},
  },
  radius: {base: 6, multiplier: 1.5},
  /** Potli-only: the cream circle behind icons (NavIcon chips). */
  localTokens: {'--potli-icon-chip': ['#FFE3C7', '#3A2A1C']},
  tokens: {
    '--color-accent': ['#F26A06', '#F26A06'],
    '--color-on-accent': ['#1B1B1D', '#1B1B1D'],
    '--color-background-body': ['#FFF4E8', '#15110D'],
    '--color-background-surface': ['#FFFFFF', '#221B15'],
    '--color-background-card': ['#FFFFFF', '#221B15'],
    '--color-text-primary': ['#1B1B1D', '#FFF4E8'],
    '--color-text-accent': ['#A63A00', '#FF9A4D'],
    '--focus-outline-color': ['#1B1B1D', '#FFF4E8'],
    '--focus-outline-width': '3px',
    '--text-supporting-size': '1.0625rem',
    '--text-label-size': '1.0625rem',
    '--size-element-sm': '44px',
    '--size-element-md': '52px',
    '--size-element-lg': '60px',
    '--color-border': ['#EADBC8', '#3A2E24'],
  },
  /* Reduced motion: taps still change colour but nothing moves or scales.
     More contrast: darker edges and secondary text for weak eyes. */
  adaptations: {
    rules: [
      {
        when: {motion: 'reduce'},
        value: {
          components: {
            button: {base: {transitionProperty: 'background-color', ':active': {transform: 'none'}}},
            'clickable-card': {base: {transitionProperty: 'box-shadow', ':active': {transform: 'none'}}},
          },
        },
      },
      {
        when: {contrast: 'more'},
        value: {
          tokens: {
            '--color-border': ['#8A7867', '#B8A796'],
            '--color-text-secondary': ['#2E2A26', '#F0E6DA'],
          },
        },
      },
    ],
  },
  /**
   * Press feedback for touch: buttons and big tiles shrink slightly under the
   * finger and spring back, so every tap visibly "lands" (Kshitij, 7 Dec).
   * Reduced-motion users get no movement (see the @media rule in theme CSS output).
   */
  components: {
    /* Cream cloth page with white cards on it (brand sheet); safe-area padding
       so nothing hides under a notch or the home bar when installed. */
    layout: {
      base: {
        backgroundColor: 'var(--color-background-body)',
        minHeight: '100dvh',
        boxSizing: 'border-box',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      },
    },
    /* Round icon chips: orange glyph on cream, one look for tiles and rows. */
    'nav-icon': {
      base: {
        backgroundColor: 'var(--potli-icon-chip)',
        color: 'var(--color-text-accent)',
      },
    },
    button: {
      base: {
        transitionProperty: 'transform, background-color, box-shadow',
        transitionDuration: 'var(--duration-fast)',
        transitionTimingFunction: 'var(--ease-standard)',
        ':active': {transform: 'scale(0.96)'},
      },
    },
    'clickable-card': {
      base: {
        transitionProperty: 'transform, box-shadow',
        transitionDuration: 'var(--duration-fast)',
        transitionTimingFunction: 'var(--ease-standard)',
        ':active': {transform: 'scale(0.97)'},
      },
    },
  },
});
