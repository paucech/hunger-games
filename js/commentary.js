// Commento televisivo: Caesar Flickerman e Claudius Templesmith reagiscono ai momenti salienti del turno.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const HOSTS = {
  caesar: { name: 'Caesar Flickerman', short: 'CF', color: '#3a6df0', pitch: 1.15, rate: 1.05 },
  claudius: { name: 'Claudius Templesmith', short: 'CT', color: '#b0892f', pitch: 0.85, rate: 0.95 },
};

const L = {
  reaping: [['caesar', 'Signore e signori, benvenuti alla trasmissione più attesa dell\'anno! Ecco i nostri {n} tributi!'], ['claudius', 'Un\'edizione che promette scintille, Caesar.']],
  bloodbath: [
    ['claudius', 'Signore e signori, che gli Hunger Games abbiano inizio!'],
    ['caesar', 'Il gong è suonato, ed è subito caos alla Cornucopia!'],
    ['caesar', 'Guardate quei Favoriti, Claudius: sembrano nati per questo momento.'],
  ],
  kill: [
    ['caesar', '{k} elimina {d}! Che freddezza!'], ['claudius', 'Un colpo spietato di {k}. Addio, {d}.'],
    ['caesar', 'Oh! Non me l\'aspettavo! {k} ha appena messo fuori gioco {d}!'], ['claudius', '{d} ha lottato, ma {k} oggi è inarrestabile.'],
    ['caesar', 'Il pubblico di Capitol City è in piedi! {k} colpisce ancora!'],
  ],
  multikill: [['caesar', 'Incredibile! {k} è una vera macchina da guerra: già {n} vittime!'], ['claudius', '{k} sale a {n} uccisioni. Gli sponsor faranno la fila.']],
  betray: [
    ['caesar', 'Tradimento! {k} ha pugnalato alle spalle {d}! Che colpo di scena, Claudius!'],
    ['claudius', 'Le alleanze nell\'arena sono fragili come il vetro, Caesar. {k} lo ha appena dimostrato.'],
  ],
  ally: [
    ['caesar', 'Nasce un\'alleanza: «{f}». Quanto durerà, Claudius?'], ['claudius', '«{f}» si fa più forte. Gli altri tributi farebbero bene a preoccuparsi.'],
    ['caesar', 'Amicizia o strategia? «{f}» ha un nuovo membro!'],
  ],
  sponsor: [['caesar', 'Un paracadute argentato per {t}! Qualcuno a Capitol City crede in questo tributo!'], ['claudius', 'Gli sponsor premiano {t} con {item}. Mossa intelligente.']],
  hazard: [
    ['claudius', 'Gli Strateghi hanno deciso di movimentare la giornata: {h}!'], ['caesar', '{h}! I nostri Strateghi non smettono mai di stupirci!'],
    ['caesar', 'Che spettacolo, signore e signori: {h}! Chi ne uscirà vivo?'],
  ],
  feast: [['claudius', 'Il banchetto è servito! Ogni tributo troverà alla Cornucopia ciò di cui ha più bisogno.'], ['caesar', 'Un banchetto! È il momento più rischioso dei Giochi, Claudius.']],
  death: [['claudius', 'L\'arena non perdona: la corsa di {d} finisce qui, senza un nemico in vista.'], ['caesar', 'A volte il nemico più grande è l\'arena stessa. Addio, {d}.']],
  fallen0: [['caesar', 'Nessun colpo di cannone oggi! Una giornata di tregua... o di strategia?'], ['claudius', 'Silenzio nell\'arena. Il pubblico comincia a spazientirsi.']],
  fallen: [['claudius', '{n} colpi di cannone. I volti dei caduti illuminano il cielo dell\'arena.'], ['caesar', 'Onoriamo i caduti: {n} tributi ci hanno lasciato.']],
  quiet: [['caesar', 'Momenti di tensione nell\'arena. Si respira l\'attesa.'], ['claudius', 'I tributi si studiano. Presto qualcuno farà la prima mossa.'], ['caesar', 'Che ne pensi, Claudius? Chi è il tuo favorito a questo punto?']],
  final: [['caesar', 'Siamo agli ultimi {n} tributi! Il momento della verità si avvicina!'], ['claudius', 'Solo {n} rimasti. Ogni passo può essere l\'ultimo.']],
  winner: [['caesar', 'Signore e signori, abbiamo un vincitore: {t}!'], ['claudius', 'Che edizione memorabile! Congratulazioni a {t} e al Distretto {dist}!']],
};

const fill = (text, v) => { const t = text.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); return t[0].toUpperCase() + t.slice(1); };
// Il nome di un'edizione personalizzata entra nel benvenuto di Caesar.
const opening = (s) => (s.brand ? `Signore e signori, benvenuti a «${s.brand}»! Ecco i nostri ${s.tributes.length} tributi!` : fill(L.reaping[0][1], { n: s.tributes.length }));
const say = (key, v) => { const [who, text] = pick(L[key]); return { who, text: fill(text, v) }; };

// Una o due battute per il turno appena simulato.
export function commentary(res, s) {
  const name = (id) => s.tributes[id].name;
  const out = [];
  const hl = res.hl || [];
  const alive = s.tributes.filter((t) => t.alive).length;
  const by = (type) => hl.filter((h) => h.type === type);
  if (res.phase === 'reaping' && s.mode !== 'mentore' && s.mode !== 'tributo') return [{ who: 'caesar', text: opening(s) }, { who: L.reaping[1][0], text: L.reaping[1][1] }];
  if (res.phase === 'reaping') {
    const best = [...s.tributes].sort((a, b) => b.score - a.score)[0];
    return [{ who: 'caesar', text: opening(s) },
      { who: 'claudius', text: `Occhi puntati su ${best.name}: ${best.score} agli Strateghi, il voto più alto di quest'anno.` }];
  }
  if (res.phase === 'end') { const w = s.tributes[s.winner]; return w ? L.winner.map(([who, text]) => ({ who, text: fill(text, { t: w.name, dist: w.district }) })) : []; }
  if (res.phase === 'fallen') return [say(res.hl[0]?.n ? 'fallen' : 'fallen0', { n: res.hl[0]?.n })];
  if (res.phase === 'bloodbath') out.push(say('bloodbath', {}));
  if (by('feast').length) out.push(say('feast', {}));
  const hz = by('hazard')[0];
  if (hz) out.push(say('hazard', { h: hz.name.toLowerCase() }));
  const betray = by('betray')[0];
  if (betray) out.push(say('betray', { k: name(betray.k[0]), d: name(betray.d[0]) }));
  const kills = by('kill');
  const top = kills.map((k) => s.tributes[k.k[0]]).filter(Boolean).sort((a, b) => b.kills - a.kills)[0];
  if (top && top.kills >= 3 && out.length < 2) out.push(say('multikill', { k: top.name, n: top.kills }));
  else if (kills.length && out.length < 2) { const k = pick(kills); if (k.k.length) out.push(say('kill', { k: name(k.k[0]), d: name(k.d[0]) })); }
  const sp = by('sponsor')[0];
  if (sp && out.length < 2) out.push(say('sponsor', { t: name(sp.ids[0]), item: sp.item.toLowerCase() }));
  const al = by('ally').filter((a) => a.fid);
  if (al.length && out.length < 2 && res.phase !== 'bloodbath') { const f = s.factions.find((x) => x.id === al[0].fid); if (f) out.push(say('ally', { f: f.name })); }
  const dth = by('death')[0];
  if (dth && out.length < 2) out.push(say('death', { d: name(dth.d[0]) }));
  if (alive <= 4 && alive > 1 && out.length < 2) out.push(say('final', { n: alive }));
  if (!out.length) out.push(say('quiet', {}));
  return out.slice(0, 2);
}
