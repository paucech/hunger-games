# Edizioni personalizzate ed editor degli eventi — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Edizioni salvabili (nome, logo, nomi delle fasi, manopola dei pericoli, eventi) con editor di eventi fatali e non fatali, due edizioni di base e import/export.

**Architecture:** Un modulo puro `js/editions.js` (dati, conversione del testo, controlli, salute, pulizia dell'import) testato con node; il motore riceve eventi, nomi delle fasi e impostazioni dei pericoli da `createGame`; una nuova schermata `js/settings.js` gestisce edizioni ed eventi; `app.js` sceglie l'edizione in uso e ne mostra nome e logo.

**Tech Stack:** HTML/CSS/JS moduli ES senza build, `localStorage`, test con `node:assert`.

**Spec:** `docs/superpowers/specs/2026-12-13-edizioni-ed-eventi-design.md`

## Global Constraints

- Nessuna build; ogni import interno e ogni link CSS/JS porta `?v=N`, tutti uguali, alzati a ogni pubblicazione (il test lo verifica).
- Interfaccia e testi in italiano.
- Edizioni salvate in `localStorage`: `hg-editions` (elenco delle edizioni utente) e `hg-edition` (id in uso), separati da `hg-cast` e `hg-settings`.
- Loghi ridotti a 160 px JPEG 0,85 come le foto del cast.
- Testo di un evento: al massimo 200 caratteri; tributi per evento: 1–4; al massimo 1000 eventi per edizione importata.
- Frequenze: rara 0,4 · normale 1 · frequente 2.
- Manopola pericoli: off 0 · rare 0,12 · normal 0,25 · often 0,45; predefinito `normal`.
- Chiusura dell'arena fissa dal giorno 15.
- Completa = edizione predefinita: senza modifiche il gioco si comporta come oggi.
- Commit e push solo quando l'utente lo chiede.

## Review Focus

- File importato con campi strani (indici fuori limite, `n: 9`, testo HTML, logo `javascript:`): deve essere ripulito o rifiutato senza toccare le altre edizioni. Test in Task 1 (`sanitize`).
- Edizione con tutti gli eventi spenti in una fase: «Inizia i Giochi» deve rifiutare con il motivo, mai far partire una partita che si blocca. Test in Task 1 (`health`) e verifica in Task 4.
- Tutti i pericoli di un'arena spenti e manopola su Spenti: la partita deve finire comunque. Test in Task 2.
- `localStorage` pieno quando si salva un logo: avviso, nessuna edizione persa. Verifica in Task 5.
- Testo con segnaposto scritti male (`p1`, `{o/a P5}`, `{arma}`): l'editor deve dire cosa non va, non salvare testo che il motore lascerebbe irrisolto. Test in Task 1 (`validateEvent`).

---

### Task 1: `js/editions.js` — dati, testo leggibile, controlli, salute, import

**Files:**
- Create: `js/editions.js`
- Create: `test/editions.test.js`
- Modify: `test/engine.test.js` (alla fine: `await import('./editions.test.js')`), e il controllo di versione deve includere il nuovo file.

**Interfaces:**
- Consumes: `BLOODBATH, DAY, NIGHT, FEAST` da `events.js`; `ARENAS` da `arenas.js`.
- Produces:
  - `PHASE_KEYS = ['reaping','bloodbath','day','night','fallen','feast','end']`
  - `DEFAULT_PHASES = { reaping: 'La Mietitura', bloodbath: 'Il bagno di sangue', day: 'Giorno {n}', night: 'Notte {n}', fallen: 'Colpi di cannone', feast: 'Il banchetto', end: 'Il finale' }`
  - `EVENT_PHASES = ['bloodbath','day','night','feast']`
  - `HAZARD_LEVELS = { off: 0, rare: 0.12, normal: 0.25, often: 0.45 }`
  - `phaseLabel(phases, key, n) -> string` (sostituisce `{n}`)
  - `baseEditions() -> Edizione[]` : `classica` e `completa`, `locked: true`; id degli eventi di base `${fase}-${indice}`; ogni evento ha `on: true, phases: [fase]`.
  - `toReadable(t) -> string` e `toInternal(text) -> string` (tabella dello spec: `P1`↔`{0}`, `{o/a P1}`↔`{a0}`, `{gli/le P1}`↔`{i0}`, `{arma P1}`↔`{w0}`, `{oggetto P1}`↔`{g0}`, `{gruppo P1}`↔`{f0}`, `{zona}`↔`{z}`).
  - `validateEvent(ev) -> { errors: string[], warnings: string[] }` (ev in formato interno, con `phases`).
  - `health(ed) -> { ok: boolean, blocking: string[], warnings: string[] }`
  - `pools(ed) -> { bloodbath, day, night, feast }` solo eventi accesi, senza `id/on/phases`.
  - `copyEdition(ed, name) -> Edizione` (nuovo id, `locked: false`, copia profonda).
  - `exportEdition(ed) -> { type: 'hg-edition', version: 1, name, logo, phases, hazards, events }`
  - `sanitizeEdition(obj) -> Edizione | null`
  - Edizione: `{ id, name, logo, locked, phases, hazards: { level, off: string[] }, events }`; `hazards.off` contiene `'idArena:indice'`.

- [ ] **Step 1: Scrivi i test che falliscono** in `test/editions.test.js`:
  - `toInternal(toReadable(e.t)) === e.t` per ogni evento di `baseEditions()` (andata e ritorno).
  - `toInternal('P1 ferisce P2, che resta ferit{o/a P2}') === '{0} ferisce {1}, che resta ferit{a1}'`.
  - `validateEvent` con `t: '{0} colpisce {2}', n: 2` → errore che nomina P3; `k:[0], d:[0]` → errore; `betray: true, k: [], d: []` → errore; testo vuoto e testo di 201 caratteri → errore; `toInternal('p1 e {arma}')` lasciato com'è produce un errore «segnaposto non riconosciuto»; P2 non nominato in evento da 2 → solo avviso.
  - `health(baseEditions()[0]).ok === true` e `health(baseEditions()[1]).ok === true`.
  - edizione con tutti gli eventi di `night` spenti → `ok === false` e `blocking` nomina la notte; feast senza eventi di base → `ok === true` con avviso «niente banchetto».
  - `sanitizeEdition({ name: '<b>x</b>', logo: 'javascript:alert(1)', events: [{ t: 'x'.repeat(500), n: 9, k: [7], d: [], phases: ['boh'] }] })` → logo `null`, testo tagliato a 200, `n` tra 1 e 4, `k` filtrato, fase non valida eliminata (evento senza fasi scartato); `sanitizeEdition('ciao') === null`; più di 1000 eventi → tenuti i primi 1000; `hazards.level` sconosciuto → `normal`.
- [ ] **Step 2: Esegui** `node test/engine.test.js` → fallisce: `editions.js` non esiste.
- [ ] **Step 3: Implementa `js/editions.js`.** Regola di salute bloccante: in `bloodbath`, `day`, `night` almeno un evento acceso con `n === 1`, `d.length === 0` e senza `cond, need, w, zk, arena, minDay`; meno di 5 eventi non fatali accesi in una fase → avviso. Feast senza evento di quel tipo → avviso (il motore non indice banchetti). `validateEvent` usa `/\{(\d)\}|\{[aiwgf](\d)\}/` per gli indici e rifiuta ogni altra `{…}` tranne `{z}`.
- [ ] **Step 4: Esegui** `node test/engine.test.js` → tutto OK.
- [ ] **Step 5: Commit** (solo con l'ok dell'utente).

### Task 2: Motore — eventi, nomi delle fasi, manopola e chiusura dell'arena

**Files:**
- Modify: `js/engine.js`
- Modify: `test/engine.test.js`

**Interfaces:**
- Consumes: `pools`, `DEFAULT_PHASES`, `phaseLabel`, `HAZARD_LEVELS` da Task 1.
- Produces:
  - `createGame({ ..., events, phases, hazards })`: `events` = risultato di `pools()` (predefinito: pool della Completa), `phases` (predefinito `DEFAULT_PHASES`), `hazards` = `{ level, off }` (predefinito `{ level: 'normal', off: [] }`).
  - Campi di stato: `s.events`, `s.phases`, `s.hazardChance`, `s.hazardOn: number[]` (indici dei pericoli accesi dell'arena).
  - `queueHazard` rifiuta un pericolo spento con «Pericolo disattivato in questa edizione.».

- [ ] **Step 1: Scrivi i test che falliscono:**
  - partite con `phases: { ...DEFAULT_PHASES, day: 'Round {n}' }` → qualche `res.title` inizia con `'Round '`, nessuno con `'Giorno '`.
  - 100 partite per arena con `hazards: { level: 'off', off: tutti gli id dell'arena }` → finiscono (guardia < 500 passi), un vincitore, nessun `hl` di tipo `hazard`.
  - `queueHazard` su pericolo spento → messaggio d'errore.
  - partita con `events` ridotti a un solo evento per fase (`'{0} cammina.'`) → finisce senza errori (prova la rete di sicurezza e la chiusura).
- [ ] **Step 2: Esegui** `node test/engine.test.js` → falliscono i nuovi test.
- [ ] **Step 3: Implementa.**
  - `round(s, pool, …)` riceve `s.events.bloodbath/day/night/feast`; se `cands` è vuoto usa `{ t: '{0} sopravvive a un altro turno.', n: 1, k: [], d: [], wt: 1 }`.
  - Titoli: `phaseLabel(s.phases, 'bloodbath'|'day'|'night'|'fallen'|'end', s.day)`, il banchetto aggiunge `— ${s.phases.feast}`; il titolo della mietitura usa `s.phases.reaping`.
  - Il banchetto si pianifica solo se `s.events.feast` contiene almeno un evento da 1 tributo non fatale.
  - `planNext`: probabilità `s.hazardChance` al posto di 0,25, scelta solo tra `s.hazardOn`; dal giorno 12 il pericolo finale solo se `s.hazardOn.length`.
  - Chiusura dal giorno 15: in `move`, i gruppi senza ordine fanno `stepToward(..., 0)`; in `round`, `lethal` moltiplicato per `1 + 0.3 * (s.day - 14)`.
- [ ] **Step 4: Esegui** `node test/engine.test.js` → OK; giorni medi della Completa invariati rispetto a prima (≈ 9).
- [ ] **Step 5: Commit** (solo con l'ok dell'utente).

### Task 3: L'edizione Classica (circa 75 eventi)

**Files:**
- Create: `js/classic.js` (esporta `CLASSIC = { bloodbath: [], day: [], night: [], feast: [], both: [] }` nel formato di `events.js`; `both` = validi di giorno e di notte)
- Modify: `js/editions.js` (`baseEditions()` costruisce `classica` da `CLASSIC`)
- Modify: `test/editions.test.js`

**Interfaces:**
- Consumes: helper `E` (esportarlo da `events.js`).
- Produces: `CLASSIC`.

- [ ] **Step 1: Test che falliscono:** `classica` ha tra 70 e 80 eventi; `health().ok`; ogni evento passa `validateEvent` senza errori; 50 partite per arena con `pools(classica)` finiscono senza segnaposto irrisolti.
- [ ] **Step 2: Esegui** → fallisce.
- [ ] **Step 3: Scrivi gli eventi:** circa 15 bagno di sangue, 25 giorno, 20 notte, 10 banchetto, 5 `both`; almeno un terzo fatali; poche condizioni; includere «{0} uccide {1} a sassate.» e «{0} e {1} dormono a turni.» (`both`, `rel: ['ally']`).
- [ ] **Step 4: Esegui** → OK.
- [ ] **Step 5: Commit** (solo con l'ok dell'utente).

### Task 4: Edizione in uso — setup, partita, nome e logo

**Files:**
- Create: `js/store.js` (salvataggio edizioni)
- Modify: `js/app.js`, `index.html`, `css/style.css`, `js/commentary.js`

**Interfaces:**
- Consumes: Task 1 e Task 2.
- Produces (`js/store.js`): `listEditions() -> Edizione[]` (base + utente), `getEdition(id)`, `currentEdition()`, `setCurrent(id)`, `saveEdition(ed) -> string | null` (messaggio se lo spazio è pieno), `deleteEdition(id)`, `editableCopy(ed) -> Edizione` (se `locked` crea «‹nome› (copia)», la salva e la rende in uso).

- [ ] **Step 1:** In «Tributi e arena», sezione **Edizione** prima di Difficoltà: `<select id="edition">` e pulsante «⚙️ Modifica edizioni» (`data-go="settings"`); stesso pulsante nella barra in alto.
- [ ] **Step 2:** `startGame` passa `events: pools(ed)`, `phases: ed.phases`, `hazards: ed.hazards`; se `health(ed).ok` è falso, `#start` mostra un `alert` con `blocking[0]` e non parte. «Rigioca» riusa l'edizione fissata all'avvio.
- [ ] **Step 3:** Nome dell'edizione al posto di «PANEM TV» (`.chan`), logo accanto (`<img class="edlogo">` se presente), nel benvenuto del nastro, nella battuta di apertura di Caesar (`commentary(res, s)` legge `s.editionName`), sopra il vincitore. `dayName`, l'orario e l'intestazione delle scelte del Tributo usano `phaseLabel`.
- [ ] **Step 4:** Pannello dello Stratega: mostra solo i pericoli in `game.hazardOn`.
- [ ] **Step 5: Verifica nel browser:** con la Completa tutto come prima; con un'edizione con `day: 'Round {n}'` e logo, nome e logo visibili in barra, nastro, apertura e vincitore; edizione con le notti spente → «Inizia i Giochi» rifiuta con il motivo.
- [ ] **Step 6: Commit** (solo con l'ok dell'utente).

### Task 5: Schermata Impostazioni — elenco edizioni e scheda Generale

**Files:**
- Create: `js/settings.js`
- Modify: `index.html` (`<section id="screen-settings">`), `css/style.css`, `js/app.js` (`show('settings')` chiama `openSettings()`)

**Interfaces:**
- Consumes: `js/store.js`, Task 1.
- Produces: `openSettings()`; `setImage`-like helper riusato: spostare il ritaglio a 160 px in una funzione esportata `cropImage(src) -> Promise<string>` in `js/store.js` e usarla anche nel cast.

- [ ] **Step 1:** Colonna sinistra: edizioni con logo, nome, eventi accesi, 🔒 per le base; pulsanti usa · duplica · rinomina · elimina (con conferma) · esporta; in fondo «Nuova da Classica», «Nuova da Completa», «Importa».
- [ ] **Step 2:** Scheda **Generale:** nome; logo (clic, trascina, Ctrl+V, tasto destro per link o rimozione); sette campi dei nomi delle fasi con anteprima (`phaseLabel(..., 3)`) e «Ripristina nomi originali»; manopola pericoli a quattro posizioni; interruttori dei pericoli raggruppati per arena.
- [ ] **Step 3:** Ogni modifica a un'edizione bloccata passa da `editableCopy` e mostra l'avviso «Hai modificato «X»: ora stai usando «X (copia)»». Salvataggio automatico a ogni modifica; se `saveEdition` restituisce un messaggio, lo mostra e non perde l'edizione in memoria.
- [ ] **Step 4:** Esporta `edizione-‹nome›.json` da `exportEdition`; importa con `sanitizeEdition` → nuova edizione, nome già esistente → « (2)»; file non valido → messaggio, niente cambia.
- [ ] **Step 5: Verifica nel browser:** crea, rinomina, duplica, elimina, esporta e reimporta un'edizione; carica un logo; cambia i nomi delle fasi e la manopola; ricarica la pagina e controlla che tutto sia rimasto.
- [ ] **Step 6: Commit** (solo con l'ok dell'utente).

### Task 6: Scheda Eventi ed editor

**Files:**
- Modify: `js/settings.js`, `index.html` (`<dialog id="event-editor">`), `css/style.css`

**Interfaces:**
- Consumes: `toReadable`, `toInternal`, `validateEvent`, `health` (Task 1); `editableCopy`, `saveEdition` (Task 4).

- [ ] **Step 1:** Scheda **Eventi:** filtri per fase; filtri fatali · non fatali · miei · spenti; ricerca; «accendi / spegni tutti quelli filtrati»; righe con interruttore, anteprima con nomi del cast (`{n}` → nome, `{aN}` dal genere), icona della fase, 💀 se fatale, modifica · duplica · elimina (gli eventi di base si spengono soltanto); riquadro di salute sempre visibile.
- [ ] **Step 2:** Editor nel `<dialog>`: casella di testo con pulsanti che inseriscono `P1…P4`, `{o/a Pn}`, `{arma Pn}`, `{oggetto Pn}`, `{gruppo Pn}`, `{zona}`; fasi (caselle); tributi 1–4; per tributo *vive · ferito · muore* e interruttore *uccide*; frequenza; anteprima dal vivo con scambio maschile/femminile; sezione «Opzioni avanzate» chiusa con i campi dello spec.
- [ ] **Step 3:** Errori di `validateEvent` accanto al campo e pulsante Salva disattivato; avvisi in giallo. Invio salva, Esc chiude.
- [ ] **Step 4: Verifica nel browser:** crea «P1 uccide a sassate P2» (fatale) e «P1 e P2 dormono a turni» (giorno e notte, non fatale), spegni un evento di base, gioca una partita con quell'edizione e controlla che i due eventi compaiano.
- [ ] **Step 5: Commit** (solo con l'ok dell'utente).

### Task 7: Rifinitura e pubblicazione

**Files:**
- Modify: tutti i riferimenti `?v=N`, `docs/superpowers/specs/…` (stato: implementato)

- [ ] **Step 1:** Alza `?v=` e esegui `node test/engine.test.js` → tutto OK.
- [ ] **Step 2:** Partita completa nel browser in Spettatore, Stratega, Mentore e Tributo con un'edizione personalizzata; nessun errore in console; controllo a 1900 e 900 px.
- [ ] **Step 3:** Commit e push solo con l'ok dell'utente.
