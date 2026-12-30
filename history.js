// Historikk over ferdige spel. Lagrar i Supabase når SUPABASE_URL og
// SUPABASE_SECRET_KEY er sette, elles i ei lokal fil.
import { readFile, appendFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const KEEP = 1000; // Supabase gir maks 1000 rader per spørjing
const SHOW = 100;
const FILE = process.env.HISTORY_FILE || new URL('./history.jsonl', import.meta.url);
const BASE = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY?.trim();
export const usesSupabase = !!(BASE && KEY);

const api = async (path, init = {}) => {
  const res = await fetch(`${BASE}/rest/v1/${path}`, {
    ...init,
    signal: AbortSignal.timeout(8000),
    headers: {
      apikey: KEY,
      // Gamle nøklar er JWT og må òg sendast her. Nye (sb_secret_…) skal ikkje det.
      ...(KEY.startsWith('eyJ') && { authorization: `Bearer ${KEY}` }),
      'content-type': 'application/json',
      ...init.headers,
    },
  });
  if (!res.ok) throw new Error(`Supabase svarte ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res;
};

const read = async () => {
  if (usesSupabase) return (await api(`games?select=id,played_at,game,results&order=played_at.desc&limit=${KEEP}`)).json();
  const text = await readFile(FILE, 'utf8').catch((e) => { if (e.code === 'ENOENT') return ''; throw e; });
  return text.split('\n').filter(Boolean).map((l) => JSON.parse(l)).reverse().slice(0, KEEP);
};

const write = async (row) => {
  if (!usesSupabase) return appendFile(FILE, JSON.stringify(row) + '\n');
  for (let i = 0; ; i++) {
    try {
      // Same id to gonger blir ignorert, så eit nytt forsøk gir ikkje dobbel rad.
      await api('games?on_conflict=id', { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=minimal,resolution=ignore-duplicates' } });
      return;
    } catch (e) {
      if (i === 2) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
};

let old = null;       // det som låg lagra då serveren starta
const fresh = [];     // spela etterpå, nyaste først
const loaded = () => old ||= read().catch((e) => { old = null; throw e; });
loaded().catch((e) => console.error('Fekk ikkje lese historikken:', e.message));

export const save = async (game, results) => {
  const row = {
    id: randomUUID(), played_at: new Date().toISOString(), game,
    results: results.map(({ name, color, rank, label, pts, got }) => ({ name, color, rank, label, pts, got })),
  };
  // Les det gamle først, så det nye spelet ikkje blir talt to gonger.
  await loaded().catch(() => {});
  fresh.unshift(row);
  fresh.length = Math.min(fresh.length, KEEP);
  try { await write(row); } catch (e) { console.error('Fekk ikkje lagre spelet:', e.message); }
};

// Namnet er identiteten: «Kari» og «kari» er same person.
export const summary = async () => {
  const seen = new Set();
  const games = [...fresh, ...await loaded()].filter((g) => !seen.has(g.id) && seen.add(g.id)).slice(0, KEEP);
  const people = new Map();
  let total = 0;
  for (const { game, results } of games) {
    const evening = game === 'kveld'; // oppsummering av ein kveld, ikkje eit spel
    if (!evening) total++;
    for (const r of results) {
      const key = r.name.toLowerCase();
      if (!people.has(key)) people.set(key, { name: r.name, color: r.color, games: 0, wins: 0, points: 0, by: {}, got: {} });
      const p = people.get(key), won = r.rank === 1;
      if (evening) {
        for (const [k, n] of Object.entries(r.got || {})) p.got[k] = (p.got[k] || 0) + n;
        continue;
      }
      p.games++;
      p.wins += won;
      p.points += r.pts;
      const b = p.by[game] ||= { games: 0, wins: 0 };
      b.games++;
      b.wins += won;
    }
  }
  return {
    total,
    people: [...people.values()].sort((a, b) => b.points - a.points || b.wins - a.wins),
    games: games.slice(0, SHOW).map(({ id, played_at, game, results }) => ({ id, at: played_at, game, results })),
  };
};
