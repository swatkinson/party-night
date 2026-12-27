// Writes cover.svg. Run: node games/forgery/design/make-cover.js
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..');
const Look = new Function(fs.readFileSync(path.join(dir, 'public/look.js'), 'utf8') + '; return Look;')();
const font = fs.readFileSync(path.join(dir, 'public/fonts/cinzel.woff2')).toString('base64');
const inner = (i) => Look.portrait(i).replace(/^<svg[^>]*>|<\/svg>$/g, '');
const F = { x: 78, y: 236, w: 444, h: 536 }, k = F.w / 101; // the canvas
const at = (i) => `<g transform="translate(${F.x} ${F.y}) scale(${k})">${inner(i)}</g>`;
// The tear runs from top right to bottom left and gapes in the middle
const top = `M${F.x} ${F.y} H${F.x + F.w} V${F.y + 62} L430 372 L352 430 L250 470 L168 560 L${F.x} 668Z`;
const low = `M${F.x + F.w} ${F.y + 66} L452 400 L400 498 L300 566 L196 604 L${F.x} 674 V${F.y + F.h} H${F.x + F.w}Z`;
const corner = (x, y) => `<circle cx="${x}" cy="${y}" r="30" fill="url(#g)" stroke="#6b4511" stroke-width="3"/><circle cx="${x}" cy="${y}" r="13" fill="#fff0b8" stroke="#8a5f1c" stroke-width="4"/>`;
fs.writeFileSync(path.join(dir, 'cover.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
<defs><style>@font-face{font-family:Cinzel;font-weight:400 900;src:url(data:font/woff2;base64,${font})}text{font-family:Cinzel,Georgia,serif;font-weight:900;text-anchor:middle}</style>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffeeb0"/><stop offset=".2" stop-color="#c08f32"/><stop offset=".36" stop-color="#8a5f1c"/><stop offset=".54" stop-color="#e8c465"/><stop offset=".72" stop-color="#9c6d22"/><stop offset=".9" stop-color="#f1d484"/><stop offset="1" stop-color="#8a5f1c"/></linearGradient>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-color="#fff2bd"/><stop offset=".5" stop-color="#dcae45"/><stop offset=".6" stop-color="#9a6b20"/><stop offset=".9" stop-color="#ecca6d"/></linearGradient>
<radialGradient id="l" cx=".5" cy=".5" r=".72"><stop stop-color="#3f7553"/><stop offset=".6" stop-color="#1d3a2c"/><stop offset="1" stop-color="#0b1711"/></radialGradient>
<pattern id="d" width="100" height="134" patternUnits="userSpaceOnUse"><path d="M50 6 q26 30 0 62 q-26 -32 0 -62z M50 68 q-30 4 -38 26 q22 5 38 -26 q30 4 38 26 q-22 5 -38 -26z M0 73 q26 30 0 61 M100 73 q-26 30 0 61" fill="none" stroke="#cfe3bf" stroke-opacity=".1" stroke-width="3"/></pattern>
<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="16" stdDeviation="14" flood-opacity=".65"/></filter><filter id="e"><feDropShadow dx="0" dy="7" stdDeviation="6" flood-opacity=".8"/></filter>
<clipPath id="a"><path d="${top}"/></clipPath><clipPath id="b"><path d="${low}"/></clipPath><clipPath id="c"><rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}"/></clipPath></defs>
<rect width="600" height="900" fill="url(#l)"/><rect width="600" height="900" fill="url(#d)"/>
<text x="300" y="133" font-size="104" textLength="528" lengthAdjust="spacingAndGlyphs" fill="#07100b" opacity=".8">FORGERY</text><text x="300" y="126" font-size="104" textLength="528" lengthAdjust="spacingAndGlyphs" fill="url(#t)">FORGERY</text>
<g filter="url(#s)"><rect x="${F.x - 44}" y="${F.y - 44}" width="${F.w + 88}" height="${F.h + 88}" rx="4" fill="url(#g)"/><rect x="${F.x - 30}" y="${F.y - 30}" width="${F.w + 60}" height="${F.h + 60}" fill="none" stroke="#6b4511" stroke-opacity=".6" stroke-width="4"/><rect x="${F.x - 9}" y="${F.y - 9}" width="${F.w + 18}" height="${F.h + 18}" fill="#4d320c"/></g>
${corner(F.x - 22, F.y - 22)}${corner(F.x + F.w + 22, F.y - 22)}${corner(F.x - 22, F.y + F.h + 22)}${corner(F.x + F.w + 22, F.y + F.h + 22)}
<g clip-path="url(#c)">${at(11)}<rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" fill="#000" opacity=".2"/>
<g filter="url(#e)"><g clip-path="url(#a)">${at(4)}</g></g><g filter="url(#e)"><g clip-path="url(#b)">${at(4)}</g></g>
<path d="M430 372 L352 430 L250 470 L168 560" fill="none" stroke="#fbf3df" stroke-width="5"/><path d="M452 400 L400 498 L300 566 L196 604" fill="none" stroke="#fbf3df" stroke-width="5"/></g>
<g transform="translate(300 846)"><rect x="-206" y="-34" width="412" height="62" rx="5" fill="url(#g)" stroke="#5f3f10" stroke-width="3"/><text y="10" font-size="30" textLength="350" lengthAdjust="spacingAndGlyphs" fill="#2f1f07">ONE OF THESE IS REAL</text></g>
</svg>
`);
