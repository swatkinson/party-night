// Finds and validates the games in games/<slug>/. Shared by the server and `npm run check`.
const fs = require('fs');
const path = require('path');

const GAMES_DIR = path.join(__dirname, '..', 'games');
const SLUG = /^[a-z][a-z0-9-]{1,30}$/;
// Top-level paths the hub owns; a game can't use these as its slug
const RESERVED = new Set(['api', 'covers', 'menu', 'library', 'assets', 'static', 'socket-io', 'tv', 'play', 'pads', 'favicon']);

function slugs() {
  return fs.readdirSync(GAMES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_'))
    .map((d) => d.name)
    .sort();
}

// Returns { slug, dir, manifest, errors[] } for one game folder
function inspect(slug) {
  const dir = path.join(GAMES_DIR, slug);
  const errors = [];
  if (!SLUG.test(slug)) errors.push(`folder name "${slug}" must be lowercase letters, digits and dashes (2–31 chars, starting with a letter)`);
  if (RESERVED.has(slug)) errors.push(`"${slug}" is reserved by the hub`);

  let manifest = null;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
  } catch (e) {
    errors.push(`game.json is missing or not valid JSON (${e.message})`);
  }
  if (manifest) {
    const str = (k, max) => {
      if (typeof manifest[k] !== 'string' || !manifest[k].trim()) errors.push(`game.json: "${k}" must be a non-empty string`);
      else if (max && manifest[k].length > max) errors.push(`game.json: "${k}" is longer than ${max} characters`);
    };
    str('title', 40);
    str('by', 40);
    str('tagline', 90);
    str('description', 400);
    const p = manifest.players;
    if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isInteger) || p[0] < 1 || p[1] < p[0]) errors.push('game.json: "players" must be [min, max] whole numbers');
    if (!Number.isInteger(manifest.minutes) || manifest.minutes < 1) errors.push('game.json: "minutes" must be a whole number of minutes');
    if (!/^#[0-9a-fA-F]{6}$/.test(manifest.accent || '')) errors.push('game.json: "accent" must be a #rrggbb colour');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(manifest.added || '')) errors.push('game.json: "added" must be a YYYY-MM-DD date');
    for (const k of ['tv', 'phone']) {
      if (typeof manifest[k] !== 'string' || manifest[k].startsWith('/') || manifest[k].includes('..')) errors.push(`game.json: "${k}" must be a path relative to the game, like "tv" or "" (the game's root)`);
    }
    if (manifest.controllers !== undefined && typeof manifest.controllers !== 'boolean') errors.push('game.json: "controllers" must be true or false');
    if (manifest.tags !== undefined && !(Array.isArray(manifest.tags) && manifest.tags.every((t) => typeof t === 'string'))) errors.push('game.json: "tags" must be a list of strings');
  }

  const cover = path.join(dir, 'cover.svg');
  if (!fs.existsSync(cover)) errors.push('cover.svg is missing (a 600×900 portrait SVG)');
  else {
    const svg = fs.readFileSync(cover, 'utf8');
    if (!/<svg[^>]*viewBox="0 0 600 900"/.test(svg)) errors.push('cover.svg must have viewBox="0 0 600 900"');
    if (/<script|\son[a-z]+=|href="(https?:)?\/\//i.test(svg)) errors.push('cover.svg must not contain scripts, event handlers or external links');
    if (svg.length > 400_000) errors.push('cover.svg is over 400 KB');
  }
  if (!fs.existsSync(path.join(dir, 'server.js'))) errors.push('server.js is missing (it must export setup(ctx))');

  return { slug, dir, manifest, errors };
}

function all() {
  return slugs().map(inspect);
}

module.exports = { GAMES_DIR, RESERVED, slugs, inspect, all };
