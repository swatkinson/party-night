// Dialed In: phone controller
(function () {
  const socket = PARTY.socket(); // this room's channel (party.js is served by the hub)
  const K_ID = 'dialedin:pid', K_NAME = 'dialedin:name', K_ROOM = 'dialedin:room';
  let st = null, offset = 0, pid = store.get(K_ROOM) === PARTY.room ? store.get(K_ID) : null, key = null, view = null, lastPhase = null;
  let ui = { writing: false };
  const now = () => Date.now() + offset;
  const main = $('main');
  const vib = (p) => { try { navigator.vibrate?.(p); } catch {} };
  const emit = (ev, d) => new Promise((res) => socket.emit(ev, d || {}, (r) => res(r || {})));
  const P = (id) => st?.players.find((p) => p.id === id);
  const nm = (id) => P(id)?.name || '?';
  const me = () => (st && pid ? P(pid) : null);
  const isVip = () => st && pid && st.vipId === pid;

  drawBackground($('bg'), 0.55);
  $('markSmall').innerHTML = markHtml();

  function toast(msg, ms = 2000) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.add('hidden'), ms);
  }

  // ---------- connection / join ----------
  // Only the room you were just in lets you straight back in (a reload or a lost connection). Any other
  // room starts at the name screen, filled in with your last name.
  let joined = false, joinErr = '';
  socket.on('connect', async () => {
    $('conn').classList.add('hidden');
    const name = store.get(K_NAME);
    if (pid || (joined && name)) {
      const r = await emit('join', { playerId: pid, name });
      if (r.playerId) { pid = r.playerId; store.set(K_ID, pid); store.set(K_ROOM, PARTY.room); joined = true; }
      else { joined = false; pid = null; store.set(K_ID, null); joinErr = r.error === 'Enter a name' ? '' : r.error || ''; render(); }
    } else render();
  });
  socket.on('disconnect', () => { if (joined) $('conn').classList.remove('hidden'); });
  socket.on('state', (s) => {
    st = s; offset = s.now - Date.now();
    if (!P(pid)) { joined = false; }
    try { render(); } catch (e) { console.error(e); }
    lastPhase = s.phase;
  });

  // ---------- generic screen mounting ----------
  function render() {
    const m = me();
    $('top').classList.toggle('hidden', !joined || !m);
    if (m) $('me').innerHTML = `<span class="dot" style="--c:${m.color}"></span><span class="nm">${esc(m.name)}</span><span class="pts">· ${isVip() && st.phase === 'lobby' ? '♛ VIP' : m.score + ' pts'}</span>`;
    const v = pick();
    const k = v.key + (v.dynamic ? '' : '|' + v.html());
    if (k !== key) {
      if (view?.unmount) view.unmount();
      if (v.key.split('|')[0] !== (key || '').split('|')[0]) closeSheet();
      key = k; view = v;
      main.innerHTML = `<div class="scr ${v.cls || ''}">${v.html()}</div>`;
      v.mount?.();
    }
    view.update?.();
  }

  function pick() {
    if (!joined || !st || !me()) return joinView();
    const ph = st.phase, t = st.turn;
    if (ph === 'lobby') return ui.writing ? writeView() : st.tutorial ? tutorialView() : isVip() ? vipLobbyView() : lobbyView();
    if (ph === 'intro') return introView();
    if (ph === 'twist') return twistView();
    if (ph === 'write') {
      const m = st.write.mine;
      return !m ? waitView('Hang tight', 'You\'re in! You can guess as soon as the clues are written') : m.done ? clueDoneView() : clueWriteView();
    }
    if (ph === 'clue') return t.psychicId === pid ? authorView() : guessView();
    if (ph === 'lines') return linesView();
    if (ph === 'reveal') return revealView();
    if (ph === 'final') return finalView();
    return waitView('One sec…', '');
  }

  // ---------- sheets ----------
  function openSheet(html, bind) {
    const s = $('sheet'); s.innerHTML = `<div class="in">${html}</div>`; s.classList.remove('hidden');
    bind?.(s);
    s.querySelectorAll('[data-close]').forEach((b) => b.onclick = closeSheet);
  }
  function closeSheet() { $('sheet').classList.add('hidden'); $('sheet').innerHTML = ''; }
  const BACK = '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';

  // ---------- join ----------
  function joinView() {
    return {
      key: 'join', dynamic: true, cls: 'join',
      html: () => `<div class="bigmark">${markHtml()}</div>
        <div class="hello">Pick a name everyone will recognise</div>
        <input type="text" id="nameIn" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Your name" value="${esc(store.get(K_NAME) || '')}">
        <div class="err" id="joinErr">${esc(joinErr)}</div>
        <button class="btn block" id="joinBtn">Join the game</button>`,
      mount: () => {
        const go = async () => {
          const name = $('nameIn').value.trim();
          if (!name) { $('joinErr').textContent = 'Enter a name'; return; }
          $('joinBtn').disabled = true;
          const r = await emit('join', { name });
          $('joinBtn').disabled = false;
          if (r.error) { $('joinErr').textContent = r.error; return; }
          pid = r.playerId; joined = true; joinErr = '';
          store.set(K_ID, pid); store.set(K_ROOM, PARTY.room); store.set(K_NAME, name);
          vib(30);
        };
        $('joinBtn').onclick = go;
        $('nameIn').onkeydown = (e) => { if (e.key === 'Enter') go(); };
        $('nameIn').onfocus = (e) => e.target.select(); // type straight over last time's name
      },
    };
  }

  // ---------- lobby ----------
  function vipLobbyView() {
    const s = st.settings;
    const others = st.players.filter((p) => p.id !== pid && p.connected).map((p) => p.name);
    const n = st.players.filter((p) => p.connected).length;
    const chip = (on, label, attr) => `<button class="tchip${on ? ' on' : ''}" ${attr}><span class="ck">${on ? '✓' : ''}</span>${label}</button>`;
    const step = (k, v) => `<div class="stepper"><button data-step="${k}" data-d="-1" ${v <= 0 ? 'disabled' : ''}>−</button><b>${v}</b><button data-step="${k}" data-d="1" ${v >= 5 ? 'disabled' : ''}>+</button></div>`;
    const reason = n < 2 ? 'Waiting for at least one more player' : !st.canStart ? 'Pick at least one pack and one round' : '';
    return {
      key: 'vip',
      html: () => `<h1>Set up the game</h1>
        <div class="sub">${others.length ? esc(listify(others)) + (others.length === 1 ? ' is' : ' are') + ' in the lounge' : 'Nobody else here yet — share the QR code!'}</div>
        <div class="panel"><div class="label">Card packs</div><div class="chips">
          ${chip(s.packs.default, 'Default', 'data-pack="default"')}${chip(s.packs.christmas, 'Christmas', 'data-pack="christmas"')}${chip(s.packs.player, `Player cards <i>(${st.playerCardCount})</i>`, 'data-pack="player"')}
        </div>${st.playerCardCount ? `<button class="linkbtn" id="manage">Manage player cards</button>` : ''}</div>
        <div class="panel"><div class="label">Rounds</div>
          <div class="line">Normal${step('normalRounds', s.normalRounds)}</div>
          <div class="line">Double points${step('doubleRounds', s.doubleRounds)}</div>
          <div class="line"><span>Finale<small>Same card, a line for every clue, 3×</small></span><button class="toggle${s.finale ? ' on' : ''}" data-tog="finale" aria-label="Finale"></button></div>
        </div>
        <div class="panel"><div class="line"><span>Twists<small>About 1 clue in 4</small></span><button class="toggle${s.twists ? ' on' : ''}" data-tog="twists" aria-label="Twists"></button></div></div>
        <div class="panel"><div class="label">Power-ups · one each</div><div class="chips">
          ${Object.keys(POWER_INFO).map((k) => chip(s.powerups[k], POWER_INFO[k].name, `data-pw="${k}"`)).join('')}
        </div></div>
        <div class="foot sticky">
          <button class="btn teal block" id="howto">▶ How to play (on the TV)</button>
          <button class="btn ghost block" id="write">✎ Write a card${st.myCardCount ? ` (${st.myCardCount} written)` : ''}</button>
          <button class="btn block" id="start" ${st.canStart ? '' : 'disabled'}>Start game (${n} player${n === 1 ? '' : 's'})</button>
          ${reason ? `<div class="hint">${reason}</div>` : ''}
          <div class="row namerow"><button class="linkbtn" id="rename">Change name</button><button class="linkbtn" id="leave" style="color:var(--muted)">Leave game</button></div>
        </div>`,
      mount: () => {
        main.querySelectorAll('[data-pack]').forEach((b) => b.onclick = () => emit('settings', { packs: { [b.dataset.pack]: !s.packs[b.dataset.pack] } }));
        main.querySelectorAll('[data-pw]').forEach((b) => b.onclick = () => emit('settings', { powerups: { [b.dataset.pw]: !s.powerups[b.dataset.pw] } }));
        main.querySelectorAll('[data-tog]').forEach((b) => b.onclick = () => emit('settings', { [b.dataset.tog]: !s[b.dataset.tog] }));
        main.querySelectorAll('[data-step]').forEach((b) => b.onclick = () => emit('settings', { [b.dataset.step]: s[b.dataset.step] + +b.dataset.d }));
        $('write').onclick = () => { ui.writing = true; render(); };
        $('howto').onclick = () => { emit('tutorial', { action: 'start' }); vib(30); };
        $('start').onclick = () => { emit('start'); vib(40); };
        $('leave').onclick = leave; $('rename').onclick = rename;
        if ($('manage')) $('manage').onclick = manageCards;
      },
    };
  }

  function manageCards() {
    const draw = () => openSheet(`<button class="back" data-close>${BACK}</button><h1 style="margin-top:18px">Player cards</h1><div class="sub">Written by your group. Tap × to remove one.</div>
      <div class="pcards">${(st.playerCards || []).map((c) => `<div class="pc"><div>${esc(c.left)} ↔ ${esc(c.right)}<small>by ${esc(c.author)}</small></div><button data-del="${c.id}" aria-label="Delete">×</button></div>`).join('') || '<div class="sub">None yet.</div>'}</div>
      <div class="cancel"><button data-close>Done</button></div>`, (s) => {
      s.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { await emit('deleteCard', { id: b.dataset.del }); setTimeout(draw, 120); });
    });
    draw();
  }

  function lobbyView() {
    const vip = P(st.vipId);
    return {
      key: 'lobby', cls: 'inlobby',
      html: () => `<div class="big">You're in!</div>
        <div class="sub center" style="margin-top:10px">Waiting for <b>${esc(vip?.name || 'the VIP')}</b> to start the game<span class="dots3"><i></i><i></i><i></i></span></div>
        <div class="plist">${st.players.filter((p) => p.connected).map((p) => `<span><span class="dot" style="--c:${p.color}"></span>${esc(p.name)}${p.id === st.vipId ? ' ♛' : ''}</span>`).join('')}</div>
        <div class="panel" style="margin-top:26px"><div class="label">While you wait</div>
          <div class="sub" style="margin-bottom:12px">Write your own cards — ${st.settings.packs.player ? 'they show up more often than the built-in ones!' : 'the VIP can switch on the Player pack to use them.'}</div>
          <button class="btn teal block" id="write">✎ Write a card</button>
          ${st.myCardCount ? `<div class="hint" style="margin-top:10px">You've written ${st.myCardCount} card${st.myCardCount > 1 ? 's' : ''}</div>` : ''}
        </div>
        <div class="foot"><div class="row namerow"><button class="linkbtn" id="rename">Change name</button><button class="linkbtn" id="leave" style="color:var(--muted)">Leave game</button></div></div>`,
      mount: () => { $('write').onclick = () => { ui.writing = true; render(); }; $('leave').onclick = leave; $('rename').onclick = rename; },
    };
  }

  // ---------- how to play ----------
  function tutorialView() {
    const steps = TUTORIAL.steps(st.settings), i = Math.min(st.tutorial.step, steps.length - 1), step = steps[i];
    const vip = isVip(), last = i === steps.length - 1;
    const TARGET = 72; // matches the TV's example: "Coffee" between Cold and Hot
    let d, aim = 50, locked = false;
    return {
      key: `tut-${i}-${vip}-${steps.length}`, dynamic: true, cls: 'tut',
      html: () => `<span class="tag">How to play · ${i + 1} of ${steps.length}</span><h1>${esc(step.title)}</h1>
        <div class="sub">${esc(step.phone)}</div>
        ${step.practice ? `<div class="clueline" style="margin-top:14px"><span class="q">“</span>Coffee<span class="q">”</span></div>
          <div class="dialbox"><svg id="tDial"></svg></div><div class="ends"><span>← Cold</span><span>Hot →</span></div>
          <div class="hint" id="tHint">Drag the needle, then lock in</div><button class="btn block" id="tLock">Lock in</button>` : `${TV_SVG}<div class="hint">Eyes on the TV</div>`}
        <div class="foot">${vip
          ? `<div class="row"><button class="btn ghost" id="tPrev" style="flex:1" ${i ? '' : 'disabled'}>◂ Back</button><button class="btn" id="tNext" style="flex:2">${last ? 'Done ✓' : 'Next ▸'}</button></div>
             <button class="linkbtn center" id="tStop">Skip the tutorial</button>`
          : '<div class="hint">The VIP can skip ahead or stop the tutorial</div>'}</div>`,
      mount: () => {
        if (vip) {
          $('tPrev').onclick = () => emit('tutorial', { action: 'prev' });
          $('tNext').onclick = () => emit('tutorial', { action: 'next' });
          $('tStop').onclick = () => emit('tutorial', { action: 'stop' });
        }
        if (!step.practice) return;
        d = new Dial($('tDial'), 'phone');
        d.setMine(aim, me().color);
        d.enableDrag((v) => { if (!locked) { aim = v; d.moveMine(v); } });
        $('tLock').onclick = () => {
          if (locked) { locked = false; d.locked = false; d.setTarget(null); $('tLock').textContent = 'Lock in'; $('tHint').textContent = 'Drag the needle, then lock in'; return; }
          locked = true; d.locked = true; vib(35);
          d.setTarget(TARGET, 3.6);
          const dist = Math.abs(aim - TARGET), pts = dialPoints(dist);
          $('tHint').innerHTML = pts ? `<span class="lockedmsg">Nice! That would score <b>${pts}</b> ✓</span>` : 'So close… that would score 0. Have another go!';
          $('tLock').textContent = 'Try again';
        };
      },
    };
  }

  function rename() {
    openSheet(`<button class="back" data-close>${BACK}</button><h1 style="margin-top:18px">Change your name</h1>
      <input type="text" id="renIn" style="margin-top:12px" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(me().name)}">
      <div class="err" id="renErr"></div><div class="foot"><button class="btn block" id="renGo">Save</button></div>`, () => {
      const go = async () => {
        const name = $('renIn').value.trim(), r = await emit('rename', { name });
        if (r.error) { if ($('renErr')) $('renErr').textContent = r.error; return; }
        store.set(K_NAME, name); closeSheet(); vib(30);
      };
      $('renGo').onclick = go;
      $('renIn').onkeydown = (e) => { if (e.key === 'Enter') go(); };
      $('renIn').focus(); $('renIn').select();
    });
  }

  async function leave() {
    if (!confirm('Leave the game?')) return;
    await emit('leave');
    pid = null; joined = false; store.set(K_ID, null); render();
  }

  // ---------- write a card ----------
  function writeView() {
    let d;
    return {
      key: 'write', dynamic: true, cls: 'wc',
      html: () => `<div class="row" style="align-items:center;gap:14px"><button class="back" id="wcBack">${BACK}</button><h1 style="margin:0">Write a card</h1></div>
        <div class="sub" style="margin-top:8px">Two opposite ends of a scale.</div>
        <label for="wl">Left end</label><input type="text" id="wl" maxlength="26" placeholder="Worst pizza topping" autocomplete="off">
        <div class="vs">vs</div>
        <label for="wr">Right end</label><input type="text" id="wr" maxlength="26" placeholder="Best pizza topping" autocomplete="off">
        <div class="tip">Tip: type <code>___</code> to drop in a random player's name, like “Worst gift for ___”.</div>
        <div class="panel prev"><svg id="wcDial"></svg><div class="ends"><span id="pl">← Left</span><span id="pr">Right →</span></div></div>
        <div class="err" id="wcErr"></div>
        <div class="foot"><button class="btn block" id="wcAdd">Add card</button></div>`,
      mount: () => {
        d = new Dial($('wcDial'), 'phone');
        d.setTarget(62, 3.6);
        const upd = () => { $('pl').textContent = '← ' + ($('wl').value.trim() || 'Left'); $('pr').textContent = ($('wr').value.trim() || 'Right') + ' →'; };
        $('wl').oninput = upd; $('wr').oninput = upd;
        $('wcBack').onclick = () => { ui.writing = false; render(); };
        $('wcAdd').onclick = async () => {
          const r = await emit('writeCard', { left: $('wl').value, right: $('wr').value });
          if (r.error) { $('wcErr').textContent = r.error; return; }
          $('wcErr').textContent = ''; $('wl').value = ''; $('wr').value = ''; upd();
          toast('Card added! Write another?'); vib(30); $('wl').focus();
        };
      },
    };
  }

  // ---------- waits ----------
  const TV_SVG = '<svg class="tv" viewBox="0 0 140 110"><rect x="8" y="14" width="124" height="80" rx="16" fill="#1E8584"/><rect x="20" y="26" width="100" height="56" rx="8" fill="#FFF8EA"/><path d="M40 72a30 30 0 0 1 60 0" fill="none" stroke="#EE6A3A" stroke-width="6" stroke-linecap="round"/><path d="M70 72L84 50" stroke="#2A2B33" stroke-width="5" stroke-linecap="round"/><path d="M50 4l14 10M90 4L76 14" stroke="#1E8584" stroke-width="5" stroke-linecap="round"/><path d="M40 94l-6 12M100 94l6 12" stroke="#C98E1F" stroke-width="5" stroke-linecap="round"/></svg>';
  function waitView(title, sub, extra = '') {
    return { key: 'wait', cls: 'wait', html: () => `${TV_SVG}<h1>${title}</h1><div class="sub">${sub}</div>${extra}` };
  }
  function introView() {
    const r = st.round;
    const t = r.kind === 'finale' ? 'The Finale' : r.label;
    const s = r.kind === 'finale' ? 'One card, a different target each · 3× points' : r.kind === 'double' ? 'Double points!' : 'Get ready…';
    return { key: 'intro', cls: 'wait', html: () => `${TV_SVG}<div class="script">${esc(t)}</div><h1>${s}</h1><div class="sub">Eyes on the TV</div>` };
  }
  let twistTimer;
  function twistView() {
    const t = st.turn, landed = now() > (st.twistEndsAt || 0) - 1800;
    clearTimeout(twistTimer);
    if (!landed) twistTimer = setTimeout(render, (st.twistEndsAt || 0) - 1800 - now() + 50);
    const info = TWIST_INFO[t.twist];
    const mine = t.psychicId === pid;
    return {
      key: 'twist', cls: 'wait',
      html: () => `${TV_SVG}<div class="script">Twist!</div><h1>${landed ? esc(info.name) : 'The wheel is spinning…'}</h1>
        <div class="sub">${landed ? (mine ? 'It\'s your clue! ' + esc(info.mine) : esc(info.line(nm(t.psychicId)))) : 'Look at the TV'}</div>`,
    };
  }

  // ---------- writing a clue (everyone at once) ----------
  const EMOJI = '😀 😂 🥹 😍 😎 🤔 😴 🤢 😱 😡 🥶 🥵 🤡 👻 💀 👽 🤖 💩 🔥 💧 ❄️ ⚡ 🌈 ☀️ 🌙 ⭐ 🍕 🍔 🌮 🍣 🍩 🍺 🍷 ☕ 🎂 🍎 🌶️ 🥦 🐶 🐱 🐷 🐸 🦄 🐍 🦈 🐝 🌹 🌵 🎄 🎁 🎅 ⛄ 🦌 🔔 🏠 🚗 ✈️ 🚀 ⚽ 🏆 🎮 🎸 🎉 💰 💎 💔 ❤️ 👍 👎 👶 👴 💪 🧠 👀 💤 📈 📉 ⏰ 💯 ❓ ❗ 🚫 ✅ 🆗 🔝 ⬆️ ⬇️ ➡️ ⬅️'.split(' ');
  const zoneWord = (m) => m.twist === 'sniper' ? '8' : '4';
  const secs = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  let clockT = null;
  function clockLoop() { // the shared countdown while writing clues or placing lines
    clearTimeout(clockT);
    const el = $('fclock'), ends = (st.write || st.lines)?.endsAt;
    if (!el || !ends) return;
    const s = Math.ceil(Math.max(0, ends - now()) / 1000);
    el.textContent = '⏱ ' + secs(s);
    el.classList.toggle('hurry', s <= 10);
    clockT = setTimeout(clockLoop, 250);
  }

  function clueWriteView() {
    const m = st.write.mine, tw = m.twist, fin = st.write.finale, typed = tw !== 'emoji' && tw !== 'sketch';
    const head = {
      oneword: `Type <span class="t">one word</span> that lands in the ${zoneWord(m)}`,
      emoji: `Pick up to 3 <span class="t">emoji</span> that land in the ${zoneWord(m)}`,
      sketch: `<span class="t">Draw</span> a clue for the ${zoneWord(m)} — no letters!`,
      sniper: `Type a clue for the tiny <span class="t">8</span>`,
    }[tw] || `Type a clue that lands in the <span class="t">4</span>`;
    let drawSlots = () => {}, d, pad, emo = [], stroke = null, buf = [], flushT = null, draftT = null, last = null;
    const flush = () => {
      clearTimeout(flushT); flushT = null;
      if (!buf.length) return;
      const msg = { newStroke: stroke === 'new', pts: buf.splice(0) };
      if (stroke === 'new') stroke = 'cont';
      socket.emit('sketch', msg);
    };
    return {
      key: `cw-${st.round.idx}-${tw || ''}`, dynamic: true,
      html: () => `<div class="row spread"><span class="tag${fin || tw ? ' tang' : ''}">${fin ? 'The Finale' : tw ? `${TWIST_INFO[tw].icon} Twist: ${TWIST_INFO[tw].name}` : esc(st.round.label)}</span><span class="clock" id="fclock"></span></div>
        <h1>${head}</h1>${fin ? '<div class="sub">Everyone has this same card, but a different target</div>' : tw === 'rush' ? `<div class="sub">${esc(TWIST_INFO.rush.mine)}</div>` : ''}
        <div class="secret"><div class="label">🤫 Secret · only you can see this</div><div class="dialbox"${tw === 'sketch' ? ' style="width:52%;margin:0 auto"' : ''}><svg id="pDial"></svg></div>
        <div class="ends" id="pEnds"></div><div class="split" id="pSplit">↔ It wraps around: both ends count!</div></div>
        ${tw === 'emoji' ? `<div class="emo slots" id="slots" style="justify-content:center;margin-top:12px"></div><div class="emogrid" id="emogrid">${EMOJI.map((e) => `<button>${e}</button>`).join('')}</div>` : ''}
        ${tw === 'sketch' ? '<div class="sk-pad"><canvas id="pad"></canvas></div><div class="sk-tools"><button class="btn ghost small" id="undo">↶ Undo</button><button class="btn ghost small" id="clear">Clear</button></div>' : ''}
        ${typed ? `<input type="text" id="clueIn" style="margin-top:14px" maxlength="${tw === 'oneword' ? 24 : 60}" placeholder="${tw === 'oneword' ? 'One word' : 'Your clue'}" autocomplete="off" enterkeyhint="send">` : ''}
        <div class="err" id="clueErr"></div>
        <div class="foot sticky"><button class="btn block" id="clueSend">Send clue</button>${fin ? '' : '<button class="linkbtn center" id="newCard">⟳ New card</button>'}</div>`,
      mount: () => {
        vib([60, 40, 60]);
        d = new Dial($('pDial'), 'phone');
        if ($('newCard')) $('newCard').onclick = () => emit('newCard');
        const send = async () => {
          flush(); clearTimeout(draftT);
          const r = await emit('clueSubmit', { text: $('clueIn')?.value });
          if (r.error) { if ($('clueErr')) $('clueErr').textContent = r.error; } else vib(40);
        };
        $('clueSend').onclick = send;
        if (typed) {
          $('clueIn').value = m.draft || m.clue.text || '';
          $('clueIn').oninput = () => { $('clueErr').textContent = ''; clearTimeout(draftT); draftT = setTimeout(() => { if ($('clueIn')) socket.emit('clueDraft', { text: $('clueIn').value }); }, 250); };
          $('clueIn').onkeydown = (e) => { if (e.key === 'Enter') send(); };
        }
        if (tw === 'emoji') {
          emo = [...m.clue.emoji];
          drawSlots = () => { $('slots').innerHTML = [0, 1, 2].map((i) => emo[i] ? `<span data-i="${i}">${emo[i]}</span>` : '<span class="e"></span>').join(''); };
          drawSlots();
          $('emogrid').onclick = (e) => { const b = e.target.closest('button'); if (!b || emo.length >= 3) return; emo.push(b.textContent); drawSlots(); emit('clueEmoji', { list: emo }); vib(15); };
          $('slots').onclick = (e) => { const s = e.target.closest('[data-i]'); if (!s) return; emo.splice(+s.dataset.i, 1); drawSlots(); emit('clueEmoji', { list: emo }); };
        }
        if (tw === 'sketch') {
          const c = $('pad');
          pad = new SketchView(c);
          requestAnimationFrame(() => { pad.fit(); pad.set(m.clue.sketch); });
          const ptOf = (e) => { const r = c.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)]; };
          c.onpointerdown = (e) => {
            flush(); c.setPointerCapture(e.pointerId); stroke = 'new';
            const p = ptOf(e); buf.push(p); pad.apply({ newStroke: true, pts: [p] });
            flushT = flushT || setTimeout(flush, 50);
          };
          c.onpointermove = (e) => {
            if (!stroke) return;
            const p = ptOf(e); buf.push(p); pad.apply({ pts: [p] });
            flushT = flushT || setTimeout(flush, 50);
          };
          c.onpointerup = c.onpointercancel = () => { flush(); stroke = null; };
          $('undo').onclick = () => { flush(); socket.emit('sketch', { undo: true }); pad.apply({ undo: true }); };
          $('clear').onclick = () => { flush(); socket.emit('sketch', { clear: true }); pad.apply({ clear: true }); };
        }
      },
      update: () => {
        const m2 = st.write.mine, sig = `${m2.card.left}|${m2.card.right}|${m2.target}`;
        if (sig !== last) {
          d.setTarget(m2.target, m2.band, { sniper: tw === 'sniper' });
          $('pSplit').classList.toggle('hidden', !splitTarget(m2.target, m2.band));
          $('pEnds').innerHTML = `<span>← ${esc(m2.card.left)}</span><span>${esc(m2.card.right)} →</span>`;
          if (last) { // a new card: start the clue over
            clearTimeout(draftT);
            pad?.set([]); emo = []; drawSlots();
            if ($('clueIn')) $('clueIn').value = '';
            $('clueErr').textContent = '';
          }
          last = sig;
        }
        clockLoop();
      },
      unmount: () => { flush(); clearTimeout(draftT); },
    };
  }

  // The clue itself, however it was made
  function clueHtml(t) {
    if (t.twist === 'emoji') return `<div class="emo center">${t.clue.emoji.map((e) => `<span>${esc(e)}</span>`).join('')}</div>`;
    if (t.twist === 'sketch') return '<div class="sk-mirror"><canvas id="mirror"></canvas></div>';
    return `<div class="clueline"><span class="q">“</span>${esc(t.clue.text)}<span class="q">”</span></div>`;
  }
  function mountSketch(t, play) {
    const c = $('mirror');
    if (!c) return;
    const v = new SketchView(c);
    requestAnimationFrame(() => { v.fit(); if (play) v.play(t.clue.sketch); else v.set(t.clue.sketch); });
  }

  function clueDoneView() {
    const m = st.write.mine;
    const waiting = st.players.filter((p) => p.writing && p.connected && !p.written).map((p) => p.name);
    return {
      key: 'cwdone', cls: 'wait',
      html: () => `${TV_SVG}<div class="script">Clue sent!</div>${clueHtml(m)}<div class="sub">${waiting.length ? 'Still writing: ' + esc(listify(waiting)) : 'Everyone\'s done!'}</div><div class="clock" id="fclock" style="margin-top:10px"></div><button class="linkbtn" id="cwEdit">Change my clue</button>`,
      mount: () => { $('cwEdit').onclick = () => emit('clueEdit'); mountSketch(m); clockLoop(); },
    };
  }

  let rushRaf = null;
  function rushBar(t) {
    if (!t.rushEndsAt || !$('tb')) return;
    if (rushRaf) return;
    const total = Math.max(t.rushEndsAt - now(), 1);
    const full = Math.max(total, 30000 * 0.98);
    (function loop() {
      if (!$('tb') || st.phase !== 'clue') { rushRaf = null; return; }
      const left = Math.max(0, st.turn.rushEndsAt - now());
      $('tb').style.width = (100 * left / full) + '%';
      $('tl').textContent = Math.ceil(left / 1000) + 's left';
      rushRaf = requestAnimationFrame(loop);
    })();
  }
  function stopRush() { cancelAnimationFrame(rushRaf); rushRaf = null; }

  function authorView() { // everyone is guessing my clue
    const t = st.turn;
    let d;
    return {
      key: 'mine-' + t.no, dynamic: true,
      html: () => `<span class="tag tang">Your clue is up!</span>${clueHtml(t)}<div class="sub">Everyone's guessing your target. No hints!</div>
        <div class="dialbox"><svg id="fpDial"></svg></div><div class="ends"><span>← ${esc(t.card.left)}</span><span>${esc(t.card.right)} →</span></div>
        ${t.rushEndsAt ? '<div class="timerbar"><i id="tb"></i></div><div class="timerlbl" id="tl"></div>' : ''}
        <div class="foot"><div class="pips" id="pips"></div></div>`,
      mount: () => { d = new Dial($('fpDial'), 'phone'); d.setTarget(t.target, t.band, { sniper: t.twist === 'sniper' }); mountSketch(t); vib([60, 40, 60]); },
      update: () => {
        const t2 = st.turn;
        $('pips').innerHTML = Array.from({ length: t2.guesserCount }, (_, i) => `<i class="${i < t2.lockedCount ? 'on' : ''}"></i>`).join('') + `<span>${t2.lockedCount} of ${t2.guesserCount} locked in</span>`;
        rushBar(t2);
      },
      unmount: stopRush,
    };
  }

  // ---------- guesser ----------
  let aimsHandler = null;
  socket.on('aims', (a) => aimsHandler?.(a));

  function guessView() {
    const t = st.turn;
    const color = P(pid).color;
    let d, aim = t.myGuess ?? t.myAim ?? 50, mode = null, eraserVal = 50, sentAt = 0, trail = null;
    const sendAim = () => {
      clearTimeout(trail);
      const go = () => { sentAt = Date.now(); socket.emit('aim', { value: aim }); };
      if (Date.now() - sentAt > 80) go(); else trail = setTimeout(go, 80);
    };
    const enabled = Object.keys(POWER_INFO).filter((k) => st.settings.powerups[k]);
    return {
      key: 'guess-' + t.no, dynamic: true,
      html: () => `<div class="kicker">${esc(nm(t.psychicId))}'s clue${t.twist ? ` · ${TWIST_INFO[t.twist].icon} ${TWIST_INFO[t.twist].name}` : ''}</div>
        ${clueHtml(t)}${t.twist === 'sniper' ? '<div class="sub">Tiny target, double points</div>' : t.twist === 'rush' ? '<div class="sub">First correct lock-in gets +1</div>' : ''}
        <div class="dialbox"><svg id="gDial"></svg></div>
        <div class="ends"><span>← ${esc(t.card.left)}</span><span>${esc(t.card.right)} →</span></div>
        ${t.rushEndsAt ? '<div class="timerbar"><i id="tb"></i></div><div class="timerlbl" id="tl"></div>' : ''}
        <div class="foot">
          <div class="hint" id="gHint">Drag the needle, then lock in</div>
          ${enabled.length ? `<div class="powers" id="powers">${enabled.map((k) => `<button class="pw" data-pw="${k}"><span class="ic">${POWER_ICON[k]}</span>${POWER_INFO[k].short}</button>`).join('')}</div>` : ''}
          <div id="gBtns"></div>
        </div>`,
      mount: () => {
        mountSketch(t, true);
        d = new Dial($('gDial'), 'phone');
        d.setMine(aim, color);
        d.enableDrag((v) => {
          if (mode === 'eraser') { eraserVal = Math.max(3.5, Math.min(96.5, v)); d.setEraserPreview(eraserVal, t.eraserWidth); return; }
          aim = v; d.moveMine(v); sendAim();
        });
        if (t.myAim == null && t.myGuess == null) sendAim();
        aimsHandler = (a) => {
          if (st.turn?.myPower?.type !== 'peek') return;
          d.setGhosts(Object.entries(a).filter(([id]) => id !== pid).map(([id, x]) => ({ value: x.v, locked: x.locked, color: P(id)?.color || '#999' })));
        };
        $('powers')?.addEventListener('click', (e) => {
          const b = e.target.closest('[data-pw]');
          if (!b || b.disabled) return;
          usePower(b.dataset.pw);
        });
      },
      update: () => {
        const t2 = st.turn, locked = t2.myGuess != null;
        if (locked && Math.abs(t2.myGuess - aim) > 0.05 && mode !== 'eraser') { aim = t2.myGuess; d.moveMine(aim); }
        d.locked = locked && mode !== 'eraser';
        // my eraser zone
        if (mode !== 'eraser') d.setErasers(t2.myPower?.type === 'eraser' ? [{ value: t2.myPower.value, width: t2.eraserWidth, color: '#EE6A3A', label: 'YOUR ERASER' }] : []);
        d.setZone(t2.myPower?.type === 'zone' ? t2.myPower.zone : null);
        if (t2.myPower?.type !== 'peek') d.setGhosts([]);
        // power row
        main.querySelectorAll('[data-pw]').forEach((b) => {
          const k = b.dataset.pw, have = (st.inventory?.[k] || 0) > 0, active = t2.myPower?.type === k;
          b.classList.toggle('active', active || mode === k);
          b.classList.toggle('used', !active && (!have || !!t2.myPower));
          b.disabled = !have || !!t2.myPower || !!mode;
        });
        const hint = $('gHint');
        if (mode === 'eraser') {
          hint.textContent = 'Drag to place your eraser — others there score 0';
          $('gBtns').innerHTML = '<div class="row"><button class="btn ghost" id="eCancel" style="flex:1">Cancel</button><button class="btn" id="eGo" style="flex:2">Erase here</button></div>';
          $('eCancel').onclick = () => { mode = null; d.setEraserPreview(null); view.update(); };
          $('eGo').onclick = async () => {
            const r = await emit('power', { type: 'eraser', value: eraserVal });
            mode = null; if (r.error) toast(r.error); else { vib(40); toast('Eraser placed!'); }
            view.update();
          };
          return;
        }
        hint.innerHTML = locked ? `<span class="lockedmsg">Locked in ✓ ${t2.lockedCount} of ${t2.guesserCount}</span>` : t2.myPower ? `${POWER_INFO[t2.myPower.type].name} active ✓ — drag the needle, then lock in` : 'Drag the needle, then lock in';
        const btn = locked ? '<button class="btn ghost block" id="gUnlock">Change guess</button>' : '<button class="btn block" id="gLock">Lock in</button>';
        const bs = String(locked);
        if ($('gBtns').dataset.s !== bs || !$('gBtns').firstElementChild || $('gBtns').querySelector('.row')) {
          $('gBtns').dataset.s = bs; $('gBtns').innerHTML = btn;
          if (locked) $('gUnlock').onclick = () => emit('unlock');
          else $('gLock').onclick = async () => { vib(35); const r = await emit('lock', { value: aim }); if (r.error) toast(r.error); };
        }
        rushBar(t2);
      },
      unmount: () => { aimsHandler = null; stopRush(); },
    };

    function usePower(k) {
      const t2 = st.turn;
      if (k === 'eraser') { mode = 'eraser'; eraserVal = Math.max(3.5, Math.min(96.5, 100 - aim)); d.locked = false; d.setEraserPreview(eraserVal, t2.eraserWidth); view.update(); return; }
      const info = POWER_INFO[k];
      openSheet(`<button class="back" data-close>${BACK}</button><div class="confirm center"><div class="big-ic">${POWER_ICON[k]}</div><h1>${info.name}?</h1><div class="sub">${info.desc}. You only get one per game.</div></div>
        <div class="foot"><button class="btn block" id="pwGo">Use ${info.short}</button><div class="cancel" style="padding-top:4px"><button data-close>Cancel</button></div></div>`, () => {
        $('pwGo').onclick = async () => {
          const r = await emit('power', { type: k }); closeSheet();
          if (r.error) toast(r.error); else { vib(40); toast({ peek: 'Peeking… watch the ghost needles', zone: 'The 4 is in the glowing third!' }[k] || 'Double Down active!'); }
        };
      });
    }
  }

  // ---------- finale: one dial, a line for every other player's clue ----------
  function linesView() {
    const L = st.lines, others = L.clues.filter((c) => c.id !== pid);
    if (!others.length) return waitView('Your clue is the only one', 'Everyone else is placing a line for it');
    const vals = {};
    for (const c of others) if (L.mine[c.id] !== undefined) vals[c.id] = L.mine[c.id];
    let i = Math.max(0, others.findIndex((c) => vals[c.id] === undefined)), d, sent = '';
    const cur = () => others[i];
    const push = () => { const s = JSON.stringify(vals); if (s !== sent) { sent = s; socket.emit('lines', { values: vals }); } };
    const left = () => others.filter((c) => vals[c.id] === undefined);
    return {
      key: 'lines', dynamic: true, cls: 'lines',
      html: () => `<div class="row spread"><span class="tag tang">The Finale</span><span class="clock" id="fclock"></span></div>
        <div class="kicker" id="lWho"></div><div class="clueline" id="lClue"></div>
        <div class="dialbox"><svg id="lDial"></svg></div>
        <div class="ends"><span>← ${esc(L.card.left)}</span><span>${esc(L.card.right)} →</span></div>
        <div class="lchips" id="lChips"></div>
        <div class="foot sticky"><div class="hint" id="lHint"></div><div id="lBtns"></div></div>`,
      mount: () => {
        vib([60, 40, 60]);
        d = new Dial($('lDial'), 'phone');
        d.enableDrag((v) => { vals[cur().id] = v; d.moveMine(v); }, () => { push(); view.update(); });
        $('lChips').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b || st.lines.locked) return; i = +b.dataset.i; view.update(); };
        $('lBtns').onclick = async (e) => {
          const a = e.target.closest('button')?.dataset.a;
          if (a === 'edit') { emit('linesUnlock'); return; }
          if (!a) return;
          if (vals[cur().id] === undefined) vals[cur().id] = 50; // happy with the middle
          vib(30);
          if (a === 'next') { i = Math.max(0, others.findIndex((c) => vals[c.id] === undefined)); push(); view.update(); return; }
          const r = await emit('linesLock', { values: vals });
          if (r.error) toast(r.error);
        };
      },
      update: () => {
        const locked = st.lines.locked, c = cur();
        d.locked = locked;
        $('lWho').innerHTML = `<span class="dot" style="--c:${P(c.id)?.color}"></span> ${esc(nm(c.id))}'s clue · ${i + 1} of ${others.length}`;
        $('lClue').innerHTML = `<span class="q">“</span>${esc(c.text)}<span class="q">”</span>`;
        d.setMine(vals[c.id] ?? 50, P(c.id)?.color || '#999');
        // the lines already placed, and your own target: nobody else's can be right on top of it
        d.setGhosts([...others.filter((o) => o !== c && vals[o.id] !== undefined).map((o) => ({ value: vals[o.id], color: P(o.id)?.color || '#999', locked: true })),
          ...(st.lines.myTarget != null ? [{ value: st.lines.myTarget, color: me().color, locked: false }] : [])]);
        const mine = st.lines.clues.find((x) => x.id === pid);
        $('lChips').innerHTML = others.map((o, k) => `<button data-i="${k}" class="${k === i && !locked ? 'on' : ''}"><span class="dot" style="--c:${P(o.id)?.color}"></span><span class="n">${esc(o.text)}</span>${vals[o.id] !== undefined ? '<b>✓</b>' : ''}</button>`).join('')
          + (mine ? `<span class="own"><span class="dot" style="--c:${me().color}"></span><span class="n">${esc(mine.text)}</span><small>yours</small></span>` : '');
        const waiting = st.players.filter((p) => p.connected && !p.placed && st.lines.clues.some((x) => x.id !== p.id)).map((p) => p.name);
        $('lHint').innerHTML = locked ? `<span class="lockedmsg">Locked in ✓</span> ${waiting.length ? 'Still placing: ' + esc(listify(waiting)) : ''}` : 'Drag the line to where this clue belongs';
        const more = left().filter((o) => o !== c).length;
        const btn = locked ? '<button class="btn ghost block" data-a="edit">Change my lines</button>' : more ? '<button class="btn teal block" data-a="next">Next clue ▸</button>' : `<button class="btn block" data-a="lock">Lock in ${others.length === 1 ? 'my line' : `all ${others.length} lines`}</button>`;
        if ($('lBtns').innerHTML !== btn) $('lBtns').innerHTML = btn;
        clockLoop();
      },
      unmount: () => { if (st.phase === 'lines') push(); },
    };
  }

  // ---------- reveal ----------
  let holdTurn = -1, holdUntil = 0, holdTimer = null;
  function revealHoldMs(t) {
    const r = t.results, n = r.guesses.length;
    let ms = 500 + (n ? n * Math.max(320, Math.min(650, 2600 / n)) + 1650 : 0) + 900 + 1500 + 1400 + 300 + n * 180;
    if (r.powers.some((p) => p.type === 'eraser')) ms += 900;
    const top = 4 * (t.twist === 'sniper' ? 2 : 1);
    if (r.guesses.some((g) => g.base >= top) || (n && r.guesses.every((g) => g.base === 0))) ms += 1900;
    if (t.kind === 'finale') ms += 4500; // the TV reads the clue out first
    if (r.mindMeld) ms += 2200;
    for (const p of r.powers) ms += { zone: 2400, eraser: 2800, double: 2800, peek: 2400 }[p.type] || 0;
    return ms;
  }
  function revealView() {
    const t = st.turn;
    if (holdTurn !== t.no) {
      holdTurn = t.no;
      holdUntil = lastPhase && !t.shown ? Date.now() + revealHoldMs(t) + 4000 : 0; // fallback if no TV signal
      clearTimeout(holdTimer);
      if (holdUntil) holdTimer = setTimeout(render, holdUntil - Date.now() + 30);
    }
    if (!t.shown && Date.now() < holdUntil) return waitView('Eyes on the TV 👀', 'The dial is about to open…');
    const r = t.results, mine = r.guesses.find((g) => g.id === pid), psy = t.psychicId === pid;
    const delta = r.deltas[pid] || 0;
    const top = 4 * (t.twist === 'sniper' ? 2 : 1);
    const tags = [];
    if (mine) {
      tags.push(mine.base >= top ? ['✦ Bullseye!', 'good'] : mine.base > 0 ? [mine.base >= top * 0.75 ? 'So close!' : 'On the board', ''] : ['Missed it', '']);
      if (mine.erasedBy) tags.push([`Erased by ${nm(mine.erasedBy)}`, 'bad']);
      if (mine.doubled) tags.push(['Double Down ×2', 'good']);
      if (mine.rushBonus) tags.push(['+1 Rush bonus', 'good']);
    }
    if (psy && r.avg != null) {
      tags.push([`Avg line +${r.psychic.base - (r.mindMeld ? 2 : 0)}`, r.psychic.base ? 'good' : '']);
      if (r.mindMeld) tags.push(['Mind Meld +2', 'good']);
    }
    const myEr = r.powers.find((p) => p.by === pid && p.type === 'eraser');
    if (myEr) { const hit = r.guesses.filter((g) => g.erasedBy === pid).length; tags.push([hit ? `Your eraser hit ${hit}` : 'Your eraser hit nobody', hit ? 'good' : '']); }
    if (t.mult > 1) tags.push([`${t.mult}× round`, '']);
    const why = psy ? 'Your clue' : mine ? (t.kind === 'finale' ? `Your line for “${esc(t.clue.text)}”` : 'Your guess') : 'This clue';
    const canNext = psy || isVip();
    if (holdTurn === t.no && holdUntil && !revealView.vibbed) { revealView.vibbed = t.no; vib(delta > 0 ? [40, 30, 90] : 25); }
    return {
      key: 'rv-' + t.no, cls: 'rv',
      html: () => `<div class="big${delta ? '' : ' zero'}">${delta > 0 ? '+' : ''}${delta}</div>
        <div class="why">${why}${t.mult > 1 ? ` · <b>${t.mult === 3 ? 'triple' : 'double'} points</b>` : ''}</div>
        <div class="tags">${tags.map(([s, c]) => `<span class="${c}">${esc(s)}</span>`).join('')}</div>
        ${board(r.deltas)}
        <div class="foot">${canNext ? '<button class="btn block" id="next">Next ▸</button>' : '<div class="hint">Waiting for the next one<span class="dots3"><i></i><i></i><i></i></span></div>'}</div>`,
      mount: () => { if ($('next')) $('next').onclick = () => emit('next'); },
    };
  }

  function board(deltas) {
    const ps = [...st.players].filter((p) => p.connected || p.score).sort((a, b) => b.score - a.score);
    return `<div class="panel board"><div class="label">Scores</div>${ps.map((p) => {
      const dl = deltas ? deltas[p.id] || 0 : null;
      return `<div class="brow${p.id === pid ? ' mine' : ''}"><span class="dot" style="--c:${p.color}"></span><span class="n">${esc(p.name)}</span><span class="s">${p.score}</span><span class="d${dl === 0 ? ' z' : dl < 0 ? ' neg' : ''}">${dl == null ? '' : (dl > 0 ? '+' : dl < 0 ? '' : '+') + dl}</span></div>`;
    }).join('')}</div>`;
  }

  // ---------- final ----------
  function finalView() {
    const sorted = [...st.players].sort((a, b) => b.score - a.score);
    const place = sorted.findIndex((p) => p.id === pid) + 1;
    const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
    const myAwards = (st.awards || []).filter((a) => a.ids.includes(pid));
    return {
      key: 'final', cls: 'fin center',
      html: () => `<div class="place">${place === 1 ? 'You won!' : `You came ${ord(place)}`}</div><div class="pts">${P(pid).score} points</div>
        ${myAwards.length ? `<div class="tags rv" style="margin-top:12px">${myAwards.map((a) => `<span class="good" style="background:var(--mustard);border-radius:999px;padding:7px 14px;font-weight:600;display:inline-block;margin:4px">🏆 ${esc(a.title)}</span>`).join('')}</div>` : ''}
        ${board(null)}
        <div class="foot">${isVip() ? '<button class="btn block" id="again">Play again</button>' : '<div class="hint">Thanks for playing! The VIP can start another game.</div>'}${PARTY.backButton()}</div>`,
      mount: () => { if ($('again')) $('again').onclick = () => emit('backToLobby'); },
    };
  }

  function listify(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  render();
})();
