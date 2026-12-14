# UI audit

`tour.cjs` walks every Potli screen at phone size (390×844) and screenshots it. On each screen it
checks two of the hard rules in `docs/design/UI-RULES.md`:

- no visible text under 18 px (screen-reader-only text is listed but allowed),
- zero axe-core contrast violations (WCAG 2 AA),
- touch targets of at least 48 px (inner `<input>` boxes and hidden full-card links are listed too; check the screenshot),
- text cut short or a page that scrolls sideways.

It also lists page errors and any step it could not reach. Give a language (`hi`, `mr`, `bn`) to walk the
screens in it; the button names are read from that language's catalogue.

```sh
# one-off tools, kept out of the app's dependencies
mkdir -p /tmp/ui-audit && (cd /tmp/ui-audit && npm i playwright axe-core)
npx playwright install chromium   # skip if a Chromium is already installed
npx vite --mode production --port 5173 &
NODE_PATH=/tmp/ui-audit/node_modules node scripts/ui-audit/tour.cjs http://localhost:5173/ /tmp/shots-light
NODE_PATH=/tmp/ui-audit/node_modules node scripts/ui-audit/tour.cjs http://localhost:5173/ /tmp/shots-dark dark
NODE_PATH=/tmp/ui-audit/node_modules node scripts/ui-audit/tour.cjs http://localhost:5173/ /tmp/shots-hi light hi
```

When you add a screen, add a step for it to `tour.cjs`. Compare the screenshots with the Stitch screens
in `docs/design/stitch-screen-map.md`.
