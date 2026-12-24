// `npm run new-game -- <slug> "<Title>" "<Your name>"`: copies templates/game to games/<slug>/.
const fs = require('fs');
const path = require('path');
const { inspect, RESERVED } = require('../lib/games');

const [slug, title, by] = process.argv.slice(2);
if (!slug || !title) {
  console.error('Usage: npm run new-game -- <slug> "<Title>" "<Your name>"\n  e.g. npm run new-game -- hot-takes "Hot Takes" "James"');
  process.exit(1);
}
if (!/^[a-z][a-z0-9-]{1,30}$/.test(slug) || RESERVED.has(slug)) {
  console.error(`"${slug}" can't be used: lowercase letters, digits and dashes, starting with a letter, and not one of ${[...RESERVED].join(', ')}`);
  process.exit(1);
}
const root = path.join(__dirname, '..');
const dest = path.join(root, 'games', slug);
if (fs.existsSync(dest)) { console.error(`games/${slug} already exists`); process.exit(1); }

const vars = { __SLUG__: slug, __TITLE__: title, __BY__: by || 'Someone', __DATE__: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' }) };
const fill = (s) => s.replace(/__SLUG__|__TITLE__|__BY__|__DATE__/g, (k) => vars[k]);
(function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copy(a, b);
    else if (/\.(js|json|html|css|svg|md)$/.test(e.name)) fs.writeFileSync(b, fill(fs.readFileSync(a, 'utf8')));
    else fs.copyFileSync(a, b);
  }
})(path.join(root, 'templates', 'game'), dest);

const errors = inspect(slug).errors;
console.log(`Created games/${slug}/ from the template.${errors.length ? '\nChecks: ' + errors.join('; ') : ''}`);
console.log(`Next: npm run dev, then open http://localhost:8400/${slug}/tv and http://localhost:8400/${slug}/`);
