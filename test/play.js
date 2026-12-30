// Spelar alle leikane med fire robotspelarar mot ein ekte server.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { GAMES } from '../games.js';

const PORT = 3999, URL = `ws://localhost:${PORT}`;
const hfile = join(mkdtempSync(join(tmpdir(), 'mobilfest-')), 'h.jsonl');
const srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT, HISTORY_FILE: hfile, SUPABASE_URL: '', SUPABASE_SECRET_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
let errors = '';
srv.stderr.on('data', (d) => { errors += d; });
await new Promise((r) => srv.stdout.once('data', r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, what) => {
  const t = Date.now();
  while (!fn()) { if (Date.now() - t > ms) throw new Error(`Tidsavbrot: ${what}`); await sleep(20); }
};

const answers = {}; // teiknaren «ropar» ordet til dei andre robotane
const bot = (skill, key) => {
  const b = { room: null, hello: null, nope: null, views: 0 };
  const act = (v) => {
    const send = (ms, x) => setTimeout(() => b.ws.send(JSON.stringify({ t: 'in', n: v.n, ...x })), ms);
    if (v.k === 'react' && v.phase === 'go') send(150 + skill * 80, { ms: 150 + skill * 80 });
    if (v.k === 'bomb' && v.phase === 'hold') send(400, { to: v.targets[0].id });
    if (v.k === 'word' && v.phase === 'hold') {
      const ok = (v.prompt.start || 'X') + Array.from({ length: 6 }, () => 'ABDEFGHIKLMNO'[Math.floor(Math.random() * 13)]).join('') + (v.prompt.has || '');
      send(900, { word: ok.toLowerCase() });
    }
    if (v.phase === 'vote') send(100 + skill * 50, { to: v.people[skill === 3 ? 1 : 0].id });
    if (v.k === 'bluff' && v.phase === 'hint' && v.mine) send(300, { done: 1 });
    if (v.k === 'tug' && v.phase === 'pull') [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach((i) => send(i * 500, { c: i * (3 + skill) }));
    if (v.k === 'draw' && v.phase === 'draw') { answers[key] = v.word; send(100, { go: 1, c: 1, p: [1, 2, 3, 4] }); }
    if (v.k === 'draw' && v.phase === 'guess') setTimeout(() => { if (skill === 3) b.ws.send(JSON.stringify({ t: 'in', n: v.n, guess: 'feil' })); send(skill === 3 ? 500 : 0, { guess: answers[key].toLowerCase() }); }, 500 + skill * 200);
    if (v.k === 'slap') {
      const right = v.cells.findIndex((c) => c?.id === v.target.id), wrong = v.cells.findIndex((c) => c && c.id !== v.target.id);
      send(150 + skill * 150, { c: skill === 3 ? wrong : right, ms: 150 + skill * 150 });
    }
    if (v.k === 'tomato') {
      const id = setInterval(() => {
        if (b.v !== v || b.room.phase !== 'play') return clearInterval(id);
        const foe = v.everyone.find((p) => p.id !== v.me && v.lives[p.id]);
        if (foe) b.ws.send(JSON.stringify({ t: 'in', n: v.n, to: foe.id }));
      }, 900);
    }
    if (v.k === 'ball' && v.phase === 'in') { const e = Math.random() < 0.75 ? 0 : 400; send(v.travel + e, { ms: v.travel + e }); }
    if (v.k === 'mole' && v.phase === 'up' && (v.kind === 'mole' || skill === 3)) send(200 + skill * 100, { ms: 200 + skill * 100 });
    if (v.k === 'taps') send(7000, { c: 40 + skill * 10 });
    if (v.k === 'clock' && v.phase === 'run') send(v.target + skill * 200, { ms: v.target + skill * 200 });
    if (v.k === 'stroop' && v.phase === 'q') { if (skill === 3 && v.i === 2) send(50, { a: 'feil' }); send(skill === 3 && v.i === 2 ? 1400 : 200 + skill * 50, { a: v.ink }); }
  };
  b.open = (msg) => new Promise((res) => {
    b.ws = new WebSocket(URL);
    b.ws.on('open', () => { b.ws.send(JSON.stringify(msg)); });
    b.ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.t === 'hello') b.hello = m;
      if (m.t === 'nope') { b.nope = m.text; res(b); }
      if (m.t === 'room') { b.room = m; res(b); }
      if (m.t === 'view') { b.views++; b.v = m.v; if (!b.manual) act(m.v); }
      if (m.t === 'patch' && b.v?.n === m.n) Object.assign(b.v, m.data);
    });
  });
  return b;
};

const playOne = async (game) => {
  const bots = [0, 1, 2, 3].map((i) => bot(i, game.id));
  await bots[0].open({ t: 'create', name: 'Kari' });
  const code = bots[0].room.code;
  for (const b of bots.slice(1)) await b.open({ t: 'join', code: code.toLowerCase(), name: 'Ola' });
  await until(() => bots[0].room.players.length === 4, 2000, 'alle i lobbyen');
  assert.deepEqual(bots[0].room.players.map((p) => p.name), ['Kari', 'Ola', 'Ola 2', 'Ola 3']);
  bots[1].ws.send(JSON.stringify({ t: 'start', game: game.id })); // ikkje vert: skal ignorerast
  await sleep(100);
  assert.equal(bots[0].room.phase, 'lobby');
  bots[0].ws.send(JSON.stringify({ t: 'start', game: game.id }));
  await until(() => bots.every((b) => b.room.phase === 'results'), 180000, game.id);
  const r = bots[0].room.results;
  assert.equal(r.length, 4);
  assert.equal(r[0].rank, 1);
  assert.ok(r.every((x) => x.label && !/NaN|undefined/.test(x.label)));
  if (['react', 'clock', 'stroop', 'slap'].includes(game.id)) assert.equal(r[0].name, 'Kari');
  if (game.id === 'tug') assert.deepEqual(r.map((x) => x.rank), [1, 1, 3, 3]);
  if (game.id === 'draw') assert.ok(r.every((x) => parseInt(x.label) > 100), 'alle får poeng for å gjette og teikne');
  if (game.id === 'taps') assert.equal(r[0].name, 'Ola 3');
  if (['mole', 'slap'].includes(game.id)) assert.equal(r[3].name, 'Ola 3');
  console.log(`✓ ${game.name}: ${r.map((x) => `${x.rank}. ${x.name} (${x.label})`).join(', ')}`);
  bots.forEach((b) => b.ws.close());
};

const reconnect = async () => {
  const a = bot(0, 'rc'), b = bot(1, 'rc'), c = bot(2, 'rc');
  await a.open({ t: 'create', name: 'A' });
  const code = a.room.code;
  await b.open({ t: 'join', code, name: 'B' });
  a.ws.send(JSON.stringify({ t: 'start', game: 'clock' }));
  await until(() => b.v, 8000, 'klokka i gang');
  await c.open({ t: 'join', code, name: 'C' });
  assert.equal(c.room.playing, false, 'den som kjem seint, ventar');
  b.ws.terminate();
  const before = b.views;
  await b.open({ t: 'rejoin', code, token: b.hello.token });
  await until(() => b.views > before, 1000, 'skjermen tilbake');
  assert.equal(a.room.players.length, 3);
  a.ws.terminate();
  await until(() => b.room.hostId === b.room.me, 8000, 'ny vert');
  const d = bot(0, 'rc');
  await d.open({ t: 'join', code: 'QQQQ', name: 'D' });
  assert.match(d.nope, /Fann ingen lobby/);
  [b, c, d].forEach((x) => x.ws.close());
  console.log('✓ Nettbrot, sein spelar, nytt vertskap og feil kode');
};

const wordRules = async () => {
  const bots = [0, 1, 2].map((i) => bot(i, 'wr'));
  await bots[0].open({ t: 'create', name: 'A' });
  for (const b of bots.slice(1)) await b.open({ t: 'join', code: bots[0].room.code, name: 'B' });
  bots.forEach((b) => { b.manual = true; });
  bots[0].ws.send(JSON.stringify({ t: 'start', game: 'word' }));
  await until(() => bots.every((b) => b.v), 8000, 'ordbomba i gang');
  const say = (b, x) => b.ws.send(JSON.stringify({ t: 'in', n: b.v.n, ...x }));
  const holder = () => bots.find((b) => b.v.phase === 'hold');
  const a = holder(), { start = 'X', has = '' } = a.v.prompt, w = start + 'OLO' + has;
  say(a, { word: 'x' });
  await until(() => a.v.err === 'For kort', 1000, 'for kort ord');
  if (start !== 'X' || has) { say(a, { word: 'qqq' }); await until(() => /^Må/.test(a.v.err), 1000, 'feil bokstav'); }
  say(a, { typing: 'hei<b>' });
  await until(() => bots.every((b) => b === a || b.v.typed === 'HEIB'), 1000, 'dei andre ser det som blir skrive');
  say(a, { word: w });
  await until(() => holder() && holder() !== a, 1000, 'bomba vidare');
  const c = holder(), other = bots.find((b) => b !== a && b !== c);
  say(c, { word: w });
  await until(() => c.v.err === 'Alt brukt', 1000, 'brukt ord');
  say(a, { veto: 1 }); // kan ikkje dømme sitt eige ord
  say(c, { veto: 1 });
  say(c, { veto: 1 }); // éi stemme per person
  await sleep(200);
  assert.equal(holder(), c);
  assert.equal(other.v.votes, 1);
  say(other, { veto: 1 });
  await until(() => a.v.phase === 'hold' && a.v.back, 1000, 'bomba tilbake');
  bots.forEach((b) => b.ws.close());
  console.log('✓ Ordbomba: bokstavkrav, brukte ord og «Tull!»');
};

const skipsGone = async () => {
  const bots = [0, 1, 2].map((i) => bot(i, 'sg'));
  bots.forEach((b) => { b.manual = true; });
  await bots[0].open({ t: 'create', name: 'A' });
  for (const b of bots.slice(1)) await b.open({ t: 'join', code: bots[0].room.code, name: 'B' });
  bots[0].ws.send(JSON.stringify({ t: 'start', game: 'word' }));
  await until(() => bots.every((b) => b.v), 8000, 'ordbomba i gang');
  const holder = bots.find((b) => b.v.phase === 'hold');
  const [gone, stay] = bots.filter((b) => b !== holder);
  gone.ws.terminate();
  await sleep(200);
  const pass = (b, w) => b.ws.send(JSON.stringify({ t: 'in', n: b.v.n, word: (b.v.prompt.start || '') + w + (b.v.prompt.has || '') }));
  // Fleire sendingar, så bomba må ha passert den fråverande.
  for (const [i, [from, to]] of [[holder, stay], [stay, holder], [holder, stay], [stay, holder]].entries()) {
    pass(from, 'OLO' + 'ABCD'[i]);
    await until(() => to.v.phase === 'hold', 1000, 'bomba hoppar over den som er borte');
  }
  [holder, stay].forEach((b) => b.ws.close());
  console.log('✓ Ordbomba hoppar over dei som har mista nettet');
};

const evening = async () => {
  const names = ['Per', 'Pål', 'Espen'];
  const bots = names.map((_, i) => bot(i, 'tour'));
  await bots[0].open({ t: 'create', name: names[0] });
  const code = bots[0].room.code;
  for (const i of [1, 2]) await bots[i].open({ t: 'join', code, name: names[i] });
  const say = (b, m) => b.ws.send(JSON.stringify(m));
  const get = (name) => bots[0].room.players.find((p) => p.name === name);
  say(bots[1], { t: 'dry', on: true });
  say(bots[1], { t: 'tour', games: ['taps'] }); // ikkje vert
  say(bots[0], { t: 'tour', games: ['taps', 'clock', 'finst-ikkje'] });
  await until(() => bots.every((b) => b.room.phase === 'results'), 40000, 'første leik i turneringa');
  assert.deepEqual([bots[0].room.tour.i, bots[0].room.tour.of], [1, 2]);
  assert.equal(get('Pål').dry, true);
  say(bots[0], { t: 'buy', to: bots[1].room.me, item: 'slurk' }); // ikkje mellom leikane
  await sleep(150);
  assert.equal(bots[0].room.hits.length, 0);
  say(bots[0], { t: 'start', game: 'mole' }); // turneringa bestemmer rekkjefølgja
  say(bots[0], { t: 'next' });
  await until(() => bots.every((b) => b.room.phase === 'results' && b.room.tour.i === 2), 40000, 'andre leik');
  assert.equal(bots[0].room.tour.next, undefined);
  // Ein som går heim, er framleis med i oppsummeringa.
  const quitter = bots[2], quitScore = get('Espen').score;
  say(quitter, { t: 'leave' });
  await until(() => bots[0].room.players.length === 2, 1000, 'Espen gjekk');
  say(bots[0], { t: 'finish' });
  await until(() => bots[1].room.phase === 'shop', 1000, 'strafferunda');
  const bank = (b) => bots[0].room.players.find((p) => p.id === b.room.me).bank;
  const [rich, victim] = [bots[0], bots[1]].sort((x, y) => bank(y) - bank(x)), had = bank(rich);
  assert.ok(had >= 2);
  say(rich, { t: 'buy', to: rich.room.me, item: 'slurk' });   // seg sjølv
  say(rich, { t: 'buy', to: victim.room.me, item: 'song' });  // finst ikkje lenger
  for (let i = 0; i < 9; i++) say(rich, { t: 'buy', to: victim.room.me, item: 'slurk' }); // går tom for poeng
  await sleep(200);
  const sips = Math.floor(had / 2);
  assert.deepEqual([bots[0].room.hits.length, bank(rich)], [sips, had % 2]);
  say(bots[1], { t: 'finish' }); // ikkje vert
  await sleep(100);
  assert.equal(bots[0].room.phase, 'shop');
  say(bots[0], { t: 'finish' });
  await until(() => bots[1].room.phase === 'summary', 1000, 'oppsummeringa');
  const s = bots[1].room.summary;
  assert.equal(s.length, 3);
  assert.equal(s.find((p) => p.name === 'Espen').score, quitScore);
  assert.equal(s.reduce((n, p) => n + p.gotValue, 0), sips * 2);
  assert.equal(s.find((p) => p.id === victim.room.me).got.slurk, sips);
  assert.ok(s[0].score >= s[1].score && s[1].score >= s[2].score);
  quitter.ws.close();
  await quitter.open({ t: 'join', code, name: 'Espen' });
  assert.equal(get('Espen').score, quitScore);
  say(bots[0], { t: 'lobby' });
  await until(() => bots[0].room.phase === 'lobby', 1000, 'ny kveld');
  assert.ok(bots[0].room.players.every((p) => !p.score && !p.bank));
  bots.forEach((b) => b.ws.close());
  console.log('✓ Turnering, straff, oppsummering og ny kveld');
};

const selfies = async () => {
  const a = bot(0, 'pic'), b = bot(1, 'pic');
  await a.open({ t: 'create', name: 'A' });
  await b.open({ t: 'join', code: a.room.code, name: 'B' });
  const face = (data) => a.ws.send(JSON.stringify({ t: 'face', data }));
  const pic = () => b.room.players.find((p) => p.name === 'A').pic;
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(9000, 7)]);
  const as = (type, buf) => `data:${type};base64,${buf.toString('base64')}`;
  for (const bad of [as('image/svg+xml', Buffer.from('<svg/>')), as('image/jpeg', Buffer.from('<script>')), as('image/jpeg', Buffer.from([1])), as('image/jpeg', Buffer.concat([jpg, Buffer.alloc(34000)])), 'http://x/y.jpg', 7]) face(bad);
  await sleep(200);
  assert.ok(!pic(), 'ugyldige bilete blir avviste');
  face(as('image/jpeg', jpg));
  await until(pic, 1000, 'biletet hos dei andre');
  const url = `http://localhost:${PORT}${pic()}`, res = await fetch(url);
  assert.equal(res.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), jpg);
  [a, b].forEach((x) => x.ws.send(JSON.stringify({ t: 'leave' })));
  await sleep(200);
  assert.equal((await fetch(url)).status, 404, 'biletet er sletta med lobbyen');
  [a, b].forEach((x) => x.ws.close());
  console.log('✓ Selfie: delt, kontrollert og sletta med lobbyen');
};

const blocking = async () => {
  const bots = [0, 1].map((i) => bot(i, 'blk'));
  bots.forEach((b) => { b.manual = true; });
  await bots[0].open({ t: 'create', name: 'A' });
  await bots[1].open({ t: 'join', code: bots[0].room.code, name: 'B' });
  bots[0].ws.send(JSON.stringify({ t: 'start', game: 'tomato' }));
  await until(() => bots.every((b) => b.v), 8000, 'tomatkrig i gang');
  const [a, b] = bots, say = (x, m) => x.ws.send(JSON.stringify({ t: 'in', n: x.v.n, ...m }));
  say(a, { to: b.room.me });
  await until(() => b.v.incoming, 1000, 'tomaten på veg');
  say(a, { block: b.v.incoming.id }); // berre den som blir kasta på, kan stoppe han
  say(b, { block: b.v.incoming.id });
  await sleep(1800);
  assert.equal(a.v.lives[b.room.me], 5, 'blokkert');
  say(a, { to: b.room.me });
  say(a, { to: b.room.me }); // må lade først
  await until(() => a.v.splat, 2500, 'treff');
  await sleep(300);
  assert.equal(b.v.lives[b.room.me], 4);
  bots.forEach((x) => x.ws.close());
  console.log('✓ Tomatkrig: kast, blokk og lading');
};

const start = async (key, n, game) => {
  const bots = Array.from({ length: n }, (_, i) => bot(i, key));
  bots.forEach((b) => { b.manual = true; });
  await bots[0].open({ t: 'create', name: 'A' });
  for (const b of bots.slice(1)) await b.open({ t: 'join', code: bots[0].room.code, name: 'B' });
  bots[0].ws.send(JSON.stringify({ t: 'start', game }));
  return bots;
};
const say = (b, m) => b.ws.send(JSON.stringify({ t: 'in', n: b.v.n, ...m }));

const secrets = async () => {
  const bots = await start('sec', 4, 'bluff');
  await until(() => bots.every((b) => b.v?.phase === 'card'), 8000, 'bløffen i gang');
  const liar = bots.find((b) => b.v.word === null), honest = bots.filter((b) => b !== liar);
  assert.equal(new Set(honest.map((b) => b.v.word)).size, 1);
  assert.ok(honest[0].v.word && honest.length === 3, 'berre éin manglar ordet');
  for (let i = 0; i < 4; i++) {
    await until(() => bots.every((b) => b.v.phase === 'hint') && bots.some((b) => b.v.mine), 9000, 'hint');
    const now = bots.find((b) => b.v.mine), n = now.v.n;
    say(bots.find((b) => b !== now), { done: 1 }); // berre den som har turen
    await sleep(100);
    assert.equal(now.v.n, n);
    say(now, { done: 1 });
    await until(() => now.v.n !== n, 1000, 'neste tur');
  }
  await until(() => bots.every((b) => b.v.phase === 'vote'), 1000, 'røysting');
  say(liar, { to: liar.room.me }); // kan ikkje røyste på seg sjølv
  await sleep(100);
  assert.equal(liar.v.voted, 0);
  honest.forEach((b) => say(b, { to: liar.room.me }));
  await sleep(100);
  say(honest[0], { to: honest[1].room.me }); // berre éi røyst
  say(liar, { to: honest[0].room.me });
  await until(() => bots.every((b) => b.v.phase === 'reveal'), 2000, 'avsløring');
  assert.deepEqual([liar.v.caught, liar.v.plus, ...honest.map((b) => b.v.plus)], [true, 0, 2, 2, 2]);
  bots.forEach((b) => b.ws.close());
  console.log('✓ Bløffen: hemmeleg ord, turar og røysting');
};

const sketch = async () => {
  const bots = await start('dr', 3, 'draw');
  await until(() => bots.every((b) => b.v?.lines), 8000, 'teikning i gang');
  const d = bots.find((b) => b.v.phase === 'draw'), [x, y] = bots.filter((b) => b !== d), first = d.v.word;
  assert.ok(!('word' in x.v), 'ordet er hemmeleg');
  say(d, { swap: 1 });
  await until(() => d.v.word !== first, 1000, 'nytt ord');
  await sleep(100);
  const word = d.v.word;
  say(x, { go: 1, c: 0, p: [1, 1] }); // berre teiknaren teiknar
  for (const bad of [{ go: 1, c: 9, p: [1, 1] }, { go: 1, c: 0, p: [1] }, { go: 1, c: 0, p: ['a', 1] }, { p: [1, 1] }]) say(d, bad);
  say(d, { go: 1, c: 1, p: [-5, 20.4] });
  say(d, { p: [2000, 40] });
  say(d, { swap: 1 }); // for seint å byte
  say(d, { guess: word });
  await until(() => x.v.ink && !x.v.ink.go, 1000, 'streken');
  assert.deepEqual(x.v.ink.p, [1000, 40]);
  assert.equal(d.v.word, word);
  y.ws.terminate();
  await y.open({ t: 'rejoin', code: y.hello.code, token: y.hello.token });
  await until(() => y.v.lines.length, 1000, 'heile teikninga tilbake');
  assert.deepEqual(y.v.lines, [{ c: 1, p: [0, 20, 1000, 40] }]);
  say(x, { guess: 'qqq' });
  await until(() => y.v.feed?.text === 'QQQ', 1000, 'feil gjett blir vist');
  await sleep(350);
  say(x, { guess: word });
  await until(() => x.v.right, 1000, 'rett svar');
  await sleep(100);
  assert.equal(y.v.feed.text, null, 'svaret blir ikkje røpt');
  say(y, { guess: word });
  await until(() => bots.every((b) => b.v.phase === 'reveal'), 2000, 'fasit');
  assert.ok(d.v.plus > 100 && x.v.plus >= y.v.plus);
  bots.forEach((b) => b.ws.close());
  console.log('✓ Teikn og gjett: strekar, nettbrot, hemmeleg ord og poeng');
};

const tooFew = async () => {
  const [a, b] = await start('few', 2, 'bluff');
  await sleep(200);
  assert.equal(a.room.phase, 'lobby', 'Bløffen treng tre');
  a.ws.send(JSON.stringify({ t: 'tour', games: ['bluff', 'likely', 'clock'] }));
  await until(() => b.room.phase === 'intro', 1000, 'turnering');
  assert.deepEqual([b.room.game, b.room.tour.of], ['clock', 1]);
  [a, b].forEach((x) => x.ws.close());
  console.log('✓ Leikar som treng fleire spelarar, blir hoppa over');
};

let bad = 0;
await Promise.all([...GAMES.map((g) => playOne(g)), reconnect(), wordRules(), skipsGone(), evening(), selfies(), blocking(), secrets(), sketch(), tooFew()].map((p) => p.catch((e) => { bad++; console.error('✗', e.message); })));
try {
  const s = await (await fetch(`http://localhost:${PORT}/api/history`)).json();
  assert.equal(s.total, GAMES.length + 2);
  assert.equal(s.games.filter((g) => g.game === 'kveld').length, 1);
  assert.equal(s.people.reduce((n, p) => n + (p.got.slurk || 0), 0) > 0, true);
  assert.equal(readFileSync(hfile, 'utf8').trim().split('\n').length, GAMES.length + 3);
  const kari = s.people.find((p) => p.name === 'Kari');
  assert.equal(kari.games, GAMES.length);
  assert.equal(kari.wins, s.games.filter((g) => g.results.some((r) => r.name === 'Kari' && r.rank === 1)).length);
  console.log('✓ Historikk: alle spela er lagra og talde');
} catch (e) { bad++; console.error('✗ Historikk:', e.message); }
if (errors) { bad++; console.error(errors); }
srv.kill();
process.exit(bad ? 1 : 0);
