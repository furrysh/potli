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
  },
  /**
   * Press feedback for touch: buttons and big tiles shrink slightly under the
   * finger and spring back, so every tap visibly "lands" (Kshitij, 7 Dec).
   * Reduced-motion users get no movement (see the @media rule in theme CSS output).
   */
  components: {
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
