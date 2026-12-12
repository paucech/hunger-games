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
