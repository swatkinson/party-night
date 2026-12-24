// Game controllers for the TV page. Load it in a room with <script src="pads.js"></script>, then:
//
//   const pads = PartyPads.create({ keyboard: true });
//   pads.on('press', (pad, button) => …);            // 'A' 'B' 'X' 'Y' 'LB' 'RB' 'LT' 'RT' 'BACK' 'START'
//   pads.list()[0].stick                             // { x, y } in -1..1, deadzone removed (y down)
//   const seats = pads.seats({ connect: () => PARTY.socket({ forceNew: true }), join: (pad, n) => ({ name: 'P' + n }) });
//
// Buttons are named by position, as on an Xbox pad: A is the bottom one, whatever is printed on it.
// CLAUDE.md → "Controllers" is the guide; test/pads.test.js pins the behaviour.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PartyPads = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'BACK', 'START', 'LS', 'RS', 'UP', 'DOWN', 'LEFT', 'RIGHT'];
  const LABELS = {
    xbox: {},
    playstation: { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', BACK: 'Share', START: 'Options' },
    nintendo: { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', BACK: '−', START: '+' },
  };
  // Two players can share a keyboard. Keys are physical positions (KeyboardEvent.code).
  const KEYBOARDS = [
    {
      name: 'Keyboard (WASD)', LEFT: 'KeyA', RIGHT: 'KeyD', UP: 'KeyW', DOWN: 'KeyS',
      A: 'Space', X: 'KeyH', Y: 'KeyJ', B: 'KeyK', LB: 'KeyQ', RB: 'KeyE', START: 'Digit1', BACK: 'Digit2',
      labels: { A: 'Space', X: 'H', Y: 'J', B: 'K', LB: 'Q', RB: 'E', START: '1', BACK: '2' },
    },
    {
      name: 'Keyboard (arrows)', LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', UP: 'ArrowUp', DOWN: 'ArrowDown',
      A: 'ShiftRight', X: 'Comma', Y: 'Period', B: 'Slash', LB: 'BracketLeft', RB: 'BracketRight', START: 'Digit0', BACK: 'Digit9',
      labels: { A: 'R-Shift', X: ',', Y: '.', B: '/', LB: '[', RB: ']', START: '0', BACK: '9' },
    },
  ];
  const DEADZONE = 0.2;
  const FULL = 0.95; // worn sticks never quite reach 1
  const HELD_AT_LOAD_MS = 300;

  const brandOf = (id) => {
    if (/054c|playstation|dualshock|dualsense/i.test(id)) return 'playstation';
    if (/057e|nintendo|joy-?con|switch/i.test(id)) return 'nintendo';
    return 'xbox';
  };

  // Round deadzone, rescaled so movement starts from 0 at its edge
  function stick(x, y, dead = DEADZONE) {
    x = Number(x) || 0; y = Number(y) || 0;
    const m = Math.hypot(x, y);
    if (m <= dead) return { x: 0, y: 0 };
    const k = Math.min(1, (m - dead) / (FULL - dead)) / m;
    return { x: x * k, y: y * k };
  }

  function emitter() {
    const fns = {};
    return {
      on(event, fn) { (fns[event] ||= new Set()).add(fn); return () => fns[event].delete(fn); },
      emit(event, ...args) { for (const fn of [...(fns[event] || [])]) fn(...args); },
    };
  }

  // A button drawn as the four-button diamond with the right one lit: true on every brand of pad
  function glyph(button, label = '') {
    const at = { A: [16, 25], B: [25, 16], X: [7, 16], Y: [16, 7] };
    const safe = String(label || button).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    if (!at[button]) return `<span class="pad-key" style="display:inline-block;padding:.05em .45em;border:.12em solid currentColor;border-radius:.4em;font-weight:800;line-height:1.2">${safe}</span>`;
    const dots = Object.entries(at).map(([k, [x, y]]) => `<circle cx="${x}" cy="${y}" r="${k === button ? 6 : 4}" fill="currentColor" opacity="${k === button ? 1 : 0.3}"/>`).join('');
    return `<svg class="pad-glyph" viewBox="0 0 32 32" role="img" aria-label="${safe}" style="width:1.4em;height:1.4em;vertical-align:-.3em">${dots}</svg>`;
  }

  // options: keyboard (true to add two keyboard players), deadzone, auto (false: call poll() yourself).
  // read and now exist for tests.
  function create({ keyboard = false, deadzone = DEADZONE, auto = true, read, now } = {}) {
    const bus = emitter();
    const clock = now || (() => performance.now());
    const readPads = read || (() => (typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()] : []));
    const byKey = new Map();
    const born = clock();
    const keys = new Set();
    let running = true;

    function makePad(key, id, kb) {
      const brand = kb ? 'keyboard' : brandOf(id);
      const labels = kb ? kb.labels : LABELS[brand];
      const pad = {
        key, id, brand, keyboard: !!kb, standard: true, connected: true,
        stick: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, held: new Set(),
        down: (b) => pad.held.has(b),
        label: (b) => labels[b] || b,
        glyph: (b) => glyph(kb ? 'KEY' : b, pad.label(b)),
        // Not every pad or browser can rumble, so it never throws
        rumble(strong = 0.6, weak = 0.6, ms = 150) {
          try { pad.raw?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); } catch { /* no motor */ }
        },
      };
      return pad;
    }

    function update(pad, held, left, right, ignore) {
      // The D-pad moves too, so a game only has to read the stick
      const dx = held.has('RIGHT') - held.has('LEFT'), dy = held.has('DOWN') - held.has('UP');
      if (dx || dy) { const m = Math.hypot(dx, dy); left = { x: dx / m, y: dy / m }; }
      pad.stick = left; pad.aim = right;
      const before = pad.held;
      pad.held = held;
      for (const b of before) if (!held.has(b)) bus.emit('release', pad, b);
      for (const b of held) if (!before.has(b) && !ignore) bus.emit('press', pad, b);
    }

    function poll() {
      const seen = new Set();
      // Whoever pressed A in the menu to open this page is still holding it: that isn't a press here
      const settling = clock() - born < HELD_AT_LOAD_MS;
      for (const raw of readPads()) {
        if (!raw || raw.connected === false) continue;
        const key = 'pad' + raw.index;
        seen.add(key);
        let pad = byKey.get(key);
        if (pad && pad.id !== raw.id) { drop(pad); pad = null; }
        const fresh = !pad;
        if (fresh) { pad = makePad(key, raw.id); byKey.set(key, pad); }
        pad.raw = raw;
        pad.standard = raw.mapping === 'standard';
        const held = new Set();
        BUTTONS.forEach((name, i) => { const b = raw.buttons[i]; if (b && (b.pressed || b.value > 0.5)) held.add(name); });
        if (fresh) bus.emit('connect', pad);
        update(pad, held, stick(raw.axes[0], raw.axes[1], deadzone), stick(raw.axes[2], raw.axes[3], deadzone), settling);
      }
      if (keyboard) KEYBOARDS.forEach((kb, i) => {
        const key = 'kb' + i;
        let pad = byKey.get(key);
        const held = new Set(BUTTONS.filter((b) => kb[b] && keys.has(kb[b])));
        if (!pad) {
          if (!held.size) return; // a keyboard player appears once someone uses it
          pad = makePad(key, kb.name, kb); byKey.set(key, pad); bus.emit('connect', pad);
        }
        seen.add(key);
        update(pad, held, { x: 0, y: 0 }, { x: 0, y: 0 }, false);
      });
      for (const pad of [...byKey.values()]) if (!seen.has(pad.key)) drop(pad);
    }
    function drop(pad) {
      byKey.delete(pad.key);
      update(pad, new Set(), { x: 0, y: 0 }, { x: 0, y: 0 });
      pad.connected = false;
      bus.emit('disconnect', pad);
    }

    const used = new Set(KEYBOARDS.flatMap((kb) => BUTTONS.map((b) => kb[b]).filter(Boolean)));
    const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
    function key(e, down) {
      if (!used.has(e.code)) return;
      if (!down) return keys.delete(e.code);
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); // Space and the arrows would scroll or click
      keys.add(e.code);
      if (!e.repeat) poll(); // a tap shorter than one frame still counts
    }
    if (keyboard && typeof addEventListener === 'function') {
      addEventListener('keydown', (e) => key(e, true));
      addEventListener('keyup', (e) => key(e, false));
      addEventListener('blur', () => keys.clear());
    }
    if (auto && typeof requestAnimationFrame === 'function') {
      const loop = () => { if (!running) return; poll(); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }

    const pads = {
      on: bus.on, poll, key,
      list: () => [...byKey.values()],
      seats: (options) => createSeats(pads, options),
      stop: () => { running = false; },
    };
    return pads;
  }

  // Seats: each controller that presses A joins the room as a player with its own socket, so the server
  // can't tell it from a phone. A seat whose controller drops is kept, and the next unseated controller
  // to press A takes it back (the same model first).
  //   connect()       → a new socket: () => PARTY.socket({ forceNew: true })
  //   join(pad, n)    → the data for the join event, e.g. { name: 'Red' }; the server acks { id } or { error }
  //   event           → the join event's name ('join')
  //   canJoin()       → false while controllers may not join
  //   store           → where ids survive a TV reload (sessionStorage; null for none)
  // Events: 'join' (seat), 'state' (seat, state), 'press' (seat, button), 'lost' (seat), 'back' (seat),
  // 'leave' (seat), 'refused' (pad, message).
  function createSeats(pads, { connect, join, event = 'join', button = 'A', canJoin = () => true, max = 8, store, storeKey } = {}) {
    const bus = emitter();
    const seats = [];
    if (store === undefined) { try { store = sessionStorage; } catch { store = null; } }
    storeKey ||= 'party-pads-' + (typeof PARTY !== 'undefined' ? `${PARTY.slug}-${PARTY.room}` : 'room');
    const save = () => { try { store?.setItem(storeKey, JSON.stringify(seats.filter((s) => s.id).map((s) => ({ id: s.id, n: s.n, padId: s.padId })))); } catch { /* full or blocked */ } };
    const of = (pad) => seats.find((s) => s.pad === pad);

    function open(n, padId, id) {
      const seat = { n, padId, id: id || null, pad: null, state: null, socket: connect() };
      seat.send = (ev, data) => new Promise((res) => seat.socket.emit(ev, data || {}, res));
      seat.leave = () => remove(seat);
      seats.push(seat);
      // Also runs after a network drop, which rejoins the same player
      const hello = () => {
        const data = { ...(seat.pad || !seat.id ? join(seat.pad, n) : {}), ...(seat.id ? { id: seat.id } : {}) };
        seat.socket.emit(event, data, (r) => {
          if (!seats.includes(seat)) return;
          if (!r || r.error) { const pad = seat.pad; remove(seat); if (pad) bus.emit('refused', pad, r?.error || 'Could not join'); return; }
          const first = !seat.joined;
          seat.joined = true;
          seat.id = r.id || seat.id;
          save();
          if (first) bus.emit('join', seat);
        });
      };
      seat.socket.on('connect', hello);
      seat.socket.on('state', (s) => { seat.state = s; bus.emit('state', seat, s); });
      if (seat.socket.connected) hello();
      return seat;
    }
    function remove(seat) {
      const i = seats.indexOf(seat);
      if (i < 0) return;
      seats.splice(i, 1);
      seat.socket.close();
      save();
      bus.emit('leave', seat);
    }
    function claim(pad) {
      const empty = seats.filter((s) => !s.pad);
      const seat = empty.find((s) => s.padId === pad.id) || empty[0];
      if (seat) { seat.pad = pad; seat.padId = pad.id; save(); bus.emit('back', seat); return; }
      if (!canJoin()) return bus.emit('refused', pad, 'Wait for the next game');
      if (seats.length >= max) return bus.emit('refused', pad, 'The game is full');
      let n = 1;
      while (seats.some((s) => s.n === n)) n++;
      open(n, pad.id).pad = pad;
    }

    try { for (const s of JSON.parse(store?.getItem(storeKey) || '[]').slice(0, max)) open(s.n, s.padId, s.id); } catch { /* nothing saved */ }
    pads.on('press', (pad, b) => {
      const seat = of(pad);
      if (seat) { if (seat.joined) bus.emit('press', seat, b); } else if (b === button) claim(pad);
    });
    pads.on('disconnect', (pad) => { const seat = of(pad); if (seat) { seat.pad = null; bus.emit('lost', seat); } });
    return { on: bus.on, list: () => [...seats], of, byId: (id) => seats.find((s) => s.id === id) };
  }

  return { create, glyph, stick, brandOf, BUTTONS, KEYBOARDS };
});
