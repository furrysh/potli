// Runs after `vite build`: writes dist/third-party-notices.txt, the licence of every
// package Potli ships with (MIT, Apache, BSD, the fonts' OFL and others). Their licences
// ask that their notices travel with the app; Potli's own code is all rights reserved (LICENSE).
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dist = process.argv[2] ?? 'dist';
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const LICENCE_FILE = /^(licen[cs]e|copying|notice)(\.|-|$)/i;

const parts = [];
for (const [path, pkg] of Object.entries(lock.packages ?? {})) {
  if (!path || pkg.dev || pkg.optional && !existsSync(path)) continue;
  if (!existsSync(path)) continue;
  const meta = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'));
  const texts = readdirSync(path)
    .filter(f => LICENCE_FILE.test(f))
    .sort()
    .map(f => readFileSync(join(path, f), 'utf8').trim());
  parts.push(`${meta.name} ${meta.version}\nLicence: ${pkg.license ?? meta.license ?? 'see the package'}\n\n${texts.join('\n\n') || '(No licence file in the package.)'}`);
}
parts.sort((a, b) => a.localeCompare(b));

const head =
  'Potli includes the following open-source packages, each under its own licence.\n' +
  "Potli's own code is © Furrysh Private Limited, all rights reserved (see LICENSE in its repository).\n";
writeFileSync(join(dist, 'third-party-notices.txt'), [head, ...parts].join('\n\n' + '-'.repeat(72) + '\n\n') + '\n');
console.log(`Licence notices for ${parts.length} packages in third-party-notices.txt.`);
