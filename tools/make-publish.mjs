// Builds the folder that Netlify publishes: publish/
//
//   node tools/make-publish.mjs
//
// It empties publish/ and copies in only what the pages need (the lists below). Nothing else in the project is
// copied: not the notes (DIRECTION.md, CRITIQUE.md, blog-copy.md), not raw/, shots/ or tools/, and not the large
// "fortune work smarter.png". Then it checks that every file a page, a stylesheet or the site's script points to
// is in the folder, with its name spelled in the same capitals (Netlify's servers tell "Logo.png" from
// "logo.png"; Windows does not). If one is missing it stops with an error, and Netlify does not deploy.
//
// netlify.toml runs this on every deploy. Run it by hand to look at the result; publish/ is not kept in git.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'publish');

// The site's own address. A full link to it (the sharing picture, for example) is checked like a local file.
const SITE = 'https://fortune-work-smarter.netlify.app/';

// What goes online.
const files = ['index.html', 'privacy-policy.html', 'logo.png'];
const folders = ['blog', 'work', 'assets'];
// Inside those folders, left out: the icon kit's demo page and its 929 demo icons, which no page uses.
const leftOut = ['assets/icons/demo', 'assets/icons/demo.html'];
// The picture shown when a link to the site is shared. It is copied when the file exists.
const shareImage = 'share.jpg';
// Files the pages point to that have not been made yet. A missing file named here is a warning, not an error,
// so the site can still deploy. Every other missing file stops the build. Take a name out once its file exists.
const notYetMade = ['share.jpg'];
// Files that assets/site.js loads by building their address in code, where the check below cannot read it.
const loadedByScript = ['assets/vendor/intl-tel-input/css/intlTelInput.min.css', 'assets/vendor/intl-tel-input/js/intlTelInputWithUtils.min.js'];
// Never to be published, whatever the lists above say.
const neverPublish = [/\.md$/i, /^(raw|shots|tools)\//, /^fortune work smarter\.png$/i, /(^|\/)\.[^/]+/];

const systemFile = name => name.startsWith('.') || name === 'Thumbs.db' || name === 'desktop.ini';

// every file under a folder, as paths with forward slashes, relative to the project
function filesUnder(rel) {
  const found = [];
  for (const entry of readdirSync(join(root, rel), { withFileTypes: true })) {
    const path = rel + '/' + entry.name;
    if (systemFile(entry.name) || leftOut.includes(path)) continue;
    if (entry.isDirectory()) found.push(...filesUnder(path));
    else found.push(path);
  }
  return found;
}

const wanted = [];
for (const rel of files) {
  if (!existsSync(join(root, rel))) throw new Error('Missing file: ' + rel);
  wanted.push(rel);
}
if (existsSync(join(root, shareImage))) wanted.push(shareImage);
for (const folder of folders) {
  if (!existsSync(join(root, folder))) throw new Error('Missing folder: ' + folder);
  wanted.push(...filesUnder(folder));
}

const refused = wanted.filter(rel => neverPublish.some(rule => rule.test(rel)));
if (refused.length) {
  console.error('NOT READY. These must never be published:\n  ' + refused.join('\n  '));
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
for (const rel of wanted) {
  mkdirSync(dirname(join(out, rel)), { recursive: true });
  copyFileSync(join(root, rel), join(out, rel));
}

// ---- Every file that is pointed to must be in the folder.
const published = new Set(wanted);
const publishedFolders = new Set(wanted.flatMap(rel => rel.split('/').slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join('/'))));
const missing = [];
const warnings = [];

// from: the file that holds the link. target: the link as written.
function check(from, target) {
  let path = target.trim().split('#')[0].split('?')[0];
  if (!path) return;                                           // a link to a place on the same page
  if (path.startsWith(SITE)) path = '/' + path.slice(SITE.length);
  else if (path + '/' === SITE) path = '/';
  else if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('//')) return;   // another site, mailto:, tel:, data:
  try { path = decodeURIComponent(path); } catch (e) { /* keep it as written */ }
  let rel = path.startsWith('/') ? posix.normalize(path.slice(1) || '.') : posix.join(posix.dirname(from), path);
  if (rel === '..' || rel.startsWith('../')) { missing.push(from + ' -> ' + target + '  (points outside the site)'); return; }
  if (rel === '.' || rel === '') rel = 'index.html';
  else if (rel.endsWith('/')) rel += 'index.html';
  else if (publishedFolders.has(rel)) rel += '/index.html';
  if (published.has(rel)) return;
  if (notYetMade.includes(rel)) { if (!warnings.includes(rel)) warnings.push(rel); return; }
  const otherCase = wanted.find(have => have.toLowerCase() === rel.toLowerCase());
  missing.push(from + ' -> ' + target + (otherCase ? '  (the file is named ' + otherCase + ': the capitals differ)' : ''));
}

for (const rel of wanted.filter(r => r.endsWith('.html'))) {
  const text = readFileSync(join(out, rel), 'utf8');
  for (const m of text.matchAll(/\b(data-src|srcset|src|href|poster|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const name = m[1].toLowerCase();
    const value = m[2] !== undefined ? m[2] : m[3];
    if (name === 'content') { if (value.startsWith(SITE)) check(rel, value); }
    else if (name === 'srcset') value.split(',').forEach(part => check(rel, part.trim().split(/\s+/)[0]));
    else check(rel, value);
  }
}
for (const rel of wanted.filter(r => r.endsWith('.css'))) {
  const text = readFileSync(join(out, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of text.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi)) check(rel, m[1] || m[2] || m[3] || '');
  for (const m of text.matchAll(/@import\s+["']([^"']+)["']/gi)) check(rel, m[1]);
}
for (const rel of loadedByScript) {
  if (!published.has(rel)) missing.push('assets/site.js -> ' + rel);
}

if (missing.length) {
  console.error('NOT READY. These files are pointed to but are not in publish/:\n  ' + missing.join('\n  '));
  process.exit(1);
}

const bytes = wanted.reduce((sum, rel) => sum + statSync(join(out, rel)).size, 0);
console.log('publish/ is ready: ' + wanted.length + ' files, ' + (bytes / 1048576).toFixed(1) + ' MB. Every file the pages point to is there.');
for (const rel of warnings) console.log('WARNING: the pages point to ' + rel + ', which has not been made yet. It is not in publish/.');
