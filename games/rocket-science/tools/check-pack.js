#!/usr/bin/env node
// Checks question packs: node games/rocket-science/tools/check-pack.js [pack-id | showdown] …
// With no names it checks everything, and also looks for near-duplicate questions across packs.
const fs = require('fs');
const path = require('path');
const { checkPack, checkShowdown, lint, PACKS_DIR, SHOWDOWN } = require('../lib/packs');
const { norm } = require('../lib/formats/util');

const names = process.argv.slice(2);
const files = (names.length ? names : [...fs.readdirSync(PACKS_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)), 'showdown'])
  .map((n) => [n, n === 'showdown' ? SHOWDOWN : path.join(PACKS_DIR, `${n}.json`)]);
let failed = false;
const all = [];
for (const [name, file] of files) {
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.log(`✗ ${name}: ${e.message}`); failed = true; continue; }
  const bad = name === 'showdown' ? checkShowdown(data, { full: true }) : checkPack(data, { full: true });
  const warn = name === 'showdown' ? [] : lint(data);
  const count = {};
  for (const q of data.questions || []) { const k = q.format ? `${q.format}/L${q.level}` : 'slider'; count[k] = (count[k] || 0) + 1; }
  console.log(`${bad.length ? '✗' : '✓'} ${name}  ${Object.entries(count).sort().map(([k, v]) => `${k}:${v}`).join('  ')}`);
  for (const b of bad) console.log(`   ✗ ${b}`);
  for (const w of warn) console.log(`   ! ${w}`);
  if (bad.length) failed = true;
  for (const q of [...(data.questions || []), ...(data.statements || [])]) if (!q.audio) all.push({ name, q });
}
if (!names.length) {
  const STOP = new Set('the a an of in is was what which who how many did does do to and for on by with from this that it its are were year name these has have at as be into only called one first most'.split(' '));
  const bags = all.map(({ name, q }) => ({ name, q, bag: new Set(norm(`${q.q} ${q.pairs ? q.pairs.flat().join(' ') : typeof q.answer === 'boolean' ? '' : q.answer}`).split(' ').filter((w) => w.length > 2 && !STOP.has(w))) }));
  for (let i = 0; i < bags.length; i++) for (let j = i + 1; j < bags.length; j++) {
    const [a, b] = [bags[i], bags[j]];
    let both = 0;
    for (const w of a.bag) if (b.bag.has(w)) both++;
    if (both >= 3 && both / Math.min(a.bag.size, b.bag.size) >= 0.6) console.log(`? alike: ${a.name} ${a.q.id} "${a.q.q}" / ${b.name} ${b.q.id} "${b.q.q}"`);
  }
}
process.exit(failed ? 1 : 0);
