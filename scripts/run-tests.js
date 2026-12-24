// Runs the hub tests plus every game's tests (games/<slug>/test/*.test.js) with node's test runner.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const files = [];
const add = (dir) => fs.existsSync(dir) && fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).forEach((f) => files.push(path.join(dir, f)));
add(path.join(root, 'test'));
for (const g of fs.readdirSync(path.join(root, 'games'))) add(path.join(root, 'games', g, 'test'));
const only = process.argv.slice(2);
const pick = only.length ? files.filter((f) => only.some((o) => f.includes(`${path.sep}${o}${path.sep}`) || f.includes(o))) : files;
delete process.env.OPENROUTER_API_KEY; // tests must never call Jev (docs/adr/0007)
const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-force-exit', ...pick], { stdio: 'inherit', cwd: root });
process.exit(r.status ?? 1);
