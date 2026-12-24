// The "How to play" tutorial: one list of steps, used by the TV (visuals + narration), the phones
// (a caption, and a practice dial on the guessing step) and the server (to know how many steps
// there are). The steps follow the room's settings: no twist step when twists are off, and only the
// power-ups that are switched on.
(function (root) {
  const TWISTS = [
    ['emoji', 'Emoji', 'the clue is up to three emoji.'],
    ['sketch', 'Sketch', 'the clue-giver draws it.'],
    ['sniper', 'Sniper', 'the target is half as wide, and worth double.'],
    ['rush', 'Rush', 'thirty seconds on the clock, and the first good guess gets a bonus point.'],
    ['oneword', 'One Word', 'the clue is exactly one word.'],
  ];
  const POWERS = {
    double: ['Double Down', 'doubles your points for that turn.'],
    eraser: ['Eraser', 'blanks out a slice of the dial. Anyone else who guesses there scores zero.'],
    peek: ['Peek', "lets you see everyone else's needles move, live, on your phone."],
    steal: ['Steal', 'takes half of another player\'s points from that turn.'],
  };
  const num = (n) => ['zero', 'one', 'two', 'three', 'four', 'five'][n] || String(n);
  const plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;

  function steps(settings) {
    const s = settings || {};
    const out = [
      { id: 'welcome', title: 'How to play', say: ["Welcome to Dialed In! Here's how to play.", 'Grab your phone: it is your controller.'],
        phone: 'Watch the TV and listen. Your phone is your controller.' },
      { id: 'spectrum', title: 'Every turn has a scale', say: ['Every turn, the dial shows a scale between two opposites.', 'Like Cold on the left, and Hot on the right.'],
        phone: 'Each turn has two opposite ends, like Cold ↔ Hot.' },
      { id: 'target', title: 'One player gets a secret target', say: ['One player is the clue-giver.', 'Only their phone shows the secret target hiding somewhere on the dial.', "Here, it's over towards Hot. But not all the way."],
        phone: 'When it is your turn to give the clue, your phone shows you where the target is. Nobody else sees it.' },
      { id: 'clue', title: 'They type a clue', say: ['The clue-giver types a clue that lands on that spot.', "Something warm, but not the hottest thing ever. How about: coffee.", 'The clue pops up on the TV.'],
        phone: 'The clue-giver types a clue for that spot. Here: “Coffee”.' },
      { id: 'guess', title: 'Everyone else turns the dial', say: ['Everyone else drags the needle on their phone to where they think the clue belongs, then taps Lock in.', 'Try it now on your phone!'],
        phone: 'Try it! Drag the needle to where “Coffee” goes between Cold and Hot, then tap Lock in.', practice: true },
      { id: 'reveal', title: 'Then the dial opens', say: ["Once everyone's locked in, the dial opens.", 'The closer you are to the middle of the target, the more you score.', 'Four points for the middle, then three, then two.'],
        phone: 'The closer you are to the middle of the target, the more you score: 4, 3 or 2.' },
      { id: 'giver', title: 'The clue-giver scores too', say: ["The clue-giver scores wherever the average of everyone's guesses lands. That's this dashed line.", "And if every single guesser scores, that's a Mind Meld: two bonus points for the clue-giver."],
        phone: 'The clue-giver scores where the average guess lands, plus 2 if everyone scores.' },
      { id: 'turns', title: 'Everyone takes a turn', say: ['Then the next player gives a clue. Everybody gets a turn every round.', "If a card is too tricky, the clue-giver can tap New card, as long as nobody's locked in yet."],
        phone: 'Everyone takes a turn giving the clue. Stuck? Tap “New card” before anyone locks in.' },
    ];
    const normal = s.normalRounds || 0, dbl = s.doubleRounds || 0;
    const parts = [normal && plural(normal, 'normal round'), dbl && plural(dbl, 'double points round')].filter(Boolean);
    const sayRounds = [`This game has ${parts.length ? parts.join(', and ') : 'no regular rounds'}${s.finale ? ', and then the Finale.' : '.'}`];
    if (dbl) sayRounds.push('In a double points round, every point counts twice.');
    if (s.finale) sayRounds.push('In the Finale, everyone gets their own secret target at the same time, and writes a clue for it.', 'Then the clues are played one by one, for double points.');
    out.push({ id: 'rounds', title: 'The rounds', say: sayRounds, phone: 'Scores carry over between rounds. Double rounds and the Finale count twice.' });
    if (s.twists) {
      out.push({ id: 'twists', title: 'Twists', say: ['About one turn in four, a wheel spins for a twist.', ...TWISTS.map(([, n, d]) => `${n}: ${d}`)],
        phone: 'Sometimes a wheel spins for a twist: Emoji, Sketch, Sniper, Rush or One Word.' });
    }
    const pw = Object.keys(POWERS).filter((k) => s.powerups?.[k]);
    if (pw.length) {
      out.push({ id: 'powers', title: 'Power-ups', powers: pw,
        say: [`Everyone gets one of each power-up for the whole game, and can play one per turn while guessing. Use them wisely.`, ...pw.map((k) => `${POWERS[k][0]} ${POWERS[k][1]}`)],
        phone: 'You get one of each power-up per game. Tap one while guessing to use it.' });
    }
    out.push({ id: 'ready', title: "That's it!", say: ['The most points after the last round wins.', 'Ready? Let\'s get Dialed In!'],
      phone: 'Most points at the end wins. Ready?' });
    return out;
  }

  const api = { steps, TWISTS, POWERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TUTORIAL = api;
})(this);
