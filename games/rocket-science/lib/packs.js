// Finds and checks question packs. A pack is one JSON file in packs/, found automatically: see
// "How to write a pack" in the README. The showdown deck lives next to packs/, in showdown.json.
const fs = require('fs');
const path = require('path');
const formats = require('./formats');
const { text, norm } = require('./formats/util');

const ROOT = path.join(__dirname, '..');
const PACKS_DIR = path.join(ROOT, 'packs');
const SHOWDOWN = path.join(ROOT, 'showdown.json');
const PUBLIC = path.join(ROOT, 'public');
const Q_MAX = 140;
const FACT_MAX = 170;
const ID = /^[a-z0-9]+(-[a-z0-9]+)+$/;
const SIZE = { levels: { 1: [25, 35], 2: [30, 40], 3: [30, 40] }, questions: 100, statements: 20, showdown: 150 };

function checkQuestion(q, opts) {
  if (!q || typeof q !== 'object') return ['not an object'];
  const bad = [];
  if (typeof q.id !== 'string' || !ID.test(q.id)) bad.push('"id" must look like "geo-001"');
  if (!text(q.q, Q_MAX)) bad.push(`"q" must be 1–${Q_MAX} characters (this one is ${String(q.q).length})`);
  if (q.fact !== undefined && !text(q.fact, FACT_MAX)) bad.push(`"fact" must be 1–${FACT_MAX} characters (this one is ${String(q.fact).length})`);
  if (q.audio !== undefined && !/^apple:\d{5,12}$/.test(q.audio)) bad.push('"audio" must look like "apple:1440833081"');
  if (q.image !== undefined && !(/^[a-z0-9-]+\.(svg|png|jpg|webp)$/.test(q.image) && fs.existsSync(path.join(PUBLIC, 'pictures', q.image)))) bad.push('"image" must be the name of a file in public/pictures/');
  const f = Object.hasOwn(formats, q.format) ? formats[q.format] : null;
  if (!f) bad.push(`unknown format "${q.format}"`);
  else bad.push(...f.validate(q, opts));
  return bad;
}

// Returns a list of problems. `full` also requires a finished pack (100 questions, 20 statements).
function checkPack(pack, { full = false } = {}) {
  const bad = [];
  if (!/^[a-z][a-z0-9-]*$/.test(pack.id || '')) bad.push('"id" must be lowercase letters, digits and dashes');
  if (!text(pack.title, 24)) bad.push('"title" must be 1–24 characters');
  if (!text(pack.blurb, 90)) bad.push('"blurb" must be 1–90 characters');
  if (!/^[a-z0-9-]+$/.test(pack.icon || '')) bad.push('"icon" must be the name of a file in public/icons/, without .svg');
  if (!pack.relic || !text(pack.relic.name, 32) || !/^[a-z0-9-]+\.svg$/.test(pack.relic.art || '')) bad.push('"relic" needs a "name" (32 characters or fewer) and "art", an .svg in public/relics/');
  const seen = new Set();
  const each = (list, name, format) => {
    if (!Array.isArray(list)) { bad.push(`"${name}" must be a list`); return; }
    for (const [i, q] of list.entries()) {
      const at = `${name}[${i}] ${q?.id || ''}`;
      const item = format ? { ...q, format } : q;
      for (const e of checkQuestion(item)) bad.push(`${at}: ${e}`);
      if (seen.has(q?.id)) bad.push(`${at}: id is used twice`);
      seen.add(q?.id);
      if (!format && ![1, 2, 3].includes(q?.level)) bad.push(`${at}: "level" must be 1, 2 or 3`);
      if (!format && q?.format === 'truefalse') bad.push(`${at}: true-or-false belongs in "statements"`);
    }
  };
  each(pack.questions, 'questions');
  each(pack.statements, 'statements', 'truefalse');
  if (full && !bad.length) {
    if (pack.questions.length !== SIZE.questions) bad.push(`has ${pack.questions.length} questions, needs ${SIZE.questions}`);
    for (const [l, [lo, hi]] of Object.entries(SIZE.levels)) {
      const n = pack.questions.filter((q) => q.level === Number(l)).length;
      if (n < lo || n > hi) bad.push(`has ${n} level ${l} questions, needs ${lo}–${hi}`);
    }
    if (pack.statements.length !== SIZE.statements) bad.push(`has ${pack.statements.length} statements, needs ${SIZE.statements}`);
    const falses = pack.statements.filter((s) => s.answer === false).length;
    if (falses !== SIZE.statements / 2) bad.push(`has ${falses} false statements, needs ${SIZE.statements / 2}`);
    if (!fs.existsSync(path.join(PUBLIC, 'relics', pack.relic.art))) bad.push(`public/relics/${pack.relic.art} is missing`);
    if (!fs.existsSync(path.join(PUBLIC, 'icons', `${pack.icon}.svg`))) bad.push(`public/icons/${pack.icon}.svg is missing`);
  }
  return bad;
}

function checkShowdown(deck, { full = false } = {}) {
  const bad = [];
  if (!Array.isArray(deck.questions)) return ['"questions" must be a list'];
  const seen = new Set();
  for (const [i, q] of deck.questions.entries()) {
    for (const e of checkQuestion({ ...q, format: 'slider' }, { showdown: true })) bad.push(`questions[${i}] ${q.id}: ${e}`);
    if (seen.has(q.id)) bad.push(`questions[${i}] ${q.id}: id is used twice`);
    seen.add(q.id);
  }
  if (full && deck.questions.length !== SIZE.showdown) bad.push(`has ${deck.questions.length} questions, needs ${SIZE.showdown}`);
  return bad;
}

// Style problems a person should look at, not hard errors
function lint(pack) {
  const out = [];
  const choice = (pack.questions || []).filter((q) => q.format === 'choice');
  const longest = choice.filter((q) => q.wrong.every((w) => w.length < q.answer.length)).length;
  if (choice.length >= 20 && longest / choice.length > 0.35) out.push(`the right answer is the longest of the four in ${Math.round((100 * longest) / choice.length)}% of choice questions (aim for about 25%)`);
  for (const q of choice) if (norm(q.answer).length > 3 && ` ${norm(q.q)} `.includes(` ${norm(q.answer)} `)) out.push(`${q.id}: the question contains its own answer`);
  const texts = new Map();
  for (const q of [...(pack.questions || []), ...(pack.statements || [])]) {
    const k = `${norm(q.q)}|${q.audio || ''}|${q.answer}`;
    if (texts.has(k)) out.push(`${q.id}: same as ${texts.get(k)}`);
    texts.set(k, q.id);
  }
  return out;
}

// Loads every pack in a folder. A broken pack is left out (and logged), so it can't take the game down.
function load({ dir = PACKS_DIR, showdown = SHOWDOWN, log = () => {} } = {}) {
  const packs = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    try {
      const pack = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const bad = checkPack(pack);
      if (packs.some((p) => p.id === pack.id)) bad.push('another pack has the same id');
      if (bad.length) { log(`pack ${f} left out: ${bad[0]}`); continue; }
      packs.push({ ...pack, statements: pack.statements.map((s) => ({ ...s, format: 'truefalse' })) });
    } catch (e) { log(`pack ${f} left out: ${e.message}`); }
  }
  let deck = [];
  try {
    const d = JSON.parse(fs.readFileSync(showdown, 'utf8'));
    deck = d.questions.map((q) => ({ ...q, format: 'slider' })).filter((q) => !checkQuestion(q, { showdown: true }).length);
  } catch (e) { log(`showdown deck: ${e.message}`); }
  return { packs, showdown: deck };
}

module.exports = { load, checkPack, checkShowdown, checkQuestion, lint, PACKS_DIR, SHOWDOWN, SIZE, Q_MAX };
