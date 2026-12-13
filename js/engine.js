// Motore di simulazione: puro, senza DOM (testabile con node).
// Novità v2: zone e spostamenti, alleanze reali, pericoli localizzati, cronologia e momenti salienti.
import { BLOODBATH, DAY, NIGHT, FEAST, STATUS } from './events.js?v=7';
import { WEAPONS, SPONSORS } from './data.js?v=7';
import { neighbors } from './arenas.js?v=7';

const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ITEM_NAMES = { cibo: 'provviste', acqua: 'acqua', medicina: 'medicine', kit: 'un kit di sopravvivenza' };
const FACTION_NAMES = ['Le Ombre', 'I Lupi', 'Il Patto della Ghiandaia', 'Gli Esclusi', 'I Ribelli', 'La Lega del Fuoco',
  'Gli Spettri', 'Il Patto di Sangue', 'Le Volpi', 'I Sopravvissuti', 'La Fratellanza', 'Gli Invisibili', 'I Corvi', 'Le Spine'];
const CAREERS = [1, 2, 4];
export const MAX_ALLY = 6;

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

export function createGame({ tributes, arena, mode, mentorIds = [], difficulty = 'media' }) {
  return {
    mode, arena, mentorIds, deadly: DIFFICULTY[difficulty] ?? 1, upcoming: null, rumor: null,
    tributes: tributes.map((t, i) => {
      // Le caratteristiche contano solo in Mentore: altrove tutti valgono 5, che rende neutri i moltiplicatori.
      const stats = t.stats || (mode === 'mentore' ? rollStats(t.district) : { ...NEUTRAL });
      const score = t.score ?? trainingScore(stats);
      return {
        id: i, name: t.name, district: t.district, gender: t.gender, img: t.img || null,
        alive: true, kills: 0, victims: [], killedBy: null, deathDay: null, items: [], hurt: false, hunger: 0,
        zone: 0, ally: null, log: [],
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
    s.rumor = `Gli Strateghi stanno preparando «${h.name}» ${when}: colpirà ${where}.`;
  } else if (u?.type === 'feast') s.rumor = `${when[0].toUpperCase() + when.slice(1)} gli Strateghi annunceranno un banchetto alla Cornucopia.`;
  else s.rumor = 'Nella sala di controllo è tutto tranquillo: domani nessun pericolo in programma.';
  return { text: s.rumor };
}

// Decide già al termine di un giorno l'evento del giorno dopo, così le voci di corridoio dicono il vero.
function planNext(s) {
  s.upcoming = null;
  const day = s.day + 1;
  if (s.mode !== 'stratega' && !s.feastDone && day >= 3 && Math.random() < 0.3) s.upcoming = { type: 'feast' };
  else if (day >= 12 || (day >= 2 && Math.random() < 0.25)) {
    const index = rand(s.arena.hazards.length), h = s.arena.hazards[index];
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
export const queueFeast = (s) => { if (!s.feastDone && !s.queue.some((q) => q.type === 'feast')) s.queue.push({ type: 'feast' }); };

export function step(s) {
  const phase = s.next;
  let title, subtitle = '', lines = [];
  s.hl = [];
  if (phase !== 'fallen') s.hazardNow = null;
  if (phase === 'reaping') {
    title = 'La Mietitura';
    subtitle = 'I tributi sono stati scelti. Che la fortuna sia sempre a vostro favore.';
    lines = s.tributes.map((t) => ({ text: `{0} — Distretto ${t.district}`, ids: [t.id] }));
    s.next = 'bloodbath';
  } else if (phase === 'bloodbath') {
    title = s.label = 'Il bagno di sangue';
    subtitle = 'Suona il gong. I tributi si lanciano verso la Cornucopia.';
    const lovers = s.tributes.filter((t) => t.angle === 'innamorati');
    if (lovers.length >= 2) {
      formAlliance(s, lovers);
      lines.push(log(s, { text: lovers.map((_, i) => `{${i}}`).join(' e ') + ': gli innamorati sventurati restano insieme fin dal primo istante.', ids: lovers.map((t) => t.id) }));
    }
    const careers = s.tributes.filter((t) => CAREERS.includes(t.district) && !t.ally);
    if (careers.length >= 2) {
      formAlliance(s, careers.slice(0, MAX_ALLY));
      lines.push(log(s, { text: `I Favoriti dei distretti ${[...new Set(careers.map((c) => c.district))].join(', ')} si schierano insieme alla Cornucopia.`, ids: careers.slice(0, MAX_ALLY).map((c) => c.id) }));
    }
    lines.push(...deliver(s), ...round(s, BLOODBATH, aliveList(s), {}));
    // Chi non è Favorito scappa nei dintorni; i Favoriti si accampano alla Cornucopia.
    aliveList(s).forEach((t) => { if (!CAREERS.includes(t.district) && Math.random() < 0.85) t.zone = pick(neighbors(s.arena, 0)); });
    s.next = 'day';
  } else if (phase === 'day' || phase === 'night') {
    if (phase === 'day') {
      s.day++;
      // Il mentore incassa in base alla popolarità dei suoi tributi vivi.
      if (s.mode === 'mentore') s.mentorIds.forEach((id) => { const t = s.tributes[id]; if (t.alive) s.budget += Math.round(5 + t.pop * 0.4); });
    }
    title = s.label = `${phase === 'day' ? 'Giorno' : 'Notte'} ${s.day}`;
    move(s);
    lines = deliver(s);
    const qs = s.queue.splice(0);
    if (!qs.length && s.upcoming) qs.push(s.upcoming);
    const pool = phase === 'day' ? DAY : NIGHT;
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
      title = s.label = `${title} — Il banchetto`;
      subtitle = 'Gli Strateghi annunciano un banchetto alla Cornucopia: ognuno troverà ciò di cui ha più bisogno.';
      s.hl.push({ type: 'feast' });
      const [go, stay] = [[], []];
      rest().forEach((t) => (Math.random() < 0.6 ? go : stay).push(t));
      go.forEach((t) => { t.zone = 0; });
      lines.push(...round(s, FEAST, go, {}), ...round(s, pool, stay.filter((t) => t.alive), opts));
    } else {
      lines.push(...round(s, pool, rest(), opts));
    }
    s.next = phase === 'day' ? 'fallen' : 'day';
  } else if (phase === 'fallen') {
    title = 'Colpi di cannone';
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
  if (!s.ending && aliveList(s).length <= 1 && phase !== 'reaping') {
    s.ending = true;
    if (s.next !== 'fallen' && s.next !== 'end') s.next = s.fallenSince.length ? 'fallen' : 'end';
  }
  return { phase, title, subtitle, lines, hl: s.hl, hazard: s.hazardNow };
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
    // Gli alleati seguono il tributo del mentore che ha ricevuto un ordine.
    const leader = group.find((g) => g.order !== 'libero') || t;
    let zone = orderZone(s, leader);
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
    out.push(log(s, { text: STATUS.sponsor.replace('{g0}', `${sp.icon} ${sp.name.toLowerCase()}`), ids: [id], sponsor: true }));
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

// Sostituisce {aN} {iN} {wN} {gN} {fN} {z}; lascia {N} (i nomi) alla UI.
function fmt(s, text, ps, g = {}) {
  return text.replace(/\{z\}/g, () => zoneOf(s, ps[0]).name).replace(/\{([aiwgf])(\d)\}/g, (_, c, i) => {
    const t = ps[i];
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
  // Chi si nasconde viene trovato solo il 40% delle volte.
  const used = new Set(list.filter((t) => t.order === 'nascondi' && Math.random() < 0.6).map((t) => `h${t.id}`));
  const lethal = 1 + 0.2 * s.day;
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
    const [e, ps] = cands[weights.findIndex((w) => (r -= w) < 0)] || cands[0];
    ps.forEach((p) => used.add(p.id));
    lines.push(apply(s, e, [a, ...ps]));
  }
  return lines;
}

function apply(s, e, ps) {
  const g = {};
  (e.give || []).forEach(([i, cat, name]) => { g[i] = give(ps[i], cat, name); });
  (e.hurt || []).forEach((i) => { ps[i].hurt = true; });
  (e.heal || []).forEach((i) => { ps[i].hurt = false; });
  if (e.use) take(ps[0], e.use);
  if (e.eat) ps.forEach((p) => { p.hunger = 0; });
  const text = fmt(s, e.t, ps, g); // prima di morti e cambi d'alleanza, così {f0} e {z} sono quelli del momento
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
  s.hl.push({ type: 'hazard', name: h.name, d: dead, survived: hit.filter((t) => t.alive).map((t) => t.id) });
  return { lines, hit };
}
