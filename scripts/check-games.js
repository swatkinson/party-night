// `npm run check`: validates every games/<slug>/ folder (manifest, cover, server.js, URL rules).
// CI runs this before the tests; fix every error it prints.
const fs = require('fs');
const path = require('path');
const games = require('../lib/games');

// True when any page script except the TV's (tv.html, tv.js, …) uses the hub's back button
function phoneHasBackButton(pub) {
  if (!fs.existsSync(pub)) return false;
  return fs.readdirSync(pub, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(html|js)$/.test(e.name) && !/^tv\b/.test(e.name))
    .some((e) => fs.readFileSync(path.join(e.parentPath || e.path, e.name), 'utf8').includes('PARTY.backButton('));
}

let bad = 0;
const warn = [];
for (const g of games.all()) {
  const errors = [...g.errors];
  if (!errors.length) {
    try {
      const mod = require(path.join(g.dir, 'server.js'));
      if (typeof mod.setup !== 'function') errors.push('server.js must export setup(ctx): module.exports = { setup }');
    } catch (e) { errors.push(`server.js failed to load: ${e.message}`); }
    if (!fs.existsSync(path.join(g.dir, 'test')) || !fs.readdirSync(path.join(g.dir, 'test')).some((f) => f.endsWith('.test.js'))) {
      errors.push('test/ needs at least one *.test.js file');
    }
    // Games live under /<slug>/, so pages and scripts must use relative URLs (see CLAUDE.md)
    const pub = path.join(g.dir, 'public');
    if (fs.existsSync(pub) && !(g.manifest && g.manifest.rewritesAbsoluteUrls)) {
      const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
      for (const f of walk(pub).filter((f) => /\.(html|js|css)$/.test(f))) {
        const src = fs.readFileSync(f, 'utf8');
        const m = src.match(/(?:src|href|action)="\/(?!\/)|url\(\s*['"]?\/(?!\/)|(?:fetch|EventSource|WebSocket)\(\s*['"`]\/(?!\/)|\bio\(\s*\)/);
        if (m) errors.push(`${path.relative(g.dir, f)}: root-absolute URL or bare io() near "${m[0]}" — use relative URLs (see CLAUDE.md)`);
      }
    }
    // Players need a way out of a finished game (see CLAUDE.md → The game contract, rule 6)
    if (!phoneHasBackButton(pub)) errors.push('the phone page never calls PARTY.backButton() — show it on the last screen of the game (see CLAUDE.md)');
  }
  if (errors.length) {
    bad++;
    console.error(`✗ games/${g.slug}\n  - ${errors.join('\n  - ')}`);
  } else console.log(`✓ games/${g.slug} — ${g.manifest.title}`);
}
for (const w of warn) console.warn('! ' + w);
if (bad) { console.error(`\n${bad} game(s) failed the checks.`); process.exit(1); }
