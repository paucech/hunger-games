// Motore di simulazione: puro, senza DOM (testabile con node).
// Novità v2: zone e spostamenti, alleanze reali, pericoli localizzati, cronologia e momenti salienti.
import { BLOODBATH, DAY, NIGHT, FEAST, STATUS } from './events.js?v=16';
import { WEAPONS, SPONSORS } from './data.js?v=16';
import { neighbors } from './arenas.js?v=16';
import { DEFAULT_PHASES, phaseLabel, HAZARD_LEVELS, feastReady } from './editions.js?v=16';

const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ITEM_NAMES = { cibo: 'provviste', acqua: 'acqua', medicina: 'medicine', kit: 'un kit di sopravvivenza' };
const FACTION_NAMES = ['Le Ombre', 'I Lupi', 'Il Patto della Ghiandaia', 'Gli Esclusi', 'I Ribelli', 'La Lega del Fuoco',
  'Gli Spettri', 'Il Patto di Sangue', 'Le Volpi', 'I Sopravvissuti', 'La Fratellanza', 'Gli Invisibili', 'I Corvi', 'Le Spine'];
const CAREERS = [1, 2, 4];
export const MAX_ALLY = 6;
const CLOSING = 15; // dal giorno 15 l'arena si restringe verso la Cornucopia: la partita finisce sempre
const FALLBACK = { t: '{0} sopravvive a un altro turno.', n: 1, k: [], d: [], wt: 1 };
// Senza pericoli automatici l'arena che si chiude uccide da sé: anche un'edizione senza eventi fatali finisce.
const CLOSING_DEATH = { t: 'Le barriere dell\'arena si stringono e {0} non trova più scampo.', n: 1, k: [], d: [0], wt: 0.15 };

export const aliveList = (s) => s.tributes.filter((t) => t.alive);
export const members = (s, fid) => s.tributes.filter((t) => t.alive && t.ally === fid);
export const factionOf = (s, t) => s.factions.find((f) => f.id === t.ally) || null;
export const zoneOf = (s, t) => s.arena.zones[t.zone];
const allied = (a, b) => a.ally !== null && a.ally === b.ally;
const has = (t, cat) => t.items.some((i) => i.cat === cat);
const take = (t, cat) => { const i = t.items.findIndex((x) => x.cat === cat); if (i >= 0) t.items.splice(i, 1); return i >= 0; };
const weapon = (t) => t.items.find((i) => i.cat === 'arma')?.name;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/* ---------- Caratteristiche, addestramento, intervista ---------- */
export const STATS = ['str', 'agi', 'sur', 'cha'];
export const ORDERS = ['libero', 'nascondi', 'caccia', 'alleati', 'provviste', 'cornucopia', 'zona'];
// Difficoltà: moltiplica la probabilità di ogni morte (uccisioni, pericoli, ferite, fame).
export const DIFFICULTY = { facile: 0.55, media: 1, difficile: 1.6 };
const NEUTRAL = { str: 5, agi: 5, sur: 5, cha: 5 };
export const ANGLES = { umile: 5, spietato: 8, affascinante: 15, ribelle: 20, innamorati: 25 }; // bonus di popolarità

export function rollStats(district) {
  const st = Object.fromEntries(STATS.map((k) => [k, 2 + rand(4)]));
  if (CAREERS.includes(district)) { st.str += 2; st.agi += 1; }
  if (district === 11 || district === 12) st.sur += 1;
  return st;
}
// Voto degli Strateghi: conta soprattutto l'abilità mostrata (di default la migliore).
export function trainingScore(st, show) {
  const shown = show ? st[show] : Math.max(st.str, st.agi, st.sur, st.cha);
  const others = st.str + st.agi + st.sur + st.cha - shown;
  return clamp(Math.round(shown * 0.8 + others / 6 + rand(3) - 1), 1, 12);
}
const power = (t) => 1 + 0.08 * (t.stats.str + t.stats.agi) / 2;
const avg = (l, f) => l.reduce((x, t) => x + f(t), 0) / l.length;
const givesSupply = (e) => (e.give || []).some(([i, cat]) => i === 0 && cat !== 'arma');

export function createGame({ tributes, arena, mode, mentorIds = [], difficulty = 'media', playerId = null, events = null, phases = null, hazards = null }) {
  const off = hazards?.off || [];
  return {
    events: { bloodbath: BLOODBATH, day: DAY, night: NIGHT, feast: FEAST, ...events }, phases: { ...DEFAULT_PHASES, ...phases },
    hazardChance: Object.hasOwn(HAZARD_LEVELS, hazards?.level ?? '') ? HAZARD_LEVELS[hazards.level] : HAZARD_LEVELS.normal, hazardOn: arena.hazards.map((_, i) => i).filter((i) => !off.includes(`${arena.id}:${i}`)),
    mode, arena, mentorIds, deadly: DIFFICULTY[difficulty] ?? 1, upcoming: null, rumor: null,
    player: mode === 'tributo' ? playerId : null, scenes: [], choice: null, saveChance: SAVE_CHANCE[difficulty] ?? 0.25, saved: false,
    tributes: tributes.map((t, i) => {
      // Le caratteristiche contano solo in Mentore: altrove tutti valgono 5, che rende neutri i moltiplicatori.
      const stats = t.stats || (mode === 'mentore' || mode === 'tributo' ? rollStats(t.district) : { ...NEUTRAL });
      const score = t.score ?? trainingScore(stats);
      return {
        id: i, name: t.name, district: t.district, gender: t.gender, img: t.img || null,
        alive: true, kills: 0, victims: [], killedBy: null, deathDay: null, items: [], hurt: false, hunger: 0,
        zone: 0, ally: null, log: [], energy: 100,
        stats, score, angle: t.angle || null, pop: clamp(score * 4 + (ANGLES[t.angle] ?? rand(11)), 0, 100), order: 'libero', target: null,
      };
    }),
    factions: [], day: 0, next: 'reaping', ending: false, finished: false, winner: null, label: '',
    fallenSince: [], deathOrder: [], pending: [], queue: [], targetUsed: false, feastDone: false, hazardNow: null, hl: [],
    budget: mode === 'mentore' ? 50 : Infinity,
  };
}

// Gli sponsor rincarano con il passare dei giorni.
export const priceOf = (s, key) => Math.round(SPONSORS.find((x) => x.key === key).cost * (1 + 0.08 * s.day));

// Sponsor: restituisce un messaggio d'errore o null se accettato (consegna al turno successivo).
export function sponsor(s, id, key) {
  const t = s.tributes[id], sp = SPONSORS.find((x) => x.key === key);
  if (!t || !sp || s.finished) return 'Sponsor non valido.';
  if (!t.alive) return `${t.name} non è più in gioco.`;
  if (s.mode === 'mentore') {
    if (!s.mentorIds.includes(id)) return 'Come mentore puoi sponsorizzare solo i tributi del tuo distretto.';
    const cost = priceOf(s, key);
    if (s.budget < cost) return 'Denaro insufficiente.';
    s.budget -= cost;
  }
  s.pending.push({ id, key });
  return null;
}

// Ordine del mentore: vale dal prossimo turno finché non viene cambiato.
export function setOrder(s, id, order, target = null) {
  const t = s.tributes[id];
  if (s.mode !== 'mentore' || !s.mentorIds.includes(id) || !t?.alive || s.finished) return 'Ordine non valido.';
  if (!ORDERS.includes(order) || (order === 'zona' && !s.arena.zones[target])) return 'Ordine non valido.';
  t.order = order;
  t.target = order === 'zona' ? target : null;
  return null;
}

// Voce di corridoio: rivela cosa preparano gli Strateghi per il prossimo turno.
export const rumorPrice = (s) => Math.round(20 * (1 + 0.08 * s.day));
export function buyRumor(s) {
  if (s.mode !== 'mentore' || s.finished) return { error: 'Non disponibile.' };
  if (s.rumor) return { text: s.rumor };
  const cost = rumorPrice(s);
  if (s.budget < cost) return { error: 'Denaro insufficiente.' };
  s.budget -= cost;
  const u = s.upcoming, when = 'domani';
  if (u?.type === 'hazard') {
    const h = s.arena.hazards[u.index];
    const where = u.zones ? u.zones.map((z) => s.arena.zones[z].name).join(' e ') : 'tutta l\'arena';
    s.rumor = `Gli Strateghi stanno preparando “${h.name}” ${when}: colpirà ${where}.`;
  } else if (u?.type === 'feast') s.rumor = `${when[0].toUpperCase() + when.slice(1)} gli Strateghi annunceranno un banchetto alla Cornucopia.`;
  else s.rumor = 'Nella sala di controllo è tutto tranquillo: domani nessun pericolo in programma.';
  return { text: s.rumor };
}

// Decide già al termine di un giorno l'evento del giorno dopo, così le voci di corridoio dicono il vero.
function planNext(s) {
  s.upcoming = null;
  const day = s.day + 1;
  if (s.mode !== 'stratega' && feastReady(s.events.feast) && !s.feastDone && day >= 3 && Math.random() < 0.3) s.upcoming = { type: 'feast' };
  else if (s.hazardOn.length && s.hazardChance > 0 && (day >= 12 || (day >= 2 && Math.random() < s.hazardChance))) {
    const index = pick(s.hazardOn), h = s.arena.hazards[index];
    const all = s.arena.zones.map((z) => z.id).filter((id) => id !== 0);
    s.upcoming = { type: 'hazard', index, zones: day >= 12 ? null : (h.zones || shuffle(all).slice(0, 1 + rand(2))) };
  }
}

// Azioni dello Stratega: avvengono al prossimo giorno/notte.
// Fino a MAX_QUEUE pericoli per turno, ognuno in una zona scelta; uno solo in tutta la partita può inseguire un tributo.
export const MAX_QUEUE = 3;
export const allowedZones = (s, index) => s.arena.hazards[index].zones || s.arena.zones.map((z) => z.id);
export function queueHazard(s, index, { zone = null, target = null } = {}) {
  const h = s.arena.hazards[index];
  if (!h || s.finished) return 'Pericolo non valido.';
  if (!s.hazardOn.includes(index)) return 'Pericolo disattivato in questa edizione.';
  if (s.queue.filter((q) => q.type === 'hazard').length >= MAX_QUEUE) return `Al massimo ${MAX_QUEUE} pericoli per turno.`;
  if (target !== null) {
    if (s.targetUsed) return 'Hai già preso di mira un tributo in questa edizione.';
    if (!s.tributes[target]?.alive) return 'Tributo non valido.';
    s.targetUsed = true;
  } else if (zone !== null && !allowedZones(s, index).includes(zone)) return `${h.name} non può colpire quella zona.`;
  s.queue.push({ type: 'hazard', index, zone, target });
  return null;
}
export function unqueue(s, i) {
  const [q] = s.queue.splice(i, 1);
  if (q?.target !== null && q?.target !== undefined) s.targetUsed = false;
}
export function queueFeast(s) {
  if (!feastReady(s.events.feast)) return 'Questa edizione non ha eventi adatti al banchetto.';
  if (!s.feastDone && !s.queue.some((q) => q.type === 'feast')) s.queue.push({ type: 'feast' });
  return null;
}

export function step(s) {
  const phase = s.next;
  let title, subtitle = '', lines = [];
  s.hl = [];
  if (phase !== 'fallen') s.hazardNow = null;
  if (phase === 'reaping') {
    title = phaseLabel(s.phases, 'reaping', 0);
    subtitle = 'I tributi sono stati scelti. Che la fortuna sia sempre a vostro favore.';
    lines = s.tributes.map((t) => ({ text: `{0} — Distretto ${t.district}`, ids: [t.id] }));
    s.next = 'bloodbath';
  } else if (phase === 'bloodbath') {
    title = s.label = phaseLabel(s.phases, 'bloodbath', 0);
    subtitle = 'Suona il gong. I tributi si lanciano verso la Cornucopia.';
    const lovers = s.tributes.filter((t) => t.angle === 'innamorati');
    if (lovers.length >= 2) {
      formAlliance(s, lovers);
      lines.push(log(s, { text: lovers.map((_, i) => `{${i}}`).join(' e ') + ': gli innamorati sventurati restano insieme fin dal primo istante.', ids: lovers.map((t) => t.id) }));
    }
    const careers = s.tributes.filter((t) => CAREERS.includes(t.district) && !t.ally && t.id !== s.player);
    if (careers.length >= 2) {
      formAlliance(s, careers.slice(0, MAX_ALLY));
      lines.push(log(s, { text: `I Favoriti dei distretti ${[...new Set(careers.map((c) => c.district))].join(', ')} si schierano insieme alla Cornucopia.`, ids: careers.slice(0, MAX_ALLY).map((c) => c.id) }));
    }
    lines.push(...deliver(s), ...round(s, s.events.bloodbath, aliveList(s), {}));
    // Chi non è Favorito scappa nei dintorni; i Favoriti si accampano alla Cornucopia.
    aliveList(s).forEach((t) => { if (t.id !== s.player && !CAREERS.includes(t.district) && Math.random() < 0.85) t.zone = pick(neighbors(s.arena, 0)); });
    lines.push(...playerBloodbath(s));
    s.next = 'day';
  } else if (phase === 'day' || phase === 'night') {
    if (phase === 'day') {
      s.day++;
      // Il mentore incassa in base alla popolarità dei suoi tributi vivi.
      if (s.mode === 'mentore') s.mentorIds.forEach((id) => { const t = s.tributes[id]; if (t.alive) s.budget += Math.round(5 + t.pop * 0.4); });
      giftPlayer(s);
    }
    playerPre(s);
    title = s.label = phaseLabel(s.phases, phase, s.day);
    move(s);
    lines = deliver(s);
    const qs = s.queue.splice(0);
    // L'evento pianificato (quello svelato dalle voci di corridoio) cade solo di giorno, e una volta sola.
    if (phase === 'day' && s.upcoming) { if (!qs.length) qs.push(s.upcoming); s.upcoming = null; }
    const pool = s.events[phase];
    const opts = { status: true, isDay: phase === 'day' };
    const hit = new Set(), names = [];
    for (const q of qs.filter((x) => x.type === 'hazard')) {
      const h = s.arena.hazards[q.index], tg = q.target !== null && q.target !== undefined ? s.tributes[q.target] : null;
      if (tg && !tg.alive) { s.targetUsed = false; continue; } // bersaglio già morto: lo Stratega può riusarlo
      const zs = tg ? [tg.zone] : q.zone !== null && q.zone !== undefined ? [q.zone] : q.zones;
      const chosen = !!tg || (q.zone !== null && q.zone !== undefined); // scelta dello Stratega: niente zone aggiunte a caso
      const r = hazard(s, h, s.day >= 12 && !chosen, zs, { chosen, target: tg });
      lines.push(...r.lines);
      r.hit.forEach((t) => hit.add(t));
      names.push(h.name);
      subtitle = names.length === 1 ? (tg ? `${h.intro} Sembra inseguire qualcuno...` : h.intro) : 'Gli Strateghi scatenano più orrori nello stesso turno.';
    }
    if (names.length) title = s.label = `${title} — ${names.join(' · ')}`;
    const rest = () => aliveList(s).filter((t) => !hit.has(t));
    if (qs.some((x) => x.type === 'feast') && !s.feastDone) {
      s.feastDone = true;
      title = s.label = `${title} — ${phaseLabel(s.phases, 'feast', s.day)}`;
      subtitle = 'Gli Strateghi annunciano un banchetto alla Cornucopia: ognuno troverà ciò di cui ha più bisogno.';
      s.hl.push({ type: 'feast' });
      const [go, stay] = [[], []];
      rest().filter((t) => t.id !== s.player).forEach((t) => (Math.random() < 0.6 ? go : stay).push(t));
      go.forEach((t) => { t.zone = 0; });
      lines.push(...round(s, s.events.feast, go, {}), ...round(s, pool, stay.filter((t) => t.alive), opts));
    } else {
      lines.push(...round(s, pool, rest(), opts));
    }
    lines.push(...playerTurn(s, phase));
    s.next = phase === 'day' ? 'fallen' : 'day';
  } else if (phase === 'fallen') {
    title = phaseLabel(s.phases, 'fallen', s.day);
    const n = s.fallenSince.length;
    subtitle = n ? `${n} ${n === 1 ? 'colpo' : 'colpi'} di cannone ${n === 1 ? 'risuona' : 'risuonano'} nell'arena.` : 'Nessun colpo di cannone oggi.';
    lines = s.fallenSince.map((id) => ({ text: `{0} — Distretto ${s.tributes[id].district}`, ids: [id] }));
    s.hl.push({ type: 'fallen', n });
    s.fallenSince = [];
    s.next = s.ending ? 'end' : 'night';
  } else if (phase === 'end') {
    const w = aliveList(s)[0];
    s.finished = true;
    s.winner = w ? w.id : null;
    title = w ? 'Abbiamo un vincitore!' : 'Nessun sopravvissuto';
    subtitle = w ? `${w.name} del Distretto ${w.district} vince gli Hunger Games!` : '';
    lines = w ? [{ text: '{0} è il vincitore degli Hunger Games.', ids: [w.id] }] : [];
    if (w) s.hl.push({ type: 'winner', ids: [w.id] });
    s.next = null;
  }
  if (['bloodbath', 'day', 'night'].includes(phase)) updatePop(s, phase);
  if (phase === 'bloodbath' || phase === 'day') { s.rumor = null; planNext(s); } // una voce al giorno, sul giorno dopo
  if (phase !== 'reaping') checkEnd(s);
  return { phase, title, subtitle, lines, hl: s.hl, hazard: s.hazardNow };
}
function checkEnd(s) {
  if (!s.ending && aliveList(s).length <= 1) {
    s.ending = true;
    s.scenes = [];
    if (s.next !== 'fallen' && s.next !== 'end') s.next = s.fallenSince.length ? 'fallen' : 'end';
  }
}

/* ---------- Alleanze e spostamenti ---------- */

function formAlliance(s, ps) {
  let fid = ps.find((p) => p.ally)?.ally;
  if (!fid) {
    const used = new Set(s.factions.filter((f) => members(s, f.id).length).map((f) => f.name));
    const sameD = ps.every((p) => p.district === ps[0].district);
    const careers = ps.every((p) => CAREERS.includes(p.district));
    const name = careers && !used.has('I Favoriti') ? 'I Favoriti'
      : sameD ? `Il Distretto ${ps[0].district}` : FACTION_NAMES.find((n) => !used.has(n)) || `Alleanza di ${ps[0].name}`;
    fid = s.factions.length + 1;
    s.factions.push({ id: fid, name, day: s.day });
  }
  for (const p of ps) {
    if (p.ally === fid) continue;
    if (members(s, fid).length >= MAX_ALLY) break;
    leave(s, p);
    p.ally = fid;
    p.zone = ps[0].zone;
  }
  s.hl.push({ type: 'ally', ids: ps.map((p) => p.id), fid });
}

function leave(s, t) {
  const fid = t.ally;
  if (!fid) return;
  t.ally = null;
  const rest = members(s, fid);
  if (rest.length < 2) rest.forEach((r) => { r.ally = null; });
}

function updatePop(s, phase) {
  const bump = (id, n) => { const t = s.tributes[id]; t.pop = clamp(t.pop + n, 0, 100); };
  for (const h of s.hl) {
    if (h.type === 'kill') h.k.forEach((k) => bump(k, 6));
    if (h.type === 'betray') h.k.forEach((k) => bump(k, 5));
    if (h.type === 'ally') h.ids.forEach((id) => bump(id, 2));
    if (h.type === 'hazard') h.survived.forEach((id) => bump(id, 4));
  }
  if (phase === 'day') aliveList(s).filter((t) => t.order === 'nascondi').forEach((t) => bump(t.id, -2));
}

// Primo passo del percorso più breve da `from` a `to` (ricerca in ampiezza sui collegamenti).
export function stepToward(arena, from, to) {
  if (from === to) return from;
  const dist = new Map([[to, 0]]), queue = [to];
  while (queue.length) {
    const z = queue.shift();
    for (const n of neighbors(arena, z)) if (!dist.has(n)) { dist.set(n, dist.get(z) + 1); queue.push(n); }
  }
  return neighbors(arena, from).reduce((best, n) => (dist.get(n) < dist.get(best) ? n : best));
}

// Dove porta l'ordine del tributo; null = movimento casuale come gli altri.
function orderZone(s, t) {
  const nb = neighbors(s.arena, t.zone), here = [t.zone, ...nb];
  const crowd = (z, f) => aliveList(s).filter((o) => o.zone === z && o.id !== t.id && f(o)).length;
  const best = (zs, f) => zs.reduce((b, z) => (f(z) > f(b) ? z : b));
  switch (t.order) {
    case 'zona': return stepToward(s.arena, t.zone, t.target);
    case 'cornucopia': return stepToward(s.arena, t.zone, 0);
    case 'nascondi': return best(here, (z) => -crowd(z, () => true));
    case 'caccia': return best(here, (z) => crowd(z, (o) => !allied(t, o)));
    case 'alleati': return best(here, (z) => crowd(z, (o) => !o.ally));
    case 'provviste': return best(here, (z) => (['water', 'forest', 'jungle', 'swamp'].includes(s.arena.zones[z].kind) ? 1 : 0) + Math.random() * 0.5);
    default: return null;
  }
}

function move(s) {
  const alive = aliveList(s);
  const endgame = alive.length <= 4;
  const seen = new Set();
  for (const t of shuffle(alive)) {
    if (seen.has(t.id)) continue;
    const group = t.ally ? members(s, t.ally) : [t];
    group.forEach((g) => seen.add(g.id));
    // Gli alleati seguono il giocatore, o il tributo del mentore che ha ricevuto un ordine.
    const me = group.find((g) => g.id === s.player);
    if (me) { group.forEach((g) => { g.zone = me.zone; }); continue; }
    const leader = group.find((g) => g.order !== 'libero') || t;
    let zone = s.day >= CLOSING ? stepToward(s.arena, leader.zone, 0) : orderZone(s, leader); // l'arena si restringe
    if (zone === null) {
      zone = leader.zone;
      if (Math.random() < (endgame ? 0.6 : 0.45)) {
        const nb = neighbors(s.arena, zone);
        zone = endgame && nb.includes(0) && Math.random() < 0.6 ? 0 : pick(nb);
      }
    }
    group.forEach((g) => { g.zone = zone; });
  }
}

/* ---------- Turni ---------- */

function deliver(s) {
  const out = [];
  for (const { id, key } of s.pending.splice(0)) {
    const t = s.tributes[id];
    if (!t.alive) continue;
    const sp = SPONSORS.find((x) => x.key === key);
    give(t, key);
    s.hl.push({ type: 'sponsor', ids: [id], item: sp.name });
    const text = (id === s.player ? STATUS.sponsorMe : STATUS.sponsor).replace('{g0}', `${sp.icon} ${sp.name.toLowerCase()}`);
    out.push(log(s, { text, ids: [id], sponsor: true }));
  }
  return out;
}

function give(t, cat, name) {
  const item = { cat, name: name || (cat === 'arma' ? pick(WEAPONS) : ITEM_NAMES[cat]) };
  t.items.push(item);
  return item.name;
}

function kill(s, t, killers) {
  t.alive = false;
  t.deathDay = s.day;
  t.killedBy = killers.map((k) => k.id);
  killers.forEach((k) => { k.kills++; k.victims.push(t.id); });
  leave(s, t);
  s.fallenSince.push(t.id);
  s.deathOrder.push(t.id);
}

function log(s, line) {
  line.ids.forEach((id) => s.tributes[id].log.push({ label: s.label, text: line.text, ids: line.ids }));
  return line;
}

// Sostituisce {aN} {iN} {wN} {gN} {hN} {fN} {m/f|N} {z}; lascia {N} (i nomi) alla UI.
// {hN}: l'oggetto che P1 aveva (quello richiesto), letto prima che l'evento lo consumi. {m/f|N}: forma libera.
function fmt(s, text, ps, g = {}, h = {}) {
  return text.replace(/\{z\}/g, () => zoneOf(s, ps[0]).name).replace(/\{([^{}/|]+)\/([^{}/|]+)\|(\d)\}/g, (_, m, f, i) => (ps[i].gender === 'f' ? f : m))
    .replace(/\{([aiwghf])(\d)\}/g, (_, c, i) => {
    const t = ps[i];
    if (c === 'h') return h[i] || '';
    if (c === 'a') return t.gender === 'f' ? 'a' : 'o';
    if (c === 'i') return t.gender === 'f' ? 'le' : 'gli';
    if (c === 'w') return weapon(t) || 'le mani nude';
    if (c === 'f') return factionOf(s, t)?.name || 'il gruppo';
    return g[i] || '';
  });
}

function status(s, t, aliveCount, isDay) {
  const line = (key, dead) => log(s, { text: fmt(s, STATUS[key], [t]), ids: [t.id], dead: dead ? [t.id] : [] });
  if (t.hurt) {
    if (take(t, 'medicina')) { t.hurt = false; return line('cure'); }
    if (aliveCount > 1 && Math.random() < 0.2 * s.deadly * (1.3 - 0.06 * t.stats.sur)) { kill(s, t, []); s.hl.push({ type: 'death', d: [t.id], cause: 'ferite' }); return line('woundsDie', true); }
  }
  if (isDay) t.hunger++;
  if (t.hunger >= 2 && (take(t, 'cibo') || take(t, 'acqua'))) { t.hunger = 0; return line('eat'); }
  if (t.hunger >= 4 && aliveCount > 1 && Math.random() < 0.2 * s.deadly * (t.hunger - 3) * (1.3 - 0.06 * t.stats.sur)) { kill(s, t, []); s.hl.push({ type: 'death', d: [t.id], cause: 'stenti' }); return line('starve', true); }
  return null;
}

function eligible(s, e, a, aliveCount) {
  if (e.w && !weapon(a)) return false;
  if (e.need && !has(a, e.need)) return false;
  if (e.cond === 'hurt' && !a.hurt) return false;
  if (e.cond === 'hungry' && a.hunger < 2) return false;
  if (e.cond === 'solo' && a.ally) return false;
  if (e.cond === 'allied' && !a.ally) return false;
  if (e.arena && !e.arena.includes(s.arena.id)) return false;
  if (e.zk && !e.zk.includes(zoneOf(s, a).kind)) return false;
  if (e.minDay && s.day < e.minDay) return false;
  if (e.ally && a.ally && members(s, a.ally).length >= MAX_ALLY) return false;
  return e.d.length < aliveCount;
}

// Relazione richiesta tra il tributo 0 e il tributo i: ally, foe (non alleati), solo (senza alleanza), any.
function relOf(e, i) {
  if (e.rel) return e.rel[i - 1];
  if (e.ally) return 'solo';
  const k0 = e.k.includes(0), d0 = e.d.includes(0), ki = e.k.includes(i), di = e.d.includes(i);
  if ((k0 && di) || (d0 && ki)) return e.betray ? 'ally' : 'foe';
  if (k0 && ki) return 'ally';
  return 'any';
}
const relOk = (rel, a, o) => rel === 'any' || (rel === 'ally' ? allied(a, o) : rel === 'foe' ? !allied(a, o) : !o.ally && !allied(a, o));

function partners(e, a, others) {
  const out = [];
  for (let i = 1; i < e.n; i++) {
    const rel = relOf(e, i);
    const c = others.find((o) => !out.includes(o) && relOk(rel, a, o));
    if (!c) return null;
    out.push(c);
  }
  return out;
}

// Caratteristiche, personaggio dell'intervista e ordine cambiano le probabilità di un evento.
function factor(e, a, ps) {
  let f = 1;
  if (e.d.length) {
    const k = e.k.map((i) => ps[i]), v = e.d.map((i) => ps[i]);
    f *= k.length ? avg(k, power) / avg(v, power) : 1 / avg(v, (t) => 1 + 0.1 * (t.stats.sur - 5));
    if (v.some((t) => t.angle === 'umile')) f *= 0.8;
    if (k.some((t) => t.angle === 'spietato')) f *= 1.2;
  }
  if (givesSupply(e)) f *= 1 + 0.1 * (a.stats.sur - 5);
  if (e.ally) f *= (1 + 0.1 * (a.stats.cha - 5)) * (a.angle === 'affascinante' ? 1.5 : a.angle === 'spietato' ? 0.6 : 1);
  if (a.order === 'nascondi' && e.n > 1) f *= 0.25;
  if (a.order === 'caccia') f *= (e.k.includes(0) ? 2.5 : 1) * (e.d.includes(0) ? 1.2 : 1);
  if (a.order === 'alleati' && e.ally) f *= 4;
  if (a.order === 'provviste' && givesSupply(e)) f *= 3;
  return f;
}

function round(s, pool, list, { status: withStatus, isDay }) {
  const lines = [];
  list = list.filter((t) => t.id !== s.player); // il giocatore agisce con le sue scelte
  // Chi si nasconde viene trovato solo il 40% delle volte.
  const used = new Set(list.filter((t) => t.order === 'nascondi' && Math.random() < 0.6).map((t) => `h${t.id}`));
  if (s.day >= CLOSING && (!s.hazardOn.length || !s.hazardChance)) pool = [...pool, CLOSING_DEATH];
  const lethal = (1 + 0.2 * s.day) * (s.day >= CLOSING ? 1 + 0.3 * (s.day - CLOSING + 1) : 1);
  for (const a of shuffle(list)) {
    if (used.has(a.id) || !a.alive) continue;
    used.add(a.id);
    const aliveCount = aliveList(s).length;
    if (withStatus) {
      const st = status(s, a, aliveCount, isDay);
      if (st) { lines.push(st); continue; }
    }
    const others = shuffle(list.filter((t) => t.alive && !used.has(t.id) && !used.has(`h${t.id}`) && t.zone === a.zone));
    const cands = [];
    for (const e of pool) {
      if (!eligible(s, e, a, aliveCount)) continue;
      const ps = e.n > 1 ? partners(e, a, others) : [];
      if (ps) cands.push([e, ps]);
    }
    const weights = cands.map(([e, ps]) => e.wt * (e.d.length ? lethal * s.deadly : 1) * factor(e, a, [a, ...ps]));
    let r = Math.random() * weights.reduce((x, y) => x + y, 0);
    const [e, ps] = cands[weights.findIndex((w) => (r -= w) < 0)] || cands[0] || [FALLBACK, []]; // rete di sicurezza
    ps.forEach((p) => used.add(p.id));
    lines.push(apply(s, e, [a, ...ps]));
  }
  return lines;
}

function apply(s, e, ps) {
  const g = {};
  const need = e.need || (e.w && 'arma'), h = { 0: need && ps[0].items.find((x) => x.cat === need)?.name };
  (e.give || []).forEach(([i, cat, name]) => { g[i] = give(ps[i], cat, name); });
  (e.hurt || []).forEach((i) => { ps[i].hurt = true; });
  (e.heal || []).forEach((i) => { ps[i].hurt = false; });
  if (e.use) take(ps[0], e.use);
  if (e.eat) ps.forEach((p) => { p.hunger = 0; });
  const text = fmt(s, e.t, ps, g, h); // prima di morti e cambi d'alleanza, così {f0} e {z} sono quelli del momento
  const killers = e.k.map((k) => ps[k]);
  e.d.forEach((i) => kill(s, ps[i], killers));
  if (e.d.length) s.hl.push({ type: e.betray ? 'betray' : 'kill', k: killers.map((k) => k.id), d: e.d.map((i) => ps[i].id) });
  if (e.betray) killers.forEach((k) => leave(s, k));
  if (e.ally) formAlliance(s, ps);
  (e.leave || []).forEach((i) => leave(s, ps[i]));
  if (e.flee) { const nb = neighbors(s.arena, ps[0].zone); ps[0].zone = pick(nb); }
  return log(s, { text, ids: ps.map((p) => p.id), dead: e.d.map((i) => ps[i].id) });
}

function hazard(s, h, endgame, planned, { chosen = false, target = null } = {}) {
  const all = s.arena.zones.map((z) => z.id).filter((id) => id !== 0);
  let zs = endgame ? all : (planned || h.zones || shuffle(all).slice(0, 1 + rand(2)));
  const alive = aliveList(s);
  const rebel = alive.find((t) => t.angle === 'ribelle' && t.zone !== 0);
  if (!chosen && rebel && !zs.includes(rebel.zone) && Math.random() < 0.5) zs = [...zs, rebel.zone]; // gli Strateghi puntano i ribelli
  if (!chosen && !alive.some((t) => zs.includes(t.zone))) {
    const victim = pick(alive.filter((t) => t.zone !== 0)) || pick(alive);
    zs = [...zs, victim.zone];
  }
  const cur = { zones: zs, fx: h.fx, name: h.name };
  const prev = s.hazardNow;
  s.hazardNow = prev ? { ...prev, zones: [...prev.zones, ...zs], name: `${prev.name} · ${h.name}`, list: [...prev.list, cur] } : { ...cur, list: [cur] };
  const hit = shuffle(alive.filter((t) => zs.includes(t.zone)));
  const dead = [];
  const lines = hit.map((t) => {
    let line;
    if (t.id === s.player) { // il giocatore sceglie come reagire
      s.scenes.push({ type: 'hazard', index: s.arena.hazards.indexOf(h), zones: zs, aimed: t === target });
      return log(s, { text: `${h.intro} Sta arrivando proprio nel tuo settore!`, ids: [t.id] });
    }
    const aim = t === target ? 1.6 : 1; // il bersaglio fatica di più a sfuggire
    if (aliveList(s).length > 1 && Math.random() < Math.min(0.9, (endgame ? 0.5 : 0.4) * aim * s.deadly * (1.3 - 0.06 * t.stats.agi))) {
      if (take(t, 'kit')) line = { text: fmt(s, STATUS.kitSave, [t]), ids: [t.id] };
      else { kill(s, t, []); dead.push(t.id); line = { text: fmt(s, pick(h.die), [t]), ids: [t.id], dead: [t.id] }; }
    } else {
      const [text, flag] = pick(h.live).split('|');
      if (flag === 'hurt') t.hurt = true;
      line = { text: fmt(s, text, [t]), ids: [t.id] };
    }
    if (t.alive) t.zone = pick(neighbors(s.arena, t.zone).filter((z) => !zs.includes(z))) ?? 0;
    return log(s, line);
  });
  s.hl.push({ type: 'hazard', name: h.name, d: dead, survived: hit.filter((t) => t.alive && t.id !== s.player).map((t) => t.id) });
  return { lines, hit };
}

/* ---------- Modalità Tributo: il giocatore è un tributo ---------- */
export const SAVE_CHANCE = { facile: 0.65, media: 0.25, difficile: 0 };
const meOf = (s) => (s.player !== null ? s.tributes[s.player] : null);
export const playing = (s) => !!meOf(s)?.alive && !s.finished;
export const visibleZones = (s) => { const m = meOf(s); return m?.alive ? [m.zone, ...neighbors(s.arena, m.zone)] : null; };
const foesNear = (s, m, zone = m.zone) => aliveList(s).filter((o) => o.id !== m.id && o.zone === zone && !allied(m, o));
const groupOf = (s, o, zone) => (o.ally ? members(s, o.ally).filter((x) => x.zone === zone) : [o]);
const may = (t) => (t.gender === 'f' ? 'a' : 'o');
// "a" + articolo: la riva → alla riva, il bosco → al bosco, l'oasi → all'oasi.
export const atZone = (name) => name.replace(/^(il|lo|la|i|gli|le) /, (_, a) => ({ il: 'al ', lo: 'allo ', la: 'alla ', i: 'ai ', gli: 'agli ', le: 'alle ' }[a])).replace(/^l'/, "all'");
const say = (s, text, ids = [s.player], dead = []) => log(s, { text, ids, dead });
const tire = (m, n) => { m.energy = clamp(m.energy + n, 0, 100); };
const bump = (m, n) => { m.pop = clamp(m.pop + n, 0, 100); };
// Forza in combattimento: caratteristiche, arma, ferite, stanchezza.
const might = (t) => power(t) * (weapon(t) ? 1.35 : 1) * (t.hurt ? 0.7 : 1) * (0.6 + 0.4 * (t.energy ?? 100) / 100);

// Il giocatore muore, salvo l'unica seconda possibilità concessa dalla difficoltà.
function playerFalls(s, killers, text) {
  const m = meOf(s);
  if (!s.saved && Math.random() < s.saveChance) {
    s.saved = true;
    m.hurt = true; m.energy = 15;
    return say(s, `${text} …Il buio ti avvolge. Ti risvegli ore dopo, ferit${may(m)} e senza forze, ma viv${may(m)}. È la tua seconda possibilità: non ce ne sarà un'altra.`, [m.id, ...killers.map((k) => k.id)]);
  }
  kill(s, m, killers);
  s.scenes = [];
  s.hl.push(killers.length ? { type: 'kill', k: killers.map((k) => k.id), d: [m.id] } : { type: 'death', d: [m.id], cause: 'arena' });
  return say(s, text, [m.id, ...killers.map((k) => k.id)], [m.id]);
}

// Le scelte possibili ora: [] se basta premere Avanti.
export function playerOptions(s) {
  const m = meOf(s);
  if (!playing(s) || s.ending) return [];
  if (s.scenes.length) return sceneOptions(s, s.scenes[0]);
  const nb = neighbors(s.arena, m.zone);
  if (s.next === 'bloodbath') return [
    { key: 'cornucopia', icon: '🏺', label: 'Corri alla Cornucopia', desc: 'Armi e provviste, ma è lì che si combatte.', risk: 3 },
    { key: 'zaino', icon: '🎒', label: 'Prendi lo zaino più vicino', desc: 'Qualcosa di utile, rischio contenuto.', risk: 2 },
    { key: 'fuga', icon: '🏃', label: 'Scappa subito', desc: 'Sicuro, ma a mani vuote.', risk: 1 },
  ];
  if (s.next !== 'day' && s.next !== 'night') return [];
  const night = s.next === 'night', kind = s.arena.zones[m.zone].kind;
  const opts = [
    { key: 'sposta', icon: '🧭', label: 'Spostati', desc: 'Raggiungi una zona vicina: scegli sulla mappa.', risk: 1, zones: nb },
    { key: 'cerca', icon: '🌿', label: 'Cerca provviste', desc: 'Acqua e cibo: la sopravvivenza aiuta.', risk: 1 },
    { key: 'caccia', icon: '🏹', label: 'Vai a caccia di tributi', desc: 'Cerchi uno scontro. Il pubblico apprezza.', risk: 3 },
    { key: 'riposa', icon: night ? '🌙' : '🙈', label: night ? (['forest', 'jungle'].includes(kind) ? 'Dormi su un albero' : 'Dormi al riparo') : 'Nasconditi e riposa', desc: 'Recuperi energia ed è difficile trovarti. Il pubblico si annoia.', risk: 1 },
  ];
  if (night) opts.push({ key: 'fuoco', icon: '🔥', label: 'Accendi un fuoco', desc: 'Ti scaldi e mangi meglio, ma la luce si vede da lontano.', risk: 2 });
  if (weapon(m) || has(m, 'kit')) opts.push({ key: 'trappola', icon: '🕸️', label: 'Tendi una trappola', desc: 'Può catturare cibo... o un tributo.', risk: 1 });
  return opts;
}

export function act(s, key, arg = null) {
  if (!playerOptions(s).some((o) => o.key === key) || s.scenes.length) return 'Scelta non valida.';
  if (key === 'sposta' && !neighbors(s.arena, meOf(s).zone).includes(arg)) return 'Zona non raggiungibile.';
  s.choice = { key, arg };
  return null;
}

// Prima che gli altri si muovano: il giocatore va dove ha deciso.
function playerPre(s) {
  const m = meOf(s), c = s.choice;
  if (!m?.alive || !c) return;
  if (c.key === 'sposta') m.zone = c.arg;
  if (c.key === 'caccia' && !foesNear(s, m).length) {
    const nb = neighbors(s.arena, m.zone);
    m.zone = nb.reduce((b, z) => (foesNear(s, m, z).length > foesNear(s, m, b).length ? z : b), nb[0]);
  }
}

function playerBloodbath(s) {
  const m = meOf(s);
  if (!m?.alive) return [];
  const c = s.choice?.key || 'fuga';
  s.choice = null;
  const out = [];
  if (c === 'cornucopia') {
    const it = give(m, 'arma'), extra = Math.random() < 0.6 ? give(m, pick(['cibo', 'acqua', 'kit', 'medicina'])) : null;
    out.push(say(s, `Al gong scatti verso la Cornucopia e afferri ${it}${extra ? ` e ${extra}` : ''}.`));
    bump(m, 4);
    const foes = foesNear(s, m, 0);
    if (foes.length && Math.random() < 0.6) s.scenes.push({ type: 'meet', foe: (foes.find((f) => CAREERS.includes(f.district)) || pick(foes)).id });
    if (!s.scenes.length) m.zone = pick(neighbors(s.arena, 0));
  } else if (c === 'zaino') {
    const it = give(m, pick(['cibo', 'acqua', 'kit']));
    out.push(say(s, `Raccogli uno zaino ai margini della radura: dentro trovi ${it}.`));
    const foes = foesNear(s, m, 0);
    if (foes.length && Math.random() < 0.25) s.scenes.push({ type: 'meet', foe: pick(foes).id });
    else if (Math.random() < 0.2) { m.hurt = true; out.push(say(s, 'Mentre scappi un coltello ti sfiora il braccio: sei ferit' + may(m) + '.')); }
    if (!s.scenes.length) m.zone = pick(neighbors(s.arena, 0));
  } else {
    m.zone = pick(neighbors(s.arena, 0));
    out.push(say(s, `Volti le spalle alla Cornucopia e corri verso ${s.arena.zones[m.zone].name}. Dietro di te, le urla.`));
  }
  return out;
}

// Sponsor che arrivano da soli, se il pubblico ti ama.
function giftPlayer(s) {
  const m = meOf(s);
  if (!m?.alive || Math.random() > m.pop / 220) return;
  const key = m.hurt && !has(m, 'medicina') ? 'medicina' : m.hunger >= 2 ? pick(['cibo', 'acqua']) : !weapon(m) ? 'arma' : 'kit';
  s.pending.push({ id: m.id, key });
}

function playerTurn(s, phase) {
  const m = meOf(s);
  if (!m?.alive) return [];
  const c = s.choice || { key: 'riposa' };
  s.choice = null;
  const out = [], z = s.arena.zones[m.zone];
  let meet = 0.4;
  tire(m, -5);
  if (c.key === 'sposta') { tire(m, -12); out.push(say(s, `Raggiungi ${z.name}.`)); }
  if (c.key === 'cerca') {
    tire(m, -15);
    const p = 0.35 + 0.05 * m.stats.sur + (['water', 'forest', 'jungle', 'swamp'].includes(z.kind) ? 0.15 : 0);
    if (Math.random() < p) {
      if (m.hunger >= 2) { m.hunger = 0; out.push(say(s, `Trovi bacche e una fonte d'acqua ${atZone(z.name)}: mangi e bevi finché puoi.`)); }
      else out.push(say(s, `Frugando ${atZone(z.name)} trovi ${give(m, pick(['cibo', 'acqua']))}. Lo conservi.`));
    } else out.push(say(s, `Cerchi a lungo ${atZone(z.name)}, ma non trovi nulla di commestibile.`));
  }
  if (c.key === 'caccia') { tire(m, -20); bump(m, 2); meet = foesNear(s, m).length ? 1 : 0; if (!meet) out.push(say(s, 'Batti la zona in cerca di prede, ma non trovi nessuno.')); }
  if (c.key === 'riposa') {
    tire(m, 35); meet = phase === 'night' ? 0.15 : 0.3;
    if (phase === 'day') bump(m, -2);
    out.push(say(s, phase === 'night' ? 'Ti rannicchi e riesci a dormire qualche ora.' : 'Resti immobile al riparo e recuperi le forze.'));
  }
  if (c.key === 'fuoco') {
    tire(m, 25); m.hunger = Math.max(0, m.hunger - 1); meet = 0.9; bump(m, 1);
    out.push(say(s, 'Accendi un piccolo fuoco: per la prima volta da giorni senti caldo.'));
  }
  if (c.key === 'trappola') {
    tire(m, -10);
    const prey = shuffle(aliveList(s).filter((o) => o.id !== m.id && !allied(m, o) && [m.zone, ...neighbors(s.arena, m.zone)].includes(o.zone)))[0];
    if (prey && Math.random() < 0.22 && aliveList(s).length > 2) {
      kill(s, prey, [m]); bump(m, 5);
      s.hl.push({ type: 'kill', k: [m.id], d: [prey.id] });
      out.push(say(s, 'La tua trappola scatta nella notte: {1} non ne esce viv' + may(prey) + '.', [m.id, prey.id], [prey.id]));
    } else if (Math.random() < 0.45) { m.hunger = 0; out.push(say(s, 'Nella trappola trovi un coniglio: stasera si mangia.')); }
    else out.push(say(s, 'La trappola resta vuota.'));
  }
  // Fame, ferite, stanchezza.
  if (phase === 'day') m.hunger++;
  if (m.hunger >= 4 && (take(m, 'cibo') || take(m, 'acqua'))) { m.hunger = 0; out.push(say(s, 'La fame è insopportabile: dai fondo alle tue provviste.')); }
  if (m.hunger >= 4 && aliveList(s).length > 1 && Math.random() < 0.2 * (m.hunger - 3) * s.deadly * (1.3 - 0.06 * m.stats.sur)) return [...out, playerFalls(s, [], 'Le gambe non ti reggono più: la fame ha vinto.')];
  if (m.hurt) { tire(m, -10); if (aliveList(s).length > 1 && Math.random() < 0.1 * s.deadly) return [...out, playerFalls(s, [], 'La ferita si è infettata: la febbre ti porta via.')]; }
  // Incontro con chi è nella tua zona.
  const foes = foesNear(s, m);
  if (aliveList(s).length <= 4) meet *= 1.8;
  if (foes.length && !s.scenes.length && Math.random() < Math.min(0.95, meet)) s.scenes.push({ type: 'meet', foe: pick(foes).id });
  return out;
}

function sceneOptions(s, sc) {
  const m = meOf(s);
  if (sc.type === 'hazard') {
    const o = [
      { key: 'corri', icon: '🏃', label: 'Corri fuori dal settore', desc: 'L\'agilità conta. Consuma energia.', risk: 2 },
      { key: 'riparati', icon: '🛡️', label: 'Cerca riparo', desc: 'La sopravvivenza conta. Resti dove sei.', risk: 2 },
    ];
    if (has(m, 'kit')) o.push({ key: 'kit', icon: '🎒', label: 'Usa il kit di sopravvivenza', desc: 'Ti salva, ma lo perdi.', risk: 0 });
    return o;
  }
  const f = s.tributes[sc.foe], grp = groupOf(s, f, m.zone), room = !m.ally || members(s, m.ally).length < MAX_ALLY;
  const o = [
    { key: 'combatti', icon: '⚔️', label: grp.length > 1 ? `Combatti contro ${grp.length}` : 'Combatti', desc: weapon(m) ? `Hai ${weapon(m)}.` : 'Sei a mani nude.', risk: 3 },
    { key: 'fuggi', icon: '🏃', label: 'Fuggi', desc: 'L\'agilità e l\'energia contano.', risk: 2 },
    { key: 'nasconditi', icon: '🙈', label: 'Resta nascost' + may(m), desc: 'Forse non ti ha ancora visto.', risk: 2 },
  ];
  if (room && grp.length + (m.ally ? members(s, m.ally).length : 1) <= MAX_ALLY) o.push({ key: 'alleanza', icon: '🤝', label: 'Proponi un\'alleanza', desc: 'Il carisma conta.', risk: 2 });
  if (f.items.length) o.push({ key: 'ruba', icon: '✋', label: 'Ruba qualcosa', desc: 'Ha con sé degli oggetti.', risk: 2 });
  return o;
}

// Scena ancora da risolvere (incontro o pericolo): titolo e descrizione per l'interfaccia.
export function sceneInfo(s) {
  const sc = s.scenes[0];
  if (!sc || !playing(s)) return null;
  if (sc.type === 'hazard') { const h = s.arena.hazards[sc.index]; return { title: h.name, text: sc.aimed ? `${h.intro} Sembra seguire proprio te.` : h.intro, fx: h.fx }; }
  const f = s.tributes[sc.foe], grp = groupOf(s, f, meOf(s).zone);
  return { title: 'Incontro', ids: grp.map((g) => g.id), text: grp.length > 1 ? `${grp.map((g) => g.name).join(', ')} sono a pochi passi da te.` : `${f.name} (Distretto ${f.district}) è a pochi passi da te${weapon(f) ? `, con ${weapon(f)} in mano` : ''}.` };
}

export function resolveScene(s, key) {
  const m = meOf(s), sc = s.scenes[0];
  if (!sc || !sceneOptions(s, sc).some((o) => o.key === key)) return null;
  s.scenes.shift();
  s.hl = [];
  s.hazardNow = null;
  const lines = [], info = sceneInfo({ ...s, scenes: [sc] }) || {};
  if (sc.type === 'hazard') {
    const h = s.arena.hazards[sc.index], safe = neighbors(s.arena, m.zone).filter((z) => !sc.zones.includes(z));
    s.hazardNow = { zones: sc.zones, fx: h.fx, name: h.name, list: [{ zones: sc.zones, fx: h.fx }] };
    const base = 0.4 * s.deadly * (sc.aimed ? 1.6 : 1) * (m.energy < 30 ? 1.3 : 1);
    if (key === 'kit') { take(m, 'kit'); lines.push(say(s, 'Apri il kit: quello che c\'è dentro ti tiene in vita mentre il pericolo passa.')); }
    else if (Math.random() < base * (key === 'corri' ? 0.8 * (1.3 - 0.06 * m.stats.agi) : 1.3 - 0.06 * m.stats.sur)) lines.push(playerFalls(s, [], pick(h.die).replace(/\{0\}/g, m.name).replace(/\{a0\}/g, may(m))));
    else {
      if (key === 'corri') { tire(m, -20); m.zone = pick(safe) ?? m.zone; lines.push(say(s, `Corri senza voltarti e ti lasci il pericolo alle spalle, fino a ${s.arena.zones[m.zone].name}.`)); }
      else { if (Math.random() < 0.5) m.hurt = true; lines.push(say(s, m.hurt ? 'Ti appiattisci a terra finché tutto finisce. Ne esci, ma con qualche ferita.' : 'Ti appiattisci a terra finché tutto finisce. Sei ancora intero' + (m.gender === 'f' ? 'a' : '') + '.')); }
      bump(m, 4);
    }
  } else {
    const f = s.tributes[sc.foe], grp = groupOf(s, f, m.zone).filter((g) => g.alive);
    if (!f.alive || !grp.length) { lines.push(say(s, 'Ti volti, ma non c\'è più nessuno.')); checkEnd(s); return { phase: 'scene', title: 'Incontro', subtitle: '', lines, hl: s.hl, hazard: null }; }
    const attack = (mult) => {
      if (Math.random() < 0.45 * s.deadly * mult * (m.hurt ? 1.4 : 1)) return playerFalls(s, grp, grp.length > 1 ? `{1} e i suoi alleati ti raggiungono: non hai scampo.` : `{1} ti raggiunge e ti colpisce${weapon(f) ? ` con ${weapon(f)}` : ''}: non hai scampo.`);
      m.hurt = true; tire(m, -15);
      m.zone = pick(neighbors(s.arena, m.zone));
      return say(s, `{1} ti ferisce, ma riesci a trascinarti fino a ${s.arena.zones[m.zone].name}.`, [m.id, f.id]);
    };
    if (key === 'combatti') {
      const mine = might(m) * (m.ally ? 1 + 0.4 * members(s, m.ally).filter((a) => a.zone === m.zone && a.id !== m.id).length : 1);
      const theirs = grp.reduce((x, g) => x + might(g), 0);
      tire(m, -15);
      if (Math.random() < mine / (mine + theirs)) {
        kill(s, f, [m]); bump(m, 6);
        s.hl.push({ type: 'kill', k: [m.id], d: [f.id] });
        lines.push(say(s, `Ti lanci su {1}${weapon(m) ? ` con ${weapon(m)}` : ''}. Quando tutto finisce, sei tu ad essere in piedi.`, [m.id, f.id], [f.id]));
        if (grp.length > 1) lines.push(say(s, 'Gli altri, vista la scena, si dileguano tra gli alberi.'));
      } else lines.push(attack(1));
    }
    if (key === 'fuggi') {
      tire(m, -15);
      if (Math.random() < clamp(0.45 + 0.05 * m.stats.agi + m.energy / 400 - (m.hurt ? 0.15 : 0), 0.15, 0.95)) {
        m.zone = pick(neighbors(s.arena, m.zone));
        lines.push(say(s, `Scappi prima che {1} possa raggiungerti, fino a ${s.arena.zones[m.zone].name}.`, [m.id, f.id]));
      } else lines.push(attack(0.8));
    }
    if (key === 'nasconditi') {
      if (Math.random() < 0.3 + 0.04 * m.stats.sur) lines.push(say(s, 'Trattieni il respiro. {1} passa a un metro da te... e se ne va.', [m.id, f.id]));
      else { lines.push(say(s, '{1} ti scopre!', [m.id, f.id])); lines.push(attack(1.1)); }
    }
    if (key === 'alleanza') {
      if (Math.random() < 0.15 + 0.06 * m.stats.cha + (f.district === m.district ? 0.2 : 0)) {
        formAlliance(s, [m, ...grp]); bump(m, 2);
        lines.push(say(s, `Abbassi l'arma e parli. Dopo un lungo silenzio, {1} annuisce: da ora siete alleati.`, [m.id, f.id]));
      } else { lines.push(say(s, '{1} non si fida di te.', [m.id, f.id])); lines.push(attack(0.6)); }
    }
    if (key === 'ruba') {
      if (Math.random() < 0.25 + 0.05 * m.stats.agi) {
        const it = f.items.splice(rand(f.items.length), 1)[0];
        m.items.push(it); bump(m, 3);
        lines.push(say(s, `Approfitti di un attimo di distrazione e sfili ${it.name} a {1}, poi sparisci.`, [m.id, f.id]));
        m.zone = pick(neighbors(s.arena, m.zone));
      } else lines.push(attack(0.9));
    }
  }
  checkEnd(s);
  return { phase: 'scene', title: info.title || 'Incontro', subtitle: info.text || '', lines, hl: s.hl, hazard: s.hazardNow };
}

// Oggetti usati dal giocatore in qualsiasi momento.
export function useItem(s, cat) {
  const m = meOf(s);
  if (!playing(s) || !has(m, cat)) return 'Non hai questo oggetto.';
  if (cat === 'medicina') { if (!m.hurt) return 'Non sei ferit' + may(m) + '.'; take(m, cat); m.hurt = false; return 'Ti medichi la ferita.'; }
  if (cat === 'cibo' || cat === 'acqua') { take(m, cat); m.hunger = 0; tire(m, 10); return cat === 'cibo' ? 'Mangi con calma.' : 'Bevi a lunghi sorsi.'; }
  return 'Questo oggetto si usa da solo, al momento giusto.';
}
