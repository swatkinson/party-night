// What each TV has already been asked. It belongs to the TV, not the room: the TV keeps a random id in
// localStorage and its history is one small JSON file in ctx.dataDir. Rooms with the same id share one
// object in memory, so they can't overwrite each other, and every change is written atomically.
const fs = require('fs');
const path = require('path');

const TV_ID = /^[a-z0-9]{16,40}$/; // checked before it's ever used in a filename
const open = new Map(); // file → { data, users }

// One TV's history. status: undefined (unseen), 'right', 'missed' or 'seen' (statements and showdowns).
class History {
  constructor(data, save, close) { this.data = data; this.save = save; this.close = close; }
  get(deck, id) { return Object.hasOwn(this.data, deck) ? this.data[deck][id] : undefined; }
  set(deck, id, status) {
    if (!Object.hasOwn(this.data, deck)) this.data[deck] = Object.create(null);
    this.data[deck][id] = status;
    this.save();
  }
  clear(...decks) { for (const d of decks) delete this.data[d]; this.save(); }
  count(deck, ids) { return ids.filter((id) => this.get(deck, id)).length; }
}

const inMemory = () => new History({}, () => {}, () => {});

function read(file) {
  const out = {};
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const [deck, items] of Object.entries(raw.decks || {})) out[deck] = Object.assign(Object.create(null), items);
  } catch { /* new TV, or a damaged file: start again */ }
  return out;
}

function forTv(dataDir, tvId, log = () => {}) {
  if (typeof tvId !== 'string' || !TV_ID.test(tvId)) return inMemory();
  const file = path.join(dataDir, 'history', `${tvId}.json`);
  if (!open.has(file)) open.set(file, { data: read(file), users: 0 });
  const shared = open.get(file);
  shared.users++;
  let closed = false;
  const save = () => {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(`${file}.tmp`, JSON.stringify({ decks: shared.data }));
      fs.renameSync(`${file}.tmp`, file);
    } catch (e) { log(`history not saved: ${e.message}`); }
  };
  return new History(shared.data, save, () => { if (!closed) { closed = true; if (--shared.users === 0) open.delete(file); } });
}

module.exports = { forTv, inMemory, TV_ID };
