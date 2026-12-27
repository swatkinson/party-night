// How each question format looks. The rules are in lib/formats/ on the server; here every format has
//   phone(el, view, { draft, answer, submit })  builds the controls in `el`. `draft` is kept if the
//                                               screen is rebuilt; `answer` is set once locked in.
//   tv(view, reveal)                            HTML for the TV. `reveal` is null until the answer is out,
//                                               then { solution, results, who(pid) → a small ship }.
window.Formats = (() => {
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const LETTERS = 'ABCD';
  const WAYS = ['#ff6fb1', '#45dbe8', '#ffe169', '#b9ec3b']; // colours for matched pairs

  // 1867 · 1,867 km · $40 · 45%
  function number(n, unit = '') {
    if (unit === 'year') return String(n);
    const s = Number(n).toLocaleString('en-CA', { maximumFractionDigits: 4 });
    if (/^[$£€¥]$/.test(unit)) return unit + s;
    if (!unit || /^[%°]/.test(unit)) return s + unit;
    return `${s} ${n === 1 && /[a-z]{3}s$/.test(unit) ? unit.slice(0, -1) : unit}`; // 1 minute, 2 minutes
  }
  // Without the unit's word, for tight spots
  const bare = (n, unit) => number(n, /^[a-z]{2,}/i.test(unit || '') && unit !== 'year' ? '' : unit);
  const tolerance = (v) => (v.within === undefined ? 'Closest wins' : v.within === 0 ? 'You need it exactly' : `Within ${number(v.within, v.unit === 'year' ? 'years' : v.unit)} counts`);
  const pct = (v, n) => ((n - v.min) / (v.max - v.min)) * 100;

  const choice = {
    phone(el, v, { answer, submit }) {
      el.innerHTML = `<div class="opts">${v.options.map((o, i) => `<button class="opt ${answer === i ? 'mine' : ''}" data-i="${i}" ${answer !== undefined || (v.gone || []).includes(i) ? 'disabled' : ''} ${(v.gone || []).includes(i) ? 'data-gone' : ''}><b>${LETTERS[i]}</b><span>${esc(o)}</span></button>`).join('')}</div>`;
      el.querySelectorAll('.opt').forEach((b) => { b.onclick = () => submit(Number(b.dataset.i)); });
    },
    tv(v, r) {
      return `<div class="tv-opts">${v.options.map((o, i) => `<div class="tv-opt ${r ? (i === r.solution ? 'yes' : 'no') : ''}"><b>${LETTERS[i]}</b><span>${esc(o)}</span>${r ? `<i class="who">${r.results.filter((x) => x.answer === i).map((x) => r.who(x.pid)).join('')}</i>` : ''}</div>`).join('')}</div>`;
    },
  };

  const match = {
    phone(el, v, { draft, answer, submit }) {
      const locked = v.locked || [];
      const pick = answer ? answer.slice() : (draft.pairs || [null, null, null, null]);
      for (const [l, r] of locked) { pick.forEach((x, i) => { if (x === r) pick[i] = null; }); pick[l] = r; }
      draft.pairs = pick;
      let held = null; // { side, i }
      const fixed = (side, i) => locked.some((p) => p[side] === i);
      const draw = () => {
        const cell = (side, t, i) => {
          const l = side ? pick.indexOf(i) : i;
          const paired = l >= 0 && pick[l] !== null;
          return `<button class="cell ${paired ? 'paired' : ''} ${held && held.side === side && held.i === i ? 'held' : ''} ${fixed(side, i) ? 'fixed' : ''}" data-s="${side}" data-i="${i}" style="${paired ? `--w:${WAYS[l]}` : ''}" ${answer ? 'disabled' : ''}>${paired ? `<b>${l + 1}</b>` : ''}<span>${esc(t)}</span></button>`;
        };
        el.innerHTML = `<div class="match"><div>${v.left.map((t, i) => cell(0, t, i)).join('')}</div><div>${v.right.map((t, i) => cell(1, t, i)).join('')}</div></div>
          ${answer ? '' : `<p class="hint">${pick.includes(null) ? 'Tap one on the left, then its match on the right' : 'Tap any pair to change it'}</p><button class="go" ${pick.includes(null) ? 'disabled' : ''}>Lock in</button>`}`;
        el.querySelectorAll('.cell').forEach((b) => {
          b.onclick = () => {
            const side = Number(b.dataset.s);
            const i = Number(b.dataset.i);
            if (fixed(side, i)) return;
            const l = side ? pick.indexOf(i) : i;
            if (!held && l >= 0 && pick[l] !== null) { pick[l] = null; held = { side, i }; } else if (!held || held.side === side) held = held && held.i === i ? null : { side, i };
            else {
              const [a, z] = side ? [held.i, i] : [i, held.i];
              pick.forEach((x, k) => { if (x === z) pick[k] = null; });
              pick[a] = z;
              held = null;
              // The last pair joins itself
              const free = [0, 1, 2, 3].filter((k) => pick[k] === null);
              if (free.length === 1) pick[free[0]] = [0, 1, 2, 3].find((k) => !pick.includes(k));
            }
            draw();
          };
        });
        const go = el.querySelector('.go');
        if (go) go.onclick = () => submit(pick.slice());
      };
      draw();
    },
    tv(v, r) {
      const order = r ? r.solution : null;
      return `<div class="tv-match ${r ? 'solved' : ''}">${v.left.map((t, l) => `<div class="l" style="${r ? `--w:${WAYS[l]}` : ''}">${esc(t)}</div>${r ? `<div class="link" style="--w:${WAYS[l]}"></div>` : '<div class="gap"></div>'}<div class="r" style="${r ? `--w:${WAYS[l]}` : ''}">${esc(v.right[r ? order[l] : l])}</div>`).join('')}</div>`;
    },
  };

  const slider = {
    phone(el, v, { draft, answer, submit }) {
      const mid = v.min + Math.round((v.max - v.min) / 2 / v.step) * v.step;
      const clamp = (n) => Number(Math.max(v.min, Math.min(v.max, v.min + Math.round((n - v.min) / v.step) * v.step)).toFixed(6));
      let value = clamp(answer ?? draft.value ?? mid);
      let touched = draft.value !== undefined;
      const steps = Math.round((v.max - v.min) / v.step);
      const jump = v.step * (steps > 400 ? 50 : steps > 100 ? 10 : 5);
      el.innerHTML = `<div class="slide"><output></output><p class="tol">${esc(tolerance(v))}</p>
        <div class="track"><div class="fill"></div><div class="knob"></div></div>
        <div class="ends"><span>${bare(v.min, v.unit)}</span><span>${bare(v.max, v.unit)}</span></div>
        ${answer === undefined ? `<div class="nudge"><button data-d="${-jump}" aria-label="Down ${jump}">«</button><button data-d="${-v.step}" aria-label="Down ${v.step}">−</button><button data-d="${v.step}" aria-label="Up ${v.step}">+</button><button data-d="${jump}" aria-label="Up ${jump}">»</button></div><button class="go">Lock in</button>` : ''}</div>`;
      const track = el.querySelector('.track');
      const go = el.querySelector('.go');
      const draw = () => {
        const long = /^[a-z]{2,}/i.test(v.unit || '') && v.unit !== 'year';
        el.querySelector('output').innerHTML = `${bare(value, v.unit)}${long ? `<small>${esc(v.unit)}</small>` : ''}`;
        el.querySelector('.knob').style.left = el.querySelector('.fill').style.width = `${pct(v, value)}%`;
        if (go) { go.disabled = !touched; go.textContent = touched ? 'Lock in' : 'Drag to answer'; }
      };
      const set = (n) => { value = clamp(n); draft.value = value; touched = true; draw(); };
      draw();
      if (answer !== undefined) return;
      const drag = (e) => { const b = track.getBoundingClientRect(); set(v.min + ((e.clientX - b.left) / b.width) * (v.max - v.min)); };
      track.onpointerdown = (e) => { track.setPointerCapture(e.pointerId); track.classList.add('drag'); drag(e); };
      track.onpointermove = (e) => { if (track.classList.contains('drag')) drag(e); };
      track.onpointerup = track.onpointercancel = () => track.classList.remove('drag');
      // Hold a nudge button to keep moving
      el.querySelectorAll('.nudge button').forEach((b) => {
        let t;
        const stop = () => { clearTimeout(t); t = null; };
        const again = (ms) => { t = setTimeout(() => { if (!b.isConnected) return; set(value + Number(b.dataset.d)); again(70); }, ms); };
        b.onpointerdown = (e) => { e.preventDefault(); stop(); set(value + Number(b.dataset.d)); again(400); };
        b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
        b.onclick = (e) => { if (e.detail === 0) set(value + Number(b.dataset.d)); }; // keyboard and switch access
      });
      go.onclick = () => submit(value);
    },
    tv(v, r) {
      const ticks = Array.from({ length: 11 }, (_, i) => `<i style="left:${i * 10}%" class="${i % 5 ? '' : 'big'}"></i>`).join('');
      // The same guess is one flag with several ships; flags that would overlap are stacked
      const rows = [];
      const groups = new Map();
      for (const x of r ? r.results : []) if (typeof x.answer === 'number') groups.set(x.answer, [...(groups.get(x.answer) || []), x.pid]);
      const flags = [...groups].sort((a, b) => a[0] - b[0]).map(([answer, pids], k) => {
        const at = Math.max(0, Math.min(100, pct(v, answer)));
        const half = Math.max(4.5, 1.4 * pids.length); // half its width, in %
        let row = rows.findIndex((edge) => at - half > edge);
        if (row < 0) row = rows.length;
        rows[row] = at + half;
        return `<div class="flag" style="left:${at}%;--row:${row};animation-delay:${0.15 * k}s"><div>${pids.map(r.who).join('')}</div><span>${bare(answer, v.unit)}</span></div>`;
      }).join('');
      const zone = r && v.within ? `<div class="zone" style="left:${Math.max(0, pct(v, r.solution - v.within))}%;right:${Math.max(0, 100 - pct(v, r.solution + v.within))}%"></div>` : '';
      // With many close together, squeeze the stack so it stays below the question
      return `<div class="tv-line ${r ? 'done' : ''}"><div class="bar" style="--rise:${Math.min(78, 156 / Math.max(1, rows.length - 1))}px">${ticks}${zone}${r ? `<div class="truth" style="left:${pct(v, r.solution)}%"><b>${number(r.solution, v.unit)}</b></div>` : ''}${flags}</div>
        <div class="ends"><span>${bare(v.min, v.unit)}</span><span>${bare(v.max, v.unit)}</span></div><p class="tol">${esc(tolerance(v))}</p></div>`;
    },
  };
  // The right answer in words, for phones and the reveal
  function inWords(format, v, solution) {
    if (format === 'choice') return v.options[solution];
    if (format === 'slider') return number(solution, v.unit);
    return v.left.map((l, i) => `${l} → ${v.right[solution[i]]}`).join('\n');
  }
  return { choice, match, slider, number, inWords, esc };
})();
