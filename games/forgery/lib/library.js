// The questions one TV can be asked: the built-in ones, plus those its own players wrote. The site is
// public, so players' questions and the list of questions already asked are filed under the TV's
// random id, one file each, and never seen by another TV. Answers and drawings are never saved.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const { plain, key, you } = require('./text');

const BUILT_IN = {
  collection: require('../content/collection.json'),
  sketchbook: require('../content/sketchbook.json'),
  master: require('../content/master.json'),
};
const TV_ID = /^[a-z0-9]{20,40}$/;
const MAX_FILES = 5000; // on a full disk quota, new TVs still play, but nothing is remembered

const open = new Map(); // file → { data, users }: two rooms on one TV share what they know

function createLibrary({ dir, random = Math.random, log = () => {}, builtIn = BUILT_IN } = {}) {
  let data = { questions: [], asked: [] };
  let file = null;
  const names = new Map(); // question id → id of the player who wrote it, for this room

  function save() {
    if (!file) return;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (!fs.existsSync(file) && fs.readdirSync(path.dirname(file)).length >= MAX_FILES) return;
      fs.writeFileSync(file + '.tmp', JSON.stringify(data));
      fs.renameSync(file + '.tmp', file);
    } catch (e) { log('could not save questions', e.message); }
  }
  function load(f) {
    try {
      const d = JSON.parse(fs.readFileSync(f, 'utf8'));
      return { questions: Array.isArray(d.questions) ? d.questions : [], asked: Array.isArray(d.asked) ? d.asked : [] };
    } catch { return { questions: [], asked: [] }; }
  }

  // The first TV in a room decides whose library it uses
  function use(id) {
    if (file || !dir || typeof id !== 'string' || !TV_ID.test(id)) return false;
    file = path.join(dir, 'tvs', id + '.json');
    const early = data;
    if (!open.has(file)) open.set(file, { data: load(file), users: 0 });
    const entry = open.get(file);
    entry.users++;
    data = entry.data;
    if (early.questions.length || early.asked.length) { data.questions.push(...early.questions); data.asked.push(...early.asked); save(); }
    return true;
  }
  function close() {
    const entry = file && open.get(file);
    if (entry && --entry.users <= 0) open.delete(file);
    file = null;
  }

  function add(player, round, text) {
    if (round !== 'collection' && round !== 'sketchbook') return { error: 'Pick text or drawing' };
    const q = plain(text, 400).replace(/\{\s*name\s*\}/gi, '{name}');
    if (q.length < cfg.QUESTION_MIN) return { error: 'That question is too short' };
    if (q.length > cfg.QUESTION_MAX) return { error: `Keep it under ${cfg.QUESTION_MAX} characters` };
    if (data.questions.length >= cfg.QUESTIONS_PER_TV) return { error: 'The question box is full. The VIP can delete some.' };
    if ([...names.values()].filter((id) => id === player.id).length >= cfg.QUESTIONS_PER_PLAYER) return { error: "That's plenty from you for one night" };
    if (data.questions.some((x) => x.round === round && key(x.q) === key(q))) return { error: 'Somebody already asked that' };
    const id = 'u-' + crypto.randomBytes(6).toString('hex');
    data.questions.push({ id, round, q, by: player.name });
    names.set(id, player.id);
    save();
    return { ok: true };
  }
  function remove(id) {
    const i = data.questions.findIndex((q) => q.id === id);
    if (i < 0) return { error: "That question isn't there any more" };
    data.questions.splice(i, 1);
    save();
    return { ok: true };
  }

  // Unasked questions first; when a round has none left, it starts over. `avoid` holds this game's
  // questions. A player never gets their own question.
  function pick(round, { artist, avoid = new Set() } = {}) {
    const wrote = (q) => artist && (names.get(q.id) === artist.id || String(q.by).toLowerCase() === artist.name.toLowerCase());
    const own = data.questions.filter((q) => q.round === round && !wrote(q)).map((q) => ({
      id: q.id, round, q: q.q, you: you(q.q), fakes: [], custom: true, seconds: round === 'sketchbook' ? cfg.T.drawing / 1000 : cfg.T.customText / 1000,
    }));
    const all = [...own, ...builtIn[round]].filter((q) => !avoid.has(q.id));
    let left = all.filter((q) => !data.asked.includes(q.id));
    if (!left.length) {
      const mine = new Set([...builtIn[round], ...data.questions.filter((q) => q.round === round)].map((q) => q.id));
      data.asked = data.asked.filter((id) => !mine.has(id));
      left = all.length ? all : builtIn[round];
    }
    const weight = (q) => (q.custom ? cfg.CUSTOM_WEIGHT : 1);
    let at = random() * left.reduce((n, q) => n + weight(q), 0);
    return left.find((q) => (at -= weight(q)) < 0) || left[left.length - 1];
  }
  function asked(id) {
    if (data.asked.includes(id)) return;
    data.asked.push(id);
    save();
  }

  return { use, close, add, remove, pick, asked, list: () => data.questions.map(({ id, round, q, by }) => ({ id, round, q, by })) };
}

module.exports = { createLibrary, BUILT_IN, TV_ID };
