// Self-check del motore: tante partite casuali in ogni arena e modalità.
import assert from 'node:assert';
import { createGame, step, sponsor, queueHazard, queueFeast, aliveList, members, MAX_ALLY } from '../js/engine.js';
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
  const s = createGame({ tributes: PRESETS.e74.tributes, arena, mode, mentorId: 23 });
  let guard = 0;
  while (!s.finished) {
    if (mode === 'stratega' && Math.random() < 0.1) Math.random() < 0.5 ? queueFeast(s) : queueHazard(s, 0);
    if (mode !== 'stratega' && Math.random() < 0.2) sponsor(s, mode === 'mentore' ? 23 : 0, 'medicina');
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
      if (t.ally) { const m = members(s, t.ally); assert.ok(m.length >= 2 && m.length <= MAX_ALLY, 'alleanza di ' + m.length); }
    }
    assert.ok(++guard < 500, 'partita infinita');
  }
  assert.strictEqual(aliveList(s).length, 1, 'deve esserci un solo vincitore');
  assert.strictEqual(s.deathOrder.length, 23);
  assert.ok(s.budget >= 0);
  days += s.day; games++;
}
const m = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[0], mode: 'mentore', mentorId: 5 });
assert.ok(sponsor(m, 4, 'acqua'));
assert.strictEqual(sponsor(m, 5, 'acqua'), null);
assert.ok(sponsor(m, 5, 'arma'), 'budget 35 < 50');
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
