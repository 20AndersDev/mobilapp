'use strict';
const $app = document.getElementById('app');
const $net = document.getElementById('net');

/* ---------- Hjelparar ---------- */

// Namn frå andre spelarar går alltid inn som tekst, aldri som HTML.
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'vars') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k === 'css') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
};
const svg = (name) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${ART[name]}</svg>`;
  return t.content.firstChild;
};
const secs = (ms) => (ms / 1000).toFixed(2).replace('.', ',');
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };

const INK = '#1b1436';
const ART = {
  bomb: `<path d="M62 27c4-14 15-17 22-10" fill="none" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/><path d="m86 4 3 8 9-1-7 6 4 8-8-4-7 5 2-9-7-5 9-1z" fill="#fff"/><rect x="50" y="22" width="20" height="16" rx="4" transform="rotate(20 60 30)" fill="#4a3f73"/><circle cx="46" cy="62" r="34" fill="${INK}"/><path d="M46 96a34 34 0 0 0 30-50c2 26-20 44-46 42a34 34 0 0 0 16 8z" fill="#0d0820"/><ellipse cx="33" cy="48" rx="9" ry="6" transform="rotate(-40 33 48)" fill="#fff" opacity=".85"/>`,
  word: `<path d="M62 27c4-14 15-17 22-10" fill="none" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/><path d="m86 4 3 8 9-1-7 6 4 8-8-4-7 5 2-9-7-5 9-1z" fill="#fff"/><rect x="50" y="22" width="20" height="16" rx="4" transform="rotate(20 60 30)" fill="#4a3f73"/><circle cx="46" cy="62" r="34" fill="${INK}"/><path d="M32 78 46 44l14 34M37 67h18" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  ball: `<circle cx="50" cy="50" r="46" fill="#fff"/><path d="M50 96a46 46 0 0 0 42-65C90 66 64 86 22 86a46 46 0 0 0 28 10z" fill="#d6dcf0"/><g fill="none" stroke="${INK}" stroke-width="5"><circle cx="50" cy="50" r="46"/><path d="M50 50C38 34 38 16 44 5M50 50c20 0 34 9 43 20M50 50c-10 18-24 26-39 27M30 9C22 34 28 52 38 63M95 42C74 28 58 28 45 34M67 92c2-20-4-32-13-41"/></g>`,
  react: `<rect x="28" y="4" width="44" height="92" rx="14" fill="${INK}"/><circle cx="50" cy="24" r="11" fill="#6b3540"/><circle cx="50" cy="50" r="11" fill="#6b5b2a"/><circle cx="50" cy="76" r="12" fill="#3cf07f"/>`,
  mole: `<ellipse cx="50" cy="90" rx="46" ry="9" fill="#5b3a22"/><path d="M16 88V50a34 38 0 0 1 68 0v38z" fill="#7b5a48"/><path d="M84 88V50A34 38 0 0 0 58 13c12 24 10 52-2 75z" fill="#664838"/><circle cx="36" cy="42" r="5" fill="${INK}"/><circle cx="64" cy="42" r="5" fill="${INK}"/><ellipse cx="50" cy="60" rx="20" ry="14" fill="#e8c3a8"/><ellipse cx="50" cy="52" rx="9" ry="7" fill="#ff7f8f"/><path d="M45 67h10v8H45z" fill="#fff"/><path d="M8 84c0-10 18-12 20 0zM72 84c2-12 20-10 20 0z" fill="#e8c3a8"/>`,
  pig: `<path d="m6 84 6-14-8-6 14-6-4-14 15 2 2-16 14 8 9-15 9 14 14-8 2 16 13 0-4 14 10 8-10 5 4 12z" fill="${INK}"/><path d="M24 88c0-30 14-42 28-42s27 14 27 42z" fill="#e8c3a8"/><circle cx="41" cy="64" r="4.5" fill="${INK}"/><circle cx="62" cy="64" r="4.5" fill="${INK}"/><path d="m35 56 10 4M68 56l-10 4" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><ellipse cx="51" cy="74" rx="7" ry="5" fill="${INK}"/>`,
  slap: `<circle cx="42" cy="56" r="34" fill="#ffd9b8" stroke="${INK}" stroke-width="6"/><path d="m26 46 10 5-10 5M46 48h10" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M30 74c6-7 16-7 22 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M66 40c-3-10 2-14 7-8l1-20c1-6 8-5 8 0v14l3-12c2-5 8-3 7 2l-2 24c0 12-18 14-24 0z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`,
  tomato: `<circle cx="50" cy="57" r="37" fill="#ff4a3d"/><path d="M50 94a37 37 0 0 0 33-54c1 26-20 44-52 49a37 37 0 0 0 19 5z" fill="#d42f2a"/><path d="M50 26 30 18l8 12-14 6 18 1 8 12 8-12 18-1-14-6 8-12z" fill="#2f9e4f"/><path d="M50 26V10" stroke="#2f9e4f" stroke-width="7" stroke-linecap="round"/><ellipse cx="30" cy="52" rx="5" ry="9" transform="rotate(25 30 52)" fill="#fff" opacity=".7"/>`,
  splat: `<path d="M50 12c8 0 8 14 16 14s14-10 20-4-4 14-2 22 14 6 12 14-14 4-18 12 6 14-1 19-12-7-20-6-9 14-16 12-4-14-12-17-16 5-18-3 11-9 11-17-13-11-8-18 14 2 20-3 8-25 16-25z" fill="#ff4a3d"/><circle cx="42" cy="46" r="5" fill="#ffc9a8"/><circle cx="60" cy="56" r="5" fill="#ffc9a8"/><circle cx="48" cy="66" r="4" fill="#ffc9a8"/>`,
  likely: `<path d="M10 14h80v54H56L38 90V68H10z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M39 34c1-13 23-13 22 1 0 8-11 8-11 15" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="59" r="4.5" fill="${INK}"/>`,
  bluff: `<path d="M8 32c14-10 30-6 42 2 12-8 28-12 42-2 0 26-10 42-24 42-9 0-13-8-18-8s-9 8-18 8C18 74 8 58 8 32z" fill="#ff4f9a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M22 46c6-6 16-5 19 3-6 6-16 5-19-3zM78 46c-6-6-16-5-19 3 6 6 16 5 19-3z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
  draw: `<path d="m18 82 6-22L70 14l16 16-46 46z" fill="#ffcf24" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="m18 82 6-22 16 16z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="m60 24 16 16" stroke="${INK}" stroke-width="5"/><path d="M48 90c10-8 18 6 40-4" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  tug: `<path d="M2 50h96" stroke="${INK}" stroke-width="20"/><path d="M2 50h96" stroke="#e8b878" stroke-width="10"/><path d="m16 45 8 10M32 45l8 10M62 45l8 10M78 45l8 10" stroke="${INK}" stroke-width="3"/><path d="M42 34h16v30l12 22-20-8-20 8 12-22z" fill="#ff4a3d" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`,
  taps: `<g fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"><path d="M44 6v8M20 16l6 6M68 16l-6 6"/></g><path d="M36 60V32a8 8 0 0 1 16 0v20l24 6c8 2 10 8 9 14l-4 24H44L24 70c-6-8 4-16 12-10z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`,
  clock: `<path d="M42 4h16v12H42z" fill="${INK}"/><circle cx="50" cy="56" r="37" fill="#fff" stroke="${INK}" stroke-width="7"/><path d="M50 56V32" stroke="#ff5a4e" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="56" r="6" fill="${INK}"/>`,
  kveld: `<path d="M28 10h44v26c0 16-9 26-22 26S28 52 28 36z" fill="#ffcf24" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M28 18H12c0 16 6 24 18 26M72 18h16c0 16-6 24-18 26M50 62v18M30 90h40" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  stroop: `<g stroke="${INK}" stroke-width="5"><circle cx="35" cy="35" r="24" fill="#ff5a4e"/><circle cx="67" cy="38" r="24" fill="#ffcf24"/><circle cx="50" cy="66" r="24" fill="#1fb8ff"/></g>`,
};

/* ---------- Lyd (syntetisert, startar ved første trykk) ---------- */
let audio;
addEventListener('pointerdown', () => {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch {}
});
const beep = (f = 600, dur = 0.08, type = 'square', vol = 0.12, to = f) => {
  if (audio?.state !== 'running') return;
  const t = audio.currentTime, o = audio.createOscillator(), a = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  a.gain.setValueAtTime(vol, t);
  a.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(a).connect(audio.destination);
  o.start(t);
  o.stop(t + dur);
};
const boom = () => { beep(160, 0.9, 'sawtooth', 0.5, 25); beep(90, 0.7, 'square', 0.4, 20); };

/* ---------- Samband ---------- */
const store = {
  get: (k) => { try { return JSON.parse(sessionStorage.getItem(k) || localStorage.getItem(k)); } catch { return null; } },
  set: (k, v, where = sessionStorage) => { try { where.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k) => { try { sessionStorage.removeItem(k); } catch {} },
};
let ws, room = null, info = null, view = null, error = '', cleanup = [];
let hist = null; // historikkfana: null = lukka, elles { data } eller { failed }
let seat = store.get('seat');           // { code, token }, så ein kan kome inn att
const urlCode = (location.pathname.match(/^\/([a-z]{4})$/i)?.[1] || '').toUpperCase();
if (seat && urlCode && seat.code !== urlCode) seat = null;

const tell = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const input = (m = {}) => { if (view) tell({ t: 'in', n: view.n, ...m }); };

const connect = () => {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => {
    $net.hidden = true;
    if (seat) tell({ t: 'rejoin', ...seat });
  };
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = (e) => {
    if (e.code === 4000) { $net.textContent = 'Du er med frå ei anna fane.'; $net.hidden = false; return; }
    $net.hidden = false;
    setTimeout(connect, 1000);
  };
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && ws?.readyState > 1) $net.hidden = false; });

const VERSION = document.querySelector('meta[name=app-version]').content;
const handle = (m) => {
  if (m.t === 'version') {
    // Gammal side mot ny server: last på nytt, men berre éin gong per versjon.
    if (m.v !== VERSION && store.get('reloaded') !== m.v) {
      store.set('reloaded', m.v);
      location.reload();
    }
    return;
  }
  if (m.t === 'hello') {
    info = m;
    seat = { code: m.code, token: m.token };
    store.set('seat', seat);
    history.replaceState(null, '', `/${m.code}`);
    return;
  }
  if (m.t === 'nope') {
    if (seat) { seat = null; store.del('seat'); }
    room = view = null;
    error = m.text;
    return render();
  }
  if (m.t === 'room') {
    const was = room;
    room = m;
    // Har mobilen eit bilete serveren manglar, send det éin gong per innlogging.
    if (store.get('selfie') && !self().pic && sentTo !== seat?.token) { sentTo = seat?.token; sendFace(); }
    if (m.phase !== 'play') view = null;
    // Under spelet styrer `view` skjermen; ikkje teikn på nytt fordi nokon mistar nettet.
    if (was?.phase === 'play' && m.phase === 'play' && view) return;
    if (was?.phase === 'intro' && m.phase === 'intro') return;
    return render();
  }
  if (m.t === 'view') {
    view = { ...m.v, t0: performance.now() - m.age };
    return render();
  }
  if (m.t === 'patch' && view?.n === m.n) {
    Object.assign(view, m.data);
    view.onpatch?.(m.data);
  }
};

/* ---------- Skjermar ---------- */
const loop = (fn) => {
  let id = requestAnimationFrame(function f(t) { id = requestAnimationFrame(f); fn(t); });
  cleanup.push(() => cancelAnimationFrame(id));
};
const every = (ms, fn) => { const id = setInterval(fn, ms); cleanup.push(() => clearInterval(id)); };
const later = (ms, fn) => { const id = setTimeout(fn, ms); cleanup.push(() => clearTimeout(id)); };

const paint = (bg, playing, node) => {
  document.body.style.setProperty('--bg', bg);
  document.querySelector('meta[name=theme-color]').content = bg;
  document.body.classList.toggle('play', playing);
  $app.replaceChildren(node);
};
const stage = (...kids) => h('div', { class: 'stage' }, ...kids);
// Profilbilete, eller første bokstav om nokon ikkje har teke eitt.
const avatar = (p, cls = '') => {
  const pic = room?.players.find((q) => q.id === p.id)?.pic || p.pic;
  return h('span', { class: `avatar ${cls}`, vars: { '--c': p.color } }, pic ? h('img', { src: pic, alt: '', draggable: 'false' }) : [...p.name][0].toUpperCase());
};
const who = (p) => h('span', { class: 'who', vars: { '--c': p.color } }, avatar(p), p.name);
const tag = (p, ...x) => h('span', { class: `tag${p.on === false ? ' off' : ''}`, vars: { '--c': p.color } }, avatar(p), p.name, ...x);
const onTap = (node, fn) => { node.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(e); }); return node; };
const gameOf = (id) => info.games.find((g) => g.id === id);
const isHost = () => room.me === room.hostId;
const self = () => room.players.find((p) => p.id === room.me);

const render = () => {
  cleanup.forEach((f) => f());
  cleanup = [];
  if (['intro', 'play'].includes(room?.phase)) hist = null; // ingen skal gå glipp av neste leik
  if (hist) return history_();
  if (!room) return home();
  if (room.phase === 'lobby') return lobby();
  if (room.phase === 'intro') return intro();
  if (room.phase === 'results') return results();
  if (room.phase === 'shop') return shopScreen();
  if (room.phase === 'summary') return summaryScreen();
  if (view) return SCREENS[view.k](view);
  paint('#ffcf24', true, stage(h('div', { class: 'big' }, `Dei spelar ${gameOf(room.game).name}`), h('p', { class: 'rule' }, 'Du er med frå neste leik.')));
};

/* ---------- Selfie ---------- */
// Biletet blir skore til og gjort lite på mobilen før det blir sendt. Då følgjer
// heller ikkje stad eller tid frå kameraet med.
const camera = h('input', { type: 'file', accept: 'image/*', capture: 'user', hidden: true, 'aria-label': 'Ta bilete' });
document.body.append(camera);
let sentTo = null, picError = '';
const sendFace = () => tell({ t: 'face', data: store.get('selfie') });
const shrink = async (file) => {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight), c = h('canvas', { width: 192, height: 192 });
    c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) * 0.4, side, side, 0, 0, 192, 192);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
};
camera.addEventListener('change', async () => {
  const file = camera.files[0];
  camera.value = '';
  if (!file) return;
  picError = '';
  try {
    store.set('selfie', await shrink(file), localStorage);
    if (room) sendFace();
  } catch { picError = 'Klarte ikkje å bruke det biletet. Prøv eit nytt.'; }
  if (!view) render();
});
const selfie = () => {
  const pic = store.get('selfie'), me = room ? self() : { name: store.get('name') || '?', color: '#fff' };
  return h('div', { class: 'selfie' },
    avatar({ ...me, id: null, pic }, 'mid'),
    h('div', {},
      h('button', { type: 'button', class: 'quiet', onclick: () => camera.click() }, pic ? 'Ta nytt bilete' : 'Ta bilete av deg'),
      pic && h('button', { type: 'button', class: 'quiet', onclick: () => { try { localStorage.removeItem('selfie'); } catch {} if (room) sendFace(); render(); } }, 'Fjern'),
      picError && h('p', { role: 'alert' }, picError)));
};

const home = () => {
  const old = document.getElementById('name')?.value;
  const name = h('input', { id: 'name', maxlength: 12, autocomplete: 'off', placeholder: 'Kva heiter du?', 'aria-label': 'Namn', value: old ?? store.get('name') ?? '' });
  const code = h('input', { id: 'code', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'Kode', 'aria-label': 'Lobbykode', value: document.getElementById('code')?.value ?? urlCode });
  const go = (t) => {
    store.set('name', name.value, localStorage);
    tell({ t, name: name.value, code: code.value });
  };
  const art = h('div', { class: 'art' });
  art.innerHTML = `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path d="M95 105C150 0 250 0 300 90" fill="none" stroke="${INK}" stroke-width="5" stroke-dasharray="3 14" stroke-linecap="round"/>
    <g transform="translate(28 88) rotate(-12 55 100)"><path d="M12 14h110v210H12z" fill="#d9a800"/><rect width="112" height="212" rx="20" fill="${INK}"/><rect x="8" y="8" width="96" height="196" rx="13" fill="#ff4f9a"/><path d="M104 60v131a13 13 0 0 1-13 13H20z" fill="#e23a83"/></g>
    <g transform="translate(262 84) rotate(11 55 100)"><path d="M12 14h110v210H12z" fill="#d9a800"/><rect width="112" height="212" rx="20" fill="${INK}"/><rect x="8" y="8" width="96" height="196" rx="13" fill="#1fb8ff"/><path d="M104 60v131a13 13 0 0 1-13 13H20z" fill="#0d9fe4"/></g>
    <svg x="148" y="2" width="104" height="104" viewBox="0 0 100 100">${ART.bomb}</svg></svg>`;
  const invited = !!urlCode;
  paint('#ffcf24', false, h('div', { class: 'home' },
    h('h1', {}, 'Mobilfest'),
    art,
    selfie(),
    h('form', { onsubmit: (e) => { e.preventDefault(); go(code.value.trim() ? 'join' : 'create'); } },
      name,
      h('div', { class: 'codeRow' }, code, h('button', { type: 'submit', onclick: (e) => { e.preventDefault(); go('join'); } }, 'Bli med')),
      h('button', { type: 'button', class: invited ? 'quiet' : 'wide', onclick: () => go('create') }, 'Lag ny lobby'),
      historyButton(),
      h('p', { class: 'err', role: 'alert' }, error))));
  error = '';
};

const enough = () => room.players.filter((p) => p.on).length >= 2;
const itemText = (items, bag = {}) => items.filter((x) => bag[x.id]).map((x) => count(bag[x.id], x.one, x.many)).join(', ');
const playable = (g) => room.players.filter((p) => p.on).length >= (g.min || 2);
const few = (g) => enough() && !playable(g) && h('small', {}, `Minst ${g.min} spelarar`);
let mode = 'tour', picked = null; // kva verten har valt i lobbyen
const singlePicker = () => h('div', { class: 'stack' },
  h('button', { class: 'wide', disabled: !enough(), onclick: () => tell({ t: 'start', game: 'miks' }) }, enough() ? 'Start tilfeldig leik' : 'Ventar på minst éin til'),
  h('div', { class: 'games' }, info.games.map((g) => h('button', {
    vars: { '--g': g.bg }, disabled: !playable(g), onclick: () => tell({ t: 'start', game: g.id }),
  }, svg(g.id), h('span', {}, g.name, few(g))))));
const tourPicker = () => {
  picked ||= new Set(info.games.map((g) => g.id));
  const can = info.games.filter((g) => !enough() || playable(g)), chosen = can.filter((g) => picked.has(g.id)).map((g) => g.id);
  const all = chosen.length === can.length;
  return h('div', { class: 'stack' },
    h('button', { class: 'wide', disabled: !enough() || !chosen.length, onclick: () => tell({ t: 'tour', games: chosen }) },
      !enough() ? 'Ventar på minst éin til' : !chosen.length ? 'Vel minst éin leik' : all ? `Spel alle ${chosen.length} leikane` : `Spel ${count(chosen.length, 'leik', 'leikar')}`),
    h('div', { class: 'games' }, info.games.map((g) => h('button', {
      class: picked.has(g.id) ? '' : 'unpicked', disabled: !can.includes(g), vars: { '--g': g.bg }, 'aria-pressed': String(picked.has(g.id)),
      onclick: () => { picked.has(g.id) ? picked.delete(g.id) : picked.add(g.id); render(); },
    }, h('span', { class: 'pick' }, svg(g.id), h('i', { 'aria-hidden': 'true' }, picked.has(g.id) ? '✓' : '')), h('span', {}, g.name, few(g))))),
    h('button', { class: 'quiet', onclick: () => { picked = new Set(all ? [] : info.games.map((g) => g.id)); render(); } }, all ? 'Fjern alle' : 'Vel alle'));
};
const tab = (id, label) => h('button', { 'aria-pressed': String(mode === id), onclick: () => { mode = id; render(); } }, label);
const toggle = (on, label, fn) => h('button', { class: 'toggle', role: 'switch', 'aria-checked': String(!!on), onclick: () => fn(!on) }, label, h('i'));
// Knappane verten har for å kome vidare i ei turnering.
const tourNext = () => {
  const { i, of, next } = room.tour;
  return next
    ? h('button', { class: 'wide', disabled: !enough(), onclick: () => tell({ t: 'next' }) }, enough() ? `Neste: ${gameOf(next).name} (${i + 1} av ${of})` : 'Ventar på minst éin til')
    : h('button', { class: 'wide', onclick: () => tell({ t: 'finish' }) }, room.penalty ? 'Del ut straff' : 'Sjå oppsummeringa');
};
const finishButton = (label) => h('button', { class: 'quiet', onclick: () => tell({ t: 'finish' }) }, label);
const hostName = () => room.players.find((p) => p.id === room.hostId)?.name;
const leave = () => h('button', { class: 'quiet', onclick: () => {
  tell({ t: 'leave' });
  seat = room = view = null;
  store.del('seat');
  history.replaceState(null, '', '/');
  render();
} }, 'Forlat lobbyen');

const lobby = () => {
  const { players } = room;
  paint('#ffcf24', false, h('div', { class: 'lobby' },
    h('div', { class: 'invite' },
      h('img', { src: `/qr?u=${encodeURIComponent(info.url)}`, alt: 'QR-kode til lobbyen' }),
      h('div', {}, h('div', { class: 'code' }, room.code), h('p', {}, 'Skann koden, eller gå til'), h('p', { class: 'url' }, new URL(info.url).host))),
    h('div', { class: 'stack' }, h('h2', {}, `${players.length} er med`),
      h('div', { class: 'people' }, players.map((p) => tag(p, p.score ? h('b', {}, String(p.score)) : null)))),
    selfie(),
    isHost()
      ? room.tour ? h('div', { class: 'stack' }, tourNext(), finishButton('Avslutt turneringa'))
        : h('div', { class: 'stack' }, h('div', { class: 'tabs' }, tab('tour', 'Turnering'), tab('one', 'Éin leik')), mode === 'tour' ? tourPicker() : singlePicker())
      : h('h2', {}, `${hostName()} vel kva de skal spele`),
    h('div', { class: 'stack' },
      isHost() && toggle(room.penalty, 'Straff for poeng', (on) => tell({ t: 'penalty', on })),
      room.penalty && toggle(self().dry, 'Eg drikk alkoholfritt', (on) => tell({ t: 'dry', on }))),
    h('div', { class: 'foot' }, historyButton(), leave())));
};

const historyButton = () => h('button', { type: 'button', class: 'quiet', onclick: openHistory }, 'Historikk');
const openHistory = async () => {
  const typed = document.getElementById('name')?.value.trim();
  if (typed) store.set('name', typed, localStorage);
  const mine = hist = {};
  render();
  scrollTo(0, 0);
  try {
    const res = await fetch('/api/history');
    if (!res.ok) throw new Error();
    mine.data = await res.json();
  } catch { mine.failed = true; }
  if (hist === mine) render();
};
const when = (iso) => new Date(iso).toLocaleString('nn-NO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const history_ = () => {
  const back = h('button', { class: 'wide', onclick: () => { hist = null; render(); } }, 'Tilbake');
  const page = (...kids) => paint('#ffcf24', false, h('div', { class: 'results' }, h('h1', { css: { fontSize: 'clamp(36px, 11vw, 56px)' } }, 'Historikk'), ...kids, back));
  const { data, failed } = hist;
  if (failed) return page(h('p', {}, 'Fekk ikkje henta historikken.'), h('button', { class: 'quiet', onclick: openHistory }, 'Prøv igjen'));
  if (!data) return page(h('p', {}, 'Hentar …'));
  if (!data.total) return page(h('p', {}, 'Ingen spel enno. Det første dukkar opp her når leiken er ferdig.'));
  const title = (id) => id === 'kveld' ? { name: 'Oppsummering', bg: '#fff' } : data.catalog.find((g) => g.id === id);
  const myName = (room?.players.find((p) => p.id === room.me)?.name || store.get('name') || '').toLowerCase();
  const me = data.people.find((p) => p.name.toLowerCase() === myName);
  const best = me && Object.entries(me.by).filter(([, b]) => b.wins).sort((a, b) => b[1].wins - a[1].wins || b[1].wins / b[1].games - a[1].wins / a[1].games)[0];
  page(
    me && h('div', { class: 'mine', vars: { '--c': me.color } },
      h('h2', {}, me.name),
      h('div', { class: 'nums' }, [[me.games, 'spel'], [me.wins, me.wins === 1 ? 'siger' : 'sigrar'], [me.points, 'poeng']].map(([n, t]) => h('div', {}, h('b', {}, String(n)), t))),
      best && h('p', {}, `Best i ${title(best[0])?.name || best[0]}, med ${count(best[1].wins, 'siger', 'sigrar')}`),
      itemText(data.items, me.got) && h('p', {}, `Har fått ${itemText(data.items, me.got)}`)),
    h('div', { class: 'stack' }, h('h2', {}, 'Alle spelarar'),
      h('ol', { class: 'rows flat' }, data.people.map((p, i) => h('li', { vars: { '--c': p.color } },
        h('span', { class: 'n' }, String(i + 1)),
        h('div', {}, h('div', { class: 'name' }, p.name), h('div', { class: 'sub' }, `${p.games} spel, ${count(p.wins, 'siger', 'sigrar')}`)),
        h('span', { class: 'pts' }, String(p.points)))))),
    h('div', { class: 'stack' }, h('h2', {}, data.total > data.games.length ? `Siste ${data.games.length} spel` : 'Alle spel'),
      data.games.map((g) => {
        const top = g.results.filter((r) => r.rank === 1).map((r) => r.name).join(' og ');
        return h('details', { vars: { '--g': title(g.game)?.bg || '#fff' } },
          h('summary', {}, ART[g.game] && svg(g.game), h('div', {}, h('div', { class: 'name' }, title(g.game)?.name || g.game), h('div', { class: 'sub' }, `${top} vann, ${when(g.at)}`))),
          h('ol', {}, g.results.map((r) => h('li', { value: r.rank }, h('b', {}, r.name), ` ${r.label}${itemText(data.items, r.got) ? `, fekk ${itemText(data.items, r.got)}` : ''}`))));
      })));
};

const intro = () => {
  const g = gameOf(room.game), end = performance.now() + room.startsIn;
  const n = h('div', { class: 'huge' });
  const pic = h('div', { css: { width: '120px' } }, svg(g.id));
  paint(g.bg, true, stage(pic, h('div', { class: 'big' }, g.name), h('p', { class: 'rule' }, g.rule), n));
  let last;
  loop((t) => {
    const s = Math.max(1, Math.ceil((end - t) / 1000));
    if (s === last) return;
    last = s;
    n.textContent = s;
    if (s <= 3) beep(440, 0.1);
  });
};

/* ---------- Resultat, straff og oppsummering ---------- */
let aim = null, cheered = 0, seenHits = 0; // kven eg siktar på, og kva som alt har laga lyd
const fanfare = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.18), i * 110));

const shop = () => {
  const me = self(), others = room.players.filter((p) => p.id !== me.id);
  if (!room.penalty || !others.length) return null;
  const person = (id) => room.players.find((p) => p.id === id);
  const item = (id) => info.items.find((x) => x.id === id);
  const target = person(aim);
  const mine = room.hits.filter((x) => x.to === me.id);
  const bag = {};
  mine.forEach((x) => { bag[x.item] = (bag[x.item] || 0) + 1; });
  return h('div', { class: 'stack' },
    mine.length > 0 && h('div', { class: 'ouch', role: 'alert' },
      h('div', { class: 'big' }, `Du må ta ${itemText(info.items, bag)}${me.dry && (bag.slurk || bag.shot) ? ' (alkoholfritt)' : ''}`),
      h('p', {}, 'Frå ', [...new Set(mine.map((x) => person(x.from)?.name).filter(Boolean))].join(' og '))),
    h('h2', {}, me.bank ? `Gi nokon straff. Du har ${me.bank} poeng` : 'Du har ingen poeng å bruke'),
    me.bank > 0 && h('div', { class: 'people' }, others.map((p) => h('button', {
      class: 'tag', vars: { '--c': p.color }, 'aria-pressed': String(p.id === aim), onclick: () => { aim = p.id === aim ? null : p.id; render(); },
    }, avatar(p), p.name))),
    me.bank > 0 && target && h('div', { class: 'items' }, info.items.map((x) => {
      const full = x.max && room.hits.filter((y) => y.to === aim && y.item === x.id).length >= x.max;
      return h('button', { disabled: me.bank < x.cost || full, onclick: () => tell({ t: 'buy', to: aim, item: x.id }) },
        h('span', {}, x.name, target.dry && ['slurk', 'shot'].includes(x.id) ? ' (alkoholfri)' : ''), h('b', {}, full ? 'Har fått nok' : `${x.cost} p`));
    })),
    room.hits.length > 0 && h('ul', { class: 'hits' }, room.hits.slice(-6).reverse().map((x) => h('li', {}, h('b', {}, person(x.from)?.name || 'Nokon'), ' gav ', h('b', {}, person(x.to)?.name || 'nokon'), ` ${count(1, item(x.item).one)}`))),
    h('p', { class: 'sub' }, 'Å bruke poeng endrar ikkje plassen din på lista.'));
};

const results = () => {
  const g = gameOf(room.game), mine = room.results.find((r) => r.id === room.me);
  if (cheered !== room.round) {
    cheered = room.round;
    if (mine?.rank === 1) fanfare();
  }
  const total = [...room.players].sort((a, b) => b.score - a.score);
  const last = room.tour && !room.tour.next, winners = room.results.filter((r) => r.rank === 1);
  paint(g.bg, false, h('div', { class: 'results' },
    avatar(room.results[0], 'huge-face'),
    h('h1', { css: { fontSize: 'clamp(36px, 11vw, 56px)' } }, mine?.rank === 1 ? 'Du vann!' : `${winners.length > 3 ? `${winners.length} stykk` : winners.map((r) => r.name).join(' og ')} vann!`),
    h('ol', { class: 'rows' }, room.results.map((r) => h('li', { vars: { '--c': r.id === room.me ? '#fff' : r.color } },
      h('span', { class: 'n' }, String(r.rank)),
      h('div', {}, h('div', { class: 'name' }, r.name), h('div', { class: 'sub' }, r.label)),
      h('span', { class: 'pts' }, `+${r.pts}`)))),
    h('div', { class: 'stack' }, h('h2', {}, 'Samanlagt'), h('div', { class: 'total' }, total.map((p) => tag(p, h('b', {}, String(p.score)))))),
    room.penalty && h('p', {}, last ? 'Siste leik er spelt. No blir det strafferunde!' : 'Spar på poenga. Etter siste leik kan du bruke dei på å gi andre straff.'),
    isHost()
      ? room.tour ? h('div', { class: 'stack' }, tourNext(), !last && finishButton('Avslutt turneringa no'))
        : h('div', { class: 'stack' }, h('button', { class: 'wide', onclick: () => tell({ t: 'finish' }) }, room.penalty ? 'Avslutt og del ut straff' : 'Avslutt og sjå oppsummering'), h('h2', {}, 'Neste leik'), singlePicker())
      : h('h2', {}, room.tour?.next ? `Neste: ${gameOf(room.tour.next).name}. ${hostName()} startar` : last ? `${hostName()} går vidare` : `${hostName()} vel neste leik`),
    h('div', { class: 'foot' }, historyButton(), leave())));
};

const shopScreen = () => {
  if (cheered !== `b${room.round}`) {
    cheered = `b${room.round}`;
    seenHits = 0;
    aim = null;
  }
  const hits = room.hits.filter((x) => x.to === room.me).length;
  if (hits > seenHits) { buzz([120, 60, 120]); beep(300, 0.35, 'sawtooth', 0.2, 90); }
  seenHits = hits;
  const left = [...room.players].sort((a, b) => b.bank - a.bank);
  paint('#ff8a1f', false, h('div', { class: 'results' },
    h('h1', { css: { fontSize: 'clamp(36px, 11vw, 56px)' } }, 'Strafferunde'),
    shop(),
    h('div', { class: 'stack' }, h('h2', {}, 'Poeng igjen å bruke'), h('div', { class: 'total' }, left.map((p) => tag(p, h('b', {}, String(p.bank)))))),
    isHost() ? h('button', { class: 'wide', onclick: () => tell({ t: 'finish' }) }, 'Ferdig, vis oppsummeringa') : h('h2', {}, `${hostName()} viser oppsummeringa når alle er ferdige`),
    h('div', { class: 'foot' }, leave())));
};

const summaryScreen = () => {
  const list = room.summary, key = `s${room.round}`;
  const winners = list.filter((p) => p.rank === 1);
  if (cheered !== key) {
    cheered = key;
    if (winners.some((p) => p.id === room.me)) fanfare();
  }
  const top = (k) => [...list].filter((p) => p[k]).sort((a, b) => b[k] - a[k]);
  const got = top('gotValue'), gave = top('gaveValue');
  const names = (l, k) => l.filter((p) => p[k] === l[0][k]).map((p) => p.name).join(' og ');
  paint('#ffcf24', false, h('div', { class: 'results' },
    h('div', { class: 'faces' }, winners.slice(0, 3).map((p) => avatar(p, 'huge-face'))),
    h('h1', { css: { fontSize: 'clamp(36px, 11vw, 56px)' } }, `${winners.map((p) => p.name).join(' og ')} vann kvelden!`),
    h('ol', { class: 'rows' }, list.map((p) => h('li', { vars: { '--c': p.id === room.me ? '#fff' : p.color } },
      h('span', { class: 'n' }, String(p.rank)),
      h('div', {}, h('div', { class: 'name' }, p.name), h('div', { class: 'sub' }, count(p.wins, 'siger', 'sigrar'))),
      h('span', { class: 'pts' }, String(p.score))))),
    got.length > 0 && h('div', { class: 'ouch' }, avatar(got[0], 'mid'), h('div', { class: 'big' }, `${names(got, 'gotValue')} fekk mest straff`), h('p', {}, `${names(gave, 'gaveValue')} delte ut mest`)),
    got.length > 0 && h('div', { class: 'stack' }, h('h2', {}, 'Straffa'), h('ul', { class: 'hits' }, got.map((p) => h('li', {}, h('b', {}, p.name), ' fekk ', itemText(info.items, p.got))))),
    isHost() ? h('button', { class: 'wide', onclick: () => tell({ t: 'lobby' }) }, 'Ny kveld, nullstill poenga') : h('h2', {}, `${hostName()} kan starte på nytt`),
    h('div', { class: 'foot' }, historyButton(), leave())));
};

const boomScreen = (v) => {
  if (v.me) { boom(); buzz(600); } else beep(120, 0.4, 'sawtooth', 0.15, 40);
  paint(v.me ? INK : '#ffcf24', true, v.me
    ? stage(h('div', { class: 'huge white' }, 'BOOM!'), h('p', { class: 'big white' }, 'Du røyk ut'))
    : stage(avatar(v.who, 'huge-face'), h('div', { class: 'big' }, 'Det small hos ', who(v.who)), h('p', { class: 'rule' }, v.left > 1 ? `${v.left} er framleis med` : 'Då har vi ein vinnar!')));
};

/* ---------- Delar fleire leikar brukar ---------- */
// Strek som krympar til tida er ute.
const timer = (v) => {
  const bar = h('i'), end = v.t0 + v.ms;
  loop((t) => { bar.style.transform = `scaleX(${Math.max(0, Math.min(1, (end - t) / v.ms))})`; });
  return h('div', { class: 'timer', 'aria-hidden': 'true' }, bar);
};
const tallyList = (v) => h('div', { class: 'total mid' }, v.tally.slice(0, 8).map((p) => tag(p, h('b', {}, String(p.n)))));
// Røystesetel med fjes. Røysta er hemmeleg og kan ikkje gjerast om.
const ballot = (v) => {
  const n = v.people.length, cols = n > 12 ? 5 : n > 9 ? 4 : n > 4 ? 3 : 2, note = h('p', { class: 'rule' });
  const buttons = v.people.map((p) => onTap(h('button', { class: 'foe', 'aria-label': p.name }, h('span', { class: 'facebox' }, avatar(p, 'fill')), h('b', {}, p.name)), () => {
    if (v.mine) return;
    v.mine = p.id;
    beep(600, 0.08);
    buzz(30);
    input({ to: p.id });
    show();
  }));
  const show = () => {
    buttons.forEach((b, i) => { b.classList.toggle('picked', v.people[i].id === v.mine); b.classList.toggle('dead', !!v.mine && v.people[i].id !== v.mine); });
    note.textContent = v.mine ? `Du har røysta. ${v.voted} av ${v.need} er klare` : 'Trykk på eit fjes';
  };
  show();
  v.onpatch = show;
  return h('div', { class: 'ballotBox' }, h('div', { class: `ballot${n > 9 ? ' many' : ''}`, vars: { '--n': cols, '--rows': Math.ceil(n / cols) } }, buttons), note, timer(v));
};
// Eige tastatur: iPhone opnar ikkje sitt eige når skjermen kjem av seg sjølv.
const keyboard = (go, press) => {
  const key = (k, label = k, cls = '') => onTap(h('button', { class: cls, 'aria-label': k === 'del' ? 'Slett' : label }, label), () => press(k));
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key === 'Enter' ? 'send' : e.key === 'Backspace' ? 'del' : /^[a-zæøå]$/i.test(e.key) ? e.key.toUpperCase() : null;
    if (k) { e.preventDefault(); press(k); }
  };
  addEventListener('keydown', onKey);
  cleanup.push(() => removeEventListener('keydown', onKey));
  return h('div', { class: 'keys' },
    h('div', {}, [...'QWERTYUIOPÅ'].map((k) => key(k))),
    h('div', {}, [...'ASDFGHJKLØÆ'].map((k) => key(k))),
    h('div', {}, [...'ZXCVBNM'].map((k) => key(k)), key('del', '⌫', 'del')),
    key('send', go, 'go'));
};
// Teikneark. Punkta går frå 0 til 1000, så teikninga er lik på alle skjermar.
const PENS = [INK, '#ff3b30', '#1f7bff', '#1fa84a', '#ffb800', '#ffffff'], PEN_NAMES = ['Svart', 'Raud', 'Blå', 'Grøn', 'Gul', 'Viskelêr'];
const canvas = (from) => {
  const node = h('canvas', { class: 'paper', width: 800, height: 800 }), ctx = node.getContext('2d');
  const lines = from.map((l) => ({ c: l.c, p: [...l.p] }));
  ctx.lineCap = ctx.lineJoin = 'round';
  const stroke = (l, start) => {
    ctx.strokeStyle = PENS[l.c];
    ctx.lineWidth = l.c === 5 ? 60 : 12;
    ctx.beginPath();
    ctx.moveTo(l.p[start] * 0.8, l.p[start + 1] * 0.8);
    for (let i = start; i < l.p.length; i += 2) ctx.lineTo(l.p[i] * 0.8, l.p[i + 1] * 0.8);
    ctx.stroke();
  };
  const all = () => { ctx.clearRect(0, 0, 800, 800); lines.forEach((l) => stroke(l, 0)); };
  all();
  return {
    node,
    ink({ go, c, p }) {
      if (go || !lines.length) lines.push({ c, p: [] });
      const l = lines[lines.length - 1], start = Math.max(0, l.p.length - 2);
      l.p.push(...p);
      stroke(l, start);
    },
    undo() { lines.pop(); all(); },
    clear() { lines.length = 0; all(); },
  };
};

const SCREENS = {
  likely(v) {
    const top = h('p', { class: 'rule' }, `Runde ${v.r} av ${v.of}`);
    const q = h('div', { class: 'big ask' }, `Kven er mest sannsynleg til å ${v.q}?`);
    if (v.phase === 'vote') return paint('#b79bff', true, stage(top, q, ballot(v)));
    if (v.point) { beep(660, 0.1); beep(990, 0.2, 'sine', 0.2); }
    if (v.me) buzz([60, 40, 60]);
    paint(v.point ? '#2ff07c' : '#b79bff', true, stage(q,
      v.top.length ? h('div', { class: 'faces' }, v.top.slice(0, 3).map((p) => avatar(p, 'huge-face'))) : null,
      h('div', { class: 'big' }, !v.top.length ? 'De er heilt usamde!' : v.me && v.top.length === 1 ? 'Det er deg!' : `${v.top.map((p) => p.name).join(' og ')}!`),
      tallyList(v),
      h('p', { class: 'rule' }, v.point ? 'Du røysta som fleirtalet. Eitt poeng!' : 'Ingen poeng til deg denne gongen.')));
  },

  bluff(v) {
    // Same farge og oppsett til alle, så ingen kan sjå på skjermen kven som bløffar.
    const secret = h('div', { class: 'card' }, h('p', {}, `Kategori: ${v.cat}`), h('b', {}, v.word || 'Du bløffar!'));
    const top = h('p', { class: 'rule' }, `Runde ${v.r} av ${v.of}`);
    if (v.phase === 'card') return paint('#ffd23f', true, stage(top, h('div', { class: 'big' }, 'Ikkje vis skjermen!'), secret,
      h('p', { class: 'rule' }, v.word ? 'Éin av dei andre veit ikkje ordet.' : 'Dei andre har eit ord. Lat som du veit det.')));
    if (v.phase === 'hint') {
      if (v.mine) { buzz([80, 40, 80]); beep(700, 0.12); }
      const done = v.mine && onTap(h('button', { class: 'wide' }, 'Ferdig'), () => { input({ done: 1 }); done.disabled = true; });
      return paint('#ffd23f', true, stage(secret, avatar(v.speaker, 'huge-face'),
        h('div', { class: 'big' }, v.mine ? 'Din tur! Sei eitt hint høgt' : [who(v.speaker), ' gir eit hint']),
        h('p', { class: 'rule' }, v.mine ? 'Ikkje sei sjølve ordet, og ikkje gjer det for lett for bløffaren.' : 'Høyr godt etter.'), done, timer(v)));
    }
    if (v.phase === 'vote') return paint('#ffd23f', true, stage(h('div', { class: 'big' }, 'Kven bløffar?'), h('p', { class: 'rule' }, 'Snakk saman, og røyst så.'), ballot(v)));
    if (v.plus) fanfare(); else beep(180, 0.3, 'sawtooth', 0.2, 80);
    paint(v.plus ? '#2ff07c' : '#ffd23f', true, stage(avatar(v.bluffer, 'huge-face'),
      h('div', { class: 'big' }, v.me ? 'Du bløffa' : [who(v.bluffer), ' bløffa'], v.caught ? ' og vart teken!' : ' og kom seg unna!'),
      h('p', { class: 'rule' }, 'Ordet var ', h('b', {}, v.word)), tallyList(v),
      h('p', { class: 'rule' }, v.plus ? `${v.plus} poeng til deg!` : 'Ingen poeng til deg denne gongen.')));
  },

  tug(v) {
    const bg = ['#ff7d6e', '#4fc3ff'][v.side], names = ['Raudt lag', 'Blått lag'];
    const knot = h('i', { class: 'knot' });
    const place = () => { knot.style.left = `${50 + Math.max(-1, Math.min(1, v.pos || 0)) * 38}%`; };
    place();
    const field = h('div', { class: 'tug' }, v.teams.map((t, s) => h('div', { class: `team t${s}` }, h('b', {}, `${names[s]} ${v.wins[s]}`), h('div', {}, t.map((p) => avatar(p))))),
      h('div', { class: 'rope' }, h('i', { class: 'mark a' }), h('i', { class: 'mark b' }), knot));
    if (v.phase === 'ready') { beep(440, 0.1); return paint(bg, true, stage(h('div', { class: 'big' }, `Du er på ${v.side ? 'blått' : 'raudt'} lag`), field, h('p', { class: 'rule' }, `Dra tauet mot ${v.side ? 'høgre' : 'venstre'}. Gjer deg klar!`))); }
    if (v.phase === 'won') {
      const mine = v.won === v.side;
      if (mine) fanfare(); else beep(180, 0.4, 'sawtooth', 0.2, 60);
      return paint(mine ? '#2ff07c' : bg, true, stage(h('div', { class: 'big' }, mine ? 'De vann runda!' : `${names[v.won]} vann runda`), field));
    }
    let c = 0, sent = 0;
    const n = h('div', { class: 'huge' }, 'TREKK!');
    paint(bg, true, onTap(stage(timer(v), field, n, h('p', { class: 'rule' }, 'Trykk kvar som helst')), () => {
      n.textContent = ++c;
      n.style.transform = `rotate(${c % 2 ? -4 : 4}deg)`;
      beep(200 + (c % 20) * 10, 0.03);
    }));
    buzz(100);
    every(120, () => { if (c !== sent) input({ c: sent = c }); });
    v.onpatch = place;
  },

  draw(v) {
    const pen = canvas(v.lines);
    if (v.phase === 'reveal') {
      if (v.plus) fanfare();
      return paint(v.plus ? '#2ff07c' : '#7fd4ff', true, stage(h('div', { class: 'big' }, `Det var ${v.word.toLowerCase()}`), pen.node,
        v.right.length ? tallyList({ tally: v.right }) : h('p', { class: 'rule' }, 'Ingen klarte det!'),
        h('p', { class: 'rule' }, v.plus ? `${v.plus} poeng til deg!` : 'Teikna av ', v.plus ? null : who(v.drawer))));
    }
    const feed = h('p', { class: 'feed' });
    const said = (d) => {
      if (!d.feed) return;
      feed.replaceChildren(who(d.feed.who), d.feed.text ? ` ${d.feed.text}` : ' klarte det!');
      if (!d.feed.text) beep(880, 0.15, 'sine', 0.2, 1200);
    };
    if (v.phase === 'draw') {
      buzz([80, 40, 80]);
      beep(700, 0.12);
      const act = (label, m, fn) => onTap(h('button', { class: 'quiet' }, label), () => { flush(); fn?.(); input(m); });
      const swap = v.swap && !v.lines.length && act('Byt ord', { swap: 1 });
      let c = 0, buf = null, at = null;
      const flush = () => { if (buf?.p.length) { input(buf); buf = { p: [] }; } };
      const add = (e, go) => {
        const r = pen.node.getBoundingClientRect(), x = Math.round((e.clientX - r.left) / r.width * 1000), y = Math.round((e.clientY - r.top) / r.height * 1000);
        if (!go && Math.hypot(x - at[0], y - at[1]) < 5) return;
        at = [x, y];
        if (go) { flush(); buf = { go: 1, c, p: [] }; }
        buf.p.push(x, y);
        pen.ink({ go, c, p: at });
      };
      let finger = null;
      onTap(pen.node, (e) => { if (finger != null) return; finger = e.pointerId; pen.node.setPointerCapture?.(finger); swap && swap.remove(); add(e, true); });
      pen.node.addEventListener('pointermove', (e) => { if (e.pointerId === finger) add(e, false); });
      ['pointerup', 'pointercancel'].forEach((t) => pen.node.addEventListener(t, (e) => { if (e.pointerId === finger) { finger = null; flush(); } }));
      every(60, flush);
      const colors = PENS.map((p, i) => onTap(h('button', { class: 'pen', vars: { '--p': p }, 'aria-label': PEN_NAMES[i], 'aria-pressed': String(!i) }, i === 5 ? 'Visk' : ''), () => {
        c = i;
        colors.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      }));
      v.onpatch = said;
      return paint('#7fd4ff', true, h('div', { class: 'stage sketch' }, timer(v), h('div', { class: 'big' }, `Teikn: ${v.word.toLowerCase()}`), pen.node,
        h('div', { class: 'pens' }, colors),
        h('div', { class: 'tools' }, act('Angre', { undo: 1 }, pen.undo), act('Tøm arket', { clear: 1 }, pen.clear), swap), feed));
    }
    let w = '';
    const mask = h('div', { class: 'mask' }), typed = h('div', { class: 'typed' });
    const show = () => {
      mask.textContent = v.right ? v.word : v.mask;
      typed.textContent = v.right ? `Rett! ${v.right} poeng` : w || `${v.mask.split(' ').length} bokstavar`;
      typed.classList.toggle('blank', !w && !v.right);
    };
    const keys = keyboard('Gjett', (k) => {
      if (k === 'send') { if (w) input({ guess: w }); w = ''; } else w = k === 'del' ? w.slice(0, -1) : (w + k).slice(0, 20);
      show();
    });
    show();
    const good = () => { document.body.style.setProperty('--bg', '#2ff07c'); keys.style.visibility = 'hidden'; };
    v.onpatch = (d) => {
      if (d.ink) pen.ink(d.ink);
      if (d.undo) pen.undo();
      if (d.clear) pen.clear();
      said(d);
      if (d.right) { good(); fanfare(); }
      show();
      if (d.near) { typed.textContent = `${d.near} er nesten rett!`; buzz(60); }
    };
    paint('#7fd4ff', true, h('div', { class: 'stage typing sketch' }, timer(v), h('p', {}, who(v.drawer), ` teiknar (${v.i + 1} av ${v.of})`), pen.node, mask, typed, feed, keys));
    if (v.right) good();
  },

  slap(v) {
    const pts = h('p', { class: 'top big' }, String(v.pts)), say = h('p', { class: 'low rule' }, `${v.i + 1} av ${v.of}`);
    let used = !!v.result;
    const grid = h('div', { class: 'slapgrid' }, v.cells.map((p, c) => {
      if (!p) return h('span');
      const b = onTap(h('button', { 'aria-label': p.name }, avatar(p, 'fill')), (e) => {
        if (used) return;
        used = true;
        b.classList.add('slapped');
        buzz(30);
        beep(220, 0.09, 'sawtooth', 0.3, 80);
        input({ c, ms: e.timeStamp - v.t0 });
      });
      return b;
    }));
    paint('#ffb35c', true, stage(pts, h('div', { class: 'big' }, 'Slå ', v.target.id === room.me ? 'deg sjølv!' : who(v.target)), grid, say));
    v.onpatch = (d) => {
      if (d.result) {
        pts.textContent = v.pts;
        document.body.style.setProperty('--bg', d.result === 'hit' ? '#2ff07c' : '#ff5a4e');
        if (d.result === 'wrong') beep(140, 0.25);
      }
      if (d.slapper) { say.replaceChildren('Au! ', who(d.slapper), ' slo deg'); buzz(80); }
    };
  },

  tomato(v) {
    const mine = v.everyone.find((p) => p.id === v.me), others = v.everyone.filter((p) => p !== mine);
    const cards = new Map();
    const card = (p, cls) => {
      const pips = h('span', { class: 'pips' }), box = h('span', { class: 'facebox' }, avatar(p, 'fill'));
      const el = h(p === mine ? 'div' : 'button', { class: cls, 'aria-label': p.name }, box, h('b', {}, p.name), pips);
      cards.set(p.id, { el, box, pips });
      return el;
    };
    const show = () => cards.forEach((c, id) => {
      const n = v.lives[id];
      c.pips.replaceChildren(...Array.from({ length: v.max }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
      c.el.classList.toggle('dead', !n);
    });
    let ready = 0;
    const me = card(mine, 'mecard');
    const grid = h('div', { class: `foes${others.length > 6 ? ' many' : ''}` }, others.map((p) => {
      const el = onTap(card(p, 'foe'), () => {
        const now = performance.now();
        if (now < ready || !v.lives[v.me] || !v.lives[p.id]) return;
        ready = now + v.load;
        beep(500, 0.15, 'sine', 0.2, 1200);
        input({ to: p.id });
        grid.classList.add('loading');
        later(v.load, () => grid.classList.remove('loading'));
      });
      return el;
    }));
    const air = h('div', { class: 'air' });
    const say = h('p', { class: 'rule' }, v.lives[v.me] ? 'Trykk på eit fjes for å kaste' : 'Du er ute, men følg med');
    paint('#9bdc6a', true, stage(me, say, grid, air));
    show();
    v.onpatch = (d) => {
      if (d.incoming && v.lives[v.me]) {
        const t = d.incoming;
        beep(900, 0.12, 'square', 0.12, 500);
        buzz(40);
        const b = onTap(h('button', { class: 'tomato', css: { left: `${t.x}%`, top: `${t.y}%`, animationDuration: `${v.fly}ms` }, 'aria-label': 'Stopp tomaten' }, svg('tomato')), (e) => {
          e.stopPropagation();
          b.remove();
          beep(700, 0.06);
          input({ block: t.id });
        });
        air.append(b);
        later(v.fly + 100, () => b.remove());
      }
      if (d.lives) show();
      if (d.splat) {
        const box = cards.get(d.splat.id)?.box;
        if (box) {
          const s = h('span', { class: 'splat' }, svg('splat'));
          box.append(s);
          later(1400, () => s.remove());
        }
        if (d.splat.id === v.me) {
          buzz(200);
          beep(180, 0.3, 'sawtooth', 0.3, 60);
          document.body.style.setProperty('--bg', '#ff5a4e');
          later(250, () => document.body.style.setProperty('--bg', '#9bdc6a'));
          say.replaceChildren(...(v.lives[v.me] ? ['Au! Tomat frå ', who(d.splat.from)] : ['Du er ute! ', who(d.splat.from), ' tok deg']));
        } else beep(260, 0.12, 'sawtooth', 0.12, 90);
      }
    };
  },

  word(v) {
    if (v.phase === 'boom') return boomScreen(v);
    const hold = v.phase === 'hold';
    // Førre ord, med knapp for å underkjenne det.
    const verdict = h('div', { class: 'verdict' });
    if (v.last) {
      const count = h('span', {}, ''), mine = v.mine;
      const veto = !mine && onTap(h('button', {}, 'Tull!'), () => { input({ veto: 1 }); veto.disabled = true; });
      verdict.append(h('span', {}, who(v.last.who), ' ', h('b', {}, v.last.word), ' ', count), veto || '');
      v.showVotes = () => { if (v.votes) count.textContent = `${v.votes} av ${v.last.need} seier tull`; };
      v.showVotes();
      later(Math.max(0, v.last.ms - (performance.now() - v.t0)), () => { veto && veto.remove(); });
    } else if (v.back) verdict.append(hold ? 'Dei andre godtok ikkje ordet. Prøv eit nytt!' : 'Ordet vart ikkje godteke.');
    const task = h('div', { class: 'huge task' }, v.prompt.text);
    const typed = h('div', { class: 'typed' });
    if (!hold) {
      if (v.mine) beep(500, 0.25, 'sine', 0.2, 1400);
      const show = () => { typed.textContent = v.typed || '…'; };
      show();
      v.onpatch = () => { show(); v.showVotes?.(); };
      return paint(v.out ? '#cfc8e6' : '#ffa6c9', true, stage(h('div', { class: 'top' }, verdict), task,
        h('div', { class: 'big' }, who(v.holder), ' skriv'), typed,
        h('p', { class: 'low rule' }, v.out ? 'Du er ute, men du kan framleis dømme.' : `${v.left} er med`)));
    }
    buzz([80, 40, 80]);
    beep(700, 0.12);
    every(600, () => beep(900, 0.04));
    let w = '';
    const err = h('p', { class: 'err', role: 'alert' });
    const show = () => { typed.textContent = w || 'Skriv eit ord'; typed.classList.toggle('blank', !w); };
    const press = (k) => {
      err.textContent = '';
      if (k === 'send') return input({ word: w });
      w = k === 'del' ? w.slice(0, -1) : (w + k).slice(0, 20);
      show();
      input({ typing: w });
    };
    show();
    const keys = keyboard('Send bomba', press);
    v.onpatch = (d) => {
      if (d.err) { err.textContent = d.err; beep(140, 0.2); buzz(120); }
      v.showVotes?.();
    };
    paint('#ff5a4e', true, h('div', { class: 'stage typing' }, verdict,
      h('div', { class: 'mid' }, h('div', { class: 'bombBox' }, svg('word')), task, typed, err), keys));
  },

  react(v) {
    const top = v.r && h('p', { class: 'top' }, `Runde ${v.r} av ${v.of}`);
    if (v.phase === 'wait') return paint('#ff5a4e', true, onTap(stage(top, h('div', { class: 'huge' }, 'Vent …')), () => input()));
    if (v.phase === 'go') {
      paint('#2ff07c', true, onTap(stage(h('div', { class: 'huge' }, 'TRYKK!')), (e) => input({ ms: e.timeStamp - v.t0 })));
      // Mål frå biletet faktisk er på skjermen.
      requestAnimationFrame((t) => { v.t0 = Math.max(v.t0, t); });
      return;
    }
    if (v.phase === 'early') { buzz(200); beep(140, 0.3); return paint('#ffcf24', true, stage(h('div', { class: 'huge' }, 'For tidleg!'))); }
    if (v.phase === 'done') { buzz(30); return paint('#2ff07c', true, stage(h('div', { class: 'huge' }, `${v.ms} ms`))); }
    paint('#ffcf24', true, stage(h('div', { class: 'huge' }, v.miss ? 'Straff' : `${v.ms} ms`),
      v.best ? h('p', { class: 'big' }, 'Raskast: ', who(v.best), ` ${v.best.ms} ms`) : h('p', { class: 'big' }, 'Ingen klarte det')));
  },

  bomb(v) {
    if (v.phase === 'hold') {
      buzz([80, 40, 80]);
      beep(700, 0.12);
      every(260, () => { beep(900, 0.04); buzz(25); });
      let used = false;
      return paint('#ff5a4e', true, stage(
        h('div', { class: `bombBox${v.from ? ' in' : ''}` }, svg('bomb')),
        h('div', { class: 'big' }, v.from ? [who(v.from), ' sende deg bomba!'] : 'Du har bomba!'),
        h('div', { class: 'targets' }, v.targets.map((p) => onTap(h('button', { vars: { '--c': p.color } }, avatar(p, 'mid'), h('span', {}, p.name)), () => {
          if (used || performance.now() - v.t0 < 320) return;
          used = true;
          input({ to: p.id });
        })))));
    }
    if (v.phase === 'boom') return boomScreen(v);
    if (v.sent) beep(500, 0.25, 'sine', 0.2, 1400);
    paint(v.out ? '#cfc8e6' : '#ffb35c', true, stage(
      v.sent && h('div', { class: 'sent' }, svg('bomb')),
      avatar(v.holder, 'huge-face'),
      h('div', { class: 'big' }, who(v.holder), ' har bomba'),
      h('p', { class: 'rule' }, v.out ? 'Du er ute av denne runda.' : 'Ver klar!')));
  },

  ball(v) {
    const lives = h('p', { class: 'top' }, v.lives > 0 ? (v.lives === 1 ? 'Siste liv' : `${v.lives} liv`) : 'Du er ute');
    if (v.phase === 'in') {
      beep(500, 0.08);
      const b = h('div', { class: 'fall' }, svg('ball'));
      let used = false;
      const node = onTap(stage(lives, h('div', { class: 'court' }, h('div', { class: 'ring' }), b)), (e) => {
        if (used) return;
        used = true;
        beep(300, 0.1, 'sine', 0.3, 600);
        buzz(30);
        input({ ms: e.timeStamp - v.t0 });
      });
      paint('#1fb8ff', true, node);
      const H = node.clientHeight;
      const place = (t) => {
        const f = (t - v.t0) / v.travel;
        b.style.transform = `translateY(${(-0.15 + f * 0.83) * H}px) rotate(${f * 400}deg)`;
      };
      place(performance.now());
      return loop((t) => { if (!used) place(t); });
    }
    if (v.phase === 'miss') {
      if (v.me) { buzz(300); beep(200, 0.4, 'sawtooth', 0.2, 60); }
      return paint(v.me ? '#ff5a4e' : '#ffcf24', true, stage(lives,
        h('div', { class: 'big' }, v.me ? `Bom, ${v.why}!` : [who(v.who), ' bomma']),
        h('p', { class: 'rule' }, v.dead ? (v.me ? 'Du er ute.' : 'Og er ute.') : 'Eitt liv igjen.')));
    }
    paint(v.lives ? '#8fdcff' : '#cfc8e6', true, stage(lives, v.threw && h('div', { class: 'sent' }, svg('ball')),
      avatar(v.to, 'huge-face'), h('div', { class: 'big' }, 'Ballen flyg til ', who(v.to))));
  },

  mole(v) {
    const pts = h('p', { class: 'top big' }, String(v.pts));
    if (v.phase === 'up') {
      beep(v.kind === 'mole' ? 700 : 250, 0.06);
      const b = onTap(h('button', { class: 'moleBox', css: { left: `${v.x}%`, top: `${v.y}%` }, 'aria-label': v.kind === 'mole' ? 'Muldvarp' : 'Piggsvin' }, svg(v.kind === 'mole' ? 'mole' : 'pig')),
        (e) => { b.style.visibility = 'hidden'; input({ ms: e.timeStamp - v.t0 }); });
      later(v.dur, () => { b.style.visibility = 'hidden'; });
      return paint('#35c46a', true, stage(pts, h('div', { class: 'court', css: { inset: '70px 60px 60px' } }, b)));
    }
    const say = { hit: 'Treff!', ouch: 'Au! Minus 100', missed: 'Han slapp unna', dodged: 'Lurt, du lét det vere' }[v.last];
    if (v.last === 'hit') { beep(500, 0.1, 'sine', 0.3, 1000); buzz(30); }
    if (v.last === 'ouch') { beep(150, 0.3); buzz(250); }
    const where = h('p', { class: 'low rule' });
    paint(v.last === 'ouch' ? '#ff5a4e' : '#35c46a', true, stage(pts, h('div', { class: 'big' }, say || 'Ver klar'), where));
    v.onpatch = (d) => { if (d.where) where.replaceChildren('Muldvarpen er hos ', who(d.where)); };
  },

  taps(v) {
    let c = 0, sent = 0;
    const end = v.t0 + v.dur;
    const n = h('div', { class: 'huge' }, '0'), left = h('p', { class: 'top big' }), lead = h('p', { class: 'low rule' });
    const push = () => { if (c !== sent) input({ c: sent = c }); };
    paint('#ff4f9a', true, onTap(stage(left, n, lead), () => {
      if (performance.now() > end) return;
      n.textContent = ++c;
      n.style.transform = `rotate(${c % 2 ? -4 : 4}deg)`;
      beep(300 + c * 6, 0.03);
    }));
    every(200, push);
    later(end - performance.now() + 20, push);
    loop((t) => { const s = Math.max(0, end - t); left.textContent = s ? `${(s / 1000).toFixed(1).replace('.', ',')} s` : 'Stopp!'; });
    v.onpatch = (d) => { if (d.lead) lead.replaceChildren(who(d.lead), ` leier med ${d.lead.c}`); };
  },

  clock(v) {
    if (v.phase === 'stopped') { buzz(30); return paint('#c6e635', true, stage(h('div', { class: 'big' }, 'Stoppa!'), h('p', { class: 'rule' }, 'Ventar på dei andre.'))); }
    const n = h('div', { class: 'huge' });
    paint('#c6e635', true, onTap(stage(h('div', { class: 'top big' }, `Stopp på ${v.target / 1000} s`), n, h('p', { class: 'low rule' }, 'Trykk kor som helst for å stoppe')), (e) => {
      if (e.timeStamp - v.t0 > v.hide) input({ ms: e.timeStamp - v.t0 });
    }));
    loop((t) => { n.textContent = t - v.t0 < v.hide ? secs(Math.max(0, t - v.t0)) : '?'; });
  },

  stroop(v) {
    if (v.phase === 'done') { beep(880, 0.2); return paint('#12c2b0', true, stage(h('div', { class: 'big' }, 'Ferdig!'), h('p', { class: 'rule' }, 'Ventar på dei andre.'))); }
    const inks = { raud: '#ff5a4e', 'blå': '#4aa8ff', 'grøn': '#35d46a', gul: '#ffe02e' };
    if (v.i) beep(660, 0.06);
    const box = h('div', { class: 'answers' }, v.options.map((o) => onTap(h('button', {}, o), () => input({ a: o }))));
    paint(INK, true, stage(h('p', { class: 'top white' }, `${v.i} av ${v.of} rette`),
      h('div', { class: 'huge', css: { color: inks[v.ink], padding: '8vh 0' } }, v.word.toUpperCase()), box));
    v.onpatch = (d) => {
      if (!d.wrong) return;
      beep(140, 0.25); buzz(200);
      box.classList.add('locked');
      later(1200, () => box.classList.remove('locked'));
    };
  },
};

render();
connect();
