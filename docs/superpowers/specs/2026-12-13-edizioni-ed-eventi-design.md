# Edizioni personalizzate ed editor degli eventi — progetto

> **Stato:** implementato sul ramo `edizioni-ed-eventi` (2026-12-13).

Data: 13/12/2026 · Stato: in attesa di approvazione

## Perché

Ognuno deve poter raccontare i propri Giochi: con il proprio tono (serio o scherzoso), senza gli eventi che non gli piacciono, con eventi scritti da sé («P1 uccide a sassate P2», «P1 trova un'arma», «P1 e P2 dormono a turni»), con un nome, un logo e nomi delle fasi propri. E deve poter scambiare il tutto con gli amici con un file, come già fa con il cast. Ispirazione: la gestione eventi di BrantSteele (non consultabile: la pagina richiede una stagione salvata).

## Obiettivi

- Una schermata **Impostazioni › Edizioni** dove si gestiscono più edizioni salvate.
- Un'**edizione** contiene: nome, logo, nomi delle fasi, eventi.
- Due edizioni di base, bloccate: **Classica** (circa 75 eventi, nuova) e **Completa** (i 251 eventi attuali del motore). La Completa resta quella predefinita, così chi non tocca niente gioca come oggi.
- Editor di eventi **fatali e non fatali**, semplice in superficie, con opzioni avanzate a scomparsa.
- Esporta/importa di un'edizione intera in un file JSON.
- Tutto **estremamente comodo**: anteprima dal vivo con nomi veri, interruttori, ricerca, filtri, niente sintassi da imparare a memoria.

## Non obiettivi

- Modificare i pericoli dell'arena (restano per arena, in `arenas.js`).
- Modificare le scelte e le scene del Tributo (sono in seconda persona e restano nel motore).
- Modificare le battute di Caesar e Claudius.
- Versione per telefono dedicata (l'editor deve solo non rompersi sotto i 1000 px).

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- Una partita che si blocca o va in errore per colpa di un'edizione (eventi insufficienti, segnaposto sbagliati, file importato malevolo o rotto).
- Perdere edizioni o cast già salvati.
- Cambiare il comportamento attuale per chi usa la Completa.
- Un editor in cui bisogna leggere istruzioni per scrivere un evento semplice.

## Vincoli

- HTML/CSS/JS senza build, moduli ES, `?v=N` su ogni file a ogni pubblicazione.
- Salvataggio in `localStorage` (circa 5 MB in tutto, cast compreso): loghi ridotti a 160 px JPEG come le foto.
- Il motore resta puro e testato con `node test/engine.test.js`.
- Interfaccia in italiano.

## Approcci considerati

1. **A — Pacchetti come base con modifiche sopra.** Una sola personalizzazione alla volta, «Ripristina» per tornare all'originale. Semplice ma non permette più edizioni.
2. **B — Edizioni salvate come copie (scelto dall'utente).** Le due di base sono modelli bloccati; modificandone una si crea automaticamente una copia rinominabile. Più edizioni da scegliere prima della partita e da scambiare.

Scelta: **B**, perché nome, logo ed esportazione hanno senso solo se si possono tenere e scambiare più edizioni.

## Come si adatta alle modalità

| Modalità | Eventi | Nomi fasi, nome, logo |
|---|---|---|
| Spettatore | usati così come sono | sì |
| Stratega | usati; i pericoli restano quelli dell'arena | sì |
| Mentore | usati; ordini e caratteristiche li pesano da soli (uccisioni ↔ «Caccia», alleanza ↔ «Cerca alleati», oggetti ↔ «Provviste», chi muore ↔ forza/sopravvivenza) | sì |
| Tributo | valgono per gli altri tributi (quello che vedi vicino a te); le tue scelte e scene restano del motore | sì, anche nell'intestazione delle scelte |

## Il modello dei dati

```
Edizione = {
  id, name, logo: dataURL | null, locked: bool (solo le due di base),
  phases: { reaping, bloodbath, day: 'Giorno {n}', night: 'Notte {n}', fallen, feast, end },
  events: [Evento]
}
Evento = {
  id, on: bool, phases: ['bloodbath' | 'day' | 'night' | 'feast', ...],
  // campi già usati dal motore, invariati:
  t, n, k, d, wt, w, need, use, give, hurt, heal, eat, cond, zk, arena, minDay, ally, leave, betray, flee, rel
}
```

- Un evento può valere per più fasi (es. «P1 e P2 dormono a turni» di giorno e di notte): niente doppioni da tenere allineati.
- Le due edizioni di base si costruiscono dal codice (non occupano spazio). Si salvano solo le edizioni dell'utente: `hg-editions` (elenco) e `hg-edition` (id in uso), separati dal cast.
- Modificare un'edizione bloccata crea subito «‹nome› (copia)», la rende quella in uso e lo dice con un avviso.

## Il motore

- `createGame` riceve `events` (già divisi per fase, solo quelli accesi) e `phases` (nomi). Senza, usa la Completa e i nomi di oggi: i test esistenti non cambiano.
- `round` pesca da `s.events[fase]` invece che dalle costanti importate.
- I titoli e le etichette (`s.label`, cronologia, orario, «caduto il …») usano i nomi delle fasi; `{n}` diventa il numero del giorno.
- **Rete di sicurezza:** se per un tributo non c'è nessun evento possibile, il motore usa una riga neutra («{0} sopravvive a un altro turno.») invece di andare in errore.

## L'editor degli eventi

**Testo.** Si scrive in linguaggio leggibile; pulsanti sopra la casella inseriscono i segnaposto, e li converto io nel formato interno:

| Si scrive | Diventa | Esempio |
|---|---|---|
| `P1` … `P4` | `{0}` … `{3}` | P1 colpisce P2 |
| `{o/a P1}` | `{a0}` | ferit{o/a P1} → ferito/ferita |
| `{gli/le P1}` | `{i0}` | |
| `{arma P1}` | `{w0}` | P1 pulisce {arma P1} |
| `{oggetto P1}` | `{g0}` | P1 trova {oggetto P1} |
| `{gruppo P1}` | `{f0}` | |
| `{zona}` | `{z}` | P1 esplora {zona} |

Gli eventi di base si mostrano già convertiti, così si modificano allo stesso modo.

**Campi visibili:**
- Fasi (caselle: Bagno di sangue, Giorno, Notte, Banchetto).
- Tributi coinvolti (1–4).
- Per ogni tributo, l'esito con pulsanti: *vive · ferito · muore*, e un interruttore *uccide*. Fatale = qualcuno muore; nessuno che muore = evento non fatale.
- Frequenza: rara · normale · frequente (peso 0,4 · 1 · 2; i pesi diversi degli eventi di base si conservano).
- Anteprima dal vivo con nomi presi dal cast attuale e un pulsante per scambiare maschile/femminile.

**Opzioni avanzate (chiuse di base):**
- Serve un'arma (P1); serve un oggetto e/o lo consuma.
- Dà a un tributo: arma (con nome facoltativo), cibo, acqua, medicine, kit.
- Sazia, cura.
- Rapporto di P1 con gli altri: qualsiasi · alleati · nemici · senza alleanza.
- Crea un'alleanza · P1 lascia l'alleanza · tradimento (chi uccide era alleato).
- P1 cambia zona.
- Solo se P1 è ferito · affamato · solo · in alleanza; solo dal giorno N; solo in certi tipi di zona; solo in certe arene.

**Controlli (bloccano il salvataggio, con il motivo scritto accanto):**
- testo vuoto o più lungo di 200 caratteri;
- un segnaposto di un tributo che non c'è (P3 in un evento da 2);
- chi uccide non può anche morire;
- un tradimento deve avere chi uccide e chi muore;
- «serve un'arma» con `{arma P1}` è coerente; `{arma P2}` senza che P2 abbia un'arma viene segnalato (avviso, non blocco: il motore scrive «le mani nude»).

**Avvisi (non bloccano):** un tributo coinvolto non nominato nel testo.

## La manopola dei pericoli dell'arena

Aggiunta su richiesta dopo l'approvazione. Nella scheda **Generale** dell'edizione:

- **Manopola** a quattro posizioni: *Spenti · Rari · Normali · Frequenti*. Cambia la probabilità che gli Strateghi scatenino da soli un pericolo in un giorno: 0 · 12% · 25% (come oggi) · 45%. Normali è il valore predefinito.
- **Interruttori per singolo pericolo**, raggruppati per arena (es. Foresta: Muro di fuoco, Ibridi lupo…). Un pericolo spento non cade mai: né da solo, né dal pannello dello Stratega (dove non compare), né nelle voci di corridoio.
- **Chiusura dell'arena:** anche con i pericoli spenti, dal giorno 15 l'arena si restringe verso la Cornucopia e la probabilità di eventi mortali cresce, così la partita finisce sempre. È fissa e non si disattiva: è la rete di sicurezza contro le partite infinite. Se un'arena ha tutti i pericoli spenti, il pericolo finale del giorno 12 viene saltato e resta solo la chiusura.
- Si salvano nell'edizione e viaggiano nel file esportato: `hazards: { level: 'off' | 'rare' | 'normal' | 'often', off: ['foresta74:0', …] }`.
- Lo Stratega piazza comunque i pericoli che sceglie: la manopola regola solo quelli decisi dagli altri Strateghi.

## Lo stato di salute dell'edizione

Per ogni fase serve almeno un evento acceso, non fatale, da 1 tributo, senza condizioni: altrimenti non si può usare l'edizione (il pulsante «Inizia i Giochi» lo spiega). Sotto i 5 eventi non fatali per fase compare un avviso giallo («i Giochi saranno ripetitivi»). Il riquadro di salute è sempre visibile nell'editor.

## La schermata Impostazioni

- Accesso: nella schermata «Tributi e arena», una sezione **Edizione** con il menu delle edizioni e il pulsante «⚙️ Modifica edizioni»; lo stesso pulsante anche in alto.
- **Colonna sinistra — le edizioni:** elenco con logo, nome, numero di eventi accesi, lucchetto per quelle di base; pulsanti *usa · duplica · rinomina · elimina · esporta*; in fondo *Nuova (da Classica / da Completa)* e *Importa*.
- **Destra — l'edizione aperta, due schede:**
  - **Generale:** nome, logo (clic, trascina, Ctrl+V, tasto destro per link o rimozione, come il cast), nomi delle sette fasi con anteprima («Round 3»), pulsante per tornare ai nomi originali.
  - **Eventi:** filtri a pulsante per fase; filtri *fatali · non fatali · miei · spenti*; ricerca nel testo; interruttore «accendi/spegni tutti quelli filtrati»; righe con interruttore, anteprima con nomi veri, icona della fase, 💀 se fatale, *modifica · duplica · elimina*. «+ Nuovo evento» apre l'editor in un riquadro sopra la pagina; Invio salva, Esc chiude.
- Le modifiche si salvano da sole (niente pulsante «Salva» da dimenticare); eliminare un'edizione o un evento chiede conferma.

## Esporta e importa

- File `edizione-‹nome›.json`: `{ type: 'hg-edition', version: 1, name, logo, phases, events }`.
- L'import crea sempre una **nuova** edizione (mai sovrascrive); se il nome esiste aggiunge «(2)».
- Ogni campo importato viene ripulito: testi tagliati a 200 caratteri, n tra 1 e 4, indici nei limiti, categorie e tipi di zona solo tra quelli noti, logo solo `data:image/…`, al massimo 1000 eventi. Un file non valido mostra un messaggio e non cambia nulla.

## L'edizione Classica (circa 75 eventi)

Eventi nuovi, scritti in italiano, più semplici e con poche condizioni, mescolando fatali e non fatali: circa 15 per il bagno di sangue, 25 di giorno, 20 di notte, 10 per il banchetto, più alcuni validi sia di giorno sia di notte. Rispetta lo stato di salute con ampio margine.

## Test

- Il test del motore gira anche con la Classica in tutte le arene e modalità (le partite finiscono, nessun segnaposto irrisolto).
- Conversione del testo leggibile ↔ interno, andata e ritorno, su tutti gli eventi di base.
- Controlli dell'editor e dello stato di salute su casi buoni e cattivi.
- Pulizia dell'import con un file pieno di valori sbagliati.
- Partita completa nel browser in ogni modalità con un'edizione personalizzata (nomi fasi e logo visibili).

## Scelte fatte in revisione (modificabili)

- Gli eventi di base hanno un id stabile (fase + posizione), così spegnerli o modificarli in una copia resta coerente.
- La partita usa l'edizione com'era al momento di «Inizia i Giochi»; «Rigioca» riusa la stessa.
- Il nome dell'edizione compare al posto di «PANEM TV», nel benvenuto del nastro «Ultima ora», nella frase di apertura di Caesar e nella schermata del vincitore; il logo accanto al nome nella barra in diretta e sopra il vincitore. Il titolo del sito «Hunger Games» resta.
- Il nome della fase «banchetto» sostituisce «Il banchetto» nel titolo del turno (es. «Giorno 3 — Il banchetto»).

## Decisioni lasciate a chi costruisce

- Il testo esatto degli eventi della Classica.
- La disposizione precisa dei controlli, nello stile attuale del sito.
- I file in cui dividere il codice (proposta: `js/editions.js` per dati, conversione e controlli, puro e testabile; `js/settings.js` per la schermata).
