// Self-check del motore: tante partite casuali in ogni arena e modalità.
import assert from 'node:assert';
import { createGame, step, sponsor, queueHazard, queueFeast, aliveList } from '../js/engine.js';
import { PRESETS, ARENAS } from '../js/data.js';

let days = 0, games = 0;
for (const arena of ARENAS) for (const mode of ['spettatore', 'stratega', 'mentore']) for (let r = 0; r < 100; r++) {
  const s = createGame({ tributes: PRESETS.e74.tributes, arena, mode, mentorId: 23 });
  let guard = 0;
  while (!s.finished) {
    if (mode === 'stratega' && Math.random() < 0.1) Math.random() < 0.5 ? queueFeast(s) : queueHazard(s, 0);
    if (mode !== 'stratega' && Math.random() < 0.2) sponsor(s, mode === 'mentore' ? 23 : 0, 'medicina');
    const res = step(s);
    for (const l of res.lines) {
      assert.ok(!/\{[awg]\d\}/.test(l.text), 'segnaposto non risolto: ' + l.text);
      assert.ok(l.ids.every((id) => id >= 0 && id < 24));
    }
    assert.ok(++guard < 500, 'partita infinita');
  }
  assert.strictEqual(aliveList(s).length, 1, 'deve esserci un solo vincitore');
  assert.strictEqual(s.deathOrder.length, 23);
  assert.ok(s.budget >= 0);
  days += s.day; games++;
}
// regole sponsor mentore
const m = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[0], mode: 'mentore', mentorId: 5 });
assert.ok(sponsor(m, 4, 'acqua'));
assert.strictEqual(sponsor(m, 5, 'acqua'), null);
assert.ok(sponsor(m, 5, 'arma'), 'budget 35 < 50');
console.log(`OK: ${games} partite, durata media ${(days / games).toFixed(1)} giorni`);
