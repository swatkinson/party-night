// Dev tool (not run by the game): turns tools/songs.txt into songs.json by finding each song's Apple
// track id with the iTunes Search API. Run it after editing songs.txt:
//   node games/taylor/tools/resolve-songs.js
// It keeps ids already in songs.json, so only new lines hit the network. Check the "?" lines it prints.
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'songs.txt');
const OUT = path.join(__dirname, '..', 'songs.json');

const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const BAD = /karaoke|tribute|cover|instrumental|made famous|in the style|originally performed|lullaby|8-bit|workout|piano|acoustic|live|remastered 20|sped up|slowed/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(term) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`https://itunes.apple.com/search?${new URLSearchParams({ term, entity: 'song', limit: '25', country: 'US' })}`);
    if (r.ok) return (await r.json()).results || [];
    await sleep(3000 * (i + 1));
  }
  throw new Error('search failed: ' + term);
}

(async () => {
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : [];
  const known = new Map(old.map((s) => [`${s.title}|${s.artist}`, s]));
  const lines = fs.readFileSync(SRC, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const out = [];
  const seen = new Set();
  for (const line of lines) {
    const [year, title, artist, searchArtist, pinned] = line.split('|').map((x) => x.trim());
    if (searchArtist === 'SKIP' || artist === 'SKIP') continue;
    const key = `${title}|${artist}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (pinned) { out.push({ id: Number(pinned), title, artist, year: Number(year) }); continue; }
    if (known.has(key)) { out.push(known.get(key)); continue; }
    const who = searchArtist || artist;
    const wantTitle = norm(title.replace(/\((?!.*remix).*?\)/i, ''));
    const results = await search(`${title.replace(/\(.*?\)/g, '')} ${who}`);
    await sleep(1500); // the Search API allows ~20 calls a minute
    const remix = /remix/i.test(title);
    // The same title exactly (ignoring "(feat. …)"), by the right artist, and not a remix, cover or karaoke track
    const ok = results.filter((t) => t.previewUrl && norm(t.artistName).includes(norm(who).split(' ').slice(0, 2).join(' '))
      && norm(t.trackName) === wantTitle && !BAD.test(t.trackName) && !BAD.test(t.collectionName || '')
      && (remix || (!/remix|mix\b|mashup|version/i.test(t.trackName) && !/remix|mashup/i.test(t.collectionName || ""))));
    // Prefer the plain track to a radio edit, then the earliest release (the original single or album)
    const edit = (t) => (/edit/i.test(t.trackName) ? 1 : 0);
    ok.sort((a, b) => edit(a) - edit(b) || (a.releaseDate || '').localeCompare(b.releaseDate || ''));
    const t = ok[0];
    if (!t) { console.log(`? ${year} ${title} — ${artist}: no match`); continue; }
    const y = Number((t.releaseDate || '').slice(0, 4));
    if (Math.abs(y - Number(year)) > 1) console.log(`? ${year} ${title} — ${artist}: Apple says ${y} (${t.trackName} / ${t.collectionName})`);
    out.push({ id: t.trackId, title, artist, year: Number(year) });
    process.stdout.write('.');
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + '\n');
  console.log(`\n${out.length} songs → ${path.relative(process.cwd(), OUT)}`);
})();
