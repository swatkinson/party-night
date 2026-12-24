// Name That Carol: the relay must behave like the Go relay in James's exe (see games/carol/server.js).
const test = require('node:test');
const assert = require('node:assert');
const { startHub } = require('../../../test/helpers');

// Minimal server-sent-events reader over fetch
function sse(hub, p) {
  const ctrl = new AbortController();
  const msgs = [];
  const waiters = [];
  const ready = fetch(hub.url + p, { signal: ctrl.signal }).then(async (res) => {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
            const data = chunk.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
            if (!data) continue;
            const m = JSON.parse(data);
            msgs.push(m);
            for (const w of [...waiters]) if (w.test(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
          }
        }
      } catch {}
    })();
    return res;
  });
  return {
    ready,
    next: (test, label = '') => new Promise((resolve, reject) => {
      const hit = msgs.find(test);
      if (hit) { msgs.splice(msgs.indexOf(hit), 1); return resolve(hit); }
      waiters.push({ test, resolve });
      setTimeout(() => reject(new Error(`timed out waiting for ${label}; got `  + JSON.stringify(msgs))), 3000);
    }),
    close: () => ctrl.abort(),
  };
}

const PHONE = 'a1b2c3d4e5f60718293a4b5c';
const post = (hub, p, body) => hub.get(p, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

test('carol: pages, fonts and info are served inside a room', async (t) => {
  const hub = await startHub({ only: ['carol'] });
  t.after(hub.close);
  const R = '/carol/' + (await hub.createRoom('carol'));
  for (const p of ['/', '/tv', '/qrcode.js', '/f/abril.woff2']) assert.strictEqual((await hub.get(R + p)).status, 200, p);
  const tv = await (await hub.get(R + '/tv')).text();
  assert.doesNotMatch(tv, /(src|href)="\/|url\(\/|fetch\("\/|EventSource\("\//, 'TV page has no root-absolute URLs');
  const info = await (await hub.get(R + '/info')).json();
  assert.strictEqual(info.app, 'carolparty-v3c');
  assert.strictEqual(info.ips.length, 1);
});

test('carol: phone ↔ TV messages, roster, bye and replaced', async (t) => {
  const hub = await startHub({ only: ['carol'] });
  t.after(hub.close);
  const R = '/carol/' + (await hub.createRoom('carol'));

  // no TV yet: the phone is told to wait
  assert.strictEqual((await post(hub, R + '/up', { id: PHONE, d: { t: 'hi', name: 'Ana' } })).status, 503);
  assert.strictEqual((await hub.get(R + '/events?id=nope')).status, 400);

  const phone = sse(hub, `${R}/events?id=${PHONE}`);
  await phone.ready;
  const tv = sse(hub, R + '/tv/events');
  t.after(() => { phone.close(); tv.close(); });
  const roster = await tv.next((m) => m.t === 'roster', 'roster');
  assert.deepStrictEqual(roster.ids, [PHONE]);

  assert.strictEqual((await post(hub, R + '/up', { id: PHONE, d: { t: 'hi', name: 'Ana' } })).status, 204);
  assert.deepStrictEqual(await tv.next((m) => m.t === 'msg', 'msg'), { t: 'msg', id: PHONE, d: { t: 'hi', name: 'Ana' } });

  await post(hub, R + '/down', [{ to: PHONE, d: { t: 'view', v: { stage: 'lobby' } } }]);
  assert.deepStrictEqual(await phone.next((m) => m.t === 'view', 'view'), { t: 'view', v: { stage: 'lobby' } });

  phone.close();
  assert.deepStrictEqual(await tv.next((m) => m.t === 'bye', 'bye'), { t: 'bye', id: PHONE });

  const tv2 = sse(hub, R + '/tv/events');
  t.after(() => tv2.close());
  await tv.next((m) => m.t === 'replaced', 'replaced');
  await tv2.next((m) => m.t === 'roster', 'roster2');
});

test('carol: rooms are separate', async (t) => {
  const hub = await startHub({ only: ['carol'] });
  t.after(hub.close);
  const A = '/carol/' + (await hub.createRoom('carol'));
  const B = '/carol/' + (await hub.createRoom('carol'));
  const tvA = sse(hub, A + '/tv/events');
  const tvB = sse(hub, B + '/tv/events');
  t.after(() => { tvA.close(); tvB.close(); });
  await tvA.next((m) => m.t === 'roster', 'rosterA');
  await tvB.next((m) => m.t === 'roster', 'rosterB');
  assert.strictEqual((await post(hub, B + '/up', { id: PHONE, d: { t: 'hi', name: 'Bo' } })).status, 204);
  assert.strictEqual((await tvB.next((m) => m.t === 'msg', 'msgB')).d.name, 'Bo');
  await assert.rejects(tvA.next((m) => m.t === 'msg' || m.t === 'replaced', 'nothing in A'), /timed out/);
});
