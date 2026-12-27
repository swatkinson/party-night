// Cleaning, comparing and rewording what players type.
const { TEXT_MAX } = require('./config');

// One line of visible text: no control or direction-changing characters, no piles of accents
const plain = (v, max) => Array.from((typeof v === 'string' ? v.slice(0, 2000) : '').normalize('NFC')
  .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/[​‎‏‪-‮⁠-⁯﻿]/g, '')
  .replace(/(\p{M})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()).slice(0, max).join('').trim();
const visible = (s) => /[\p{L}\p{N}\p{S}\p{P}]/u.test(s);

// How an answer hangs on the wall. Everyone's looks alike, so typing habits don't give anyone away.
function tidy(v) {
  const s = plain(v, TEXT_MAX).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase();
  return (s.replace(/[\s.,!?;:…]+$/u, '') || s).trim();
}

const FILLER = new Set('a an the my your their our his her its some any very really so just probably definitely maybe i im id ill me it is was be being been am are would of for to in on at and with by from that this there getting got get having have had like'.split(' '));
const NUMBERS = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' };
const stem = (w) => {
  if (w.length > 5) w = w.replace(/ing$/, '').replace(/(.)\1$/, '$1');
  if (w.length > 4) w = w.replace(/(ed|es)$/, '').replace(/([^s])s$/, '$1');
  else if (w.length === 4) w = w.replace(/([^s])s$/, '$1');
  return w.length > 3 ? w.replace(/e$/, '') : w;
};
// Two answers with the same key say the same thing
function key(s) {
  const words = s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return s.replace(/\s/g, '');
  const kept = words.filter((w) => !FILLER.has(w));
  return (kept.length ? kept : words).map((w) => NUMBERS[w] || stem(w)).join(' ');
}

// Player-written questions have one wording. This makes the "you" version the artist sees, or keeps
// their name where swapping in "you" would break the grammar.
const FLIP = { does: 'do', is: 'are', has: 'have', was: 'were', "doesn't": "don't", "isn't": "aren't", "hasn't": "haven't", "wasn't": "weren't" };
const KEEP = 'do|did|would|will|could|can|should|might|about|of|for|to|with|by|at|on|make|makes|give|gives|describe|describes|get|gets|if';
const you = (q) => q
  .replace(/\{name\}['’]s/g, 'your')
  .replace(/\b(does|is|has|was|doesn't|isn't|hasn't|wasn't) \{name\}/gi, (_m, v) => { const f = FLIP[v.toLowerCase()]; return (v[0] === v[0].toLowerCase() ? f : f[0].toUpperCase() + f.slice(1)) + ' you'; })
  .replace(new RegExp(`\\b(${KEEP}) \\{name\\}(?=\\W|$)(?! (?:is|has|was|does)\\b)`, 'gi'), (m, v, at, all) => (v.toLowerCase() === 'if' && /^ \w+s\b/.test(all.slice(at + m.length)) ? m : `${v} you`))
  .replace(/^your\b/, 'Your');
const named = (q, name) => q.replace(/\{name\}/g, () => name);

module.exports = { plain, visible, tidy, key, you, named };
