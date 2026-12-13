# ✅ Fatto (v=5) — Piano — nuova modalità Mentore (A + B + C + F)

Stato: **implementato** il 2026-12-13. Concordato il 2026-12-12. Le voci "proposta" sono scelte mie non ancora confermate.

## Regole

### Caratteristiche (tutte le modalità) — proposta
- Ogni tributo ha `stats = { str, agi, sur, cha }` da 1 a 10 (forza, agilità, sopravvivenza, carisma).
- Avversari a caso: base 2–5 per voce; Favoriti (D1, D2, D4) +2 forza e +1 agilità; D11 e D12 +1 sopravvivenza.
- Effetti nel motore:
  - eventi mortali: peso × potenza(assassini) / potenza(vittime), con potenza = 1 + 0,08 × (forza + agilità) / 2; per le morti accidentali: peso / (1 + 0,1 × sopravvivenza);
  - eventi che danno cibo, acqua o medicine: peso × (1 + 0,1 × sopravvivenza);
  - eventi di alleanza: peso × (1 + 0,1 × carisma);
  - pericoli: probabilità di morte × (1,3 − 0,06 × agilità);
  - fame e ferite: probabilità di morte × (1,3 − 0,06 × sopravvivenza).

### F — Mentore di un distretto
- Nel setup si sceglie un **distretto** invece di un tributo: si fa da mentore a tutti i suoi tributi.
- `createGame({ mentorIds: [...] })` sostituisce `mentorId`; denaro in comune, popolarità per tributo.

### B — Centro d'addestramento (prima dei Giochi)
1. **Addestramento**: 8 punti per tributo da distribuire (massimo 10 per voce).
2. **Sessione privata**: per ogni tributo si sceglie l'abilità da mostrare. Voto = abilità × 0,8 + (altre tre) / 6 ± 1, da 1 a 12. Gli avversari ricevono voti calcolati dalle loro caratteristiche. Si mostra la tabella dei 24 voti.
3. **Intervista con Caesar**, un personaggio per tributo:
   | Personaggio | Popolarità | Effetto |
   |---|---|---|
   | Umile | +5 | come vittima peso × 0,8 |
   | Spietato | +8 | uccisioni × 1,2, alleanze × 0,6 |
   | Affascinante | +15 | alleanze × 1,5 |
   | Ribelle | +20 | i pericoli scelgono la sua zona il 50% delle volte |
   | Innamorati sventurati | +25 ciascuno | solo con 2 tributi: partono alleati (prima dei Favoriti) |
- Popolarità iniziale = voto × 4 + bonus del personaggio. Avversari: voto × 4 + 0–10.

### A — Ordini
- Un ordine per tributo, valido finché non si cambia: `libero`, `nascondi`, `caccia`, `alleati`, `provviste`, `cornucopia`, `zona:<id>`.
- Gli alleati seguono gli spostamenti del tributo del mentore.
- Effetti:
  - nascondi: eventi con altri tributi × 0,25; gli altri lo trovano solo il 40% delle volte; popolarità −2 al giorno;
  - caccia: eventi in cui uccide × 2,5, eventi in cui muore × 1,2; si sposta verso la zona vicina più affollata;
  - alleati: eventi di alleanza × 4; si sposta verso la zona vicina con più solitari;
  - provviste: eventi che danno oggetti × 3; si sposta verso acqua e bosco;
  - cornucopia / zona: un passo per fase lungo il percorso più breve (ricerca in ampiezza sui collegamenti).

### C — Popolarità e denaro
- Popolarità 0–100 per tributo, aggiornata dai momenti salienti: uccisione +6, tradimento +5, alleanza +2, pericolo superato +4, nascondersi −2 al giorno.
- A ogni alba: denaro += somma, sui tributi vivi del mentore, di (5 + popolarità × 0,4).
- Prezzo degli sponsor = costo base × (1 + 0,08 × giorno), funzione `priceOf(s, key)` esportata dal motore.

## Passi

1. **Motore** (`js/engine.js`): `rollStats`, `trainingScore`, campi `stats`, `order`, `pop`, `angle` sui tributi; `mentorIds`; pesi e probabilità modificati dalle caratteristiche e dagli ordini; spostamento con gli ordini (percorso più breve); innamorati alleati in partenza; popolarità e denaro all'alba; `priceOf`; `setOrder(s, id, order)`.
2. **Test** (`test/engine.test.js`): passare a `mentorIds`; controllare che gli ordini non rompano le partite (ognuno usato in 100 partite); popolarità entro 0–100; prezzi crescenti; un tributo forte vince più spesso di uno debole (statistica su molte partite).
3. **Centro d'addestramento** (`index.html`, `js/app.js`, `css/style.css`): nuova schermata `screen-training` tra setup e partita, solo in modalità Mentore. Tre passaggi con pulsanti +/−, scelta dell'abilità con rivelazione animata dei voti, card dei personaggi con la battuta di Caesar.
4. **Pannello Mentore in partita**: la scheda "Sponsor" diventa "Mentore": denaro, per ogni tributo barra della popolarità, pulsanti degli ordini, sponsor con il prezzo del giorno. "Vai in una zona" attiva la scelta sulla mappa (`mountMap` riceve un callback per il clic su una zona). Popolarità e ordine compaiono anche nella scheda tributo.
5. **Setup**: "Il tuo tributo" diventa "Il tuo distretto"; il pulsante Inizia porta al Centro d'addestramento.
6. **Commento**: battute su voti alti o bassi alla Mietitura e sulle scelte d'intervista; finale con esito del mentore (uno dei tuoi tributi ha vinto o no).
7. **Verifica e pubblicazione**: test, partita completa nel browser, aumentare `?v=` a 5 ovunque, commit e push.
