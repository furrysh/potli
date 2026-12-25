// Runs after `vite build`:
// 1. writes dist/sw.js, the offline copy, listing every file of this release;
// 2. writes dist/release-hashes.txt, the SHA-256 fingerprint of every published file.
// The deploy workflow attaches release-hashes.txt to the GitHub release, and the daily
// live-site check compares potli-furrysh.firebaseapp.com against it (security review F1).
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {join, relative, sep} from 'node:path';

const dist = process.argv[2] ?? 'dist';
const NOT_OFFLINE = new Set(['sw.js', 'release-hashes.txt', 'google.html', 'CNAME', 'third-party-notices.txt', 'google984c44dd2b3087d7.html']);

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [relative(dist, full).split(sep).join('/')];
  });
}

const sha256 = file => createHash('sha256').update(readFileSync(join(dist, file))).digest('hex');

const files = walk(dist).filter(f => f !== 'sw.js' && f !== 'release-hashes.txt').sort();
// The scanner's paper-finding model (3.4 MB) is kept on the phone in its own store, named by its
// fingerprint: downloaded once with the first install, and again only when the model itself changes.
const mlFiles = files.filter(f => f.startsWith('scanic-ml/'));
const mlVersion = createHash('sha256').update(mlFiles.map(f => `${f} ${sha256(f)}`).join('\n')).digest('hex').slice(0, 16);
const offline = files.filter(f => !NOT_OFFLINE.has(f) && !f.startsWith('scanic-ml/'));
// google.html loads its own script chunk; keep only the main page's files offline.
const google = readFileSync(join(dist, 'google.html'), 'utf8');
const googleOnly = new Set([...google.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map(m => m[1]));
const main = readFileSync(join(dist, 'index.html'), 'utf8');
const mainUses = new Set([...main.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map(m => m[1]));
const precache = offline.filter(f => mainUses.has(f) || !googleOnly.has(f));

const version = createHash('sha256')
  .update(precache.map(f => `${f} ${sha256(f)}`).join('\n'))
  .digest('hex')
  .slice(0, 16);

const template = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
const list = ['./', ...precache.filter(f => f !== 'index.html').map(f => './' + f)];
const appVersion = /APP_VERSION = '([^']+)'/.exec(readFileSync(new URL('../src/app/version.ts', import.meta.url), 'utf8'))?.[1] ?? '';
writeFileSync(join(dist, 'sw.js'), template.replace('__VERSION__', version).replace('__APP_VERSION__', appVersion).replace('__FILES__', JSON.stringify(list, null, 2)).replace('__ML_VERSION__', mlVersion).replace('__ML_FILES__', JSON.stringify(mlFiles.map(f => './' + f))));

const published = [...files, 'sw.js'].sort();
writeFileSync(join(dist, 'release-hashes.txt'), published.map(f => `${sha256(f)}  ${f}`).join('\n') + '\n');
console.log(`Offline copy ${version}: ${list.length} files, scanner model ${mlVersion}: ${mlFiles.length} files. Fingerprints for ${published.length} files in release-hashes.txt.`);
