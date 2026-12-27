// Sticky Fingers: the ranking and the prizes at the end. totals: each player's guard and burglar numbers.
// Heist points first, then catches as a guard, then the faster heist
function rank(rows) {
  return [...rows].sort((a, b) => b.points - a.points || b.catches - a.catches || a.time - b.time);
}

const AWARDS = [
  { id: 'statues', title: 'Art Critic', min: 1, say: (n) => `Tackled ${n === 1 ? 'an innocent statue' : n + ' innocent statues'}` },
  { id: 'friendly', title: 'Own Goal', min: 1, say: (n) => `Tasered a friend${n === 1 ? '' : ` ${n} times`}` },
  { id: 'shave', title: 'Closest Shave', min: 1, value: (t) => (t.shave < 1.6 ? 10 - t.shave : 0), say: (n) => `A guard walked by ${Math.max(0.1, (10 - n) * 0.8).toFixed(1)} m away and saw nothing` },
  { id: 'catches', title: 'Long Arm of the Law', min: 2, say: (n) => `${n} catches` },
  { id: 'passed', title: 'Needs Glasses', min: 2, say: (n) => `Walked right past the burglar ${n} times` },
  { id: 'sacks', title: 'It’s in the Bag', min: 1, say: (n) => `Sacked ${n === 1 ? 'a guard' : n + ' guards'}` },
  { id: 'sacked', title: 'Bag Head', min: 1, say: (n) => `Wore the sack ${n === 1 ? 'once' : n + ' times'}` },
  { id: 'misses', title: 'Floor Inspector', min: 3, say: (n) => `Tackled nothing at all, ${n} times` },
  { id: 'freed', title: 'Good Colleague', min: 1, say: (n) => `Pulled the sack off ${n === 1 ? 'a friend' : n + ' friends'}` },
  { id: 'walked', title: 'Ten Thousand Steps', min: 150, say: (n) => `${Math.round(n * 0.8)} metres on patrol` },
];
// Each prize goes to whoever did most of it, and nobody gets two
function awards(players) {
  const got = new Set(), out = [];
  for (const a of AWARDS) {
    const score = (p) => (a.value ? a.value(p.totals) : p.totals[a.id] || 0);
    const best = players.filter((p) => !got.has(p.id) && score(p) >= a.min).sort((p, q) => score(q) - score(p))[0];
    if (!best) continue;
    got.add(best.id);
    out.push({ id: a.id, player: best.id, title: a.title, why: a.say(score(best)) });
  }
  return out;
}
const blank = () => ({ catches: 0, statues: 0, friendly: 0, sacked: 0, misses: 0, passed: 0, walked: 0, freed: 0, zapped: 0, sacks: 0, shave: 9 });
module.exports = { rank, awards, blank };
