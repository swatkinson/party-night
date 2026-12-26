// Which theme the page wears. The server decides (`theme` in every view); the words, art and sounds are
// in themes/<name>.js and the colours in style.css under body[data-theme]. Shared by TV and phone.
window.Theme = (() => {
  const body = document.body, screen = body.classList.contains('tv') ? 'tv' : 'phone';
  let name = '';
  // Also marks the phase on the body, which decides how much of the backdrop shows
  function apply(next, phase) {
    body.dataset.phase = phase;
    if (next === name || !THEMES[next]) return;
    name = next;
    body.dataset.theme = name;
    document.getElementById('backdrop').innerHTML = THEMES[name].backdrop[screen];
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = THEMES[name].chrome;
  }
  // The lobby switch: both pages wire up #theme themselves
  const switchHtml = (hint = '') => `<button class="theme-switch" id="theme" role="switch" aria-checked="${name === 'christmas'}">${hint}<span>Christmas mode</span><span class="on-off">${name === 'christmas' ? 'On' : 'Off'}</span><span class="track"></span></button>`;
  return { apply, switchHtml, get now() { return THEMES[name]; }, other: () => (name === 'christmas' ? 'classic' : 'christmas') };
})();
