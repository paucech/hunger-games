// Edizioni: nome, logo, nomi delle fasi, manopola dei pericoli ed eventi. Puro, senza DOM (testabile con node).
import { BLOODBATH, DAY, NIGHT, FEAST } from './events.js?v=16';
import { ARENAS } from './arenas.js?v=16';
import { CLASSIC } from './classic.js?v=16';

export const PHASE_KEYS = ['reaping', 'bloodbath', 'day', 'night', 'fallen', 'feast', 'end'];
export const DEFAULT_PHASES = { reaping: 'La Mietitura', bloodbath: 'Il bagno di sangue', day: 'Giorno {n}', night: 'Notte {n}', fallen: 'Colpi di cannone', feast: 'Il banchetto', end: 'Il finale' };
export const EVENT_PHASES = ['bloodbath', 'day', 'night', 'feast'];
export const PHASE_NAMES = { bloodbath: 'Bagno di sangue', day: 'Giorno', night: 'Notte', feast: 'Banchetto' };
export const HAZARD_LEVELS = { off: 0, rare: 0.12, normal: 0.25, often: 0.45 };
export const CATS = ['arma', 'cibo', 'acqua', 'medicina', 'kit'];
export const CONDS = ['hurt', 'hungry', 'solo', 'allied'];
export const RELS = ['any', 'ally', 'foe', 'solo'];
export const KINDS = ['cornucopia', 'forest', 'jungle', 'water', 'rocks', 'meadow', 'desert', 'salt', 'ruins', 'ice', 'swamp'];
const LIMITS = { text: 200, events: 1000, name: 40 };

export const phaseLabel = (phases, key, n = '') => String((phases && phases[key]) || DEFAULT_PHASES[key]).replace(/\{n\}/g, n);
const HAZARD_KEYS = new Set(ARENAS.flatMap((a) => a.hazards.map((_, i) => `${a.id}:${i}`)));
const newId = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/* ---------- Testo leggibile ↔ formato interno ---------- */
const WORDS = { a: 'o/a', i: 'gli/le', w: 'arma', g: 'dono', h: 'oggetto', f: 'gruppo' };
const LETTERS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [v, k]));
// Forma libera {maschile/femminile Pn} → interno {maschile/femminile|n-1}; o/a e gli/le restano scorciatoie.
const FREE = /\{([^{}/|]+)\/([^{}/|]+) P([1-4])\}/g;
export function toReadable(t) {
  return t.replace(/\{([aiwghf])(\d)\}/g, (_, c, i) => `{${WORDS[c]} P${+i + 1}}`).replace(/\{([^{}/|]+\/[^{}/|]+)\|(\d)\}/g, (_, w, i) => `{${w} P${+i + 1}}`)
    .replace(/\{(\d)\}/g, (_, i) => `P${+i + 1}`).replace(/\{z\}/g, '{zona}');
}
export function toInternal(text) {
  return text.replace(/\{(o\/a|gli\/le|arma|dono|oggetto|gruppo) P([1-4])\}/g, (_, w, i) => `{${LETTERS[w]}${i - 1}}`)
    .replace(FREE, (_, m, f, i) => `{${m}/${f}|${i - 1}}`)
    .replace(/\{zona\}/g, '{z}').replace(/(?<![A-Za-z])P([1-4])(?!\d)/g, (_, i) => `{${i - 1}}`);
}

/* ---------- Controlli ---------- */
// Errori bloccano il salvataggio; avvisi no.
export function validateEvent(e) {
  const errors = [], warnings = [], n = e.n;
  const t = String(e.t ?? '').trim();
  if (!t) errors.push('Scrivi il testo dell\'evento.');
  if (t.length > LIMITS.text) errors.push(`Il testo è troppo lungo (massimo ${LIMITS.text} caratteri).`);
  if (!Number.isInteger(n) || n < 1 || n > 4) errors.push('Un evento coinvolge da 1 a 4 tributi.');
  if (!e.phases?.length) errors.push('Scegli almeno una fase.');
  for (const m of t.matchAll(/\{[^}]*\}/g)) {
    const x = /^\{([aiwghf]?|[^{}/|]+\/[^{}/|]+\|)(\d)\}$/.exec(m[0]);
    if (m[0] === '{z}') continue;
    if (!x) { errors.push(`Segnaposto non riconosciuto: ${toReadable(m[0])}`); continue; }
    if (+x[2] >= n) errors.push(`P${+x[2] + 1} non esiste: l'evento coinvolge ${n} ${n === 1 ? 'tributo' : 'tributi'}.`);
  }
  if (/\bp[1-4]\b/.test(t)) errors.push('Scrivi i tributi con la P maiuscola: P1, P2…');
  for (const m of new Set(t.match(/(?<![A-Za-z])P(?:0|[5-9]|\d{2,})(?!\d)/g))) errors.push(`${m} non esiste: ${n === 1 ? "c'è solo P1" : `usa da P1 a P${n}`}.`);
  for (const m of t.matchAll(/\{g(\d)\}/g)) if (!(e.give || []).some((g) => g[0] === +m[1])) errors.push(`«dono P${+m[1] + 1}» funziona solo se P${+m[1] + 1} riceve qualcosa (Oggetti).`);
  for (const m of t.matchAll(/\{h(\d)\}/g)) {
    if (+m[1] > 0) errors.push(`«oggetto P${+m[1] + 1}» non esiste: solo P1 può dover avere un oggetto.`);
    else if (!e.need && !e.w) errors.push('«oggetto P1» funziona solo se P1 deve avere qualcosa (Quando può capitare).');
  }
  if ((e.k || []).some((i) => (e.d || []).includes(i))) errors.push('Chi uccide non può anche morire.');
  if (e.betray && (!e.k?.length || !e.d?.length)) errors.push('Un tradimento ha bisogno di chi uccide e di chi muore.');
  if ((e.k || []).length && !(e.d || []).length) errors.push('C\'è chi uccide ma nessuno muore.');
  if (n === 1 && (e.ally || e.betray)) errors.push('Alleanze e tradimenti hanno bisogno di almeno 2 tributi.');
  // Al bagno di sangue è il giorno 0, tutti alla Cornucopia, nessuno ferito o affamato.
  if (e.phases?.includes('bloodbath') && (e.cond === 'hurt' || e.cond === 'hungry' || e.minDay || (e.zk && !e.zk.includes('cornucopia')))) warnings.push('Al bagno di sangue questo evento non potrà mai capitare (condizione, giorno o zona).');
  for (let i = 0; i < n; i++) if (!t.includes(`{${i}}`)) warnings.push(`P${i + 1} non è nominato nel testo.`);
  return { errors, warnings };
}

const basic = (e) => e.n === 1 && !e.d.length && !e.cond && !e.need && !e.w && !e.zk && !e.arena && !e.minDay;
const usable = (e) => e.on && !validateEvent(e).errors.length;
// Il banchetto si può tenere solo se c'è un evento che va bene per chiunque vi partecipi.
export const feastReady = (list) => list.some(basic);

// Un'edizione si può giocare se ogni fase ha almeno un evento sempre possibile.
export function health(ed) {
  const blocking = [], warnings = [], ok = ed.events.filter(usable);
  for (const ph of EVENT_PHASES) {
    const list = ok.filter((e) => e.phases.includes(ph));
    const safe = list.filter((e) => !e.d.length).length;
    if (!feastReady(list)) {
      if (ph === 'feast') warnings.push('Banchetto: nessun evento semplice da 1 tributo, quindi niente banchetto in questa edizione.');
      else blocking.push(`${PHASE_NAMES[ph]}: serve almeno un evento acceso, non fatale, da 1 tributo e senza condizioni.`);
    } else if (safe < 5 && ph !== 'feast') warnings.push(`${PHASE_NAMES[ph]}: solo ${safe} eventi non fatali, i Giochi saranno ripetitivi.`);
  }
  return { ok: !blocking.length, blocking, warnings };
}

// Eventi accesi e validi, divisi per fase, nel formato del motore.
export function pools(ed) {
  const out = Object.fromEntries(EVENT_PHASES.map((p) => [p, []]));
  for (const e of ed.events) {
    if (!usable(e)) continue;
    const { id, on, phases, ...rest } = e;
    phases.forEach((p) => out[p]?.push(rest));
  }
  return out;
}

/* ---------- Edizioni di base ---------- */
const fromPools = (src) => Object.entries(src).flatMap(([ph, list]) => list.map((e, i) => ({ ...structuredClone(e), id: `${ph}-${i}`, on: true, phases: ph === 'both' ? ['day', 'night'] : [ph] })));
const base = (id, name, src) => ({ id, name, logo: null, locked: true, phases: { ...DEFAULT_PHASES }, hazards: { level: 'normal', off: [] }, events: fromPools(src) });
export function baseEditions() {
  return [base('classica', 'Classica', CLASSIC), base('completa', 'Completa', { bloodbath: BLOODBATH, day: DAY, night: NIGHT, feast: FEAST })];
}

export function copyEdition(ed, name) {
  return { ...structuredClone(ed), id: newId('ed'), name: String(name || ed.name).slice(0, LIMITS.name), locked: false };
}
export const exportEdition = (ed) => ({ type: 'hg-edition', version: 1, name: ed.name, logo: ed.logo, phases: ed.phases, hazards: ed.hazards, events: ed.events });

/* ---------- Import: ogni campo viene ripulito ---------- */
const str = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');
const int = (x, lo, hi, def) => (Number.isInteger(x) && x >= lo && x <= hi ? x : def);
function cleanEvent(e) {
  if (!e || typeof e !== 'object' || typeof e.t !== 'string') return null;
  const phases = [...new Set((Array.isArray(e.phases) ? e.phases : []).filter((p) => EVENT_PHASES.includes(p)))];
  if (!phases.length) return null;
  const n = int(e.n, 1, 4, Math.min(4, Math.max(1, parseInt(e.n, 10) || 1)));
  const idx = (a) => [...new Set((Array.isArray(a) ? a : []).filter((i) => Number.isInteger(i) && i >= 0 && i < n))];
  const out = { id: str(e.id, 60) || newId('ev'), on: e.on !== false, phases, t: e.t.slice(0, LIMITS.text), n, k: idx(e.k), d: idx(e.d), wt: typeof e.wt === 'number' && e.wt > 0 ? Math.min(5, e.wt) : 1 };
  for (const f of ['hurt', 'heal', 'leave']) if (idx(e[f]).length) out[f] = idx(e[f]);
  for (const f of ['w', 'eat', 'ally', 'betray', 'flee']) if (e[f] === true) out[f] = true;
  for (const f of ['need', 'use']) if (CATS.includes(e[f])) out[f] = e[f];
  const give = (Array.isArray(e.give) ? e.give : []).filter((g) => Array.isArray(g) && Number.isInteger(g[0]) && g[0] >= 0 && g[0] < n && CATS.includes(g[1]))
    .map((g) => (typeof g[2] === 'string' && g[2].trim() ? [g[0], g[1], g[2].slice(0, LIMITS.name)] : [g[0], g[1]]));
  if (give.length || Array.isArray(e.give)) out.give = give;
  if (CONDS.includes(e.cond)) out.cond = e.cond;
  const zk = (Array.isArray(e.zk) ? e.zk : []).filter((z) => KINDS.includes(z));
  if (zk.length) out.zk = zk;
  const arena = (Array.isArray(e.arena) ? e.arena : []).filter((a) => ARENAS.some((x) => x.id === a));
  if (arena.length) out.arena = arena;
  const minDay = Number.isInteger(e.minDay) && e.minDay > 0 ? Math.min(30, e.minDay) : 0;
  if (minDay) out.minDay = minDay;
  if (n === 1) { delete out.ally; delete out.betray; }
  if (Array.isArray(e.rel) && e.rel.length === n - 1 && e.rel.every((r) => RELS.includes(r))) out.rel = [...e.rel];
  return out;
}
export function sanitizeEdition(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const phases = { ...DEFAULT_PHASES };
  for (const k of PHASE_KEYS) if (typeof o.phases?.[k] === 'string' && o.phases[k].trim()) phases[k] = o.phases[k].slice(0, LIMITS.name);
  const off = [...new Set((Array.isArray(o.hazards?.off) ? o.hazards.off : []).filter((x) => HAZARD_KEYS.has(x)))];
  return {
    id: newId('ed'),
    name: str(o.name, LIMITS.name).trim() || 'Edizione importata',
    logo: typeof o.logo === 'string' && /^(data:image\/(png|jpeg|gif|webp);base64,|https?:\/\/)/.test(o.logo) ? o.logo.slice(0, 400000) : null,
    locked: false,
    phases,
    hazards: { level: Object.hasOwn(HAZARD_LEVELS, o.hazards?.level ?? '') ? o.hazards.level : 'normal', off },
    events: uniqueIds((Array.isArray(o.events) ? o.events : []).slice(0, LIMITS.events * 2).map(cleanEvent).filter(Boolean).slice(0, LIMITS.events)),
  };
}
// Due eventi con lo stesso codice si confonderebbero (accendi, modifica, elimina): il secondo ne riceve uno nuovo.
function uniqueIds(list) {
  const seen = new Set();
  for (const e of list) { if (seen.has(e.id)) e.id = newId('ev'); seen.add(e.id); }
  return list;
}
