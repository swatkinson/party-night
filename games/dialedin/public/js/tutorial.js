// The "How to play" tutorial: one list of steps, used by the TV (visuals + narration), the phones
// (a caption, and a practice dial on the guessing step) and the server (to know how many steps
// there are). The steps follow the room's settings: no twist step when twists are off, and only the
// power-ups that are switched on.
(function (root) {
  const TWISTS = [
    ['emoji', 'Emoji', 'the clue is up to three emoji.'],
    ['sketch', 'Sketch', 'the clue is a drawing.'],
    ['sniper', 'Sniper', 'the target is half as wide, and worth double.'],
    ['rush', 'Rush', 'thirty seconds on the clock, and the first good guess gets a bonus point.'],
    ['oneword', 'One Word', 'the clue is exactly one word.'],
  ];
  const POWERS = {
    double: ['Double Down', 'doubles your points for that clue.'],
    eraser: ['Eraser', 'blanks out a slice of the dial. Anyone else who guesses there scores zero.'],
    peek: ['Peek', "lets you see everyone else's needles move, live, on your phone."],
    zone: ['Hot Zone', 'shows you which third of the dial the four is in.'],
  };
  const num = (n) => ['zero', 'one', 'two', 'three', 'four', 'five'][n] || String(n);
  const plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;

  function steps(settings) {
    const s = settings || {};
    const out = [
      { id: 'welcome', title: 'How to play', say: ["Welcome to Dialed In! Here's how to play.", 'Grab your phone: it is your controller.'],
        phone: 'Watch the TV and listen. Your phone is your controller.' },
      { id: 'spectrum', title: 'Every clue has a scale', say: ['The dial shows a scale between two opposites.', 'Like Cold on the left, and Hot on the right.'],
        phone: 'Every card has two opposite ends, like Cold ↔ Hot.' },
      { id: 'target', title: 'You get a secret target', say: ['Every round, your phone shows you a scale, with a secret target hiding somewhere on it. Nobody else can see yours.', "Say yours is here: over towards Hot. But not all the way."],
        phone: 'Each round, your phone shows a scale and your own secret target. Nobody else sees it.' },
      { id: 'clue', title: 'You type a clue', say: ['You type a clue that lands right on that spot. Everyone writes theirs at the same time.', "You want something warm, but not the hottest thing ever. How about: coffee.", 'If your card is too tricky, tap New card before you send.'],
        phone: 'Type a clue for your spot. Here: “Coffee”. Stuck? Tap “New card” before you send it.' },
      { id: 'guess', title: 'Everyone else turns the dial', say: ['Then the clues come up on the TV, one at a time.', "When it's somebody else's clue, drag the needle on your phone to where you think it belongs, then tap Lock in.", 'Try it now on your phone!'],
        phone: 'Try it! Drag the needle to where “Coffee” goes between Cold and Hot, then tap Lock in.', practice: true },
      { id: 'reveal', title: 'Then the dial opens', say: ["Once everyone's locked in, the dial opens.", 'The closer you are to the middle of the target, the more you score.', 'Four points for the middle, then three, two, and one at the edges.'],
        phone: 'The closer you are to the middle of the target, the more you score: 4, 3, 2 or 1.' },
      { id: 'wrap', title: 'Targets can wrap around', say: ['Sometimes the target sits right at one end of the dial. Then the rest of it pokes out at the other end.', 'Both ends count! So if you see it on both sides, either side scores.'],
        phone: 'A target at one end of the dial carries on at the other end. Both sides score.' },
      { id: 'giver', title: 'Good clues score too', say: ["Whoever wrote the clue scores wherever the average of everyone's guesses lands. That's this dashed line.", "And if every single guesser scores, that's a Mind Meld: two bonus points for the writer."],
        phone: 'When it is your clue, you score where the average guess lands, plus 2 if everyone scores.' },
      { id: 'turns', title: 'One round', say: ['So in a round, everybody writes a clue at the same time.', "Then we play them all, one by one. When every clue's been guessed, the round is over."],
        phone: 'Everyone writes at once, then every clue gets guessed, one by one.' },
    ];
    const normal = s.normalRounds || 0, dbl = s.doubleRounds || 0;
    const parts = [normal && plural(normal, 'normal round'), dbl && plural(dbl, 'double points round')].filter(Boolean);
    const sayRounds = [`This game has ${parts.length ? parts.join(', and ') : 'no regular rounds'}${s.finale ? ', and then the Finale.' : '.'}`];
    if (dbl) sayRounds.push('In a double points round, every point counts twice.');
    out.push({ id: 'rounds', title: 'The rounds', say: sayRounds, phone: 'Scores carry over between rounds. Double rounds count twice, and the Finale three times.' });
    if (s.finale) {
      out.push({ id: 'finale', title: 'The Finale', say: ['In the Finale, everyone gets the same scale, but each of you has a different secret target.', 'You all write a clue for your own target.', "Then you place a line for every other player's clue, all on the one dial. And it's all worth triple."],
        phone: 'Same scale for everyone, a different target each. Place one line for every other player\'s clue.' });
    }
    if (s.twists) {
      out.push({ id: 'twists', title: 'Twists', say: ['About one clue in four has a twist. Its writer knows, and the wheel tells everyone else.', ...TWISTS.map(([, n, d]) => `${n}: ${d}`)],
        phone: 'Some clues come with a twist: Emoji, Sketch, Sniper, Rush or One Word.' });
    }
    const pw = Object.keys(POWERS).filter((k) => s.powerups?.[k]);
    if (pw.length) {
      out.push({ id: 'powers', title: 'Power-ups', powers: pw,
        say: [`Everyone gets one of each power-up for the whole game, and can play one per clue while guessing. Not in the Finale, though!`, ...pw.map((k) => `${POWERS[k][0]} ${POWERS[k][1]}`)],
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
