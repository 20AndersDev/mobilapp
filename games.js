import { LIKELY, SECRETS, DRAWINGS } from './content.js';

// Alle leikane. Kvar leik er { id, name, bg, rule, start(g) }, og eventuelt min (færrast spelarar, elles 2).
// `g` kjem frå server.js:
//   g.players            spelarane i runda
//   g.view(p, v)         byt skjerm hos éin spelar (v.k vel skjerm i public/app.js)
//   g.patch(p, data)     oppdater skjermen utan å byte han
//   g.after(ms, fn)      timer som blir stoppa når leiken er slutt
//   g.input = (p, m)=>{} får trykk frå mobilane
//   g.finish(rows)       rows: [{ p, rank, label }]

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const face = (p) => ({ id: p.id, name: p.name, color: p.color });
const sec = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s';

// Reaksjonstid blir målt på mobilen, så tregt nett ikkje gir dårlegare tid.
// Serveren godtek berre tider som er mogleg ut frå når skjermen vart sendt.
const fair = (ms, sentAt) => {
  const max = Date.now() - sentAt;
  const n = Number(ms);
  return Number.isFinite(n) ? Math.min(max, Math.max(n, max - 1200, 0)) : max;
};

// Sorterer på score (lågast først) og gir lik plass ved likt.
const ranked = (rows) => {
  rows.sort((a, b) => a.score - b.score);
  rows.forEach((r, i) => {
    r.rank = i && rows[i - 1].score === r.score ? rows[i - 1].rank : i + 1;
  });
  return rows;
};

// For leikar der folk ryk ut éin etter éin.
const knockout = (players, out, alive, winLabel = 'Sist igjen!') =>
  ranked(players.map((p) => alive.includes(p)
    ? { p, score: 0, label: winLabel }
    : { p, score: out.length - out.indexOf(p), label: `Røyk ut som nr. ${out.indexOf(p) + 1}` }));

const react = {
  id: 'react', name: 'Grønt lys', bg: '#ff5a4e',
  rule: 'Trykk så fort skjermen blir grøn. Trykkjer du for tidleg, får du straffetid.',
  start(g) {
    const ROUNDS = 3, PENALTY = 1500;
    const total = new Map(g.players.map((p) => [p, 0]));
    const round = (r) => {
      const times = new Map();
      let goAt = 0, over = false;
      g.players.forEach((p) => g.view(p, { k: 'react', phase: 'wait', r, of: ROUNDS }));
      const end = () => {
        if (over) return;
        over = true;
        g.players.forEach((p) => {
          if (!times.has(p)) times.set(p, PENALTY);
          total.set(p, total.get(p) + times.get(p));
        });
        const best = [...times].sort((a, b) => a[1] - b[1])[0];
        g.players.forEach((p) => g.view(p, {
          k: 'react', phase: 'reveal', ms: Math.round(times.get(p)), miss: times.get(p) >= PENALTY,
          best: best[1] < PENALTY ? { ...face(best[0]), ms: Math.round(best[1]) } : null,
        }));
        g.after(2600, () => r < ROUNDS ? round(r + 1) : g.finish(ranked(g.players.map((p) => {
          const avg = Math.round(total.get(p) / ROUNDS);
          return { p, score: avg, label: `${avg} ms i snitt` };
        }))));
      };
      g.input = (p, m) => {
        if (over || times.has(p)) return;
        times.set(p, goAt ? Math.min(PENALTY, fair(m.ms, goAt)) : PENALTY);
        g.view(p, { k: 'react', phase: goAt ? 'done' : 'early', ms: Math.round(times.get(p)) });
        if (times.size === g.players.length) g.after(500, end);
      };
      g.after(rand(1800, 5500), () => {
        if (over) return;
        goAt = Date.now();
        g.players.filter((p) => !times.has(p)).forEach((p) => g.view(p, { k: 'react', phase: 'go' }));
        g.after(2000, end);
      });
    };
    round(1);
  },
};

const bomb = {
  id: 'bomb', name: 'Bomba', bg: '#ff8a1f',
  rule: 'Får du bomba på skjermen, trykk på ein ven for å sende ho vidare. Ingen veit når ho smell.',
  start(g) {
    let alive = [...g.players], holder, heldSince = 0, live = false;
    const out = [];
    const give = (to, from) => {
      holder = to;
      heldSince = Date.now();
      g.players.forEach((p) => {
        if (p === to) {
          g.view(p, { k: 'bomb', phase: 'hold', from: from && face(from), targets: shuffle(alive.filter((q) => q !== p)).map(face) });
        } else {
          g.view(p, { k: 'bomb', phase: 'safe', sent: p === from, out: !alive.includes(p), holder: face(to), left: alive.length });
        }
      });
    };
    const round = () => {
      live = true;
      give(pick(alive), null);
      g.after(rand(7000, 16000), () => {
        live = false;
        const loser = holder;
        alive = alive.filter((p) => p !== loser);
        out.push(loser);
        g.players.forEach((p) => g.view(p, { k: 'bomb', phase: 'boom', me: p === loser, who: face(loser), left: alive.length }));
        g.after(2800, () => alive.length > 1 ? round() : g.finish(knockout(g.players, out, alive)));
      });
    };
    g.input = (p, m) => {
      if (!live || p !== holder || Date.now() - heldSince < 300) return;
      const to = alive.find((q) => q.id === m.to);
      if (to && to !== p) give(to, p);
    };
    round();
  },
};

const ball = {
  id: 'ball', name: 'Ballen', bg: '#1fb8ff',
  rule: 'Ballen flyg frå mobil til mobil. Trykk akkurat når han treff ringen. To bom og du er ute.',
  start(g) {
    const lives = new Map(g.players.map((p) => [p, 2]));
    let alive = [...g.players], to, sentAt, travel = 1700, open = false, token = 0;
    const out = [], WINDOW = 230;
    const serve = (from) => {
      const mine = ++token;
      const others = alive.filter((p) => p !== from);
      to = pick(others);
      const t = Math.round(travel * rand(0.85, 1.15));
      sentAt = Date.now();
      open = true;
      g.players.forEach((p) => g.view(p, p === to
        ? { k: 'ball', phase: 'in', travel: t, window: WINDOW, from: from && face(from), lives: lives.get(p) }
        : { k: 'ball', phase: 'idle', threw: p === from, to: face(to), lives: lives.get(p) }));
      g.after(t + WINDOW + 500, () => { if (open && mine === token) miss('for sein'); });
      g.input = (p, m) => {
        if (!open || p !== to) return;
        const err = fair(m.ms, sentAt) - t;
        if (Math.abs(err) > WINDOW) return miss(err < 0 ? 'for tidleg' : 'for sein');
        travel = Math.max(600, travel * 0.94);
        serve(p);
      };
    };
    const miss = (why) => {
      open = false;
      const who = to;
      lives.set(who, lives.get(who) - 1);
      const dead = lives.get(who) === 0;
      if (dead) { alive = alive.filter((p) => p !== who); out.push(who); }
      travel = Math.min(1700, travel * 1.25);
      g.players.forEach((p) => g.view(p, { k: 'ball', phase: 'miss', me: p === who, who: face(who), why, dead, lives: lives.get(p) }));
      g.after(2000, () => alive.length > 1 ? serve(null) : g.finish(knockout(g.players, out, alive)));
    };
    serve(null);
  },
};

const mole = {
  id: 'mole', name: 'Muldvarpen', bg: '#35c46a',
  rule: 'Muldvarpen hoppar mellom mobilane. Trykk på han når han er hos deg, men aldri på piggsvinet.',
  start(g) {
    const TURNS = 7, n = g.players.length;
    const gap = Math.max(220, 800 - 60 * n);
    const st = new Map(g.players.map((p) => [p, {
      pts: 0, hits: 0, up: null, freeAt: 0,
      kinds: shuffle(['mole', 'mole', 'mole', 'mole', 'mole', 'pig', 'pig']),
    }]));
    const empty = (p, last) => g.view(p, { k: 'mole', phase: 'empty', pts: st.get(p).pts, last });
    g.players.forEach((p) => empty(p));
    const show = (p, turn) => {
      const s = st.get(p), kind = s.kinds[turn], dur = 1150 - turn * 60;
      const up = s.up = { kind, dur, at: Date.now() };
      s.freeAt = Date.now() + dur + 250;
      g.view(p, { k: 'mole', phase: 'up', kind, dur, pts: s.pts, x: rand(15, 85), y: rand(20, 80) });
      if (kind === 'mole') g.players.forEach((q) => { if (q !== p && !st.get(q).up) g.patch(q, { where: face(p) }); });
      g.after(dur + 200, () => { if (s.up === up) { s.up = null; empty(p, kind === 'mole' ? 'missed' : 'dodged'); } });
    };
    g.input = (p, m) => {
      const s = st.get(p);
      if (!s.up) return;
      const { kind, dur, at } = s.up;
      s.up = null;
      if (kind === 'mole') {
        s.hits++;
        s.pts += 100 + Math.round(50 * Math.max(0, 1 - fair(m.ms, at) / dur));
      } else s.pts -= 100;
      empty(p, kind === 'mole' ? 'hit' : 'ouch');
    };
    let t = 900, prev = null;
    for (let turn = 0; turn < TURNS; turn++) {
      const bag = shuffle(g.players);
      if (bag[0] === prev && n > 1) bag.push(bag.shift());
      prev = bag[n - 1];
      for (const p of bag) {
        g.after(t, () => {
          const wait = st.get(p).freeAt - Date.now();
          wait > 0 ? g.after(wait, () => show(p, turn)) : show(p, turn);
        });
        t += gap * rand(0.8, 1.2);
      }
    }
    g.after(t + 2600, () => g.finish(ranked(g.players.map((p) => {
      const s = st.get(p);
      return { p, score: -s.pts, label: `${s.pts} poeng, ${s.hits} av 5` };
    }))));
  },
};

const taps = {
  id: 'taps', name: 'Tappekampen', bg: '#ff4f9a',
  rule: 'Trykk så mange gonger du klarer på åtte sekund. Bruk gjerne fleire fingrar.',
  start(g) {
    const DUR = 8000, t0 = Date.now();
    const count = new Map(g.players.map((p) => [p, 0]));
    g.players.forEach((p) => g.view(p, { k: 'taps', dur: DUR }));
    g.input = (p, m) => {
      const c = Math.floor(Number(m.c)) || 0;
      const max = Math.ceil((Date.now() - t0) / 1000 * 30) + 5;
      count.set(p, Math.max(count.get(p), Math.min(c, max)));
    };
    const tick = () => {
      const [p, c] = [...count].sort((a, b) => b[1] - a[1])[0];
      if (c) g.players.forEach((q) => g.patch(q, { lead: { ...face(p), c } }));
      if (Date.now() - t0 < DUR) g.after(400, tick);
    };
    g.after(400, tick);
    g.after(DUR + 900, () => g.finish(ranked(g.players.map((p) => ({ p, score: -count.get(p), label: `${count.get(p)} trykk` })))));
  },
};

const clock = {
  id: 'clock', name: 'Stopp klokka', bg: '#c6e635',
  rule: 'Klokka forsvinn etter to sekund. Tel inni deg, og stopp så nær måltida du klarer.',
  start(g) {
    const target = Math.round(rand(5, 10)) * 1000, t0 = Date.now(), stop = new Map();
    let over = false;
    g.players.forEach((p) => g.view(p, { k: 'clock', phase: 'run', target, hide: 2000 }));
    const end = () => {
      if (over) return;
      over = true;
      g.finish(ranked(g.players.map((p) => stop.has(p)
        ? { p, score: Math.abs(stop.get(p) - target), label: `${sec(stop.get(p))} (mål ${target / 1000} s)` }
        : { p, score: 1e6, label: 'Stoppa aldri' })));
    };
    g.input = (p, m) => {
      if (over || stop.has(p)) return;
      stop.set(p, Math.round(fair(m.ms, t0)));
      g.view(p, { k: 'clock', phase: 'stopped', target });
      if (stop.size === g.players.length) g.after(900, end);
    };
    g.after(target + 5000, end);
  },
};

const INKS = ['raud', 'blå', 'grøn', 'gul'];
const stroop = {
  id: 'stroop', name: 'Fargefella', bg: '#12c2b0',
  rule: 'Trykk på fargen bokstavane har, ikkje det ordet seier. Først til ti rette.',
  start(g) {
    const GOAL = 10, t0 = Date.now();
    let prev = null, over = false;
    const qs = Array.from({ length: GOAL }, () => {
      const ink = pick(INKS.filter((c) => c !== prev));
      prev = ink;
      return { ink, word: pick(INKS.filter((c) => c !== ink)) };
    });
    const st = new Map(g.players.map((p) => [p, { i: 0, at: 0, lock: 0 }]));
    const ask = (p) => {
      const { i } = st.get(p);
      g.view(p, i < GOAL ? { k: 'stroop', phase: 'q', i, of: GOAL, ...qs[i], options: INKS } : { k: 'stroop', phase: 'done' });
    };
    const end = () => {
      if (over) return;
      over = true;
      g.finish(ranked(g.players.map((p) => {
        const s = st.get(p);
        return { p, score: (GOAL - s.i) * 1e6 + s.at, label: s.i === GOAL ? sec(s.at) : `${s.i} av ${GOAL}` };
      })));
    };
    g.input = (p, m) => {
      const s = st.get(p), now = Date.now();
      if (over || s.i >= GOAL || now < s.lock) return;
      if (m.a !== qs[s.i].ink) {
        s.lock = now + 1200;
        return g.patch(p, { wrong: now });
      }
      s.i++;
      s.at = now - t0;
      ask(p);
      if (s.i === GOAL) {
        if ([...st.values()].every((x) => x.i === GOAL)) g.after(600, end);
        else g.after(8000, end);
      }
    };
    g.players.forEach(ask);
    g.after(40000, end);
  },
};

const CATEGORIES = ['Dyr', 'Mat', 'Land', 'Byar og stader', 'Jentenamn', 'Gutenamn', 'Yrke', 'Sport', 'Klede', 'Kroppsdelar', 'Ting på kjøkenet', 'Ting på badet', 'Drikke', 'Frukt og grønt', 'Bilmerke', 'Filmar og seriar', 'Artistar og band', 'Noko som er raudt', 'Noko som luktar', 'Ting du tek med på hytta'];
const WIDE = ['Dyr', 'Mat', 'Namn', 'Stader', 'Ting i huset'];
const LETTERS = [...'ABFGHKLMRSTV'];
const PARTS = ['ST', 'ER', 'AN', 'KK', 'LL', 'SK', 'TR', 'EI', 'ØR', 'IN', 'UL', 'AR'];
const newPrompt = () => pick([
  () => ({ text: pick(CATEGORIES) }),
  () => ({ text: pick(CATEGORIES) }),
  () => { const l = pick(LETTERS); return { text: `Ord på ${l}`, start: l }; },
  () => { const l = pick(LETTERS); return { text: `${pick(WIDE)} på ${l}`, start: l }; },
  () => { const s = pick(PARTS); return { text: `Ord med ${s} i seg`, has: s }; },
])();

const word = {
  id: 'word', name: 'Ordbomba', bg: '#ffa6c9',
  rule: 'Skriv eit ord som passar til oppgåva for å sende bomba vidare. Juksar nokon, trykk «Tull!».',
  start(g) {
    const VETO_MS = 7000;
    let order = shuffle(g.players), holder, prompt, used, last, live = false;
    const out = [], recent = [];
    const give = (to, back) => {
      holder = to;
      const shown = last && { word: last.word, who: face(last.p), votes: 0, need: last.need, ms: VETO_MS };
      g.players.forEach((p) => g.view(p, {
        k: 'word', phase: p === to ? 'hold' : 'watch', prompt, holder: face(to), last: shown,
        mine: last?.p === p, back: !!back, out: !order.includes(p), left: order.length,
      }));
    };
    const round = () => {
      do prompt = newPrompt(); while (recent.includes(prompt.text));
      recent.push(prompt.text);
      used = new Set();
      last = null;
      live = true;
      give(pick(order));
      g.after(rand(15000, 32000), () => {
        live = false;
        const loser = holder;
        order = order.filter((p) => p !== loser);
        out.push(loser);
        g.players.forEach((p) => g.view(p, { k: 'word', phase: 'boom', me: p === loser, who: face(loser), left: order.length }));
        g.after(2800, () => order.length > 1 ? round() : g.finish(knockout(g.players, out, order)));
      });
    };
    const problem = (w) => {
      if (w.length < 2) return 'For kort';
      if (prompt.start && !w.startsWith(prompt.start)) return `Må starte på ${prompt.start}`;
      if (prompt.has && !w.includes(prompt.has)) return `Må ha ${prompt.has} i seg`;
      if (used.has(w)) return 'Alt brukt';
      return null;
    };
    const clean = (x) => String(x ?? '').toUpperCase().replace(/[^A-ZÆØÅ]/g, '').slice(0, 20);
    g.input = (p, m) => {
      if (!live) return;
      if (m.veto) {
        if (!last || p === last.p || Date.now() - last.at > VETO_MS) return;
        last.votes.add(p);
        if (last.votes.size < last.need) return g.players.forEach((q) => g.patch(q, { votes: last.votes.size }));
        const author = last.p;
        last = null;
        return give(author, true);
      }
      if (p !== holder) return;
      if (m.typing != null) {
        const typed = clean(m.typing);
        return g.players.forEach((q) => { if (q !== p) g.patch(q, { typed }); });
      }
      const w = clean(m.word), err = problem(w);
      if (err) return g.patch(p, { err });
      used.add(w);
      // Fleirtalet av dei andre må vere samde før eit ord blir underkjent.
      last = { word: w, p, at: Date.now(), votes: new Set(), need: Math.floor((g.players.length - 1) / 2) + 1 };
      // Hopp over dei som har mista nettet, så bomba ikkje blir liggjande der.
      const i = order.indexOf(p);
      const next = [...order.slice(i + 1), ...order.slice(0, i)];
      give(next.find((q) => q.ws) || next[0]);
    };
    round();
  },
};

const slap = {
  id: 'slap', name: 'Fjesdask', bg: '#ffb35c',
  rule: 'Fjes sprett opp på skjermen. Slå rett person så fort du kan. Slår du feil, mistar du poeng.',
  start(g) {
    const TURNS = 14, CELLS = 9;
    const pts = new Map(g.players.map((p) => [p, 0])), hits = new Map(g.players.map((p) => [p, 0]));
    let prev = null;
    const turn = (i) => {
      if (i === TURNS) {
        g.input = null;
        return g.finish(ranked(g.players.map((p) => ({ p, score: -pts.get(p), label: `${pts.get(p)} poeng, ${hits.get(p)} av ${TURNS}` }))));
      }
      const target = pick(g.players.filter((p) => p !== prev));
      prev = target;
      const others = g.players.filter((p) => p !== target);
      const dur = 2100 - i * 65, at = Date.now(), boards = new Map(), done = new Set();
      g.players.forEach((p) => {
        const board = shuffle([target, ...Array.from({ length: 4 + Math.floor(i / 5) }, () => pick(others)), ...Array(CELLS)].slice(0, CELLS));
        boards.set(p, board);
        g.view(p, { k: 'slap', i, of: TURNS, dur, pts: pts.get(p), target: face(target), cells: board.map((q) => q ? face(q) : null) });
      });
      g.input = (p, m) => {
        const hit = boards.get(p)[m.c];
        if (!hit || done.has(p)) return;
        done.add(p);
        const right = hit === target;
        if (right) hits.set(p, hits.get(p) + 1);
        pts.set(p, pts.get(p) + (right ? 100 + Math.round(50 * Math.max(0, 1 - fair(m.ms, at) / dur)) : -50));
        g.patch(p, { result: right ? 'hit' : 'wrong', pts: pts.get(p) });
        if (hit !== p) g.patch(hit, { slapper: face(p) });
      };
      g.after(dur, () => turn(i + 1));
    };
    turn(0);
  },
};

const tomato = {
  id: 'tomato', name: 'Tomatkrig', bg: '#9bdc6a',
  rule: 'Trykk på eit fjes for å kaste tomat. Kjem det ein mot deg, trykk på han før han landar. Fem liv.',
  start(g) {
    const LIVES = 5, FLY = 1300, LOAD = 800, MAX_IN = 3, LIMIT = 60000;
    const lives = new Map(g.players.map((p) => [p, LIVES])), ready = new Map(), air = new Map(), out = [];
    let id = 0, over = false;
    const count = () => Object.fromEntries([...lives].map(([p, n]) => [p.id, n]));
    const alive = () => g.players.filter((p) => lives.get(p) > 0);
    const end = () => {
      if (over) return;
      over = true;
      g.input = null;
      g.after(1500, () => g.finish(ranked(g.players.map((p) => lives.get(p) > 0
        ? { p, score: -lives.get(p), label: `${lives.get(p)} liv igjen` }
        : { p, score: out.length - out.indexOf(p), label: `Røyk ut som nr. ${out.indexOf(p) + 1}` }))));
    };
    g.players.forEach((p) => g.view(p, { k: 'tomato', me: p.id, everyone: g.players.map(face), lives: count(), max: LIVES, load: LOAD, fly: FLY }));
    g.input = (p, m) => {
      if (!lives.get(p)) return;
      if (m.block != null) {
        if (air.get(m.block) === p) air.delete(m.block);
        return;
      }
      const to = g.players.find((q) => q.id === m.to);
      if (!to || to === p || !lives.get(to) || Date.now() < (ready.get(p) || 0)) return;
      ready.set(p, Date.now() + LOAD - 100);
      if ([...air.values()].filter((q) => q === to).length >= MAX_IN) return;
      const t = ++id;
      air.set(t, to);
      g.patch(to, { incoming: { id: t, from: face(p), x: rand(18, 82), y: rand(25, 75) } });
      // Litt ekstra tid, så ein blokk frå ein mobil med tregt nett rekk fram.
      g.after(FLY + 200, () => {
        if (over || !air.delete(t) || !lives.get(to)) return;
        lives.set(to, lives.get(to) - 1);
        if (!lives.get(to)) out.push(to);
        g.players.forEach((q) => g.patch(q, { lives: count(), splat: { id: to.id, from: face(p) } }));
        if (alive().length <= 1) end();
      });
    };
    g.after(LIMIT, end);
  },
};

const once = (fn) => { let done = false; return () => { if (!done) { done = true; fn(); } }; };
// Trekkjer i tilfeldig rekkjefølgje, og tek alt éin gong før noko kjem igjen.
const deck = (list) => { let left = []; return () => { if (!left.length) left = shuffle(list); return left.pop(); }; };
const nextLikely = deck(LIKELY), nextSecret = deck(SECRETS), nextDrawing = deck(DRAWINGS);

// Hemmeleg røysting på fjes. Sluttar når alle som er på nett har røysta, eller når tida er ute.
const vote = (g, ms, view, allowed, done) => {
  const votes = new Map();
  const end = once(() => {
    g.input = null;
    const count = new Map(g.players.map((p) => [p, 0]));
    votes.forEach((to) => count.set(to, count.get(to) + 1));
    const most = Math.max(...count.values());
    done(votes, count, g.players.filter((p) => most && count.get(p) === most), most);
  });
  g.players.forEach((p) => g.view(p, { ...view(p), phase: 'vote', ms, voted: 0, need: g.players.length, people: g.players.filter((q) => allowed(p, q)).map(face) }));
  g.input = (p, m) => {
    const to = g.players.find((q) => q.id === m.to);
    if (!to || votes.has(p) || !allowed(p, to)) return;
    votes.set(p, to);
    g.patch(p, { mine: to.id });
    g.players.forEach((q) => g.patch(q, { voted: votes.size }));
    if (g.players.every((q) => votes.has(q) || !q.ws)) g.after(700, end);
  };
  g.after(ms, end);
};
const tally = (g, count) => [...count].filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([p, n]) => ({ ...face(p), n }));

const likely = {
  id: 'likely', name: 'Mest sannsynleg', bg: '#b79bff', min: 3,
  rule: 'Røyst i skjul på den du trur det gjeld. Du får poeng når du røystar som fleirtalet.',
  start(g) {
    const ROUNDS = 6, pts = new Map(g.players.map((p) => [p, 0]));
    const round = (r) => {
      if (r > ROUNDS) return g.finish(ranked(g.players.map((p) => ({ p, score: -pts.get(p), label: `Som fleirtalet ${pts.get(p)} av ${ROUNDS} gonger` }))));
      const base = { k: 'likely', r, of: ROUNDS, q: nextLikely() };
      vote(g, 20000, () => base, () => true, (votes, count, top, most) => {
        // Éi røyst er ikkje eit fleirtal.
        const won = most > 1 ? top : [];
        votes.forEach((to, p) => { if (won.includes(to)) pts.set(p, pts.get(p) + 1); });
        g.players.forEach((p) => g.view(p, { ...base, phase: 'reveal', top: won.map(face), tally: tally(g, count), point: won.includes(votes.get(p)), me: won.includes(p) }));
        g.after(5000, () => round(r + 1));
      });
    };
    round(1);
  },
};

const bluff = {
  id: 'bluff', name: 'Bløffen', bg: '#ffd23f', min: 3,
  rule: 'Alle får det same ordet, utanom éin. Sei eitt hint høgt når det er din tur. Finn så ut kven som bløffar!',
  start(g) {
    const ROUNDS = 2, pts = new Map(g.players.map((p) => [p, 0]));
    let prev = null;
    const round = (r) => {
      if (r > ROUNDS) return g.finish(ranked(g.players.map((p) => ({ p, score: -pts.get(p), label: `${pts.get(p)} poeng` }))));
      const here = g.players.filter((p) => p !== prev && p.ws);
      const bluffer = prev = pick(here.length ? here : g.players);
      const [cat, words] = nextSecret(), secret = pick(words);
      const base = (p) => ({ k: 'bluff', r, of: ROUNDS, cat, word: p === bluffer ? null : secret });
      const order = shuffle(g.players);
      const speak = (i) => {
        while (order[i] && !order[i].ws) i++;
        const now = order[i];
        if (!now) return ballot();
        const next = once(() => { g.input = null; speak(i + 1); });
        g.players.forEach((p) => g.view(p, { ...base(p), phase: 'hint', speaker: face(now), mine: p === now, ms: 25000 }));
        g.input = (p, m) => { if (p === now && m.done) next(); };
        g.after(25000, next);
      };
      const ballot = () => vote(g, 45000, base, (p, q) => p !== q, (votes, count, top) => {
        const caught = top.length === 1 && top[0] === bluffer;
        votes.forEach((to, p) => { if (to === bluffer) pts.set(p, pts.get(p) + 2); });
        if (!caught) pts.set(bluffer, pts.get(bluffer) + 3);
        g.players.forEach((p) => g.view(p, {
          ...base(p), phase: 'reveal', word: secret, bluffer: face(bluffer), caught, me: p === bluffer,
          tally: tally(g, count), plus: p === bluffer ? (caught ? 0 : 3) : votes.get(p) === bluffer ? 2 : 0,
        }));
        g.after(7000, () => round(r + 1));
      });
      g.input = null;
      g.players.forEach((p) => g.view(p, { ...base(p), phase: 'card' }));
      g.after(7000, () => speak(0));
    };
    round(1);
  },
};

const tug = {
  id: 'tug', name: 'Dragkamp', bg: '#ff7d6e',
  rule: 'To lag dreg i kvar sin ende av tauet. Trykk så fort du kan! Først til to rundar.',
  start(g) {
    const WIN = 16, DUR = 20000; // WIN: kor mange trykk per person laget må leie med
    const order = shuffle(g.players), teams = [0, 1].map((s) => order.filter((_, i) => i % 2 === s));
    const side = (p) => teams[0].includes(p) ? 0 : 1;
    const wins = [0, 0], total = new Map(g.players.map((p) => [p, 0]));
    const show = (x) => g.players.forEach((p) => g.view(p, { k: 'tug', side: side(p), teams: teams.map((t) => t.map(face)), wins: [...wins], ...x }));
    const round = () => {
      g.input = null;
      show({ phase: 'ready' });
      g.after(3000, () => {
        const t0 = Date.now(), seen = new Map(), fresh = new Map();
        let pos = 0;
        show({ phase: 'pull', pos: 0, ms: DUR });
        g.input = (p, m) => {
          const before = seen.get(p) || 0, max = Math.ceil((Date.now() - t0) / 1000 * 30) + 5;
          const c = Math.min(Math.floor(Number(m.c)) || 0, max);
          if (c <= before) return;
          seen.set(p, c);
          fresh.set(p, (fresh.get(p) || 0) + c - before);
          total.set(p, total.get(p) + c - before);
        };
        const tick = () => {
          // Snitt per person, så ulike lag og nettbrot ikkje avgjer.
          const [a, b] = teams.map((t) => t.reduce((n, p) => n + (fresh.get(p) || 0), 0) / Math.max(1, t.filter((p) => p.ws).length));
          fresh.clear();
          pos += b - a;
          const over = Math.abs(pos) >= WIN || Date.now() - t0 >= DUR + 300;
          if (!over) {
            g.players.forEach((p) => g.patch(p, { pos: pos / WIN }));
            return g.after(150, tick);
          }
          const w = pos ? Number(pos > 0) : pick([0, 1]);
          g.input = null;
          wins[w]++;
          show({ phase: 'won', won: w, pos: w ? 1 : -1 });
          g.after(2600, () => wins[w] < 2 ? round() : g.finish(ranked(g.players.map((p) => ({
            p, score: Number(side(p) !== w), label: `${side(p) === w ? 'Vann' : 'Tapte'} ${wins[side(p)]}-${wins[1 - side(p)]}, ${total.get(p)} trykk`,
          })))));
        };
        g.after(150, tick);
      });
    };
    round();
  },
};

const letters = (x) => String(x ?? '').toUpperCase().replace(/[^A-ZÆØÅ]/g, '').slice(0, 20);
// Éin bokstav feil, for mykje eller for lite.
const almost = (a, b) => {
  if (b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
};

const draw = {
  id: 'draw', name: 'Teikn og gjett', bg: '#7fd4ff',
  rule: 'Éin teiknar, resten skriv kva det er. Jo fortare de gjettar, jo meir poeng får både den som gjettar og den som teiknar.',
  start(g) {
    const DUR = 50000, INK = 6, MAX = 12000, pts = new Map(g.players.map((p) => [p, 0]));
    const order = shuffle(g.players).slice(0, 6);
    const turn = (i) => {
      while (order[i] && !order[i].ws) i++;
      if (!order[i]) return g.finish(ranked(g.players.map((p) => ({ p, score: -pts.get(p), label: `${pts.get(p)} poeng` }))));
      const drawer = order[i], t0 = Date.now(), lines = [], got = new Map(), last = new Map();
      let answers = nextDrawing().split('|'), swapped = false, over = false, size = 0, gone = 0, first = false;
      const mask = () => [...answers[0]].map((c, n) => first && !n ? c : '_').join(' ');
      // `lines` er same lista i alle skjermane, så ein som mistar nettet får heile teikninga att.
      const show = () => g.players.forEach((p) => g.view(p, {
        k: 'draw', i, of: order.length, ms: DUR - (Date.now() - t0), lines, drawer: face(drawer),
        ...(p === drawer ? { phase: 'draw', word: answers[0], swap: !swapped } : { phase: 'guess', mask: mask() }),
      }));
      const others = (data) => g.players.forEach((p) => { if (p !== drawer) g.patch(p, data); });
      const end = () => {
        if (over) return;
        over = true;
        g.input = null;
        got.forEach((n, p) => pts.set(p, pts.get(p) + n));
        const own = Math.round(0.75 * [...got.values()].reduce((a, b) => a + b, 0) / (g.players.length - 1));
        pts.set(drawer, pts.get(drawer) + own);
        const right = [...got].map(([p, n]) => ({ ...face(p), n }));
        g.players.forEach((p) => g.view(p, { k: 'draw', phase: 'reveal', word: answers[0], drawer: face(drawer), lines, right, plus: p === drawer ? own : got.get(p) || 0 }));
        g.after(4000, () => turn(i + 1));
      };
      const paint = (m) => {
        if (m.swap && !swapped && !lines.length) {
          swapped = true;
          answers = nextDrawing().split('|');
          return show();
        }
        if (m.clear) { lines.length = 0; size = 0; return others({ clear: 1 }); }
        if (m.undo) { size -= lines.pop()?.p.length || 0; return others({ undo: 1 }); }
        const p = m.p;
        if (!Array.isArray(p) || !p.length || p.length % 2 || p.length > 400 || size + p.length > MAX || !p.every(Number.isFinite)) return;
        if (m.go) {
          if (!Number.isInteger(m.c) || m.c < 0 || m.c >= INK) return;
          lines.push({ c: m.c, p: [] });
        } else if (!lines.length) return;
        const line = lines.at(-1), dots = p.map((x) => Math.round(Math.min(1000, Math.max(0, x))));
        line.p.push(...dots);
        size += dots.length;
        others({ ink: { go: !!m.go, c: line.c, p: dots } });
      };
      g.input = (p, m) => {
        if (p === drawer) return paint(m);
        const w = letters(m.guess), now = Date.now();
        if (!w || got.has(p) || now - (last.get(p) || 0) < 300) return;
        last.set(p, now);
        const right = answers.includes(w);
        if (right) {
          got.set(p, 100 + Math.round(100 * Math.max(0, 1 - (now - t0) / DUR)));
          g.patch(p, { right: got.get(p), word: answers[0] });
        } else if (answers.some((a) => almost(w, a))) g.patch(p, { near: w });
        // Rett ord blir ikkje vist til dei som framleis gjettar.
        g.players.forEach((q) => g.patch(q, { feed: { who: face(p), text: right ? null : w } }));
      };
      const watch = () => {
        if (over) return;
        gone = drawer.ws ? 0 : gone + 1;
        if (gone > 16 || g.players.every((p) => p === drawer || got.has(p) || !p.ws)) return end();
        g.after(500, watch);
      };
      show();
      g.after(500, watch);
      g.after(DUR / 2, () => { first = true; if (!over) others({ mask: mask() }); });
      g.after(DUR, end);
    };
    turn(0);
  },
};

export const GAMES = [likely, bluff, draw, tug, react, bomb, word, slap, tomato, ball, mole, taps, clock, stroop];
