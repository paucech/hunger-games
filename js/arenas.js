// Arene: zone (mappa 1000×650), collegamenti, pericoli con effetto visivo.
// Zona: [nome con articolo, tipo, x, y, raggio]. La zona 0 è sempre la Cornucopia.
// Tipi: cornucopia forest water rocks meadow desert salt ruins jungle ice swamp
// Effetti (fx): fog fire water beasts storm cold poison quake blood

const hz = (name, fx, intro, die, live, zones) => ({ name, fx, intro, die, live, zones });
const zones = (list) => list.map(([name, kind, x, y, r = 90], id) => ({ id, name, kind, x, y, r }));
const links = (str) => str.split(' ').map((p) => p.split('-').map(Number));

function clockZones() {
  const out = [{ id: 0, name: 'la Cornucopia sull\'isola', kind: 'cornucopia', x: 500, y: 325, r: 70 }];
  for (let h = 1; h <= 12; h++) {
    const a = (h * 30 - 90) * Math.PI / 180;
    out.push({ id: h, name: `lo spicchio delle ${h}`, kind: 'jungle', x: 500 + Math.cos(a) * 225, y: 325 + Math.sin(a) * 225, r: 80, angle: h * 30 - 90 });
  }
  return out;
}
const clockLinks = () => Array.from({ length: 12 }, (_, i) => [[0, i + 1], [i + 1, (i + 1) % 12 + 1]]).flat();

export const ARENAS = [
  {
    id: 'foresta74', name: 'Foresta (74ª edizione)', base: 'forest',
    desc: 'Boschi fitti, un lago e la Cornucopia d\'oro al centro di una radura.',
    zones: zones([
      ['la radura della Cornucopia', 'cornucopia', 500, 325, 85], ['la riva del lago', 'water', 250, 185, 105],
      ['il bosco di pini', 'forest', 730, 165], ['la grotta sul torrente', 'rocks', 820, 450, 80],
      ['il bosco fitto', 'forest', 290, 480, 100], ['il campo d\'erba alta', 'meadow', 560, 545, 85],
      ['il dirupo', 'rocks', 105, 330, 75], ['il ruscello', 'water', 900, 240, 70]]),
    links: links('0-1 0-2 0-4 0-5 1-6 1-2 2-7 7-3 3-5 4-6 4-5'),
    hazards: [
      hz('Muro di fuoco', 'fire', 'Gli Strateghi incendiano la foresta!',
        ['{0} viene raggiunt{a0} dalle fiamme e non riesce a fuggire.', '{0} viene colpit{a0} da una palla di fuoco.', '{0} resta intrappolat{a0} tra gli alberi in fiamme.'],
        ['{0} si getta in acqua e sfugge all\'incendio.', '{0} corre più veloce del fuoco.', '{0} riporta ustioni ma sopravvive.|hurt', '{0} segue gli animali in fuga e trova una via d\'uscita.'], [2, 4]),
      hz('Nido di aghi inseguitori', 'poison', 'Un nido di aghi inseguitori cade dagli alberi.',
        ['{0} viene punt{a0} decine di volte e muore tra le allucinazioni.', '{0} fugge in preda alle visioni e cade in un burrone.'],
        ['{0} si tuffa in uno stagno e le vespe passano oltre.', '{0} viene punt{a0} ma riesce a togliere i pungiglioni.|hurt', '{0} mastica foglie e se le spalma sulle punture.']),
      hz('Ibridi lupo', 'beasts', 'Dal bosco escono ibridi simili a lupi, con occhi stranamente umani.',
        ['{0} viene sbranat{a0} dagli ibridi.', '{0} inciampa e viene raggiunt{a0} dal branco.', '{0} riconosce negli occhi di un ibrido un tributo caduto e resta paralizzat{a0}.'],
        ['{0} si arrampica sulla Cornucopia appena in tempo.', '{0} tiene a bada gli ibridi fino all\'alba.|hurt', '{0} corre senza fermarsi finché il branco non si ritira.']),
      hz('Siccità', 'storm', 'Gli Strateghi prosciugano ogni fonte d\'acqua tranne il lago.',
        ['{0} crolla per la disidratazione.'],
        ['{0} succhia l\'umidità dalle radici.', '{0} raggiunge il lago stremat{a0}.', '{0} resiste razionando l\'ultima goccia.'], [3, 5, 7]),
    ],
  },
  {
    id: 'orologio75', name: 'Arena orologio (75ª edizione)', base: 'jungle', layout: 'clock',
    desc: 'Una giungla divisa in dodici spicchi attorno a un lago salato: ogni ora, uno spicchio scatena il suo orrore.',
    zones: clockZones(), links: clockLinks(),
    hazards: [
      hz('Fulmine delle dodici', 'storm', 'Un fulmine colpisce il grande albero allo scoccare delle dodici.',
        ['{0} si trovava troppo vicino all\'albero e viene fulminat{a0}.'],
        ['{0} si allontana dall\'albero appena in tempo.', '{0} viene sbalzat{a0} dall\'onda d\'urto ma sopravvive.|hurt'], [12]),
      hz('Pioggia di sangue', 'blood', 'Dal cielo cade una pioggia calda, densa e rossa.',
        ['{0} scivola nel fango di sangue e annega in una pozza.'],
        ['{0} si ripara sotto le foglie, nauseat{a0}.', '{0} corre verso la spiaggia per lavarsi.'], [1]),
      hz('Nebbia velenosa', 'fog', 'Una nebbia che ustiona la pelle avanza tra gli alberi.',
        ['{0} viene avvolt{a0} dalla nebbia e non ne esce.', '{0} si accascia con la pelle coperta di vesciche.'],
        ['{0} scappa verso la spiaggia e si lava le vesciche in mare.|hurt', '{0} sente l\'odore della nebbia e fugge in tempo.', '{0} trascina via un compagno ferito dalla nebbia.'], [2]),
      hz('Scimmie ibride', 'beasts', 'Un branco di scimmie ibride scende dagli alberi.',
        ['{0} viene sopraffatt{a0} dalle scimmie.', '{0} viene trascinat{a0} tra i rami e non ricompare.'],
        ['{0} combatte le scimmie e le respinge.', '{0} viene graffiat{a0} ma riesce a scappare.|hurt'], [3]),
      hz('Ghiandaie chiacchierone', 'storm', 'Le ghiandaie chiacchierone urlano con le voci dei propri cari.',
        ['{0} impazzisce per le urla e si getta dalle rocce.'],
        ['{0} si tappa le orecchie finché le urla non cessano.', '{0} piange, ma resiste.', '{0} si ripete che sono solo uccelli.'], [4]),
      hz('Onda gigante', 'water', 'Un\'onda enorme spazza uno spicchio della giungla.',
        ['{0} viene travolt{a0} dall\'onda.', '{0} viene sbattut{a0} contro le rocce dalla corrente.'],
        ['{0} si aggrappa a un albero mentre l\'acqua passa.', '{0} viene trascinat{a0} in mare ma nuota fino a riva.|hurt'], [10]),
    ],
  },
  {
    id: 'prato50', name: 'Prato fiorito (50ª edizione)', base: 'meadow',
    desc: 'Un paesaggio meraviglioso dove ogni cosa, dai fiori agli animali, è letale. Ai margini, un dirupo senza fondo.',
    zones: zones([
      ['il prato della Cornucopia', 'cornucopia', 500, 330, 85], ['il prato fiorito', 'meadow', 300, 210, 110],
      ['il bosco dorato', 'forest', 720, 190, 100], ['la montagna', 'rocks', 820, 470, 95],
      ['il ruscello di cristallo', 'water', 520, 545, 80], ['il dirupo al confine', 'rocks', 110, 470, 80],
      ['la palude', 'swamp', 240, 480, 80], ['il frutteto', 'forest', 510, 110, 75]]),
    links: links('0-1 0-2 0-4 0-7 1-7 1-6 2-7 2-3 3-4 4-6 5-6 1-5'),
    hazards: [
      hz('Fiori velenosi', 'poison', 'I fiori del prato rilasciano un profumo letale.',
        ['{0} si ferma ad annusare i fiori e non si rialza più.', '{0} si addormenta tra i fiori e non si sveglia.'],
        ['{0} trattiene il respiro e attraversa il prato di corsa.', '{0} si copre il viso con un panno bagnato.'], [1, 7]),
      hz('Scoiattoli carnivori', 'beasts', 'Un branco di scoiattoli dorati e carnivori si lancia all\'attacco.',
        ['{0} viene divorat{a0} dagli scoiattoli.'],
        ['{0} scaccia gli scoiattoli con il fuoco.', '{0} viene mors{a0} ma si salva.|hurt', '{0} si getta nel ruscello e gli scoiattoli rinunciano.']),
      hz('Uccelli dal becco a stiletto', 'beasts', 'Stormi di uccelli rosa dal becco affilato calano dal cielo.',
        ['{0} viene trafitt{a0} da uno stormo di uccelli.'],
        ['{0} si ripara sotto una roccia finché lo stormo non passa.', '{0} viene beccat{a0} alla spalla.|hurt']),
      hz('Eruzione', 'fire', 'La montagna erutta lapilli e cenere.',
        ['{0} viene colpit{a0} da un masso incandescente.'],
        ['{0} scende a valle prima della pioggia di lapilli.', '{0} si scotta ma ce la fa.|hurt'], [3]),
    ],
  },
  {
    id: 'deserto', name: 'Deserto di sale', base: 'desert',
    desc: 'Dune bianche a perdita d\'occhio, sole impietoso e notti gelide. L\'acqua vale più di un\'arma.',
    zones: zones([
      ['la Cornucopia tra le dune', 'cornucopia', 500, 320, 80], ['le dune bianche', 'desert', 270, 190, 110],
      ['l\'oasi', 'water', 760, 180, 75], ['il canyon', 'rocks', 820, 470, 100],
      ['la distesa di sale', 'salt', 280, 480, 110], ['le rovine di pietra', 'ruins', 540, 540, 75],
      ['il pozzo secco', 'desert', 100, 320, 65], ['le dune nere', 'desert', 520, 110, 80]]),
    links: links('0-1 0-5 0-7 0-4 1-6 1-7 7-2 2-3 3-5 4-5 4-6'),
    hazards: [
      hz('Tempesta di sabbia', 'storm', 'Una tempesta di sabbia oscura il cielo.',
        ['{0} si perde nella tempesta e non viene più trovat{a0}.', '{0} soffoca sotto la sabbia.'],
        ['{0} si ripara dietro una duna.', '{0} si copre il viso e aspetta che passi.', '{0} perde l\'orientamento ma sopravvive.']),
      hz('Scorpioni ibridi', 'beasts', 'Scorpioni grandi come cani emergono dalla sabbia.',
        ['{0} viene punt{a0} da uno scorpione ibrido.'],
        ['{0} schiaccia uno scorpione con un sasso.', '{0} viene punt{a0} di striscio.|hurt']),
      hz('Sabbie mobili', 'quake', 'Il terreno si fa molle sotto i piedi.',
        ['{0} viene inghiottit{a0} dalle sabbie mobili.'],
        ['{0} si libera dalle sabbie mobili con fatica.', '{0} si stende e striscia fino a terra solida.'], [1, 4]),
      hz('Calura', 'fire', 'La temperatura sale fino a rendere l\'aria irrespirabile.',
        ['{0} muore di colpo di calore.'],
        ['{0} si seppellisce nella sabbia fresca in attesa della sera.', '{0} raggiunge l\'ombra delle rovine.']),
    ],
  },
  {
    id: 'citta', name: 'Città in rovina', base: 'ruins',
    desc: 'Grattacieli crollati, metropolitane allagate e strade piene di trappole.',
    zones: zones([
      ['la piazza centrale', 'cornucopia', 500, 320, 80], ['il grattacielo crollato', 'ruins', 280, 180, 95],
      ['la metropolitana allagata', 'water', 760, 470, 90], ['il parco abbandonato', 'forest', 260, 470, 95],
      ['il mercato', 'ruins', 740, 180, 85], ['il ponte', 'rocks', 520, 540, 65],
      ['il fiume', 'water', 520, 610, 50], ['la periferia', 'ruins', 100, 320, 75], ['la torre della radio', 'ruins', 900, 320, 65]]),
    links: links('0-1 0-3 0-4 0-5 1-7 1-4 3-7 3-5 5-6 5-2 2-8 4-8'),
    hazards: [
      hz('Crollo', 'quake', 'Un grattacielo cede e crolla al suolo.',
        ['{0} resta sepolt{a0} sotto le macerie.', '{0} viene travolt{a0} da una pioggia di vetri.'],
        ['{0} si getta in un tombino appena in tempo.', '{0} viene colpit{a0} dai detriti ma si salva.|hurt']),
      hz('Cani ibridi', 'beasts', 'Mute di cani ibridi corrono per le strade.',
        ['{0} viene raggiunt{a0} dai cani.'],
        ['{0} si chiude in un negozio e aspetta.', '{0} sale su una scala antincendio.']),
      hz('Allagamento', 'water', 'Le gallerie della metropolitana si riempiono d\'acqua.',
        ['{0} annega nei tunnel.'],
        ['{0} nuota fino a un\'uscita.', '{0} risale da un pozzo d\'aerazione.'], [2, 6]),
      hz('Gas nelle fogne', 'fog', 'Dai tombini sale un gas giallastro.',
        ['{0} respira il gas e crolla a terra.'],
        ['{0} sale sui tetti e aspetta che il gas si diradi.', '{0} tossisce sangue ma sopravvive.|hurt']),
    ],
  },
  {
    id: 'tundra', name: 'Tundra ghiacciata', base: 'ice',
    desc: 'Ghiaccio, vento e neve. Il freddo uccide quanto i tributi.',
    zones: zones([
      ['la Cornucopia nella neve', 'cornucopia', 500, 320, 80], ['il lago ghiacciato', 'ice', 270, 200, 110],
      ['la foresta di abeti', 'forest', 740, 190, 100], ['le grotte di ghiaccio', 'rocks', 820, 470, 85],
      ['la pianura innevata', 'ice', 300, 490, 105], ['la sorgente calda', 'water', 560, 545, 65],
      ['il crepaccio', 'rocks', 100, 340, 65], ['il ghiacciaio', 'ice', 520, 100, 80]]),
    links: links('0-1 0-2 0-4 0-5 0-7 1-6 1-7 7-2 2-3 3-5 4-5 4-6'),
    hazards: [
      hz('Bufera', 'cold', 'Una bufera di neve si abbatte sull\'arena.',
        ['{0} muore congelat{a0} nella bufera.', '{0} si addormenta nella neve e non si sveglia.'],
        ['{0} scava una buca nella neve e resiste.', '{0} perde la sensibilità alle dita ma sopravvive.|hurt']),
      hz('Ghiaccio che si spacca', 'water', 'Il lago ghiacciato si spacca con un boato.',
        ['{0} precipita nell\'acqua gelida.'],
        ['{0} salta da una lastra all\'altra fino a riva.', '{0} cade in acqua ma riesce a uscirne.|hurt'], [1]),
      hz('Orsi ibridi', 'beasts', 'Orsi bianchi ibridi escono da una grotta.',
        ['{0} viene sbranat{a0} da un orso ibrido.'],
        ['{0} si finge mort{a0} e l\'orso passa oltre.', '{0} accende una torcia e l\'orso indietreggia.']),
      hz('Valanga', 'quake', 'Un boato scuote il ghiacciaio: una valanga precipita a valle.',
        ['{0} viene sepolt{a0} dalla valanga.'],
        ['{0} si ripara dietro un masso.', '{0} viene trascinat{a0} per metri ma riemerge.|hurt'], [7, 2]),
    ],
  },
];

// Zone adiacenti a una zona.
export const neighbors = (arena, id) => arena.links.filter((l) => l.includes(id)).map(([a, b]) => (a === id ? b : a));
