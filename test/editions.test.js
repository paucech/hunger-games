// Self-check delle edizioni: testo leggibile, controlli sugli eventi, salute, pulizia dell'import.
import assert from 'node:assert';
import { baseEditions, toReadable, toInternal, validateEvent, health, pools, copyEdition, exportEdition, sanitizeEdition, phaseLabel, DEFAULT_PHASES, feastReady } from '../js/editions.js';

const completa = baseEditions().find((e) => e.id === 'completa');
assert.ok(completa && completa.locked, 'manca la Completa');

// Andata e ritorno del testo su tutti gli eventi di base.
for (const ed of baseEditions()) for (const e of ed.events) assert.strictEqual(toInternal(toReadable(e.t)), e.t, e.t);
assert.strictEqual(toInternal('P1 ferisce P2, che resta ferit{o/a P2}'), '{0} ferisce {1}, che resta ferit{a1}');
assert.strictEqual(toReadable('{0} pulisce {w0} vicino a {z}'), 'P1 pulisce {arma P1} vicino a {zona}');
assert.strictEqual(phaseLabel({ ...DEFAULT_PHASES, day: 'Round {n}' }, 'day', 3), 'Round 3');

// Controlli sull'evento.
const ev = (o) => ({ t: '{0} cammina.', n: 1, k: [], d: [], wt: 1, phases: ['day'], ...o });
const errs = (o) => validateEvent(ev(o)).errors;
assert.strictEqual(errs({}).length, 0);
assert.ok(errs({ t: '{0} colpisce {2}', n: 2 }).some((x) => x.includes('P3')), 'P3 inesistente');
assert.ok(errs({ t: '{0} e {1}', n: 2, k: [0], d: [0] }).length, 'chi uccide non muore');
assert.ok(errs({ t: '{0} e {1}', n: 2, betray: true }).length, 'tradimento senza morti');
assert.ok(errs({ t: '' }).length && errs({ t: 'x'.repeat(201) }).length, 'lunghezza');
assert.ok(errs({ t: toInternal('p1 e {arma}') }).some((x) => /segnaposto/i.test(x)), 'segnaposto non riconosciuto');
assert.ok(errs({ phases: [] }).length, 'senza fasi');
assert.ok(errs({ t: toInternal('P1 vede P5') }).some((x) => x.includes('P5')), 'P5 inesistente');
assert.ok(errs({ t: toInternal('P1 vede P0') }).some((x) => x.includes('P0')), 'P0 inesistente');
assert.ok(errs({ t: toInternal('P1 trova {dono P1}.') }).some((x) => /dono/i.test(x)), 'dono senza dono');
assert.strictEqual(errs({ t: toInternal('P1 trova {dono P1}.'), give: [[0, 'cibo']] }).length, 0);
assert.ok(validateEvent(ev({ t: '{0} parla da solo.', n: 2 })).warnings.length, 'P2 non nominato: avviso');
assert.strictEqual(validateEvent(ev({ t: '{0} parla da solo.', n: 2 })).errors.length, 0);
for (const e of completa.events) assert.deepStrictEqual(validateEvent(e).errors, [], e.t);

// Salute dell'edizione.
assert.ok(health(completa).ok, JSON.stringify(health(completa)));
const noNight = copyEdition(completa, 'x');
noNight.events.forEach((e) => { if (e.phases.includes('night')) e.on = false; });
const h = health(noNight);
assert.ok(!h.ok && h.blocking.some((x) => /notte/i.test(x)), JSON.stringify(h));
const noFeast = copyEdition(completa, 'y');
noFeast.events = noFeast.events.filter((e) => !e.phases.includes('feast'));
assert.ok(health(noFeast).ok && health(noFeast).warnings.some((x) => /banchetto/i.test(x)));
assert.ok(!noNight.locked && noNight.id !== completa.id && completa.events.every((e) => e.on), 'copia profonda');
const p = pools(completa);
assert.ok(p.day.length > 50 && !('phases' in p.day[0]) && !('on' in p.day[0]));

// Pulizia dell'import.
assert.strictEqual(sanitizeEdition('ciao'), null);
assert.strictEqual(sanitizeEdition(null), null);
const dup = sanitizeEdition({ name: 'd', events: [{ id: 'x', t: '{0} va.', phases: ['day'] }, { id: 'x', t: '{0} torna.', phases: ['day'] }] });
assert.strictEqual(new Set(dup.events.map((e) => e.id)).size, 2, 'codici duplicati rigenerati');
assert.ok(!feastReady([{ n: 1, d: [], k: [], need: 'arma', phases: ['feast'], t: '{0} va.', on: true }]), 'banchetto con need non basta');
assert.ok(feastReady([{ n: 1, d: [], k: [], phases: ['feast'], t: '{0} va.', on: true }]));
const bad = sanitizeEdition({ name: '<b>x</b>', logo: 'javascript:alert(1)', hazards: { level: 'boh', off: [3, 'foresta74:0'] }, events: [
  { t: 'x'.repeat(500), n: 9, k: [7], d: [], phases: ['day', 'boh'], give: [[0, 'razzo']], zk: ['forest', 'luna'] },
  { t: '{0} va.', phases: ['boh'] },
] });
assert.ok(bad && bad.logo === null && !bad.locked);
assert.strictEqual(bad.hazards.level, 'normal');
assert.deepStrictEqual(bad.hazards.off, ['foresta74:0']);
assert.strictEqual(bad.events.length, 1, 'evento senza fasi valide scartato');
const b0 = bad.events[0];
assert.ok(b0.t.length === 200 && b0.n >= 1 && b0.n <= 4 && b0.k.length === 0 && b0.give.length === 0);
assert.deepStrictEqual(b0.phases, ['day']);
assert.deepStrictEqual(b0.zk, ['forest']);
const many = sanitizeEdition({ name: 'm', events: Array.from({ length: 1200 }, () => ({ t: '{0} va.', phases: ['day'] })) });
assert.strictEqual(many.events.length, 1000);
const round = sanitizeEdition(JSON.parse(JSON.stringify(exportEdition(completa))));
assert.strictEqual(round.events.length, completa.events.length);
assert.deepStrictEqual(round.events.map((e) => e.t), completa.events.map((e) => e.t));

// Revisione logica: import ripulito meglio, segnaposto attaccati, fasi senza numero.
assert.strictEqual(toInternal(toReadable('{0}{1} e {0}x')), '{0}{1} e {0}x', 'P1P2 attaccati');
assert.ok(!phaseLabel({ feast: 'Festa {n}' }, 'feast').includes('undefined'));
const imp = sanitizeEdition({ name: 'i', hazards: { level: 'toString', off: ['foresta74:0', 'foresta74:0', 'boh:99'] }, events: [
  { t: '{0} si allea.', n: 1, ally: true, betray: true, phases: ['day'] }, { t: '{0} tardi.', minDay: 40, phases: ['day'] }] });
assert.strictEqual(imp.hazards.level, 'normal', 'livello dal prototipo');
assert.deepStrictEqual(imp.hazards.off, ['foresta74:0'], 'pericoli inesistenti o doppi');
assert.ok(!imp.events[0].ally && !imp.events[0].betray, 'alleanza con 1 tributo');
assert.strictEqual(imp.events[1].minDay, 30, 'minDay oltre 30');
assert.ok(errs({ ally: true }).length, 'alleanza da soli: errore');
console.log(`OK: edizioni (${baseEditions().map((e) => `${e.name} ${e.events.length}`).join(', ')})`);

// Motore con un'edizione: nomi delle fasi, pericoli spenti, eventi ridotti al minimo.
const { createGame, step, queueHazard, queueFeast } = await import('../js/engine.js');
const { PRESETS, ARENAS } = await import('../js/data.js');
const play = (opts, arena = ARENAS[0]) => {
  const s = createGame({ tributes: PRESETS.e74.tributes, arena, mode: 'spettatore', ...opts });
  const out = [];
  let guard = 0;
  while (!s.finished) { out.push(step(s)); assert.ok(++guard < 500, 'partita infinita'); }
  assert.strictEqual(s.tributes.filter((t) => t.alive).length, 1);
  return { s, out };
};
for (let r = 0; r < 20; r++) {
  const { out } = play({ phases: { ...DEFAULT_PHASES, day: 'Round {n}', reaping: 'Battle Royale' } });
  assert.ok(out.some((x) => x.title.startsWith('Round ')) && !out.some((x) => x.title.startsWith('Giorno ')));
  assert.strictEqual(out[0].title, 'Battle Royale');
}
for (const arena of ARENAS) for (let r = 0; r < 100; r++) {
  const { out } = play({ hazards: { level: 'off', off: arena.hazards.map((_, i) => `${arena.id}:${i}`) } }, arena);
  assert.ok(!out.some((x) => x.hl.some((h) => h.type === 'hazard')), 'pericolo spento caduto');
}
function tinyPools() { const e = [{ t: '{0} cammina.', n: 1, k: [], d: [], wt: 1 }]; return { bloodbath: e, day: e, night: e, feast: e }; }
for (let r = 0; r < 60; r++) {
  const { out } = play({ hazards: { level: 'off', off: [] } }, ARENAS[r % ARENAS.length]);
  assert.ok(!out.some((x) => x.hl.some((h) => h.type === 'hazard')), 'manopola su Spenti: nessun pericolo automatico');
}
const st = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[0], mode: 'stratega', hazards: { level: 'normal', off: ['foresta74:1'] } });
assert.ok(queueHazard(st, 1, { zone: 1 }), 'pericolo spento piazzabile');
assert.strictEqual(queueHazard(st, 0, { zone: 2 }), null);
const nf = createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[0], mode: 'stratega', events: { ...tinyPools(), feast: [{ t: '{0} va.', n: 1, k: [], d: [], wt: 1, need: 'arma' }] } });
assert.ok(queueFeast(nf), 'banchetto senza eventi adatti: rifiutato');
assert.strictEqual(nf.queue.length, 0);
assert.strictEqual(queueFeast(st), null);
for (let r = 0; r < 30; r++) play({ events: { ...tinyPools(), feast: [] }, hazards: { level: 'off', off: [] } });
// Nessun evento fatale e pericoli spenti: la partita deve finire lo stesso (l'arena si chiude).
const eat = [{ t: '{0} mangia.', n: 1, k: [], d: [], wt: 1, eat: true }];
for (let r = 0; r < 10; r++) play({ events: { bloodbath: eat, day: eat, night: eat, feast: eat }, hazards: { level: 'off', off: [] } });
assert.ok(createGame({ tributes: PRESETS.e74.tributes, arena: ARENAS[0], mode: 'spettatore', events: { day: eat } }).events.feast.length, 'eventi parziali');
console.log('OK: motore con edizioni');

// Edizione Classica: circa 75 eventi validi e giocabili in ogni arena.
const classica = baseEditions().find((e) => e.id === 'classica');
assert.ok(classica && classica.locked, 'manca la Classica');
assert.ok(classica.events.length >= 70 && classica.events.length <= 80, `Classica: ${classica.events.length}`);
assert.ok(health(classica).ok, JSON.stringify(health(classica)));
for (const e of classica.events) assert.deepStrictEqual(validateEvent(e).errors, [], e.t);
for (const arena of ARENAS) for (let r = 0; r < 50; r++) {
  const { out } = play({ events: pools(classica) }, arena);
  out.forEach((x) => x.lines.forEach((l) => assert.ok(!/\{[a-z]/.test(l.text), l.text)));
}
console.log(`OK: Classica (${classica.events.length} eventi)`);

// «dono» = ciò che il tributo riceve, «oggetto» = ciò che P1 ha già (quello richiesto); forma libera maschile/femminile.
assert.strictEqual(toInternal('{dono P2} e {oggetto P1}'), '{g1} e {h0}');
assert.strictEqual(toReadable('{g1} e {h0}'), '{dono P2} e {oggetto P1}');
assert.strictEqual(toInternal('P1 è {stanco/stanca P1}, {lui/lei P2} no'), '{0} è {stanco/stanca|0}, {lui/lei|1} no');
assert.strictEqual(toReadable('{è stato/è stata|1}'), '{è stato/è stata P2}');
assert.strictEqual(toInternal('ferit{o/a P1}'), 'ferit{a0}', 'o/a resta la scorciatoia');
assert.ok(errs({ t: toInternal('P1 usa {oggetto P1}.') }).some((x) => /oggetto/i.test(x)), 'oggetto senza requisito');
assert.strictEqual(errs({ t: toInternal('P1 usa {oggetto P1}.'), need: 'medicina' }).length, 0);
assert.strictEqual(errs({ t: toInternal('P1 usa {oggetto P1}.'), w: true }).length, 0);
assert.ok(errs({ t: toInternal('P1 e P2 usano {oggetto P2}.'), n: 2, need: 'cibo' }).length, 'solo P1 ha un requisito');
assert.ok(errs({ t: toInternal('P1 e {lui/lei P2}') }).some((x) => x.includes('P2')), 'forma libera su tributo inesistente');
assert.ok(errs({ t: toInternal('P1 {dono P1}') }).some((x) => /dono/i.test(x)), 'dono senza dono');
{
  const gift = [{ t: '{0} trova delle bende.', n: 1, k: [], d: [], wt: 1, give: [[0, 'medicina', 'le bende']] }];
  const cure = [{ t: '{0} si cura con {h0}: {lui/lei|0} è {salvo/salva|0}.', n: 1, k: [], d: [], wt: 1, need: 'medicina', use: 'medicina' }, ...tinyPools().day];
  let seen = 0;
  for (let r = 0; r < 20; r++) {
    const { s, out } = play({ events: { bloodbath: gift, day: cure, night: cure, feast: gift } });
    out.forEach((x) => x.lines.filter((l) => l.text.includes('si cura con')).forEach((l) => {
      const f = s.tributes[l.ids[0]].gender === 'f';
      assert.strictEqual(l.text, `{0} si cura con le bende: ${f ? 'lei' : 'lui'} è ${f ? 'salva' : 'salvo'}.`);
      seen++;
    }));
  }
  assert.ok(seen > 0, 'evento con oggetto mai capitato');
}
console.log('OK: dono, oggetto e forma libera M/F');
