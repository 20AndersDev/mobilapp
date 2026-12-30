# Mobilfest

Partyleikar der alle spelar på sin eigen mobil. Éin lagar ein lobby, resten skannar QR-koden.

- **Start:** dobbeltklikk `start.command`, eller køyr `./start.command`. Mobilane må vere på same wifi som Mac-en.
- **Test:** `PATH="$PWD/.node/bin:$PATH" npm test` spelar alle leikane med fire robotar.
- `server.js`: lobbyar, poeng, nettbrot. `games.js`: reglane i kvar leik. `public/app.js`: det mobilane viser.

Spørsmål og ord til Mest sannsynleg, Bløffen og Teikn og gjett ligg i `content.js`.

Ny leik: legg eit objekt i `games.js` (og i `GAMES` nedst), ein skjerm i `SCREENS` og eit ikon i `ART` i `public/app.js`.

## Historikk og nett

`history.js` lagrar ferdige spel. Lokalt går dei i `history.jsonl`. På nett går dei i Supabase når `SUPABASE_URL` og `SUPABASE_SECRET_KEY` er sette. Tabellen ligg i `supabase/games.sql`.
`render.yaml` er oppsettet for Render. Hemmelege nøklar skal berre inn i Render, aldri i koden.

Profilbilete blir gjorde små på mobilen, ligg berre i minnet på serveren, og blir sletta saman med lobbyen.
