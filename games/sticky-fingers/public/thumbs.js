// Sticky Fingers: touch controls that work without looking. The stick appears where the thumb lands and
// drifts along when the thumb goes past its edge, so it never runs out of room. Every finger is its own.
//   SF_THUMBS.stick(zone, onMove)   onMove(x, y): -1..1
//   SF_THUMBS.button(el, onHold)    onHold(true | false)
window.SF_THUMBS = (() => {
  const R = 52, DEAD = 0.12, FULL = 0.92;
  function stick(zone, move) {
    let id = null, ox = 0, oy = 0;
    zone.innerHTML = '<div class="ring rest"></div><div class="knob" hidden></div>';
    const ring = zone.firstChild, knob = zone.lastChild;
    const put = (e, x, y) => { e.style.left = x + 'px'; e.style.top = y + 'px'; };
    const rest = () => { id = null; ring.className = 'ring rest'; knob.hidden = true; put(ring, zone.clientWidth / 2, zone.clientHeight * 0.68); move(0, 0); };
    function go(e) {
      const b = zone.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      let dx = x - ox, dy = y - oy; const m = Math.hypot(dx, dy);
      if (m > R) { ox += (dx / m) * (m - R); oy += (dy / m) * (m - R); dx *= R / m; dy *= R / m; }
      put(ring, ox, oy); put(knob, ox + dx, oy + dy);
      const k = Math.min(1, m / R), s = k <= DEAD ? 0 : Math.min(1, (k - DEAD) / (FULL - DEAD));
      move(m ? (dx / Math.min(m, R)) * s : 0, m ? (dy / Math.min(m, R)) * s : 0);
    }
    zone.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch { /* gone already */ } const b = zone.getBoundingClientRect(); ox = e.clientX - b.left; oy = e.clientY - b.top; ring.className = 'ring'; knob.hidden = false; go(e); });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) go(e); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(k, (e) => { if (e.pointerId === id) rest(); });
    rest();
    return { rest };
  }
  function button(el, hold) {
    let id = null;
    const up = (e) => { if (e.pointerId !== id) return; id = null; el.classList.remove('down'); hold(false); };
    el.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch { /* gone already */ } el.classList.add('down'); navigator.vibrate?.(12); hold(true); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, up);
  }
  // No zooming, long-press menus or scrolling while playing
  for (const k of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) addEventListener(k, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', (e) => { if (document.querySelector('main.play')) e.preventDefault(); }, { passive: false });
  return { stick, button };
})();
