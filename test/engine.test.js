// Self-check del motore: tante partite casuali in ogni arena e modalità.
import assert from 'node:assert';
import { createGame, step, sponsor, playerOptions, act, resolveScene, useItem, unqueue, MAX_QUEUE, buyRumor, setOrder, priceOf, stepToward, rollStats, trainingScore, queueHazard, queueFeast, aliveList, members, MAX_ALLY, ORDERS } from '../js/engine.js';
import { PRESETS, ARENAS } from '../js/data.js';
import { neighbors } from '../js/arenas.js';

for (const a of ARENAS) {
  assert.strictEqual(a.zones[0].kind, 'cornucopia', a.id);
  a.zones.forEach((z) => assert.ok(neighbors(a, z.id).length, `${a.id}: zona ${z.id} isolata`));
  a.hazards.forEach((h) => (h.zones || []).forEach((z) => assert.ok(a.zones[z], `${a.id}: ${h.name} zona ${z}`)));
}

let days = 0, games = 0, betrayals = 0, alliances = 0;
const seenTexts = new Set();
for (const arena of ARENAS) for (const mode of ['spettatore', 'stratega', 'mentore']) for (let r = 0; r < 100; r++) {
  // Il mentore segue il Distretto 12: innamorati una partita su due, ordini casuali.
  const angle = r % 2 ? 'innamorati' : 'ribelle';
  const tribs = PRESETS.e74.tributes.map((t, i) => (i >= 22 ? { ...t, angle } : t));
  const s = createGame({ tributes: tribs, arena, mode, mentorIds: mode === 'mentore' ? [22, 23] : [] });
  let guard = 0;
  while (!s.finished) {
    if (mode === 'stratega' && Math.random() < 0.15) {
      const x = Math.random(), i = r % arena.hazards.length;
      if (x < 0.3) queueFeast(s);
      else if (x < 0.5) queueHazard(s, i, { target: aliveList(s)[0].id });
      else queueHazard(s, i, { zone: arena.hazards[i].zones?.[0] ?? (r % arena.zones.length) });
    }
    if (mode !== 'stratega' && Math.random() < 0.2) sponsor(s, mode === 'mentore' ? 23 : 0, 'medicina');
    if (mode === 'mentore' && Math.random() < 0.3) { const o = ORDERS[r % ORDERS.length]; setOrder(s, 22, o, o === 'zona' ? r % arena.zones.length : null); }
    const before = new Map(s.tributes.map((t) => [t.id, t.ally]));
    const res = step(s);
    for (const l of res.lines) {
      assert.ok(!/\{[a-z]/.test(l.text), 'segnaposto non risolto: ' + l.text);
      assert.ok(l.ids.every((id) => id >= 0 && id < 24));
      seenTexts.add(l.text.replace(/\{\d\}/g, ''));
    }
    for (const h of res.hl) {
      if (h.type === 'betray') betrayals++;
      if (h.type === 'ally') alliances++;
      // Uccisioni tra alleati solo come tradimento.
      if (h.type === 'kill') h.k.forEach((k) => h.d.forEach((d) => assert.ok(!before.get(k) || before.get(k) !== before.get(d), 'alleati che si uccidono senza tradimento')));
    }
    for (const t of aliveList(s)) {
      assert.ok(arena.zones[t.zone], 'zona non valida');
      assert.ok(t.pop >= 0 && t.pop <= 100, 'popolarità fuori scala');
      if (t.ally) { const m = members(s, t.ally); assert.ok(m.length >= 2 && m.length <= MAX_ALLY, 'alleanza di ' + m.length); }
    }
    assert.ok(++guard < 500, 'partita infinita');
  }
  assert.strictEqual(aliveList(s).length, 1, 'deve esserci un solo vincitore');
  assert.strictEqual(s.deathOrder.length, 23);
  assert.ok(s.budget >= 0);
  days += s.day; games++;
}
const m = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[0], mode: 'mentore', mentorIds: [4, 5] });
assert.ok(sponsor(m, 3, 'acqua'), 'fuori dal distretto');
assert.strictEqual(sponsor(m, 4, 'acqua'), null);
assert.strictEqual(sponsor(m, 5, 'acqua'), null);
assert.ok(sponsor(m, 5, 'arma'), 'denaro 20 < 50');
assert.ok(setOrder(m, 3, 'caccia'), 'ordine fuori dal distretto');
assert.ok(setOrder(m, 4, 'zona', 99), 'zona inesistente');
assert.strictEqual(setOrder(m, 4, 'zona', 3), null);
m.day = 10;
assert.ok(priceOf(m, 'acqua') > 15, 'i prezzi salgono');

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// Modalità Tributo: partite giocate con scelte a caso.
{
  const wins = {}, saves = {};
  for (const d of ['facile', 'media', 'difficile']) {
    wins[d] = 0; saves[d] = 0;
    for (let r = 0; r < 300; r++) {
      const arena = ARENAS[r % ARENAS.length];
      const s = createGame({ tributes: PRESETS.e74.tributes, arena, mode: 'tributo', playerId: 23, difficulty: d });
      let guard = 0;
      while (!s.finished && guard++ < 500) {
        const opts = playerOptions(s);
        if (s.scenes.length) {
          const res = resolveScene(s, pick(opts).key);
          assert.ok(res, 'scena non risolta');
          res.lines.forEach((l) => assert.ok(!/\{[a-z]|undefined/.test(l.text), 'segnaposto: ' + l.text));
          continue;
        }
        if (opts.length) { const o = pick(opts); assert.strictEqual(act(s, o.key, o.zones ? pick(o.zones) : null), null); }
        const res = step(s);
        res.lines.forEach((l) => assert.ok(!/\{[a-z]|undefined/.test(l.text), 'segnaposto: ' + l.text));
        if (Math.random() < 0.2) useItem(s, pick(['cibo', 'medicina', 'acqua']));
      }
      assert.ok(s.finished, 'partita Tributo bloccata');
      assert.strictEqual(s.deathOrder.length, 23);
      if (s.winner === 23) wins[d]++;
      if (s.saved) saves[d]++;
    }
  }
  assert.strictEqual(saves.difficile, 0, 'niente seconda possibilità in difficile');
  assert.ok(wins.facile >= wins.difficile, JSON.stringify(wins));
  console.log(`OK: Tributo (vittorie su 300 con scelte a caso: ${Object.entries(wins).map(([k, v]) => `${k} ${v}`).join(', ')}; seconde possibilità usate: ${Object.entries(saves).map(([k, v]) => `${k} ${v}`).join(', ')})`);
}

// Stratega: limiti di coda, un solo bersaglio, zone permesse.
{
  const s = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[1], mode: 'stratega' });
  assert.ok(queueHazard(s, 0, { zone: 5 }), 'il fulmine colpisce solo le dodici');
  assert.strictEqual(queueHazard(s, 0, { target: 3 }), null);
  assert.ok(queueHazard(s, 1, { target: 4 }), 'un solo bersaglio');
  unqueue(s, 0);
  assert.strictEqual(queueHazard(s, 1, { target: 4 }), null, 'annullato, il bersaglio torna disponibile');
  for (let i = 0; i < MAX_QUEUE; i++) queueHazard(s, 2);
  assert.strictEqual(s.queue.length, MAX_QUEUE);
}

// Percorso più breve e voti.
assert.ok([1, 4].includes(stepToward(ARENAS[0], 6, 0)), 'dal dirupo alla Cornucopia si passa dal lago o dal bosco');
assert.strictEqual(stepToward(ARENAS[0], 3, 3), 3);
for (let i = 0; i < 200; i++) { const st = rollStats(1 + (i % 12)); const sc = trainingScore(st, 'str'); assert.ok(sc >= 1 && sc <= 12); }

// Un tributo fortissimo deve vincere molto più spesso di uno debolissimo.
const strong = { str: 10, agi: 10, sur: 10, cha: 5 }, weak = { str: 1, agi: 1, sur: 1, cha: 1 };
let wStrong = 0, wWeak = 0;
for (let r = 0; r < 600; r++) {
  const tribs = PRESETS.e74.tributes.map((t, i) => ({ ...t, stats: i === 0 ? strong : i === 1 ? weak : undefined }));
  const s = createGame({ tributes: tribs, arena: ARENAS[r % ARENAS.length], mode: 'spettatore' });
  while (!s.finished) step(s);
  if (s.winner === 0) wStrong++;
  if (s.winner === 1) wWeak++;
}
assert.ok(wStrong > wWeak * 2 && wStrong > 25, `forte ${wStrong} vittorie, debole ${wWeak}`);
const plain = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[0], mode: 'spettatore' });
assert.ok(plain.tributes.every((t) => Object.values(t.stats).every((v) => v === 5)), 'fuori dal Mentore le caratteristiche sono neutre');
// Difficoltà: più morti per turno da facile a difficile; le voci di corridoio dicono il vero.
const avgDays = {};
for (const d of ['facile', 'media', 'difficile']) {
  let tot = 0;
  for (let r = 0; r < 300; r++) {
    const s = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[r % ARENAS.length], mode: 'spettatore', difficulty: d });
    while (!s.finished) step(s);
    assert.strictEqual(s.deathOrder.length, 23);
    tot += s.day;
  }
  avgDays[d] = tot / 300;
}
assert.ok(avgDays.facile > avgDays.media && avgDays.media > avgDays.difficile, JSON.stringify(avgDays));
let checked = 0;
for (let r = 0; r < 200; r++) {
  const s = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[r % ARENAS.length], mode: 'mentore', mentorIds: [22, 23] });
  s.budget = 1e6;
  while (!s.finished) {
    const told = ['fallen', 'night'].includes(s.next) && s.upcoming?.type === 'hazard' ? s.arena.hazards[s.upcoming.index].name : null;
    if (told) assert.ok(buyRumor(s).text.includes(told));
    while (s.next !== 'day' && !s.finished) step(s); // la voce comprata di notte vale per il giorno dopo
    if (s.finished) break;
    const res = step(s);
    if (told && !s.ending) { assert.ok(res.title.includes(told), `voce falsa: ${told} / ${res.title}`); checked++; }
  }
}
assert.ok(checked > 50);
// I pericoli pianificati cadono di giorno: senza Stratega, di notte non ne arrivano.
for (let r = 0; r < 100; r++) {
  const s = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[r % ARENAS.length], mode: 'spettatore' });
  while (!s.finished) { const res = step(s); assert.ok(res.phase !== 'night' || !res.hl.some((h) => h.type === 'hazard'), 'pericolo di notte'); }
}
console.log(`OK: difficoltà (giorni medi ${Object.entries(avgDays).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}), ${checked} voci verificate`);
console.log(`OK: caratteristiche (forte ${wStrong} vittorie su 600, debole ${wWeak})`);
console.log(`OK: ${games} partite, ${(days / games).toFixed(1)} giorni di media, ${seenTexts.size} frasi diverse viste, alleanze ${alliances}, tradimenti ${betrayals}`);

// Il commento non deve mai lasciare segnaposto e funziona in ogni fase.
import { commentary } from '../js/commentary.js';
for (let r = 0; r < 50; r++) {
  const s = createGame({ tributes: PRESETS.e75.tributes, arena: ARENAS[1], mode: 'spettatore' });
  while (!s.finished) {
    const c = commentary(step(s), s);
    assert.ok(c.length >= 1 || s.finished);
    c.forEach((x) => assert.ok(x.who && x.text && !/\{|undefined/.test(x.text), JSON.stringify(x)));
  }
}
console.log('OK: commento');

// Tutti i file devono avere lo stesso ?v=: altrimenti il browser mescola versioni vecchie e nuove dalla cache.
import { readFileSync, readdirSync } from 'node:fs';
const sources = ['index.html', ...readdirSync('js').map((f) => `js/${f}`)].map((f) => [f, readFileSync(f, 'utf8')]);
const versions = new Set();
for (const [f, src] of sources) {
  for (const m of src.matchAll(/from '\.\/[\w-]+\.js(\?v=\d+)?'/g)) { assert.ok(m[1], `${f}: import senza ?v= → ${m[0]}`); versions.add(m[1]); }
  for (const m of src.matchAll(/(?:href|src)="(?:css|js)\/[\w-]+\.(?:css|js)(\?v=\d+)?"/g)) { assert.ok(m[1], `${f}: ${m[0]} senza ?v=`); versions.add(m[1]); }
}
assert.strictEqual(versions.size, 1, 'versioni diverse: ' + [...versions]);
console.log('OK: versione file', [...versions][0]);
await import('./editions.test.js');
