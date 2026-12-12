# Simulatore Hunger Games — design

## Scopo
Simulatore web degli Hunger Games (universo di Suzanne Collins), ispirato a BrantSteele ma interattivo.
Uso: divertimento personale e con amici, pubblicato su GitHub Pages.

## Scelte tecniche
- HTML + CSS + JavaScript (moduli ES), nessun framework, nessuna build: GitHub Pages serve i file così come sono.
- Nessun server: tutto gira nel browser. Salvataggi in `localStorage`, export/import del cast come file JSON.

## Immagini dei tributi (il punto debole di BrantSteele)
- Si carica il file dal PC (click), si trascina sulla card, o si incolla con Ctrl+V. Anche un URL, come opzione.
- L'immagine viene ritagliata quadrata e ridotta a 160px JPEG nel browser: pesa ~10 KB, resta salvata e non dipende da link esterni che si rompono.
- Senza immagine: avatar con iniziali e colore del distretto.

## Modalità
1. **Spettatore**: la storia scorre a turni; si possono mandare sponsor gratis a chiunque.
2. **Stratega**: come spettatore, in più scatena gli eventi dell'arena e indice il banchetto.
3. **Mentore**: scegli un tributo; ricevi un budget che cresce con le sue imprese; puoi sponsorizzare solo lui/lei.

## Simulazione
Fasi: Mietitura (presentazione) → Bagno di sangue → Giorno → Notte (con colpi di cannone) → … Banchetto ed eventi d'arena casuali o decisi dallo Stratega. Fine: vincitore, classifica, uccisioni.
Stato del tributo: vivo, uccisioni, oggetti (arma, cibo, acqua, medicine, kit), ferito, fame.
Gli oggetti cambiano le probabilità: con un'arma si uccide più facilmente, le medicine curano le ferite, cibo/acqua evitano la morte per stenti, il kit salva una volta da un pericolo dell'arena.

## Contenuti
- Cast predefiniti: 74ª edizione, 75ª (Quarta Edizione della Memoria), 10ª (Ballata dell'usignolo e del serpente), cast vuoto.
- Arene: canoniche (74ª, 75ª, 50ª) e originali. Ognuna ha i suoi pericoli.
- Testi degli eventi scritti da zero (niente copiato da BrantSteele).

## Fuori scope (v1)
Account utente, condivisione via link di cast con immagini (serve un server), multiplayer.

## v2 — trasmissione di Capitol City (approvato il 2026-12-12)
- **Zone**: ogni arena ha 8–13 zone collegate (coordinate su una mappa 1000×650). I tributi si spostano ogni turno (gli alleati insieme) e gli eventi coinvolgono solo chi è nella stessa zona.
- **Alleanze**: gruppi reali con nome (i Favoriti dei distretti 1, 2, 4 nascono al bagno di sangue). Gli alleati non si uccidono salvo eventi di tradimento rari; un'alleanza si scioglie sotto i 2 membri.
- **Pericoli**: colpiscono zone precise e hanno un effetto visivo (nebbia, fuoco, acqua, belve, tempesta, gelo, veleno). I sopravvissuti fuggono in una zona vicina.
- **Mappe**: disegnate in SVG dal programma (niente immagini esterne: diritti e coerenza con le zone). Segnalini con foto che si muovono animati.
- **Interfaccia**: stile trasmissione TV (badge "in diretta", eventi rivelati uno alla volta, nastro dei caduti, riproduzione automatica).
- **Scheda tributo**: stato, zona, inventario, alleati, vittime, cronologia. Pannello fazioni.
- **Eventi**: 250+ frasi, con condizioni (arma, oggetti, ferito, affamato, solo/alleato, tipo di zona, arena).
- **Commentatore**: Caesar Flickerman e Claudius Templesmith commentano i momenti salienti; voce facoltativa con la sintesi vocale del browser.
