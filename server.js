import http from 'node:http';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { GAMES } from './games.js';
import { save, summary, usesSupabase } from './history.js';

const PORT = Number(process.env.PORT) || 3000;
const MAX_PLAYERS = 20;
const COLORS = ['#ff5a4e', '#1fb8ff', '#ffcf24', '#35c46a', '#ff4f9a', '#9b7bff', '#ff8a1f', '#12c2b0', '#c6e635', '#ff9fc6', '#8fd3ff', '#e0b080'];
const POINTS = [5, 3, 2];
const CATALOG = GAMES.map(({ id, name, bg, rule, min = 2 }) => ({ id, name, bg, rule, min }));
const fits = (game, n) => n >= (game.min || 2);
// Straff ein kan kjøpe til andre for poeng. Legg gjerne til fleire her.
const ITEMS = [
  { id: 'slurk', name: 'Slurk', one: 'slurk', many: 'slurkar', cost: 2, max: 10 }, // max: kor mange éin person kan få på ein kveld
  { id: 'shot', name: 'Shot', one: 'shot', many: 'shots', cost: 10, max: 2 },
];
// Profilbilete ligg berre i minnet, og blir sletta saman med lobbyen.
const faces = new Map(); // tilfeldig id -> JPEG
const MAX_FACE = 40000;
const setFace = (p, data) => {
  if (p.pic) faces.delete(p.pic.split('/').pop());
  p.pic = null;
  const b64 = typeof data === 'string' && data.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)?.[1];
  if (!b64) return;
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 100 || buf.length > MAX_FACE || buf.readUIntBE(0, 3) !== 0xffd8ff) return;
  const id = randomUUID();
  faces.set(id, buf);
  p.pic = `/face/${id}`;
};
const dropRoom = (room) => {
  stopGame(room);
  [...room.players, ...room.gone].forEach((p) => setFace(p, null));
  rooms.delete(room.code);
};

const EMPTY_ROOM_MS = 30 * 60 * 1000;
const rooms = new Map();

/* ---------- HTTP ---------- */

const lanIp = () => {
  const all = Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => list.map((i) => ({ ...i, name })))
    .filter((i) => i.family === 'IPv4' && !i.internal);
  return (all.find((i) => i.name.startsWith('en')) || all[0])?.address || 'localhost';
};
// Filene blir lesne éin gong ved oppstart, så skjerm og reglar alltid er frå same versjon.
// Mobilar som har ei gammal side open, ser at versjonen er ny og lastar på nytt.
const load = (f) => readFile(new URL(`./${f}`, import.meta.url), 'utf8');
const [html, js, css, rules] = await Promise.all(['public/index.html', 'public/app.js', 'public/style.css', 'games.js'].map(load));
const VERSION = createHash('sha256').update(html + js + css + rules).digest('hex').slice(0, 12);
const PAGE = [html.replace('__VERSION__', VERSION), 'text/html'];
const FILES = { '/app.js': [js, 'text/javascript'], '/style.css': [css, 'text/css'] };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (code, type, body) => {
    res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-cache' });
    res.end(body);
  };
  try {
    if (url.pathname === '/health') return send(200, 'text/plain', 'ok');
    if (url.pathname === '/api/history') return send(200, 'application/json', JSON.stringify({ catalog: CATALOG, items: ITEMS, ...await summary() }));
    if (url.pathname.startsWith('/face/')) {
      const pic = faces.get(url.pathname.slice(6));
      if (!pic) return send(404, 'text/plain', 'Finst ikkje');
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' });
      return res.end(pic);
    }
    if (url.pathname === '/qr') {
      const text = String(url.searchParams.get('u') || '').slice(0, 200);
      return send(200, 'image/svg+xml', await QRCode.toString(text, { type: 'svg', margin: 0, color: { dark: '#1b1436', light: '#0000' } }));
    }
    const file = FILES[url.pathname] || (/^\/([a-z]{4})?$/i.test(url.pathname) && PAGE);
    if (!file) return send(404, 'text/plain', 'Finst ikkje');
    send(200, file[1], file[0]);
  } catch (e) {
    console.error(e);
    send(500, 'text/plain', 'Feil');
  }
});

// Adressa andre mobilar skal bruke. "localhost" verkar berre på denne maskina.
const publicBase = (req) => {
  const host = req.headers.host || `localhost:${PORT}`;
  const proto = req.headers['x-forwarded-proto'] ?.split(',')[0].trim() === 'https' ? 'https' : 'http';
  return `${proto}://${/^(localhost|127\.|\[::1\])/.test(host) ? `${lanIp()}:${PORT}` : host}`;
};

/* ---------- Lobbyar ---------- */

const send = (p, msg) => { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(msg)); };

const newCode = () => {
  const abc = 'ABCDEFHJKLMNPRSTUVXYZ';
  let code;
  do code = Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join(''); while (rooms.has(code));
  return code;
};

const sync = (room) => {
  const { code, phase, hostId, game, results, startsIn } = room;
  const players = room.players.map(({ id, name, color, pic, score, bank, dry, ws }) => ({ id, name, color, pic, score, bank, dry, on: !!ws }));
  const tour = room.tour && { i: room.tour.i, of: room.tour.list.length, next: room.tour.list[room.tour.i] };
  room.players.forEach((p) => send(p, {
    t: 'room', me: p.id, code, phase, hostId, players, results, startsIn, tour,
    round: room.round, played: room.played, penalty: room.penalty, hits: room.hits, summary: room.summary,
    game: game?.id, playing: !!room.g?.players.includes(p),
  }));
};

const stopGame = (room) => {
  room.g?.timers.forEach(clearTimeout);
  room.g = null;
  clearTimeout(room.introTimer);
};

const startGame = (room, id) => {
  const active = room.players.filter((p) => p.ws);
  if (active.length < 2) return;
  let game = GAMES.find((x) => x.id === id);
  if (!game) {
    // Miks: tek leikane i tilfeldig rekkjefølgje, og alle éin gong før nokon kjem igjen.
    if (!room.bag?.length) room.bag = GAMES.filter((x) => x !== room.game);
    let options = room.bag.filter((x) => fits(x, active.length));
    if (!options.length) options = GAMES.filter((x) => x !== room.game && fits(x, active.length));
    game = options[randomInt(options.length)];
  }
  if (!fits(game, active.length)) return;
  room.bag = room.bag?.filter((x) => x !== game);
  stopGame(room);
  Object.assign(room, { game, phase: 'intro', results: null, startsIn: 5000 });
  sync(room);
  room.introTimer = setTimeout(() => play(room, game), room.startsIn);
};

const newEvening = (room) => {
  room.players.forEach((p) => Object.assign(p, { score: 0, bank: 0, wins: 0, got: {}, gave: {} }));
  Object.assign(room, { gone: [], hits: [], played: 0, tour: null, summary: null });
};

const startTour = (room, ids) => {
  const n = room.players.filter((p) => p.ws).length;
  const list = GAMES.filter((g) => Array.isArray(ids) && ids.includes(g.id) && fits(g, n)).map((g) => g.id);
  if (!list.length || n < 2) return;
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  newEvening(room);
  room.tour = { list, i: 0 };
  startGame(room, list[0]);
};

const nextInTour = (room) => {
  const n = room.players.filter((p) => p.ws).length, { list, i } = room.tour;
  if (n < 2) return;
  // Har nokon gått heim, hoppar vi over leikar som no har for få spelarar.
  while (list[i] && !fits(GAMES.find((g) => g.id === list[i]), n)) list.splice(i, 1);
  list[i] ? startGame(room, list[i]) : sync(room);
};

const buy = (room, p, m) => {
  const item = ITEMS.find((x) => x.id === m.item), to = room.players.find((q) => q.id === m.to);
  if (room.phase !== 'shop' || !room.penalty || !item || !to || to === p || p.bank < item.cost) return;
  if (item.max && room.hits.filter((x) => x.to === to.id && x.item === item.id).length >= item.max) return;
  p.bank -= item.cost;
  p.gave[item.id] = (p.gave[item.id] || 0) + 1;
  to.got[item.id] = (to.got[item.id] || 0) + 1;
  room.hits.push({ from: p.id, to: to.id, item: item.id });
  sync(room);
};

const value = (bag) => ITEMS.reduce((n, x) => n + (bag[x.id] || 0) * x.cost, 0);
// Etter siste leik: først ei strafferunde der alle brukar poenga sine, så oppsummeringa.
const wrapUp = (room) => {
  const canBuy = room.players.length > 1 && room.players.some((p) => p.bank >= Math.min(...ITEMS.map((x) => x.cost)));
  if (room.phase === 'shop' || !room.penalty || !canBuy) return finishEvening(room);
  Object.assign(room, { phase: 'shop', tour: null, hits: [] });
  sync(room);
};
const finishEvening = (room) => {
  const everyone = [...room.players, ...room.gone].sort((a, b) => b.score - a.score || b.wins - a.wins);
  room.summary = everyone.map(({ id, name, color, pic, score, wins, got, gave }) => ({
    id, name, color, pic, score, wins, got, gave, gotValue: value(got), gaveValue: value(gave),
    rank: 1 + everyone.filter((q) => q.score > score).length,
  }));
  room.phase = 'summary';
  room.tour = null;
  sync(room);
  save('kveld', room.summary.map((s) => ({ ...s, label: `${s.score} poeng`, pts: 0 })));
};

const play = (room, game) => {
  const players = room.players.filter((p) => p.ws);
  if (!fits(game, players.length)) { room.phase = 'lobby'; return sync(room); }
  let n = 0;
  const views = new Map();
  const g = room.g = {
    players, timers: new Set(), input: null, views,
    view(p, v) {
      views.set(p, { v: { ...v, n: ++n }, at: Date.now() });
      send(p, { t: 'view', v: { ...v, n }, age: 0 });
    },
    patch(p, data) {
      const cur = views.get(p);
      if (!cur) return;
      Object.assign(cur.v, data);
      send(p, { t: 'patch', n: cur.v.n, data });
    },
    after(ms, fn) {
      const id = setTimeout(() => {
        g.timers.delete(id);
        if (room.g === g) guard(room, fn);
      }, ms);
      g.timers.add(id);
    },
    finish(rows) {
      if (room.g !== g) return;
      stopGame(room);
      room.phase = 'results';
      room.round++;
      room.played++;
      if (room.tour) room.tour.i++;
      room.results = rows.map(({ p, rank, label }) => {
        const pts = POINTS[rank - 1] ?? 1;
        p.score += pts;
        p.bank += pts;
        p.wins += rank === 1;
        return { id: p.id, name: p.name, color: p.color, rank, label, pts };
      });
      sync(room);
      // Leikar alle har gått frå, høyrer ikkje heime i historikken.
      if (players.some((p) => p.ws)) save(game.id, room.results);
    },
  };
  room.phase = 'play';
  sync(room);
  guard(room, () => game.start(g));
};

// Ein feil i éin leik skal ikkje ta ned heile serveren.
const guard = (room, fn) => {
  try { fn(); } catch (e) {
    console.error(`Feil i ${room.game?.id}:`, e);
    stopGame(room);
    room.phase = 'lobby';
    if (room.tour && ++room.tour.i >= room.tour.list.length) room.tour = null;
    sync(room);
  }
};

const removePlayer = (room, p) => {
  room.players = room.players.filter((q) => q !== p);
  clearTimeout(p.goneTimer);
  // Poeng og straff blir hugsa, både til oppsummeringa og om dei kjem att.
  if (room.played) room.gone.push(p);
  else setFace(p, null);
  if (!room.players.length) {
    if (!room.gone.length) return dropRoom(room);
    clearTimeout(room.emptyTimer);
    room.emptyTimer = setTimeout(() => {
      if (!room.players.length) dropRoom(room);
    }, EMPTY_ROOM_MS);
    room.emptyTimer.unref();
    return;
  }
  ensureHost(room);
  sync(room);
};

const ensureHost = (room) => {
  if (!room.players.length) return;
  if (!room.players.find((p) => p.id === room.hostId)?.ws) {
    room.hostId = (room.players.find((p) => p.ws) || room.players[0]).id;
  }
};

const join = (ws, m, base) => {
  const code = String(m.code || '').toUpperCase();
  let room = rooms.get(code);
  const fail = (text) => ws.send(JSON.stringify({ t: 'nope', text }));
  let p = room?.players.find((q) => m.token && q.token === m.token);
  const comeBack = (q) => {
    if (!q || room.players.length >= MAX_PLAYERS || room.players.some((x) => x.name === q.name)) return;
    room.gone = room.gone.filter((x) => x !== q);
    room.players.push(q);
    return q;
  };
  p ||= comeBack(room?.gone.find((q) => m.token && q.token === m.token));
  if (!p) {
    let name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 12);
    if (m.t === 'rejoin') return fail('');
    if (!name) return fail('Skriv inn eit namn først.');
    if (m.t === 'create') {
      room = { code: newCode(), players: [], phase: 'lobby', game: null, results: null, round: 0, penalty: true };
      newEvening(room);
      rooms.set(room.code, room);
    } else if (!room) return fail('Fann ingen lobby med den koden.');
    // Skannar nokon koden på nytt etter å ha mista nettet, får dei plassen sin att.
    p = room.players.find((q) => !q.ws && q.name === name) || comeBack(room.gone.find((q) => q.name === name));
    if (!p) {
      if (room.players.length >= MAX_PLAYERS) return fail('Lobbyen er full.');
      for (let i = 2, orig = name; room.players.some((q) => q.name === name); i++) name = `${orig} ${i}`;
      const used = room.players.map((q) => q.color);
      const color = COLORS.find((c) => !used.includes(c)) || COLORS[room.players.length % COLORS.length];
      p = { id: randomUUID().slice(0, 8), token: randomUUID(), name, color, dry: false, score: 0, bank: 0, wins: 0, got: {}, gave: {} };
      room.players.push(p);
      room.hostId ||= p.id;
    }
  }
  clearTimeout(p.goneTimer);
  const old = p.ws;
  p.ws = ws;
  if (old && old !== ws) old.close(4000);
  ensureHost(room);
  send(p, { t: 'hello', code: room.code, token: p.token, games: CATALOG, items: ITEMS, url: `${base}/${room.code}` });
  sync(room);
  const view = room.g?.views.get(p);
  if (view) send(p, { t: 'view', v: view.v, age: Date.now() - view.at });
  return { room, p };
};

const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });
wss.on('error', () => {});
wss.on('connection', (ws, req) => {
  const base = publicBase(req);
  let me = null;
  ws.send(JSON.stringify({ t: 'version', v: VERSION }));
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!me) {
      if (['create', 'join', 'rejoin'].includes(m.t)) me = join(ws, m, base) || null;
      return;
    }
    const { room, p } = me;
    if (p.ws !== ws) return;
    if (m.t === 'in') {
      const g = room.g;
      // Trykk som høyrer til ein skjerm som alt er bytt ut, tel ikkje.
      if (g?.input && g.views.get(p)?.v.n === m.n) guard(room, () => g.input(p, m));
    } else if (m.t === 'leave') {
      me = null;
      p.ws = null;
      removePlayer(room, p);
    } else if (m.t === 'buy') {
      buy(room, p, m);
    } else if (m.t === 'face') {
      setFace(p, m.data);
      sync(room);
    } else if (m.t === 'dry') {
      p.dry = !!m.on;
      sync(room);
    } else if (p.id === room.hostId) {
      if (m.t === 'tour' && room.phase === 'lobby') startTour(room, m.games);
      if (m.t === 'next' && ['lobby', 'results'].includes(room.phase) && room.tour?.i < room.tour?.list.length) nextInTour(room);
      if (m.t === 'finish' && room.played && ['lobby', 'results', 'shop'].includes(room.phase)) wrapUp(room);
      if (m.t === 'penalty') { room.penalty = !!m.on; sync(room); }
      if (m.t === 'start' && ['lobby', 'results'].includes(room.phase) && !room.tour) startGame(room, m.game);
      if (m.t === 'lobby' && room.phase !== 'play') {
        if (room.phase === 'summary') newEvening(room);
        stopGame(room); room.phase = 'lobby'; room.results = null; sync(room); }
    }
  });
  ws.on('close', () => {
    if (!me || me.p.ws !== ws) return;
    const { room, p } = me;
    p.ws = null;
    sync(room);
    // Skjermlås og nettbrot er vanleg: byt vert etter 5 s, fjern spelaren etter 90 s.
    p.goneTimer = setTimeout(() => {
      ensureHost(room);
      sync(room);
      p.goneTimer = setTimeout(() => removePlayer(room, p), 85000);
    }, 5000);
  });
});
setInterval(() => wss.clients.forEach((ws) => {
  if (!ws.alive) return ws.terminate();
  ws.alive = false;
  ws.ping();
}), 10000).unref();

server.listen(PORT, () => {
  console.log(`\n  Mobilfest køyrer!\n  På denne maskina:  http://localhost:${PORT}\n  På mobilane:       http://${lanIp()}:${PORT}  (same wifi)\n  Historikk:         ${usesSupabase ? 'Supabase' : 'lokal fil'}\n`);
});
server.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.error(`\n  Port ${PORT} er oppteken. Mobilfest køyrer truleg alt: http://localhost:${PORT}\n`);
  process.exit(1);
});
