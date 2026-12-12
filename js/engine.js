// Motore di simulazione: puro, senza DOM (testabile con node).
// Novità v2: zone e spostamenti, alleanze reali, pericoli localizzati, cronologia e momenti salienti.
import { BLOODBATH, DAY, NIGHT, FEAST, STATUS } from './events.js?v=3';
import { WEAPONS, SPONSORS } from './data.js?v=3';
import { neighbors } from './arenas.js?v=3';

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

export function createGame({ tributes, arena, mode, mentorId = null }) {
  return {
    mode, arena, mentorId,
    tributes: tributes.map((t, i) => ({
      id: i, name: t.name, district: t.district, gender: t.gender, img: t.img || null,
      alive: true, kills: 0, victims: [], killedBy: null, deathDay: null, items: [], hurt: false, hunger: 0,
      zone: 0, ally: null, log: [],
    })),
    factions: [], day: 0, next: 'reaping', ending: false, finished: false, winner: null, label: '',
    fallenSince: [], deathOrder: [], pending: [], queue: [], feastDone: false, hazardNow: null, hl: [],
    budget: mode === 'mentore' ? 50 : Infinity,
  };
}

// Sponsor: restituisce un messaggio d'errore o null se accettato (consegna al turno successivo).
export function sponsor(s, id, key) {
  const t = s.tributes[id], sp = SPONSORS.find((x) => x.key === key);
  if (!t || !sp || s.finished) return 'Sponsor non valido.';
  if (!t.alive) return `${t.name} non è più in gioco.`;
  if (s.mode === 'mentore') {
    if (id !== s.mentorId) return 'Come mentore puoi sponsorizzare solo il tuo tributo.';
    if (s.budget < sp.cost) return 'Budget insufficiente.';
    s.budget -= sp.cost;
  }
  s.pending.push({ id, key });
  return null;
}

// Azioni dello Stratega: avvengono al prossimo giorno/notte.
export const queueHazard = (s, index) => s.queue.push({ type: 'hazard', index });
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
    const careers = s.tributes.filter((t) => CAREERS.includes(t.district));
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
      const m = s.tributes[s.mentorId];
      if (s.mode === 'mentore' && m?.alive) s.budget += 20 + 15 * m.kills;
    }
    title = s.label = `${phase === 'day' ? 'Giorno' : 'Notte'} ${s.day}`;
    move(s);
    lines = deliver(s);
    let q = s.queue.shift();
    if (!q && phase === 'day') {
      if (s.mode !== 'stratega' && !s.feastDone && s.day >= 3 && Math.random() < 0.3) q = { type: 'feast' };
      else if (s.day >= 12 || (s.day >= 2 && Math.random() < 0.25)) q = { type: 'hazard', index: rand(s.arena.hazards.length) };
    }
    const pool = phase === 'day' ? DAY : NIGHT;
    const opts = { status: true, isDay: phase === 'day' };
    if (q?.type === 'feast' && !s.feastDone) {
      s.feastDone = true;
      title = s.label = `${title} — Il banchetto`;
      subtitle = 'Gli Strateghi annunciano un banchetto alla Cornucopia: ognuno troverà ciò di cui ha più bisogno.';
      s.hl.push({ type: 'feast' });
      const [go, stay] = [[], []];
      aliveList(s).forEach((t) => (Math.random() < 0.6 ? go : stay).push(t));
      go.forEach((t) => { t.zone = 0; });
      lines.push(...round(s, FEAST, go, {}), ...round(s, pool, stay.filter((t) => t.alive), opts));
    } else if (q?.type === 'hazard') {
      const h = s.arena.hazards[q.index];
      title = s.label = `${title} — ${h.name}`;
      subtitle = h.intro;
      const { lines: hl, hit } = hazard(s, h, s.day >= 12);
      lines.push(...hl, ...round(s, pool, aliveList(s).filter((t) => !hit.includes(t)), opts));
    } else {
      lines.push(...round(s, pool, aliveList(s), opts));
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

function move(s) {
  const alive = aliveList(s);
  const endgame = alive.length <= 4;
  const seen = new Set();
  for (const t of shuffle(alive)) {
    if (seen.has(t.id)) continue;
    const group = t.ally ? members(s, t.ally) : [t];
    group.forEach((g) => seen.add(g.id));
    let zone = t.zone;
    if (Math.random() < (endgame ? 0.6 : 0.45)) {
      const nb = neighbors(s.arena, zone);
      zone = endgame && nb.includes(0) && Math.random() < 0.6 ? 0 : pick(nb);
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
    if (aliveCount > 1 && Math.random() < 0.2) { kill(s, t, []); s.hl.push({ type: 'death', d: [t.id], cause: 'ferite' }); return line('woundsDie', true); }
  }
  if (isDay) t.hunger++;
  if (t.hunger >= 2 && (take(t, 'cibo') || take(t, 'acqua'))) { t.hunger = 0; return line('eat'); }
  if (t.hunger >= 4 && aliveCount > 1 && Math.random() < 0.2 * (t.hunger - 3)) { kill(s, t, []); s.hl.push({ type: 'death', d: [t.id], cause: 'stenti' }); return line('starve', true); }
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

function round(s, pool, list, { status: withStatus, isDay }) {
  const lines = [];
  const used = new Set();
  const lethal = 1 + 0.2 * s.day;
  for (const a of shuffle(list)) {
    if (used.has(a.id) || !a.alive) continue;
    used.add(a.id);
    const aliveCount = aliveList(s).length;
    if (withStatus) {
      const st = status(s, a, aliveCount, isDay);
      if (st) { lines.push(st); continue; }
    }
    const others = shuffle(list.filter((t) => t.alive && !used.has(t.id) && t.zone === a.zone));
    const cands = [];
    for (const e of pool) {
      if (!eligible(s, e, a, aliveCount)) continue;
      const ps = e.n > 1 ? partners(e, a, others) : [];
      if (ps) cands.push([e, ps]);
    }
    const weights = cands.map(([e]) => e.wt * (e.d.length ? lethal : 1));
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

function hazard(s, h, endgame) {
  const all = s.arena.zones.map((z) => z.id).filter((id) => id !== 0);
  let zs = endgame ? all : (h.zones || shuffle(all).slice(0, 1 + rand(2)));
  const alive = aliveList(s);
  if (!alive.some((t) => zs.includes(t.zone))) {
    const victim = pick(alive.filter((t) => t.zone !== 0)) || pick(alive);
    zs = [...zs, victim.zone];
  }
  s.hazardNow = { zones: zs, fx: h.fx, name: h.name };
  const hit = shuffle(alive.filter((t) => zs.includes(t.zone)));
  const dead = [];
  const lines = hit.map((t) => {
    let line;
    if (aliveList(s).length > 1 && Math.random() < (endgame ? 0.5 : 0.4)) {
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
  s.hl.push({ type: 'hazard', name: h.name, d: dead });
  return { lines, hit };
}
