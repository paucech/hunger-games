// Contenuti: cast predefiniti, arene, sponsor, armi.

export const DISTRICT_COLORS = ['#c9a227', '#8a8f98', '#3fa7d6', '#1f8a8a', '#e0b84b', '#7a5c99',
  '#3b7d3b', '#b5523b', '#c7a96b', '#8b5a2b', '#6b8e23', '#555555'];

export const WEAPONS = ['una spada', 'arco e frecce', 'coltelli da lancio', 'una lancia', 'un tridente',
  'un\'ascia', 'un falcetto', 'una mazza chiodata', 'un machete', 'una fionda'];

export const SPONSORS = [
  { key: 'acqua', name: 'Acqua', cost: 15, icon: '💧' },
  { key: 'cibo', name: 'Pane del distretto', cost: 20, icon: '🍞' },
  { key: 'kit', name: 'Kit di sopravvivenza', cost: 35, icon: '🎒' },
  { key: 'medicina', name: 'Medicine', cost: 40, icon: '💊' },
  { key: 'arma', name: 'Arma', cost: 50, icon: '🗡️' },
];

const t = (name, district, gender) => ({ name, district, gender });
const unnamed = (d, g) => t(`${g === 'm' ? 'Ragazzo' : 'Ragazza'} del Distretto ${d}`, d, g);

export const PRESETS = {
  e74: {
    label: '74ª edizione',
    tributes: [
      t('Marvel', 1, 'm'), t('Glimmer', 1, 'f'), t('Cato', 2, 'm'), t('Clove', 2, 'f'),
      unnamed(3, 'm'), unnamed(3, 'f'), unnamed(4, 'm'), unnamed(4, 'f'),
      unnamed(5, 'm'), t('Faccia di Volpe', 5, 'f'), unnamed(6, 'm'), unnamed(6, 'f'),
      unnamed(7, 'm'), unnamed(7, 'f'), unnamed(8, 'm'), unnamed(8, 'f'),
      unnamed(9, 'm'), unnamed(9, 'f'), unnamed(10, 'm'), unnamed(10, 'f'),
      t('Thresh', 11, 'm'), t('Rue', 11, 'f'), t('Peeta Mellark', 12, 'm'), t('Katniss Everdeen', 12, 'f'),
    ],
  },
  e75: {
    label: '75ª edizione (Edizione della Memoria)',
    tributes: [
      t('Gloss', 1, 'm'), t('Cashmere', 1, 'f'), t('Brutus', 2, 'm'), t('Enobaria', 2, 'f'),
      t('Beetee', 3, 'm'), t('Wiress', 3, 'f'), t('Finnick Odair', 4, 'm'), t('Mags', 4, 'f'),
      unnamed(5, 'm'), unnamed(5, 'f'), unnamed(6, 'm'), unnamed(6, 'f'),
      t('Blight', 7, 'm'), t('Johanna Mason', 7, 'f'), t('Woof', 8, 'm'), t('Cecelia', 8, 'f'),
      unnamed(9, 'm'), unnamed(9, 'f'), unnamed(10, 'm'), unnamed(10, 'f'),
      t('Chaff', 11, 'm'), t('Seeder', 11, 'f'), t('Peeta Mellark', 12, 'm'), t('Katniss Everdeen', 12, 'f'),
    ],
  },
  e10: {
    label: '10ª edizione (Ballata dell\'usignolo e del serpente)',
    tributes: [
      t('Facet', 1, 'm'), t('Velvereen', 1, 'f'), t('Marcus', 2, 'm'), t('Sabyn', 2, 'f'),
      t('Circ', 3, 'm'), t('Teslee', 3, 'f'), t('Mizzen', 4, 'm'), t('Coral', 4, 'f'),
      t('Hy', 5, 'm'), t('Sol', 5, 'f'), t('Otto', 6, 'm'), t('Ginnee', 6, 'f'),
      t('Treech', 7, 'm'), t('Lamina', 7, 'f'), t('Bobbin', 8, 'm'), t('Wovey', 8, 'f'),
      t('Panlo', 9, 'm'), t('Sheaf', 9, 'f'), t('Tanner', 10, 'm'), t('Brandy', 10, 'f'),
      t('Reaper', 11, 'm'), t('Dill', 11, 'f'), t('Jessup', 12, 'm'), t('Lucy Gray Baird', 12, 'f'),
    ],
  },
  'vuoto': {
    label: 'Cast vuoto (inventa i tuoi tributi)',
    tributes: Array.from({ length: 24 }, (_, i) => unnamed(Math.floor(i / 2) + 1, i % 2 ? 'f' : 'm')),
  },
};

// Pericoli d'arena: ogni tributo vivo riceve una riga "die" o "live".
const hz = (name, intro, die, live) => ({ name, intro, die, live });

export const ARENAS = [
  {
    id: 'foresta74', name: 'Foresta (74ª edizione)',
    desc: 'Boschi fitti, un lago e la Cornucopia d\'oro al centro di una radura.',
    hazards: [
      hz('Muro di fuoco', 'Gli Strateghi incendiano la foresta!',
        ['{0} viene raggiunt{a0} dalle fiamme e non riesce a fuggire.', '{0} viene colpit{a0} da una palla di fuoco.'],
        ['{0} si getta nel lago e sfugge all\'incendio.', '{0} corre più veloce del fuoco.', '{0} riporta ustioni ma sopravvive.|hurt']),
      hz('Nido di aghi inseguitori', 'Un nido di aghi inseguitori cade dagli alberi.',
        ['{0} viene punt{a0} decine di volte e muore tra le allucinazioni.'],
        ['{0} si tuffa in uno stagno e le vespe passano oltre.', '{0} viene punt{a0} ma riesce a togliere i pungiglioni.|hurt']),
      hz('Ibridi lupo', 'Dal bosco escono ibridi simili a lupi, con occhi stranamente umani.',
        ['{0} viene sbranat{a0} dagli ibridi.', '{0} inciampa e viene raggiunt{a0} dal branco.'],
        ['{0} si arrampica sulla Cornucopia appena in tempo.', '{0} tiene a bada gli ibridi fino all\'alba.|hurt']),
    ],
  },
  {
    id: 'orologio75', name: 'Arena orologio (75ª edizione)',
    desc: 'Una giungla divisa in dodici spicchi, ognuno con un orrore diverso ogni ora.',
    hazards: [
      hz('Nebbia velenosa', 'Una nebbia che ustiona la pelle avanza tra gli alberi.',
        ['{0} viene avvolt{a0} dalla nebbia e non ne esce.'],
        ['{0} scappa verso la spiaggia e si lava le vesciche in mare.|hurt', '{0} sente l\'odore della nebbia e fugge in tempo.']),
      hz('Scimmie ibride', 'Un branco di scimmie ibride scende dagli alberi.',
        ['{0} viene sopraffatt{a0} dalle scimmie.'],
        ['{0} combatte le scimmie e le respinge.', '{0} viene graffiat{a0} ma riesce a scappare.|hurt']),
      hz('Ghiandaie chiacchierone', 'Le ghiandaie chiacchierone urlano con le voci dei propri cari.',
        ['{0} impazzisce per le urla e si getta da una scogliera.'],
        ['{0} si tappa le orecchie finché le urla non cessano.', '{0} piange, ma resiste.']),
      hz('Onda gigante', 'Un\'onda enorme spazza uno spicchio della giungla.',
        ['{0} viene travolt{a0} dall\'onda.'],
        ['{0} si aggrappa a un albero mentre l\'acqua passa.']),
      hz('Fulmine delle dodici', 'Un fulmine colpisce il grande albero allo scoccare delle dodici.',
        ['{0} si trovava troppo vicino all\'albero e viene fulminat{a0}.'],
        ['{0} si allontana dall\'albero appena in tempo.']),
    ],
  },
  {
    id: 'prato50', name: 'Prato fiorito (50ª edizione)',
    desc: 'Un paesaggio meraviglioso dove ogni cosa, dai fiori agli animali, è letale.',
    hazards: [
      hz('Fiori velenosi', 'I fiori del prato rilasciano un profumo letale.',
        ['{0} si ferma ad annusare i fiori e non si rialza più.'],
        ['{0} trattiene il respiro e attraversa il prato di corsa.']),
      hz('Scoiattoli carnivori', 'Un branco di scoiattoli dorati e carnivori si lancia all\'attacco.',
        ['{0} viene divorat{a0} dagli scoiattoli.'],
        ['{0} scaccia gli scoiattoli con il fuoco.', '{0} viene mors{a0} ma si salva.|hurt']),
      hz('Uccelli dal becco a stiletto', 'Stormi di uccelli rosa dal becco affilato calano dal cielo.',
        ['{0} viene trafitt{a0} da uno stormo di uccelli.'],
        ['{0} si ripara sotto una roccia finché lo stormo non passa.']),
    ],
  },
  {
    id: 'deserto', name: 'Deserto di sale',
    desc: 'Dune bianche a perdita d\'occhio, sole impietoso e notti gelide. L\'acqua vale più di un\'arma.',
    hazards: [
      hz('Tempesta di sabbia', 'Una tempesta di sabbia oscura il cielo.',
        ['{0} si perde nella tempesta e non viene più trovat{a0}.', '{0} soffoca sotto la sabbia.'],
        ['{0} si ripara dietro una duna.', '{0} si copre il viso e aspetta che passi.']),
      hz('Scorpioni ibridi', 'Scorpioni grandi come cani emergono dalla sabbia.',
        ['{0} viene punt{a0} da uno scorpione ibrido.'],
        ['{0} schiaccia uno scorpione con un sasso.', '{0} viene punt{a0} di striscio.|hurt']),
      hz('Sabbie mobili', 'Il terreno si fa molle sotto i piedi.',
        ['{0} viene inghiottit{a0} dalle sabbie mobili.'],
        ['{0} si libera dalle sabbie mobili con fatica.']),
    ],
  },
  {
    id: 'citta', name: 'Città in rovina',
    desc: 'Grattacieli crollati, metropolitane allagate e strade piene di trappole.',
    hazards: [
      hz('Crollo', 'Un grattacielo cede e crolla al suolo.',
        ['{0} resta sepolt{a0} sotto le macerie.'],
        ['{0} si getta in un tombino appena in tempo.', '{0} viene colpit{a0} dai detriti ma si salva.|hurt']),
      hz('Cani ibridi', 'Mute di cani ibridi corrono per le strade.',
        ['{0} viene raggiunt{a0} dai cani.'],
        ['{0} si chiude in un negozio e aspetta.']),
      hz('Allagamento', 'Le gallerie della metropolitana si riempiono d\'acqua.',
        ['{0} annega nei tunnel.'],
        ['{0} nuota fino a un\'uscita.']),
    ],
  },
  {
    id: 'tundra', name: 'Tundra ghiacciata',
    desc: 'Ghiaccio, vento e neve. Il freddo uccide quanto i tributi.',
    hazards: [
      hz('Bufera', 'Una bufera di neve si abbatte sull\'arena.',
        ['{0} muore congelat{a0} nella bufera.'],
        ['{0} scava una buca nella neve e resiste.', '{0} perde la sensibilità alle dita ma sopravvive.|hurt']),
      hz('Ghiaccio che si spacca', 'Il lago ghiacciato si spacca con un boato.',
        ['{0} precipita nell\'acqua gelida.'],
        ['{0} salta da una lastra all\'altra fino a riva.']),
      hz('Orsi ibridi', 'Orsi bianchi ibridi escono da una grotta.',
        ['{0} viene sbranat{a0} da un orso ibrido.'],
        ['{0} si finge mort{a0} e l\'orso passa oltre.']),
    ],
  },
];
