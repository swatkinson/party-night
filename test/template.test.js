// The starter template must always scaffold into a game that passes the checks and its own tests.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const games = require('../lib/games');

const SLUG = 'zz-template-check';
const root = path.join(__dirname, '..');
const dir = path.join(root, 'games', SLUG);

test('templates/game scaffolds a working game', (t) => {
  fs.rmSync(dir, { recursive: true, force: true });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const made = spawnSync(process.execPath, ['scripts/new-game.js', SLUG, 'Template Check', 'CI'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(made.status, 0, made.stderr);
  assert.deepStrictEqual(games.inspect(SLUG).errors, []);
  const leftovers = spawnSync('grep', ['-rl', '__[A-Z]*__', dir], { encoding: 'utf8' }).stdout.trim();
  assert.strictEqual(leftovers, '', 'no placeholders left');
  const run = spawnSync(process.execPath, ['--test', '--test-force-exit', path.join(dir, 'test', 'game.test.js')], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(run.status, 0, run.stdout + run.stderr);
});
