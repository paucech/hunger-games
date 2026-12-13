# Quarta modalità "Tributo"

Stato: **prima versione pubblicata** (v=8). Risposte del 2026-12-13:
1. Via di mezzo tra libro-game e gestione: barre (salute, fame, energia) e inventario per vedere e usare gli oggetti; niente crafting.
2. Nebbia sulla mappa: sì.
3. Commentatore: sì (commenta solo ciò che il tuo tributo può vedere).
4. Morte: definitiva in Difficile; in Media una seconda possibilità rara (25%); in Semplice una seconda possibilità al 65%. Una sola per partita.
5. Un solo tributo umano.

Le voci segnate *(proposta)* qui sotto sono ora decisioni prese.

## L'idea in una riga
Sei tu nell'arena. Non guardi la trasmissione: vivi i Giochi in prima persona, decidi turno per turno e vedi solo quello che vede il tuo tributo.

## Cosa la distingue dalle altre modalità
| | Spettatore | Stratega | Mentore | **Tributo** |
|---|---|---|---|---|
| Cosa controlli | niente | l'arena | un distretto, da fuori | **un tributo, da dentro** |
| Cosa vedi | tutto | tutto | tutto | **solo ciò che sa il tuo tributo** |
| Ritmo | guardi | intervieni ogni tanto | ordini generici | **una scelta a ogni turno** |

## Percorso di gioco *(proposta)*
1. **Mietitura** — scegli o crei il tuo tributo (nome, distretto, foto) come oggi.
2. **Addestramento** — si riusa quello del Mentore: punti, sessione privata, intervista. Il voto e l'intervista decidono quanti sponsor ti arrivano.
3. **Il gong** — la prima scelta vera: corri alla Cornucopia (armi e provviste, rischio altissimo), prendi lo zaino più vicino (rischio medio) o scappi subito nel bosco (sicuro, a mani vuote).
4. **Giorni e notti** — a ogni turno 3–4 azioni possibili, dipendenti da dove sei, cosa hai e come stai:
   - *muoviti* in una zona vicina (clic sulla mappa);
   - *cerca* acqua / cibo / riparo (la sopravvivenza conta);
   - *accendi un fuoco* (scaldi e mangi meglio, ma ti vedono);
   - *tendi una trappola*, *riposa* (guarisci), *arrampicati* su un albero di notte…
5. **Incontri** — se un altro tributo è nella tua zona compare una scena con una scelta: combatti, fuggi, nasconditi, proponi un'alleanza, rubagli lo zaino. L'esito dipende dalle caratteristiche e un po' dalla fortuna, ed è raccontato con le frasi già esistenti.
6. **Pericoli e banchetto** — gli Strateghi colpiscono come sempre; se sei nella zona colpita scegli come reagire (correre, ripararsi, usare il kit).
7. **Fine** — vinci, oppure muori: in quel caso puoi continuare a guardare il resto dei Giochi da Spettatore.

## Idee che danno sapore *(proposta)*
- **Nebbia sulla mappa**: vedi solo la tua zona e quelle vicine; gli altri compaiono solo se li incontri. I colpi di cannone li senti, ma il volto dei caduti lo scopri solo la notte, quando viene proiettato in cielo.
- **Barre del tributo**: salute, fame, sete, stanchezza. Al posto dei dadi nascosti di oggi, il giocatore vede il pericolo arrivare.
- **Sponsor dall'alto**: non li compri tu; arrivano da soli se piaci al pubblico (popolarità come nel Mentore). Un'azione spettacolare li attira, nascondersi troppo li fa sparire.
- **Alleati con un carattere**: un alleato può seguirti, dissentire, o tradirti se sei debole e lui è forte.
- **Diario**: il registro del turno è scritto in seconda persona ("Ti svegli al rumore di un ramo spezzato…").

## Cosa serve tecnicamente (in breve)
- Il motore ha già zone, oggetti, ferite, fame, alleanze e pericoli: il tributo del giocatore diventa un'eccezione che *non* pesca un evento casuale ma esegue l'azione scelta.
- Servono: un elenco di azioni con condizioni ed esiti, le scene di incontro, la nebbia sulla mappa, il testo in seconda persona e una schermata a scelte al posto del pulsante "Avanti".

## Domande (risolte, vedi in cima)
1. **Quanto dev'essere "gioco"?** Scelte brevi a ogni turno, come un libro-game (veloce, una partita in 10–15 minuti), oppure più gestione (barre, inventario, crafting)?
2. **Nebbia sulla mappa** sì o no? È la cosa che più rende "sei dentro l'arena", ma nasconde lo spettacolo degli altri.
3. **Il commentatore** resta (Caesar commenta le tue mosse) o sparisce per immersione?
4. **Morte**: definitiva, oppure con un aiuto possibile (es. uno sponsor salvavita una volta per partita)?
5. Vuoi poter giocare **in due** (due tributi umani, a turni sullo stesso PC), o solo uno?
