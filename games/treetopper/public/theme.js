// The theme this page is showing. The server owns the choice; a page calls Theme.set when a message
// brings a new one. Everything themed is looked up through here at the moment it's drawn:
//   Theme.kinds  palettes, cutters, layouts and reactions (kinds.js)
//   Theme.words  what the pages say (words.js)
//   Theme.look   how things are drawn: themes/<theme>/{craft,tv,finale}.js each add their part
// Colours of the phone's pages are CSS variables in style.css, switched by <html data-theme>.
window.Theme = (() => {
  const root = document.documentElement, looks = { classic: {}, christmas: {} };
  const known = (t) => (Object.hasOwn(looks, t) ? t : 'classic');
  let name = known(root.dataset.theme); // the server writes the room's theme into the page
  const listeners = [];
  function apply() {
    root.dataset.theme = name;
    document.title = window.Words[name].title + (root.dataset.page === 'tv' ? ' (TV)' : '');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', window.Words[name].chrome);
  }
  apply();
  return {
    get name() { return name; },
    get kinds() { return window.Kinds.THEMES[name]; },
    get words() { return window.Words[name]; },
    get look() { return looks[name]; },
    add(theme, parts) { Object.assign(looks[theme], parts); },
    onChange(fn) { listeners.push(fn); },
    // Returns true when the theme really changed
    set(next) {
      if (next == null || known(next) === name) return false;
      name = known(next); apply();
      for (const fn of listeners) fn();
      return true;
    },
  };
})();
