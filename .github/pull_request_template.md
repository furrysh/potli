## What changed


## Design check (docs/design/UI-RULES.md)
- [ ] Follows the Stitch screen or is built from the parts in UI-RULES section 4
- [ ] No new colours, fonts, sizes or CSS outside `src/themes/potli/potliTheme.ts`
- [ ] Checked in light and dark: no text under 18 px, no contrast violations (`scripts/ui-audit`)
- [ ] One primary button per screen; Back top-left, Lock top-right; plain words
- [ ] Security behaviour unchanged (lock, reveal timers, CSP)

## Tests
- [ ] `npx vitest run`, `npm run lint`, `npm run build`, `npx astryx doctor`
