# Hunger Games — Simulatore

Simulatore web degli Hunger Games con tre modalità (Spettatore, Stratega, Mentore), cast predefiniti, tributi personalizzati con foto, arene e sponsor.

## Provarlo sul PC
Serve un piccolo server locale (i moduli JavaScript non funzionano aprendo il file con doppio clic):

    python -m http.server 8123

poi apri http://localhost:8123

## Test del motore

    node test/engine.test.js

## Pubblicare su GitHub Pages
1. Crea un repository vuoto su github.com (es. `hungergames`).
2. Dalla cartella del progetto:

       git remote add origin https://github.com/<tuo-utente>/hungergames.git
       git push -u origin main

3. Sul repository: Settings → Pages → Source "Deploy from a branch" → branch `main`, cartella `/ (root)` → Save.
4. Dopo un minuto il sito è su `https://<tuo-utente>.github.io/hungergames/`.

Struttura: `index.html`, `css/`, `js/data.js` (cast, sponsor), `js/arenas.js` (zone e pericoli delle arene), `js/events.js` (testi degli eventi), `js/engine.js` (simulazione), `js/map.js` (mappa), `js/commentary.js` (commentatore), `js/app.js` (interfaccia). Design in `docs/DESIGN.md`.
