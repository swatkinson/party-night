// Draws questions for one game: unseen ones first, then missed ones, never the same one twice in a
// game while others remain. When a pack has nothing left but questions they got right, its history
// is cleared and it starts again.
const SHOWDOWN = '_showdown';
const statements = (packId) => `${packId}:statements`;
const NORMAL = [[1, 2], [3]]; // levels to try, nearest first
const HARD = [[3], [2], [1]];

class Deck {
  constructor({ packs, showdown, history, rng }) {
    Object.assign(this, { packs, showdown, history, rng });
    this.asked = new Set();
  }

  pick(list) { return list[Math.floor(this.rng() * list.length)]; }

  // The best question left in `list`, or null when all that's left are asked or already right
  best(deck, list) {
    const fresh = list.filter((q) => !this.asked.has(q.id));
    const unseen = fresh.filter((q) => !this.history.get(deck, q.id));
    if (unseen.length) return this.pick(unseen);
    const missed = fresh.filter((q) => this.history.get(deck, q.id) === 'missed');
    return missed.length ? this.pick(missed) : null;
  }

  // only: an optional filter, e.g. no songs when the TV can't play them. A filtered draw never
  // clears the history, because the pack isn't really used up.
  question(pack, hard, only) {
    const all = only ? pack.questions.filter(only) : pack.questions;
    for (let round = 0; round < 3; round++) {
      for (const levels of hard ? HARD : NORMAL) {
        const q = this.best(pack.id, all.filter((x) => levels.includes(x.level)));
        if (q) return this.take(q);
      }
      if (only) {
        const left = all.filter((q) => !this.asked.has(q.id));
        return left.length || all.length ? this.take(this.pick(left.length ? left : all)) : null;
      }
      if (round === 1) for (const q of all) this.asked.delete(q.id); // every single one was asked in this game
      this.history.clear(pack.id);
    }
    return null;
  }

  statement() {
    const from = (list) => list.length && this.pick(list);
    const all = this.packs.flatMap((p) => p.statements.map((q) => ({ p, q }))).filter((x) => !this.asked.has(x.q.id));
    const unseen = all.filter((x) => !this.history.get(statements(x.p.id), x.q.id));
    // A random pack first, so all six turn up
    const pool = unseen.length ? unseen : all;
    const pack = from([...new Set(pool.map((x) => x.p))]);
    const hit = pack ? from(pool.filter((x) => x.p === pack)) : from(this.packs.flatMap((p) => p.statements.map((q) => ({ p, q }))));
    if (!unseen.length) for (const p of this.packs) this.history.clear(statements(p.id));
    this.history.set(statements(hit.p.id), hit.q.id, 'seen');
    return { pack: hit.p, q: this.take(hit.q) };
  }

  closest() {
    let left = this.showdown.filter((q) => !this.history.get(SHOWDOWN, q.id) && !this.asked.has(q.id));
    if (!left.length) { this.history.clear(SHOWDOWN); left = this.showdown.filter((q) => !this.asked.has(q.id)); }
    const q = this.take(this.pick(left.length ? left : this.showdown));
    this.history.set(SHOWDOWN, q.id, 'seen');
    return q;
  }

  take(q) { this.asked.add(q.id); return q; }
}

module.exports = { Deck, statements, SHOWDOWN };
