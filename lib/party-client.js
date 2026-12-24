// Browser code shared by every game's pages. The hub appends it to each room's party.js (lib/rooms.js),
// after window.PARTY = { slug, room, base, joinUrl, socketPath }. It is not a Node module.
PARTY.socket = (options) => io('/' + PARTY.room, { path: PARTY.socketPath, ...options });

// The phone's way out of a finished game: HTML for a link to the page where people type a room code.
// It takes the text colour and font around it. A game can restyle .party-back in its own CSS.
PARTY.backButton = () => {
  if (!document.getElementById('party-back-css')) {
    const style = document.createElement('style');
    style.id = 'party-back-css';
    style.textContent = `.party-back { display: flex; align-items: center; justify-content: center; gap: .5em; flex: none; box-sizing: border-box;
      width: 100%; max-width: 420px; min-height: 52px; margin: 12px auto 0; padding: 12px 18px; border: 2px solid; border-radius: 16px;
      color: inherit; font: inherit; font-size: 18px; font-weight: 600; line-height: 1.2; text-decoration: none; opacity: .85; touch-action: manipulation; }
      .party-back:active { opacity: .6; }`;
    document.head.prepend(style); // first, so the game's own CSS wins
  }
  return '<a class="party-back" href="/join"><span aria-hidden="true">←</span>Join another game</a>';
};
