// Jev, a decision model any game's server may ask to judge text by meaning (see CLAUDE.md → "Jev" and
// docs/adr/0007). It answers typed questions with numbers, not prose. Server-side only: the key comes
// from OPENROUTER_API_KEY and must never reach a browser.
//
//   const jev = jevFor('hot-takes');
//   const a = await jev.ask({ prompt, answer }, { funny: { type: 'noul', instructions: '…' } });
//   const funny = a ? a.funny.noul > .5 : offlineGuess(prompt, answer);
//
// ask() never throws. It resolves to null when there's no key, a daily cap is reached, or the call
// fails or is slow, so every game needs an offline fallback.
const URL_ = 'https://openrouter.ai/api/v1/decisions';
const MODEL = 'typesafe/jev-1.16';
const DAILY_CAP = 5000; // calls per day across every game and room: cents a day
const TIMEOUT_MS = 2500;
const MAX_BODY = 12_000; // characters, so one call can't get expensive

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
const VALID = {
  noul: (a) => finite(a.noul), // 0–1: how likely the statement is true
  choice: (a, q) => Object.hasOwn(q.criteria, a.choice), // one of the keys in criteria
  score: (a) => finite(a.score), // 0 to criteria.length - 1, with fractions
};

function createJev({ key = () => process.env.OPENROUTER_API_KEY, fetch: f = (...a) => fetch(...a), cap: total = DAILY_CAP, timeout = TIMEOUT_MS, log = console.log, today = () => new Date().toDateString() } = {}) {
  let day = '', used = 0;
  const byGame = new Map(); // counted here, not in jevFor, so every room of a game shares its cap

  return function jevFor(slug, { cap = total } = {}) {
    async function ask(state, questions) {
      const k = key();
      if (!k) return null;
      if (today() !== day) { day = today(); used = 0; byGame.clear(); }
      const mine = byGame.get(slug) || 0;
      if (used >= total || mine >= cap) return null;
      try {
        for (const [id, q] of Object.entries(questions)) if (!Object.hasOwn(VALID, q.type)) throw new Error(`question "${id}" has unsupported type "${q.type}"`);
        const body = JSON.stringify({ model: MODEL, state, questions });
        if (body.length > MAX_BODY) throw new Error(`request is too long (${body.length} characters)`);
        used++;
        byGame.set(slug, mine + 1);
        const res = await f(URL_, {
          method: 'POST', signal: AbortSignal.timeout(timeout),
          headers: { Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' },
          body,
        });
        if (!res.ok) throw new Error(`status ${res.status}`);
        const answers = (await res.json()).answers || {};
        for (const [id, q] of Object.entries(questions)) if (!answers[id] || !VALID[q.type](answers[id], q)) throw new Error(`no usable answer to "${id}"`);
        return answers;
      } catch (e) {
        log(`[${slug}] Jev unavailable, using the fallback:`, e.message);
        return null;
      }
    }
    return { ask };
  };
}

module.exports = { jevFor: createJev(), createJev, MODEL };
