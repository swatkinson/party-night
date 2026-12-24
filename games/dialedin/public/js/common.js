// Shared helpers: background, escaping, the Dial renderer, sketch drawing
(function () {
  const T = '#1E8584', O = '#EE6A3A', M = '#F2B33D', PAPER = '#FFF8EA', INK = '#2A2B33';
  const NS = 'http://www.w3.org/2000/svg';

  window.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.$ = (id) => document.getElementById(id);
  window.store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
  };
  window.markHtml = (a = 'DIALED', b = 'In') => `<span class="mark"><span class="a">${a}</span><span class="b">${b}</span></span>`;
  window.STAR_PATH = 'M50 0Q56 44 100 50Q56 56 50 100Q44 56 0 50Q44 44 50 0Z';

  // ---------- ambient background ----------
  window.drawBackground = function (el, dense = 1) {
    const SH = {
      b: ['0 0 140 95', '<path d="M8 66Q58-18 128 28Q140 38 126 46Q72 18 26 80Q12 92 8 66Z"/>'],
      s: ['0 0 100 100', `<path d="${STAR_PATH}"/>`],
    };
    const items = [[2, 30, 'b', T, 150, 46, -20, 10, 40, -30], [89, 60, 'b', O, 170, 52, 160, 190, -50, 20], [10, 80, 'b', M, 130, 40, 40, 70, 30, -20],
      [68, 2, 'b', T, 110, 58, -150, -120, -40, 25], [44, 90, 'b', O, 100, 44, 10, -20, 30, -15], [27, 5, 's', M, 44, 30, 0, 90, 20, 30],
      [95, 30, 's', T, 36, 34, 0, -90, -20, 30], [2, 58, 's', O, 30, 28, 0, 90, 25, -20], [60, 93, 's', T, 32, 36, 0, 90, -30, -20],
      [83, 86, 's', M, 48, 32, 0, -90, 20, -30], [40, 2, 's', O, 26, 26, 0, 90, -20, 20]];
    el.innerHTML = '';
    items.slice(0, Math.round(items.length * dense)).forEach(([x, y, t, c, s, d, r0, r1, dx, dy], i) => {
      const [vb, p] = SH[t], h = t === 'b' ? s * 95 / 140 : s;
      el.insertAdjacentHTML('beforeend', `<svg viewBox="${vb}" width="${s}" height="${h}" style="left:${x}%;top:${y}%;fill:${c};opacity:${t === 'b' ? 0.22 : 0.5};--d:${d}s;--dl:${-i * 3}s;--r0:${r0}deg;--r1:${r1}deg;--dx:${dx}px;--dy:${dy}px">${p}</svg>`);
    });
  };

  // ---------- Dial ----------
  // viewBox 0 0 1000 H, hub at (500, 490), radius 400. Values 0..100 left→right.
  const CX = 500, CY = 490, R = 400;
  const pt = (v, r) => { const t = Math.PI * (1 - v / 100); return [CX + r * Math.cos(t), CY - r * Math.sin(t)]; };
  const mk = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const tx = (p, s, a) => { const e = mk('text', Object.assign({ 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': 'Jost' }, a), p); e.textContent = s; return e; };
  const wedge = (a, b, r0, r1) => {
    const [ax, ay] = pt(a, r0), [bx, by] = pt(a, r1), [cx, cy] = pt(b, r1), [dx, dy] = pt(b, r0);
    return `M${ax} ${ay}L${bx} ${by}A${r1} ${r1} 0 0 1 ${cx} ${cy}L${dx} ${dy}A${r0} ${r0} 0 0 0 ${ax} ${ay}Z`;
  };
  const rot = (v) => (Math.max(0, Math.min(100, v)) - 50) * 1.8;
  const STAR = 'M0-1Q.12-.12 1 0Q.12 .12 0 1Q-.12 .12-1 0Q-.12-.12 0-1Z';
  let uid = 0;

  class Dial {
    constructor(svg, variant = 'tv') {
      this.svg = svg; this.variant = variant; this.id = 'd' + (++uid);
      const phone = variant === 'phone';
      const top = phone ? 40 : 0, H = phone ? 560 : 540;
      svg.setAttribute('viewBox', `0 ${-top} 1000 ${H}`);
      svg.innerHTML = '';
      const defs = mk('defs', {}, svg);
      const cp = mk('clipPath', { id: this.id + 'c' }, defs); mk('rect', { x: -40, y: -60, width: 1080, height: CY + 61 }, cp);
      this.layers = {};
      if (phone) {
        for (let i = 0; i <= 40; i++) {
          const v = i * 2.5, big = i % 10 === 0, [x1, y1] = pt(v, R - 4), [x2, y2] = pt(v, R - (big ? 34 : 20));
          mk('line', { x1, y1, x2, y2, stroke: big ? T : '#D5C6A9', 'stroke-width': big ? 5 : 3, 'stroke-linecap': 'round' }, svg);
        }
      } else {
        for (let i = 0; i <= 24; i++) {
          const v = i * 100 / 24, L = i % 2 === 0, [x1, y1] = pt(v, R + 12), [x2, y2] = pt(v, L ? R + 44 : R + 28);
          mk('line', { x1, y1, x2, y2, stroke: M, 'stroke-width': L ? 5 : 3, 'stroke-linecap': 'round' }, svg);
          if (L) { const [x, y] = pt(v, R + 44); mk('circle', { cx: x, cy: y, r: 5, fill: T }, svg); }
        }
      }
      mk('path', { d: `M${CX - R} ${CY}A${R} ${R} 0 0 1 ${CX + R} ${CY}Z`, fill: phone ? 'none' : PAPER, stroke: T, 'stroke-width': phone ? 9 : 8, 'stroke-linejoin': 'round' }, svg);
      if (phone) {
        svg.insertBefore(mk('path', { d: `M${CX - R} ${CY}A${R} ${R} 0 0 1 ${CX + R} ${CY}Z`, fill: PAPER }), svg.children[1]);
        mk('path', { d: `M${CX - R + 70} ${CY}A${R - 70} ${R - 70} 0 0 1 ${CX + R - 70} ${CY}`, fill: 'none', stroke: '#EADFC8', 'stroke-width': 3 }, svg);
      }
      const L = (n) => (this.layers[n] = mk('g', {}, svg));
      L('bands'); L('erasers');
      this.layers.coverClip = mk('g', { 'clip-path': `url(#${this.id}c)` }, svg);
      L('ghosts'); L('avg'); L('needles'); L('mine'); L('pops'); L('labels');
      mk('circle', { cx: CX, cy: CY, r: phone ? 22 : 28, fill: phone ? PAPER : T, stroke: phone ? INK : 'none', 'stroke-width': phone ? 6 : 0 }, svg);
      if (!phone) mk('circle', { cx: CX, cy: CY, r: 10, fill: M }, svg);
    }

    clear(...names) { for (const n of names) this.layers[n].innerHTML = ''; }

    setTarget(target, band, opts = {}) {
      const g = this.layers.bands; g.innerHTML = '';
      if (target == null) return;
      const phone = this.variant === 'phone';
      const colors = phone ? { 2: '#F8E4D2', 3: '#F4CDB2', 4: '#BFE0DA' } : { 2: '#F5C658', 3: '#F39A5F', 4: '#EE6A3A' };
      const numColor = phone ? { 2: '#B9805A', 3: '#B9805A', 4: T } : { 2: INK, 3: INK, 4: INK };
      const mult = opts.sniper ? 2 : 1;
      const r0 = phone ? 70 : 90, r1 = R - 12;
      [[-2.5, 2], [-1.5, 3], [-0.5, 4], [0.5, 3], [1.5, 2]].forEach(([o, n]) => {
        const a = target + o * band, b = a + band;
        mk('path', { d: wedge(a, b, r0, r1), fill: colors[n], stroke: PAPER, 'stroke-width': 2 }, g);
        const [nx, ny] = pt(a + band / 2, r1 - (phone ? 46 : 34));
        const fs = band < 3 ? (phone ? 22 : 18) : (phone ? 34 : 28);
        tx(g, n * mult, { x: nx, y: ny, 'font-size': fs, 'font-weight': 700, fill: numColor[n] });
      });
    }

    setCover(on) {
      const g = this.layers.coverClip; g.innerHTML = '';
      this.cover = null;
      if (!on) return;
      const c = mk('g', {}, g);
      Object.assign(c.style, { transformBox: 'view-box', transformOrigin: `${CX}px ${CY}px` });
      mk('circle', { cx: CX, cy: CY, r: R + 4, fill: T }, c);
      mk('circle', { cx: CX, cy: CY, r: R - 52, fill: 'none', stroke: '#156867', 'stroke-width': 4 }, c);
      mk('circle', { cx: CX, cy: CY, r: 150, fill: '#156867', opacity: 0.45 }, c);
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12, co = Math.cos(a), s = Math.sin(a);
        mk('line', { x1: CX + co * (R - 34), y1: CY + s * (R - 34), x2: CX + co * (R - 12), y2: CY + s * (R - 12), stroke: PAPER, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.45 }, c);
      }
      [[50, 255, 70, M, 1], [18, 300, 24, PAPER, 0.85], [82, 300, 24, PAPER, 0.85], [34, 190, 14, O, 1], [66, 190, 14, O, 1]].forEach(([v, r, s, f, o]) => {
        const [x, y] = pt(v, r); mk('path', { d: STAR, transform: `translate(${x} ${y}) scale(${s})`, fill: f, opacity: o }, c);
      });
      this.cover = c;
    }

    openCover() {
      if (!this.cover) return Promise.resolve();
      const a = this.cover.animate([
        { transform: 'translateX(0px) rotate(0deg)', opacity: 1 },
        { transform: 'translateX(0px) rotate(-140deg)', opacity: 1, offset: 0.45 },
        { transform: 'translateX(1000px) rotate(-320deg)', opacity: 0 }], { duration: 1400, easing: 'cubic-bezier(.55,0,.45,1)', fill: 'forwards' });
      return a.finished.catch(() => {});
    }

    // needles: [{id, value, color, label}]
    setNeedles(list, opts = {}) {
      const gN = this.layers.needles, gL = this.layers.labels; gN.innerHTML = ''; gL.innerHTML = '';
      const phone = this.variant === 'phone';
      const placed = [];
      const anims = [];
      list.forEach((n, i) => {
        const g = mk('g', {}, gN);
        Object.assign(g.style, { transformBox: 'view-box', transformOrigin: `${CX}px ${CY}px`, transform: `rotate(${rot(n.value)}deg)` });
        mk('line', { x1: CX, y1: CY, x2: CX, y2: CY - R + 4, stroke: n.color, 'stroke-width': phone ? 8 : 9, 'stroke-linecap': 'round', opacity: n.faded ? 0.45 : 1 }, g);
        mk('circle', { cx: CX, cy: CY - R + 4, r: phone ? 13 : 11, fill: n.color, stroke: PAPER, 'stroke-width': 3, opacity: n.faded ? 0.5 : 1 }, g);
        let lab = null;
        if (n.label) {
          // stagger labels that would overlap
          let r = phone ? 455 : 468;
          while (placed.some((p) => Math.abs(p.v - n.value) < 7 && Math.abs(p.r - r) < 30)) r += 38;
          placed.push({ v: n.value, r });
          const w = n.label.length * 12 + 34;
          lab = mk('g', { transform: `translate(${pt(n.value, r).join(' ')})` }, gL);
          mk('rect', { x: -w / 2, y: -18, width: w, height: 36, rx: 18, fill: n.color }, lab);
          tx(lab, n.label, { x: 0, y: 1, 'font-size': 20, 'font-weight': 600, fill: '#fff' });
        }
        if (opts.animate) {
          const d = (opts.delay || 0) + i * (opts.stagger ?? 650);
          anims.push({ at: d, el: g, lab, value: n.value });
          g.style.opacity = 0; if (lab) lab.style.opacity = 0;
        }
      });
      return anims.map(({ at, el, lab, value }) => new Promise((res) => setTimeout(() => {
        el.style.opacity = 1;
        el.animate([{ transform: 'rotate(-90deg)', opacity: 0 }, { transform: `rotate(${rot(value)}deg)`, opacity: 1 }], { duration: 850, easing: 'cubic-bezier(.3,1.4,.55,1)' });
        if (lab) setTimeout(() => { lab.style.opacity = 1; lab.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); }, 550);
        opts.onEach?.();
        res();
      }, at)));
    }

    setAvg(value, animate) {
      const g = this.layers.avg; g.innerHTML = '';
      this.avgLabel?.remove(); this.avgLabel = null;
      if (value == null) return;
      const [x1, y1] = pt(value, 60), [x2, y2] = pt(value, R + 20);
      const line = mk('line', { x1, y1, x2, y2, stroke: INK, 'stroke-width': 4, 'stroke-dasharray': '12 9' }, g);
      const [lx, ly] = pt(value, 118);
      this.avgLabel?.remove();
      const t = this.avgLabel = mk('g', { transform: `translate(${lx} ${ly})` }, this.layers.labels);
      mk('rect', { x: -34, y: -17, width: 68, height: 34, rx: 17, fill: INK }, t);
      tx(t, 'AVG', { x: 0, y: 1, 'font-size': 18, 'font-weight': 700, 'letter-spacing': '3', fill: PAPER });
      if (animate) {
        line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, fill: 'both' });
        t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 300, fill: 'both' });
      }
    }

    // erasers: [{value, width, color, label}]
    setErasers(list, animate) {
      const g = this.layers.erasers; g.innerHTML = '';
      for (const e of list) {
        const a = e.value - e.width / 2, b = e.value + e.width / 2;
        const p = mk('path', { d: wedge(a, b, 40, R - 6), fill: '#E9E1D0', stroke: e.color || INK, 'stroke-width': 3, 'stroke-dasharray': '10 8' }, g);
        const hatch = mk('g', { opacity: 0.5 }, g);
        for (let r = 80; r < R; r += 40) { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r - 26); mk('line', { x1, y1, x2, y2, stroke: e.color || INK, 'stroke-width': 3 }, hatch); }
        if (e.label) {
          const big = this.variant === 'phone' ? 1.9 : 1;
          const [lx, ly] = pt(e.value, this.variant === 'phone' ? 160 : 200);
          const w = (e.label.length * 10 + 26) * big;
          const lab = mk('g', { transform: `translate(${lx} ${ly})` }, g);
          mk('rect', { x: -w / 2, y: -16 * big, width: w, height: 32 * big, rx: 8 * big, fill: INK }, lab);
          tx(lab, e.label, { x: 0, y: 1, 'font-size': 16 * big, 'font-weight': 700, fill: PAPER, 'letter-spacing': 1 });
        }
        if (animate) [p, hatch].forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: 'both' }));
      }
    }

    // peek ghosts: [{value, color, locked}]
    setGhosts(list) {
      const g = this.layers.ghosts; g.innerHTML = '';
      for (const n of list) {
        const el = mk('g', {}, g);
        Object.assign(el.style, { transformBox: 'view-box', transformOrigin: `${CX}px ${CY}px`, transform: `rotate(${rot(n.value)}deg)`, transition: 'transform .15s linear' });
        mk('line', { x1: CX, y1: CY, x2: CX, y2: CY - R + 20, stroke: n.color, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-dasharray': n.locked ? '' : '14 10', opacity: 0.6 }, el);
        mk('circle', { cx: CX, cy: CY - R + 20, r: 9, fill: n.color, opacity: 0.7 }, el);
      }
    }

    // +points beads: [{value, text, color, good}]
    pop(list, delayStep = 180) {
      const g = this.layers.pops; g.innerHTML = '';
      list.forEach((p, i) => {
        const wrap = mk('g', { transform: `translate(${pt(p.value, p.r || 300).join(' ')})` }, g);
        const el = mk('g', {}, wrap);
        Object.assign(el.style, { transformBox: 'fill-box', transformOrigin: 'center', opacity: 0 });
        const w = Math.max(60, String(p.text).length * 17 + 26);
        mk('rect', { x: -w / 2, y: -30, width: w, height: 60, rx: 30, fill: PAPER, stroke: p.good ? p.color : '#CDBFA4', 'stroke-width': 5 }, el);
        tx(el, p.text, { x: 0, y: 1, 'font-size': 26, 'font-weight': 700, fill: p.good ? INK : '#8C806C' });
        setTimeout(() => {
          el.style.opacity = 1;
          el.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 500, easing: 'ease-out' });
        }, i * delayStep);
      });
    }

    burst(value) {
      const g = mk('g', { transform: `translate(${pt(value, 300).join(' ')})` }, this.layers.pops);
      const fl = mk('g', {}, g);
      Object.assign(fl.style, { transformBox: 'fill-box', transformOrigin: 'center' });
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; mk('line', { x1: Math.cos(a) * 42, y1: Math.sin(a) * 42, x2: Math.cos(a) * 64, y2: Math.sin(a) * 64, stroke: M, 'stroke-width': 6, 'stroke-linecap': 'round' }, fl); }
      fl.animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.3 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: 900, easing: 'ease-out', fill: 'forwards' });
    }

    // the player's own draggable needle
    setMine(value, color) {
      const g = this.layers.mine; g.innerHTML = '';
      if (value == null) { this.mineEl = null; return; }
      const el = mk('g', {}, g);
      Object.assign(el.style, { transformBox: 'view-box', transformOrigin: `${CX}px ${CY}px` });
      mk('line', { x1: CX, y1: CY, x2: CX, y2: CY - R + 30, stroke: color, 'stroke-width': 12, 'stroke-linecap': 'round' }, el);
      mk('circle', { cx: CX, cy: CY - R + 30, r: 46, fill: color, opacity: 0.18 }, el);
      mk('circle', { cx: CX, cy: CY - R + 30, r: 30, fill: color, stroke: PAPER, 'stroke-width': 6 }, el);
      for (const dx of [-9, 0, 9]) mk('line', { x1: CX + dx, y1: CY - R + 20, x2: CX + dx, y2: CY - R + 40, stroke: PAPER, 'stroke-width': 4, 'stroke-linecap': 'round' }, el);
      this.mineEl = el;
      this.moveMine(value);
    }
    moveMine(value) { if (this.mineEl) this.mineEl.style.transform = `rotate(${rot(value)}deg)`; }

    // eraser placement preview
    setEraserPreview(value, width) {
      if (value == null) { this.setErasers([]); return; }
      this.setErasers([{ value, width, color: O, label: 'ERASE' }]);
    }

    valueFromEvent(e) {
      const p = this.svg.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      const l = p.matrixTransform(this.svg.getScreenCTM().inverse());
      let a = Math.atan2(CY - l.y, l.x - CX);
      if (a < 0) a = l.x < CX ? Math.PI : 0;
      return Math.max(0, Math.min(100, +(100 * (1 - a / Math.PI)).toFixed(1)));
    }

    enableDrag(onMove, onEnd) {
      let drag = false;
      this.svg.style.touchAction = 'none';
      this.svg.addEventListener('pointerdown', (e) => {
        if (this.locked) return;
        drag = true; this.svg.setPointerCapture(e.pointerId);
        onMove(this.valueFromEvent(e));
      });
      this.svg.addEventListener('pointermove', (e) => { if (drag && !this.locked) onMove(this.valueFromEvent(e)); });
      const stop = () => { if (drag) { drag = false; onEnd?.(); } };
      this.svg.addEventListener('pointerup', stop);
      this.svg.addEventListener('pointercancel', stop);
    }
  }
  window.Dial = Dial;

  // ---------- sketch canvas (shared by TV + phones) ----------
  window.SketchView = class {
    constructor(canvas) { this.c = canvas; this.ctx = canvas.getContext('2d'); this.strokes = []; this.fit(); }
    fit() {
      const r = this.c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (!r.width) return;
      this.c.width = r.width * dpr; this.c.height = r.height * dpr;
      this.redraw();
    }
    set(strokes) { this.strokes = strokes.map((s) => s.slice()); this.redraw(); }
    apply(d) {
      if (d.clear) this.strokes = [];
      else if (d.undo) this.strokes.pop();
      else if (d.pts) {
        if (d.newStroke || !this.strokes.length) this.strokes.push([]);
        this.strokes[this.strokes.length - 1].push(...d.pts);
      }
      this.redraw();
    }
    redraw() {
      const { ctx, c } = this;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(3, c.width / 110);
      for (const s of this.strokes) {
        if (!s.length) continue;
        ctx.beginPath();
        ctx.moveTo(s[0][0] * c.width, s[0][1] * c.height);
        if (s.length === 1) ctx.lineTo(s[0][0] * c.width + 0.1, s[0][1] * c.height);
        for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0] * c.width, s[i][1] * c.height);
        ctx.stroke();
      }
    }
  };

  window.TWIST_INFO = {
    emoji: { name: 'Emoji', icon: '☺', line: (n) => `${n} gives the clue in emoji only — up to 3!` },
    sketch: { name: 'Sketch', icon: '✎', line: (n) => `${n} must draw the clue — no letters or numbers!` },
    sniper: { name: 'Sniper', icon: '◎', line: () => 'The target is half as wide — and worth double points!' },
    rush: { name: 'Rush', icon: '⏱', line: () => '30 seconds on the clock. First correct lock-in gets +1!' },
    oneword: { name: 'One Word', icon: '❝', line: (n) => `${n} gets exactly ONE word. Choose wisely.` },
  };
  window.POWER_INFO = {
    double: { name: 'Double Down', short: 'Double', desc: '2× your points this turn' },
    eraser: { name: 'Eraser', short: 'Eraser', desc: 'Blank a sliver of the dial — anyone else guessing there gets 0' },
    peek: { name: 'Peek', short: 'Peek', desc: "See everyone's needles live on your phone" },
    steal: { name: 'Steal', short: 'Steal', desc: 'Take half of a player\'s points this turn' },
  };
  window.POWER_ICON = {
    double: '<svg viewBox="0 0 24 24"><path d="M4 9.5a3 3 0 0 1 6 0c0 2.2-6 4.6-6 8h6"/><path d="M13.5 11l5.5 6.5M19 11l-5.5 6.5"/></svg>',
    eraser: '<svg viewBox="0 0 24 24"><path d="M15 4l5 5-9.5 9.5H6L3.5 16z"/><path d="M10 9l5 5"/><path d="M6 18.5h14"/></svg>',
    peek: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    steal: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  };
})();
