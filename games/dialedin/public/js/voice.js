// The TV's voice: reads the scale, the clue and the tutorial aloud with the browser's built-in
// speech synthesis (no network service of ours). Music ducks while it talks. Off when the sound is
// muted, and it can be switched off on its own (V on the TV, or the Voice button).
(function () {
  const synth = window.speechSynthesis;
  const KEY = 'dialedin:voice';
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
  let voice = null, queue = Promise.resolve(), gen = 0;

  function pickVoice() {
    if (!synth) return;
    const all = synth.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
    if (!all.length) return;
    // Prefer voices that run on the device, and natural-sounding ones where the platform names them so
    const score = (v) => (v.localService ? 4 : 0) + (/natural|neural|premium|enhanced/i.test(v.name) ? 3 : 0)
      + (/en[-_](US|CA)/i.test(v.lang) ? 2 : /en[-_]GB/i.test(v.lang) ? 1 : 0) + (v.default ? 1 : 0)
      - (/novelty|whisper|bad news|bells|boing|bubbles|cellos|organ|trinoids|zarvox|albert|jester|superstar|wobble/i.test(v.name) ? 10 : 0);
    voice = all.sort((a, b) => score(b) - score(a))[0];
  }
  if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }

  const estimate = (text) => 600 + text.split(/\s+/).length * 330; // ~180 words a minute
  const active = () => on && !!synth && !Sound.muted;

  // Speak one sentence; resolves when it has been said (or when it would have been, if speech is off,
  // blocked or broken: the tutorial uses this to pace itself either way).
  function speakOne(text, myGen) {
    return new Promise((resolve) => {
      if (myGen !== gen) return resolve();
      const est = estimate(text);
      if (!active()) return setTimeout(resolve, est);
      let done = false, started = false;
      const t0 = Date.now();
      const finish = () => { if (done) return; done = true; Sound.duck(false); resolve(); };
      // If the speech never really started (blocked before the first click, no voices, an error),
      // still take as long as reading it would, so the tutorial keeps its pace
      const giveUp = () => { if (!done) setTimeout(finish, Math.max(0, est - (Date.now() - t0))); };
      const u = window.__voiceUtterance = new SpeechSynthesisUtterance(text); // keep a reference: Chrome drops onend for collected utterances
      if (voice) u.voice = voice;
      u.lang = voice?.lang || 'en-US';
      u.rate = 1.02; u.pitch = 1;
      u.onstart = () => { started = true; Sound.duck(true); };
      let fallback = false;
      u.onend = u.onerror = () => { if (fallback) return; if (started) finish(); else { fallback = true; giveUp(); } };
      synth.speak(u);
      setTimeout(() => {
        if (started || fallback || done) return;
        fallback = true;
        try { synth.cancel(); } catch {}
        giveUp();
      }, 1500);
      setTimeout(finish, est * 2 + 3000);
    });
  }

  window.Voice = {
    get on() { return on; },
    get available() { return !!synth; },
    set(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} if (!on) this.stop(); },
    // say('One. Two.') or say(['One.', 'Two.']): queued after anything already being said
    say(text, { interrupt = false } = {}) {
      if (interrupt) this.stop();
      const parts = (Array.isArray(text) ? text : [text]).flatMap((t) => String(t).match(/[^.!?]+[.!?]*/g) || []).map((s) => s.trim()).filter(Boolean);
      const myGen = gen;
      queue = queue.then(() => parts.reduce((p, s) => p.then(() => speakOne(s, myGen)), Promise.resolve()));
      return queue;
    },
    stop() { gen++; queue = Promise.resolve(); try { synth?.cancel(); } catch {} Sound.duck(false); },
  };
})();
