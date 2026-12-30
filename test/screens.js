// Teiknar kvar einaste mobilskjerm med ein liten falsk nettlesar, og feilar om ein kastar feil.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { GAMES } from '../games.js';

class Node {
  constructor(tag = '') { this.tag = tag; this.children = []; this.dataset = {}; this.style = { setProperty() {} }; this.classList = { add() {}, remove() {}, toggle() {} }; this.clientHeight = 600; this.on = {}; }
  append(...k) { this.children.push(...k); }
  replaceChildren(...k) { this.children = k; }
  setAttribute() {} remove() {} addEventListener(t, f) { (this.on[t] ||= []).push(f); }
  set innerHTML(v) { assert.ok(!/undefined/.test(v), 'manglar ikon'); }
  get content() { return { firstChild: new Node('svg') }; }
  set textContent(v) { this.children = [v]; }
  get textContent() { return this.children.map((c) => c?.textContent ?? String(c)).join(''); }
}
const app = new Node('main');
const doc = {
  createElement: (t) => new Node(t), getElementById: (id) => id === 'app' ? app : id === 'net' ? new Node() : null,
  querySelector: () => ({ content: 'x' }), body: new Node('body'), addEventListener() {},
};
const storage = { getItem: () => null, setItem() {}, removeItem() {} };
class WS { constructor() { this.readyState = 1; } send() {} }
const ctx = vm.createContext({
  document: doc, location: { pathname: '/', protocol: 'http:', host: 'x' }, history: { replaceState() {} }, navigator: {}, performance, console, URL,
  sessionStorage: storage, localStorage: storage, WebSocket: WS, addEventListener() {}, removeEventListener() {}, scrollTo() {},
  requestAnimationFrame: () => 0, cancelAnimationFrame() {}, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
});
vm.runInContext(readFileSync(new URL('../public/app.js', import.meta.url), 'utf8') + `
;globalThis.T = { handle, setHist: (x) => { hist = x; render(); }, setAim: (x) => { aim = x; render(); }, setMode: (x) => { mode = x; render(); } };`, ctx);
const { T } = ctx;

const items = [{ id: 'slurk', name: 'Slurk', one: 'slurk', many: 'slurkar', cost: 1 }, { id: 'shot', name: 'Shot', one: 'shot', many: 'shots', cost: 5, max: 1 }];
const games = GAMES.map(({ id, name, bg, rule }) => ({ id, name, bg, rule }));
const [a, b, c] = ['Kari', 'Ola', 'Per'].map((name, i) => ({ id: `p${i}`, name, color: '#fff', score: 5 - i, bank: 5, dry: i === 0, on: true }));
const players = [a, b, c];
let n = 0;
const ok = (what, has) => {
  const text = app.textContent;
  assert.ok(text, `${what}: tom skjerm`);
  assert.ok(!/undefined|NaN|\[object|\bnull\b/.test(text), `${what}: ${text}`);
  if (has) assert.ok(text.includes(has), `${what} manglar «${has}»: ${text}`);
  n++;
};
const room = (x) => T.handle({ t: 'room', me: 'p0', hostId: 'p0', code: 'ABCD', phase: 'lobby', players, round: 1, played: 0, penalty: true, hits: [], playing: true, ...x });
T.handle({ t: 'hello', code: 'ABCD', token: 't', games, items, url: 'http://x/ABCD' });

room({}); ok('lobby', 'Spel alle');
T.setMode('one'); ok('éin leik', 'Start tilfeldig leik');
room({ tour: { i: 1, of: 3, next: 'mole' } }); ok('turnering i lobbyen', 'Neste: Muldvarpen (2 av 3)');
room({ hostId: 'p1' }); ok('gjest i lobbyen', 'Ola vel');
const res = players.map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: i + 1, label: 'x', pts: 1 }));
const hits = [{ from: 'p1', to: 'p0', item: 'slurk' }, { from: 'p1', to: 'p0', item: 'slurk' }, { from: 'borte', to: 'p2', item: 'shot' }];
for (const g of games) { room({ phase: 'intro', game: g.id, startsIn: 5000 }); ok(`intro ${g.id}`, g.name); room({ phase: 'results', game: g.id, results: res, hits }); ok(`resultat ${g.id}`, 'Du må ta 2 slurkar (alkoholfritt)'); }
T.setAim('p1'); ok('butikk', '5 p');
for (const hostId of ['p0', 'p1']) for (const tour of [{ i: 1, of: 2, next: 'mole' }, { i: 2, of: 2 }]) { room({ phase: 'results', game: 'bomb', results: res, tour, hostId }); ok('resultat i turnering'); }
const summary = players.map((p, i) => ({ ...p, rank: i + 1, wins: 1, got: i ? { shot: i } : {}, gave: i ? {} : { shot: 3 }, gotValue: i * 5, gaveValue: i ? 0 : 15 }));
room({ phase: 'summary', summary }); ok('oppsummering', 'Per fekk mest straff');
room({ phase: 'summary', summary: summary.map((p) => ({ ...p, gotValue: 0, gaveValue: 0 })) }); ok('oppsummering utan straff', 'vann kvelden');
T.setHist({}); ok('historikk hentar');
T.setHist({ failed: true }); ok('historikk feila');
T.setHist({ data: { total: 0 } }); ok('tom historikk');
const row = { id: '1', at: '2026-12-30T12:00:00Z', results: [{ name: 'Kari', rank: 1, label: 'x', got: { shot: 2 } }] };
T.setHist({ data: { total: 1, catalog: games, items, people: [{ name: 'Kari', color: '#fff', games: 1, wins: 1, points: 5, by: { bomb: { games: 1, wins: 1 } }, got: { shot: 2 } }], games: [{ ...row, game: 'bomb' }, { ...row, game: 'kveld' }] } });
ok('historikk', 'fekk 2 shots');
T.setHist(null);

const views = [
  ...['wait', 'go', 'early', 'done'].map((phase) => ({ k: 'react', phase, r: 1, of: 3, ms: 200 })), { k: 'react', phase: 'reveal', ms: 1, best: { ...b, ms: 1 } }, { k: 'react', phase: 'reveal', ms: 1, miss: true, best: null },
  { k: 'bomb', phase: 'hold', from: b, targets: [b, c] }, { k: 'bomb', phase: 'hold', targets: [b] }, { k: 'bomb', phase: 'safe', holder: b, sent: true }, ...[true, false].flatMap((me) => ['bomb', 'word'].map((k) => ({ k, phase: 'boom', me, who: b, left: 2 }))),
  ...['hold', 'watch'].flatMap((phase) => [{ mine: false, last: { word: 'ELG', who: b, need: 2, ms: 7000 }, votes: 1 }, { mine: true, last: { word: 'ELG', who: a, need: 2, ms: 7000 } }, { back: true }].map((x) => ({ k: 'word', phase, prompt: { text: 'Dyr' }, holder: b, left: 2, ...x }))),
  { k: 'ball', phase: 'in', travel: 1000, lives: 1 }, { k: 'ball', phase: 'idle', to: b, lives: 0, threw: true }, { k: 'ball', phase: 'miss', me: true, who: a, why: 'for sein', lives: 1 }, { k: 'ball', phase: 'miss', who: b, why: 'for sein', dead: true, lives: 1 },
  { k: 'chain', phase: 'show', len: 3 }, { k: 'chain', phase: 'repeat', len: 3, done: 1 }, { k: 'chain', phase: 'ok', len: 3 }, ...['slow', 'wrong'].map((why) => ({ k: 'chain', phase: 'fail', who: b, expected: c, why })),
  ...['mole', 'pig'].map((kind) => ({ k: 'mole', phase: 'up', kind, pts: 0, x: 1, y: 1, dur: 1 })), ...[undefined, 'hit', 'ouch', 'missed', 'dodged'].map((last) => ({ k: 'mole', phase: 'empty', pts: 0, last })),
  ...['p0', 'p1'].map((id) => ({ k: 'slap', i: 0, of: 14, dur: 1, pts: 0, target: players.find((p) => p.id === id), cells: [a, b, null, c] })), ...[5, 0].map((x) => ({ k: 'tomato', me: 'p0', everyone: players, lives: { p0: x, p1: 5, p2: 0 }, max: 5, load: 1, fly: 1 })),
  { k: 'taps', dur: 8000 }, { k: 'clock', phase: 'run', target: 6000, hide: 2000 }, { k: 'clock', phase: 'stopped' }, { k: 'stroop', phase: 'q', i: 1, of: 10, word: 'raud', ink: 'blå', options: ['raud'] }, { k: 'stroop', phase: 'done' },
];
room({ phase: 'play', game: 'bomb', playing: false }); ok('ventar på neste leik');
assert.deepEqual([...new Set(views.map((v) => v.k))].sort(), games.map((g) => g.id).sort());
const patches = { slap: [{ result: 'hit', pts: 5 }, { result: 'wrong', pts: 5 }, { slapper: b }], tomato: [{ incoming: { id: 1, from: b, x: 5, y: 5 } }, { lives: { p0: 4, p1: 5, p2: 0 }, splat: { id: 'p0', from: b } }, { lives: { p0: 0, p1: 4, p2: 0 }, splat: { id: 'p1', from: a } }] };
for (const v of views) {
  for (const data of patches[v.k] || []) { T.handle({ t: 'view', v: { ...v, n: 1 }, age: 0 }); T.handle({ t: 'patch', n: 1, data }); ok(`${v.k} ${Object.keys(data)}`); } T.handle({ t: 'view', v: { ...v, n: 1 }, age: 0 }); ok(`${v.k} ${v.phase}`); }
console.log(`✓ ${n} skjermar blir teikna utan feil`);
