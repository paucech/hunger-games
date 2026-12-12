// Motore di simulazione: puro, senza DOM (testabile con node).
import { BLOODBATH, DAY, NIGHT, FEAST, STATUS } from './events.js';
import { WEAPONS, SPONSORS } from './data.js';

const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ITEM_NAMES = { cibo: 'provviste', acqua: 'acqua', medicina: 'medicine', kit: 'un kit di sopravvivenza' };

export const aliveList = (s) => s.tributes.filter((t) => t.alive);
const has = (t, cat) => t.items.some((i) => i.cat === cat);
const take = (t, cat) => { const i = t.items.findIndex((x) => x.cat === cat); if (i >= 0) t.items.splice(i, 1); return i >= 0; };
const weapon = (t) => t.items.find((i) => i.cat === 'arma')?.name;

export function createGame({ tributes, arena, mode, mentorId = null }) {
  return {
    mode, arena, mentorId,
    tributes: tributes.map((t, i) => ({
      id: i, name: t.name, district: t.district, gender: t.gender, img: t.img || null,
      alive: true, kills: 0, killedBy: null, deathDay: null, items: [], hurt: false, hunger: 0,
    })),
    day: 0, next: 'reaping', ending: false, finished: false, winner: null,
    fallenSince: [], deathOrder: [], pending: [], queue: [], feastDone: false,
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
  if (phase === 'reaping') {
    title = 'La Mietitura';
    subtitle = 'I tributi sono stati scelti. Che la fortuna sia sempre a vostro favore.';
    lines = s.tributes.map((t) => ({ text: `{0} — Distretto ${t.district}`, ids: [t.id] }));
    s.next = 'bloodbath';
  } else if (phase === 'bloodbath') {
    title = 'Il bagno di sangue';
    subtitle = 'Suona il gong. I tributi si lanciano verso la Cornucopia.';
    lines = [...deliver(s), ...round(s, BLOODBATH, aliveList(s), {})];
    s.next = 'day';
  } else if (phase === 'day' || phase === 'night') {
    if (phase === 'day') {
      s.day++;
      const m = s.tributes[s.mentorId];
      if (s.mode === 'mentore' && m?.alive) s.budget += 20 + 15 * m.kills;
    }
    title = `${phase === 'day' ? 'Giorno' : 'Notte'} ${s.day}`;
    lines = deliver(s);
    let q = s.queue.shift();
    if (!q && phase === 'day') {
      if (s.mode !== 'stratega' && !s.feastDone && s.day >= 3 && Math.random() < 0.3) q = { type: 'feast' };
      else if (s.day >= 12 || (s.day >= 2 && Math.random() < 0.2)) q = { type: 'hazard', index: rand(s.arena.hazards.length) };
    }
    if (q?.type === 'feast' && !s.feastDone) {
      s.feastDone = true;
      title += ' — Il banchetto';
      subtitle = 'Gli Strateghi annunciano un banchetto alla Cornucopia: ognuno troverà ciò di cui ha più bisogno.';
      const [go, stay] = [[], []];
      aliveList(s).forEach((t) => (Math.random() < 0.6 ? go : stay).push(t));
      lines.push(...stay.map((t) => ({ text: STATUS.skipFeast, ids: [t.id] })), ...round(s, FEAST, go, {}));
    } else if (q?.type === 'hazard') {
      const h = s.arena.hazards[q.index];
      title += ` — ${h.name}`;
      subtitle = h.intro;
      lines.push(...hazard(s, h, s.day >= 12 ? 0.5 : 0.35));
    } else {
      lines.push(...round(s, phase === 'day' ? DAY : NIGHT, aliveList(s), { status: true, isDay: phase === 'day' }));
    }
    s.next = phase === 'day' ? 'fallen' : 'day';
  } else if (phase === 'fallen') {
    title = 'Colpi di cannone';
    const n = s.fallenSince.length;
    subtitle = n ? `${n} ${n === 1 ? 'colpo' : 'colpi'} di cannone ${n === 1 ? 'risuona' : 'risuonano'} nell'arena.` : 'Nessun colpo di cannone oggi.';
    lines = s.fallenSince.map((id) => ({ text: `{0} — Distretto ${s.tributes[id].district}`, ids: [id] }));
    s.fallenSince = [];
    s.next = s.ending ? 'end' : 'night';
  } else if (phase === 'end') {
    const w = aliveList(s)[0];
    s.finished = true;
    s.winner = w ? w.id : null;
    title = w ? 'Abbiamo un vincitore!' : 'Nessun sopravvissuto';
    subtitle = w ? `${w.name} del Distretto ${w.district} vince gli Hunger Games!` : '';
    lines = w ? [{ text: '{0} è il vincitore degli Hunger Games.', ids: [w.id] }] : [];
    s.next = null;
  }
  if (!s.ending && aliveList(s).length <= 1 && phase !== 'reaping') {
    s.ending = true;
    if (s.next !== 'fallen' && s.next !== 'end') s.next = s.fallenSince.length ? 'fallen' : 'end';
  }
  return { phase, title, subtitle, lines };
}

function deliver(s) {
  const out = [];
  for (const { id, key } of s.pending.splice(0)) {
    const t = s.tributes[id];
    if (!t.alive) continue;
    const sp = SPONSORS.find((x) => x.key === key);
    give(t, key);
    out.push({ text: STATUS.sponsor.replace('{g0}', `${sp.icon} ${sp.name.toLowerCase()}`), ids: [id], sponsor: true });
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
  killers.forEach((k) => k.kills++);
  s.fallenSince.push(t.id);
  s.deathOrder.push(t.id);
}

// Sostituisce {aN} {wN} {gN}; lascia {N} (i nomi) alla UI.
function fmt(text, ps, g = {}) {
  return text.replace(/\{([awg])(\d)\}/g, (_, c, i) => {
    const t = ps[i];
    if (c === 'a') return t.gender === 'f' ? 'a' : 'o';
    if (c === 'w') return weapon(t) || 'le mani nude';
    return g[i] || '';
  });
}

function status(s, t, aliveCount, isDay) {
  const line = (key) => ({ text: fmt(STATUS[key], [t]), ids: [t.id] });
  if (t.hurt) {
    if (take(t, 'medicina')) { t.hurt = false; return line('cure'); }
    if (aliveCount > 1 && Math.random() < 0.25) { kill(s, t, []); return line('woundsDie'); }
  }
  if (isDay) t.hunger++;
  if (t.hunger >= 2 && (take(t, 'cibo') || take(t, 'acqua'))) { t.hunger = 0; return line('eat'); }
  if (t.hunger >= 4 && aliveCount > 1 && Math.random() < 0.2 * (t.hunger - 3)) { kill(s, t, []); return line('starve'); }
  if (t.hunger >= 3 && Math.random() < 0.3) return line('hungry');
  return null;
}

function round(s, pool, list, { status: withStatus, isDay }) {
  const lines = [];
  const avail = shuffle(list);
  const lethal = 1 + 0.2 * s.day;
  while (avail.length) {
    const a = avail.shift();
    const aliveCount = aliveList(s).length;
    if (withStatus) {
      const st = status(s, a, aliveCount, isDay);
      if (st) { lines.push(st); continue; }
    }
    const cands = pool.filter((e) => e.n - 1 <= avail.length && (!e.w || weapon(a)) && e.d.length < aliveCount);
    const weights = cands.map((e) => e.wt * (e.d.length ? lethal : 1));
    let r = Math.random() * weights.reduce((x, y) => x + y, 0);
    const e = cands[weights.findIndex((w) => (r -= w) < 0)] || cands[0];
    const ps = [a, ...avail.splice(0, e.n - 1)];
    const g = {};
    (e.give || []).forEach(([i, cat, name]) => { g[i] = give(ps[i], cat, name); });
    (e.hurt || []).forEach((i) => { ps[i].hurt = true; });
    e.d.forEach((i) => kill(s, ps[i], e.k.map((k) => ps[k])));
    lines.push({ text: fmt(e.t, ps, g), ids: ps.map((p) => p.id) });
  }
  return lines;
}

function hazard(s, h, dieChance) {
  return shuffle(aliveList(s)).map((t) => {
    if (aliveList(s).length > 1 && Math.random() < dieChance) {
      if (take(t, 'kit')) return { text: fmt(STATUS.kitSave, [t]), ids: [t.id] };
      kill(s, t, []);
      return { text: fmt(pick(h.die), [t]), ids: [t.id] };
    }
    const [text, flag] = pick(h.live).split('|');
    if (flag === 'hurt') t.hurt = true;
    return { text: fmt(text, [t]), ids: [t.id] };
  });
}
