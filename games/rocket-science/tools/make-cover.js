#!/usr/bin/env node
// Draws cover.svg from the game's own art: node games/rocket-science/tools/make-cover.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const window = {};
new Function('window', fs.readFileSync(path.join(root, 'public/art.js'), 'utf8'))(window); // art.js is a browser script
const { rocket, planet } = window.Art;
const b64 = (f) => fs.readFileSync(path.join(root, f)).toString('base64');
const inline = (svg) => svg.replace(/href="relics\/([a-z-]+\.svg)"/g, (_, f) => `href="data:image/svg+xml;base64,${b64(`public/relics/${f}`)}"`).replace(/ class="[^"]*"/g, '');
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stars = Array.from({ length: 90 }, () => `<circle cx="${Math.round(rnd() * 600)}" cy="${Math.round(rnd() * 900)}" r="${(rnd() * 1.8 + 0.5).toFixed(1)}" opacity="${(0.3 + rnd() * 0.6).toFixed(2)}"/>`).join('');
const relics = ['geography.svg', 'animals.svg', 'songs.svg', 'food.svg', 'history.svg', 'brain-teasers.svg'];
const title = (dy, fill) => `<g fill="${fill}" font-family="Bagel, Georgia, serif" text-anchor="middle" transform="translate(300 ${dy})"><text y="146" font-size="146">Rocket</text><text y="262" font-size="137"${fill === '#fff' ? ' fill="#ffcf3f"' : ''}>Science</text></g>`;
fs.writeFileSync(path.join(root, 'cover.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900">
<defs><style>@font-face{font-family:Bagel;src:url(data:font/woff2;base64,${b64('public/fonts/BagelFatOne.woff2')}) format('woff2')}</style>
<linearGradient id="sky" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#1a1147"/><stop offset=".55" stop-color="#4a2f9e"/><stop offset="1" stop-color="#8b4bd0"/></linearGradient></defs>
<rect width="600" height="900" fill="url(#sky)"/><g fill="#fff">${stars}</g>
<g transform="translate(505 395)">${planet(1, 62)}</g><g transform="translate(70 480)">${planet(4, 44)}</g>
<circle cx="300" cy="1220" r="470" fill="#ef4b56"/><circle cx="300" cy="1220" r="470" fill="none" stroke="#120c2e" stroke-width="6"/><g fill="#c23745"><ellipse cx="130" cy="850" rx="52" ry="19"/><ellipse cx="455" cy="838" rx="70" ry="22"/><ellipse cx="300" cy="880" rx="38" ry="12"/></g>
<g transform="translate(310 545) rotate(14) scale(3.35)">${inline(rocket(2, { relics, flame: true, badge: false }))}</g>
${title(18, '#120c2e')}${title(10, '#6247cf')}${title(0, '#fff')}
</svg>
`);
console.log(`cover.svg: ${Math.round(fs.statSync(path.join(root, 'cover.svg')).size / 1024)} KB`);
