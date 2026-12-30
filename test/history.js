// Prøver Supabase-lagringa mot ein liten falsk Supabase, også når nettet feilar.
import http from 'node:http';
import assert from 'node:assert/strict';
const rows = [{ id: 'gammal', played_at: '2026-12-01T20:00:00Z', game: 'bomb', results: [{ name: 'KARI', color: '#fff', rank: 1, label: '', pts: 5 }] }];
let failNext = 0;
const fake = http.createServer(async (req, res) => {
  assert.equal(req.headers.apikey, 'sb_secret_test');
  assert.equal(req.headers.authorization, undefined);
  let body = '';
  for await (const c of req) body += c;
  if (failNext-- > 0) { res.writeHead(503); return res.end('nede'); }
  if (req.method === 'POST') { rows.unshift(JSON.parse(body)); res.writeHead(201); return res.end(); }
  res.end(JSON.stringify(rows));
});
await new Promise((r) => fake.listen(0, r));
process.env.SUPABASE_URL = `http://localhost:${fake.address().port}/`;
process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
failNext = 1; // første lesing feilar
const quiet = console.error;
console.error = () => {};
const { save, summary } = await import('../history.js');
await new Promise((r) => setTimeout(r, 200));
failNext = 0;
const before = await summary();
assert.equal(before.total, 1);
failNext = 1; // første lagring feilar, og blir prøvd på nytt
await save('bomb', [{ id: 'x', name: 'Kari', color: '#000', rank: 1, label: 'Sist igjen!', pts: 5 }, { id: 'y', name: 'Ola', color: '#111', rank: 2, label: '', pts: 3 }]);
console.error = quiet;
assert.equal(rows.length, 2);
assert.equal(rows[0].results[0].id, undefined);
const s = await summary();
assert.equal(s.total, 2);
assert.deepEqual([s.people[0].name, s.people[0].games, s.people[0].wins, s.people[0].points], ['Kari', 2, 2, 10]);
fake.close();
console.log('✓ Supabase-lagring, nye forsøk og statistikk per namn');
