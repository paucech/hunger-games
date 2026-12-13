// Schermata Impostazioni › Edizioni: elenco delle edizioni, scheda Generale (nome, logo, fasi, pericoli) e scheda Eventi con l'editor.
import { PRESETS, ARENAS } from './data.js?v=16';
import { DEFAULT_PHASES, PHASE_KEYS, EVENT_PHASES, PHASE_NAMES, CATS, CONDS, KINDS, phaseLabel, toReadable, toInternal, validateEvent, health, copyEdition, exportEdition, sanitizeEdition } from './editions.js?v=16';
import { listEditions, getEdition, currentEdition, setCurrent, saveEdition, deleteEdition, editableCopy, uniqueName, cropImage } from './store.js?v=16';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PH_ICON = { bloodbath: '⚔️', day: '☀️', night: '🌙', feast: '🍽️' };
const PH_FULL = { reaping: 'Mietitura', bloodbath: 'Bagno di sangue', day: 'Giorno (usa {n} per il numero)', night: 'Notte (usa {n} per il numero)', fallen: 'Colpi di cannone', feast: 'Banchetto', end: 'Finale' };
const LEVELS = { off: ['Spenti', 'Gli Strateghi non scatenano pericoli da soli'], rare: ['Rari', 'Circa un giorno su otto'], normal: ['Normali', 'Circa un giorno su quattro (come sempre)'], often: ['Frequenti', 'Quasi un giorno su due'] };
const FX = { fog: '🌫️', fire: '🔥', water: '🌊', beasts: '🐺', storm: '⚡', cold: '❄️', poison: '☠️', quake: '💥', blood: '🩸' };
const CAT_NAME = { arma: '🗡️ arma', cibo: '🍞 cibo', acqua: '💧 acqua', medicina: '💊 medicine', kit: '🎒 kit' };
const COND_NAME = { hurt: 'è ferito', hungry: 'è affamato', solo: 'è da solo', allied: 'è in un\'alleanza' };
const REL_NAME = { any: 'chiunque', ally: 'suo alleato', foe: 'non alleato', solo: 'senza alleanza' };
const KIND_NAME = { cornucopia: 'Cornucopia', forest: 'bosco', jungle: 'giungla', water: 'acqua', rocks: 'rocce', meadow: 'prato', desert: 'deserto', salt: 'sale', ruins: 'rovine', ice: 'ghiaccio', swamp: 'palude' };
const FREQ = [[0.4, 'Rara'], [1, 'Normale'], [2, 'Frequente']];
// Guida dell'editor: ogni opzione spiegata, con esempi.
const GUIDE = `<div class="guide">
  <h4>1 · Il testo</h4>
  <p>Scrivi la frase come apparirà in cronaca. <code>P1</code>, <code>P2</code>, <code>P3</code>, <code>P4</code> diventano i nomi dei tributi. P1 è sempre il protagonista: è a lui o a lei che si riferiscono le condizioni (cosa deve avere, se è ferito…). I pulsanti sopra la casella inseriscono i segnaposto dove si trova il cursore.</p>
  <table>
    <tr><td><code>{arma P1}</code></td><td>l'arma che P1 ha in mano, oppure «le mani nude». <em>P1 colpisce P2 con {arma P1}.</em></td></tr>
    <tr><td><code>{oggetto P1}</code></td><td>l'oggetto che P1 <b>deve avere</b> (lo scegli in «Quando può capitare»). <em>P1 si fascia con {oggetto P1}.</em> → «…con delle bende».</td></tr>
    <tr><td><code>{dono P2}</code></td><td>ciò che quel tributo <b>riceve</b> in questo evento (lo scegli in «Oggetti»). <em>P2 trova {dono P2} in una cassa.</em></td></tr>
    <tr><td><code>{gruppo P1}</code></td><td>il nome dell'alleanza di P1, oppure «il gruppo».</td></tr>
    <tr><td><code>{zona}</code></td><td>il nome della zona dell'arena dove si trova P1.</td></tr>
  </table>
  <h4>2 · Maschile e femminile</h4>
  <p>Ogni tributo è M o F: lo scegli nella schermata dei tributi, accanto al nome. Il resto del testo resta com'è, quindi dove la parola cambia usa un segnaposto:</p>
  <table>
    <tr><td><code>{o/a P1}</code></td><td>la finale più comune. <em>P1 resta ferit{o/a P1}.</em> → «ferito» / «ferita».</td></tr>
    <tr><td><code>{gli/le P1}</code></td><td><em>Lo sponsor {gli/le P1} manda acqua.</em></td></tr>
    <tr><td><code>{maschile/femminile P1}</code></td><td>forma libera: scrivi la parola maschile, una barra e quella femminile. <em>{lui/lei P2}</em>, <em>{il/la P1}</em>, <em>{è stato/è stata P1}</em>, <em>{un alleato/un'alleata P3}</em>.</td></tr>
  </table>
  <p class="hint">Per frasi su più tributi insieme («sono feriti») scrivi in modo neutro: «restano tutti a terra», «nessuno dei due si salva». Il pulsante ⇄ M/F nell'anteprima scambia i sessi per controllare entrambe le versioni.</p>
  <h4>3 · Fasi, tributi, frequenza</h4>
  <p><b>Fasi</b>: quando può capitare (bagno di sangue = primo turno alla Cornucopia; banchetto = solo se indetto). <b>Tributi coinvolti</b>: quanti nomi usa la frase. <b>Frequenza</b>: quanto spesso viene scelto rispetto agli altri.</p>
  <h4>4 · Cosa succede a ciascuno</h4>
  <p><b>vive</b> · <b>ferito</b> (più debole finché non guarisce) · <b>muore</b>. <b>🗡️ uccide</b>: a chi spetta l'uccisione. Se qualcuno muore e nessuno uccide, la colpa è dell'arena.</p>
  <h4>5 · Opzioni avanzate</h4>
  <p><b>⏳ Quando può capitare</b> — filtri: l'evento viene scelto solo se tutto è vero. <em>P1 deve avere</em> un oggetto di quel tipo · <em>Solo se P1</em> è ferito, affamato, da solo o in un'alleanza · <em>P2 è</em> alleato di P1, non alleato o senza alleanza · <em>Solo dal giorno</em> N · solo in certe <em>zone</em> o <em>arene</em>.</p>
  <p><b>🎒 Oggetti</b> — <em>P1 consuma</em> l'oggetto richiesto (sparisce dall'inventario) · <em>P1/P2… riceve</em> un oggetto; per le armi puoi dare un nome (es. «un tridente»), altrimenti ne viene scelta una.</p>
  <p><b>✨ Cosa cambia dopo</b> — P1 guarisce · tutti mangiano · formano un'alleanza · P1 lascia la sua alleanza · tradimento (chi uccide era alleato di chi muore, e l'alleanza si rompe) · P1 si sposta in una zona vicina.</p>
  <h4>6 · Tre esempi completi</h4>
  <ol>
    <li><em>P1 si fascia la gamba con {oggetto P1}: {è stato/è stata P1} fortunat{o/a P1}.</em><br>1 tributo · Giorno · P1 vive · <b>P1 deve avere</b> medicine · <b>Solo se P1</b> è ferito · <b>consuma</b> · <b>guarisce</b>.</li>
    <li><em>P1 trova {dono P1} in una cassa abbandonata.</em><br>1 tributo · Giorno, Notte · <b>P1 riceve</b> arma, nome «un tridente».</li>
    <li><em>P1 tende un agguato a P2 con {arma P1}: {lui/lei P2} non lo vede arrivare.</em><br>2 tributi · P1 vive e uccide · P2 muore · <b>P1 deve avere</b> arma · <b>P2 è</b> non alleato di P1.</li>
  </ol>
</div>`;

let back = null, cur = null, tab = 'general', fPhase = 'all', fKind = 'all', fQuery = '', draft = null, maleFirst = true, hover = false, samples = null;
// «Mio» = tutto ciò che non viene da un pacchetto di base (anche gli eventi importati): si può eliminare.
const mine = (e) => !/^(bloodbath|day|night|feast|both)-\d+$/.test(e.id);
const ed = () => getEdition(cur) || currentEdition();

/* ---------- Nomi di esempio per le anteprime ---------- */
function sample() {
  let cast;
  try { cast = JSON.parse(localStorage.getItem('hg-cast')); } catch { /* cast assente */ }
  if (!Array.isArray(cast) || cast.length < 4) cast = PRESETS.e74.tributes;
  const m = cast.filter((t) => t.gender !== 'f'), f = cast.filter((t) => t.gender === 'f');
  const pairs = [m[m.length - 1], f[f.length - 1], m[0], f[0]].map((t, i) => t || cast[i]);
  return maleFirst ? pairs : [pairs[1], pairs[0], pairs[3], pairs[2]];
}
const GIFT = { arma: 'un\'arma', cibo: 'provviste', acqua: 'acqua', medicina: 'medicine', kit: 'un kit di sopravvivenza' };
const HAVE = { arma: 'un coltello', cibo: 'un pezzo di pane', acqua: 'una borraccia', medicina: 'delle bende', kit: 'una corda' };
// ev: l'evento (give, need, w), così {arma P1}, {dono P1} e {oggetto P1} mostrano ciò che il tributo ha o riceve davvero.
export function preview(t, ps = samples || (samples = sample()), ev = {}) {
  const give = ev.give || [], need = ev.need || (ev.w && 'arma');
  return esc(t).replace(/\{([^{}/|]+)\/([^{}/|]+)\|(\d)\}/g, (_, m, f, i) => ((ps[+i]?.gender === 'f') ? f : m)).replace(/\{([aiwghf]?)(\d)\}|\{z\}/g, (m, c, i) => {
    if (m === '{z}') return '<i>il bosco fitto</i>';
    const p = ps[+i] || { name: `P${+i + 1}`, gender: 'm' }, f = p.gender === 'f', g = give.find((x) => x[0] === +i);
    if (!c) return `<b>${esc(String(p.name || `P${+i + 1}`).trim() || `P${+i + 1}`)}</b>`;
    const item = g ? esc(g[2] || GIFT[g[1]]) : null;
    return { a: f ? 'a' : 'o', i: f ? 'le' : 'gli', w: `<i>${g?.[1] === 'arma' ? item : 'un coltello'}</i>`, g: `<i>${item || 'una borraccia'}</i>`, h: `<i>${HAVE[need] || 'qualcosa'}</i>`, f: '<i>I Lupi</i>' }[c];
  });
}

/* ---------- Modifiche: la prima su un'edizione di base crea una copia ---------- */
function toast(msg) { const t = $('#set-toast'); if (t) { t.textContent = msg; t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } }
// Restituisce l'avviso della copia (se è nata), così chi chiama può unirlo al proprio messaggio.
function mut(fn, rerender = true) {
  let e = ed(), note = '';
  if (e.locked) {
    const old = e.name;
    e = editableCopy(e);
    cur = e.id;
    note = `Hai modificato «${old}»: ora stai usando la tua copia «${e.name}».`;
  }
  fn(e);
  const err = saveEdition(e);
  if (rerender) render();
  if (err || note) toast(err || note);
  return note;
}

// Dopo un ridisegno il fuoco torna sul controllo di prima (stesso id o stesso attributo data-…).
function keepFocus(box, fn) {
  const el = box.contains(document.activeElement) ? document.activeElement : null;
  const a = el && (el.id ? ['id', el.id] : [...el.attributes].map((x) => [x.name, x.value]).find(([n]) => n.startsWith('data-')));
  fn();
  if (a) box.querySelector(`[${a[0]}="${CSS.escape(a[1])}"]`)?.focus();
}

/* ---------- Pagina ---------- */
export function openSettings(onBack, from = 'setup') {
  back = onBack;
  backLabel = from === 'setup' ? '← Tributi e arena' : '← Indietro';
  cur = currentEdition().id;
  draft = null; samples = null; fKind = 'all'; fQuery = '';
  render();
}
let backLabel = '← Tributi e arena';

const render = () => keepFocus($('#settings'), draw);
function draw() {
  const e = ed(), inUse = currentEdition().id;
  const rows = listEditions().map((x) => `<button class="edrow ${x.id === e.id ? 'sel' : ''}" data-open="${esc(x.id)}" aria-current="${x.id === e.id}">
      <span class="edic">${x.logo ? `<img src="${esc(x.logo)}" alt="">` : x.locked ? '📜' : '🏳️'}</span>
      <span class="edname"><b>${esc(x.name)}</b><small>${x.events.filter((v) => v.on).length} eventi accesi${x.locked ? ' · 🔒 di base' : ''}${x.id === inUse ? ' · <em>in uso</em>' : ''}</small></span></button>`).join('');
  $('#settings').innerHTML = `<div class="toolbar"><button class="ghost" data-back>${backLabel}</button><span class="spacer"></span>
      <button class="ghost" data-new="classica">+ Nuova da Classica</button><button class="ghost" data-new="completa">+ Nuova da Completa</button>
      <button class="ghost" data-import>⤒ Importa</button><input type="file" id="ed-import" accept=".json,application/json" hidden></div>
    <h2 class="section-title">Edizioni</h2>
    <div class="setwrap">
      <aside class="edlist">${rows}</aside>
      <div class="edmain">
        <div class="edhead"><h3>${esc(e.name)}</h3>
          <div class="edact">${e.id === inUse ? '<span class="chip">✓ In uso</span>' : '<button data-use>Usa questa edizione</button>'}
            <button class="ghost" data-dup>⧉ Duplica</button>${e.locked ? '' : '<button class="ghost" data-ren>✎ Rinomina</button><button class="ghost" data-del>🗑 Elimina</button>'}
            <button class="ghost" data-exp>⤓ Esporta</button></div></div>
        ${e.locked ? '<p class="hint lockhint">🔒 Edizione di base: puoi modificarla liberamente, alla prima modifica ne creo una copia tutta tua.</p>' : ''}
        <p id="set-toast" class="msg toast" aria-live="polite"></p>
        <nav class="tabs" role="tablist"><button role="tab" data-tabset="general" aria-controls="settab" aria-selected="${tab === 'general'}">Generale</button><button role="tab" data-tabset="events" aria-controls="settab" aria-selected="${tab === 'events'}">Eventi <small>${e.events.filter((v) => v.on).length}/${e.events.length}</small></button></nav>
        <div class="settab" id="settab" role="tabpanel">${tab === 'general' ? general(e) : events(e)}</div>
      </div>
    </div>`;
  if (tab === 'events') renderList();
}

function general(e) {
  const hz = (a) => a.hazards.map((h, i) => { const key = `${a.id}:${i}`; return `<label class="sw"><input type="checkbox" data-hz="${key}" ${e.hazards.off.includes(key) ? '' : 'checked'}><span>${FX[h.fx] || '⚠️'} ${esc(h.name)}</span></label>`; }).join('');
  return `<section class="msec"><h4>Nome e logo</h4>
      <div class="edgen"><div class="edlogo-col"><div class="drop edlogo-drop" tabindex="0" role="button" aria-label="Scegli il logo" title="Clicca, trascina o incolla un'immagine · tasto destro: link">${e.logo ? `<img src="${esc(e.logo)}" alt="Logo">` : '<span>🏳️<small>Logo</small></span>'}</div>${e.logo ? '<button class="ghost tok" data-nologo>✕ Togli logo</button>' : ''}</div>
        <div><input id="ed-name" value="${esc(e.name)}" maxlength="40" aria-label="Nome dell'edizione"><p class="hint">Il nome compare in diretta al posto di «PANEM TV», nel benvenuto di Caesar e sul podio. Logo: clic, trascina o <kbd>Ctrl</kbd>+<kbd>V</kbd>; tasto destro per incollare un link.</p></div></div></section>
    <section class="msec"><h4>Nomi delle fasi</h4><div class="phgrid">${PHASE_KEYS.map((k) => `<label><span>${PH_FULL[k]}</span><input data-phase="${k}" value="${esc(e.phases[k])}" maxlength="40" placeholder="${esc(DEFAULT_PHASES[k])}"></label><small class="phprev">${esc(phaseLabel(e.phases, k, 3))}</small>`).join('')}</div>
      <button class="ghost" data-resetph>↺ Ripristina i nomi originali</button></section>
    <section class="msec"><h4>Pericoli dell'arena</h4>
      <div class="seg knob">${Object.entries(LEVELS).map(([k, [n, d]]) => `<button class="ghost" data-level="${k}" aria-pressed="${e.hazards.level === k}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
      <p class="hint">Lo Stratega piazza comunque i pericoli che sceglie, purché siano accesi qui sotto. Dal giorno 15 l'arena si restringe sempre verso la Cornucopia, così ogni partita ha una fine.</p>
      <div class="hzgrid">${ARENAS.map((a) => `<div class="hzarena"><h5>${esc(a.name)}</h5>${hz(a)}</div>`).join('')}</div></section>`;
}

function events(e) {
  const h = health(e);
  const box = h.ok && !h.warnings.length ? '<div class="health ok">✓ Edizione in salute: si può giocare.</div>'
    : `<div class="health ${h.ok ? 'warn' : 'bad'}">${h.ok ? '⚠️ Si può giocare, ma:' : '⛔ Così non si può giocare:'}<ul>${[...h.blocking, ...h.warnings].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  const chip = (attr, val, cur2, label) => `<button class="ghost" data-${attr}="${val}" aria-pressed="${cur2 === val}">${label}</button>`;
  return `${box}
    <div class="evfilters"><div class="seg2">${chip('fph', 'all', fPhase, 'Tutte')}${EVENT_PHASES.map((p) => chip('fph', p, fPhase, `${PH_ICON[p]} ${PHASE_NAMES[p]}`)).join('')}</div>
      <div class="seg2">${chip('fkind', 'all', fKind, 'Tutti')}${chip('fkind', 'fatal', fKind, '💀 Fatali')}${chip('fkind', 'safe', fKind, '🕊️ Non fatali')}${chip('fkind', 'mine', fKind, '✍️ Miei')}${chip('fkind', 'off', fKind, '⏸ Spenti')}</div>
      <div class="evtools"><input id="ev-q" type="search" placeholder="🔍 Cerca nel testo…" value="${esc(fQuery)}"><button class="ghost" data-all="1">Accendi tutti</button><button class="ghost" data-all="0">Spegni tutti</button>
        <button data-newev>+ Nuovo evento</button></div></div>
    <p class="hint" id="ev-count"></p><ul id="ev-list" class="evlist"></ul>`;
}

const filtered = (e) => e.events.filter((v) => (fPhase === 'all' || v.phases.includes(fPhase))
  && (fKind === 'all' || (fKind === 'fatal' && v.d.length) || (fKind === 'safe' && !v.d.length) || (fKind === 'mine' && mine(v)) || (fKind === 'off' && !v.on))
  && (!fQuery || toReadable(v.t).toLowerCase().includes(fQuery.toLowerCase())));

function renderList() {
  const e = ed(), list = filtered(e), ps = samples || (samples = sample());
  $('#ev-count').textContent = `${list.length} eventi${list.length !== e.events.length ? ` su ${e.events.length}` : ''} · i nomi sono presi dal tuo cast`;
  $('#ev-list').innerHTML = list.map((v) => `<li class="evrow ${v.on ? '' : 'off'}">
      <label class="sw" title="Accendi o spegni"><input type="checkbox" data-toggle="${esc(v.id)}" ${v.on ? 'checked' : ''} aria-label="Acceso: ${esc(toReadable(v.t))}"><span></span></label>
      <span class="evtext">${preview(v.t, ps, v)}</span>
      <span class="evmeta">${v.phases.map((p) => `<span title="${PHASE_NAMES[p]}">${PH_ICON[p]}</span>`).join('')}${v.d.length ? '<span title="Fatale">💀</span>' : ''}${mine(v) ? '<span title="Scritto da te">✍️</span>' : ''}</span>
      <span class="evbtn"><button class="ghost icon" data-edit="${esc(v.id)}" title="Modifica" aria-label="Modifica">✎</button><button class="ghost icon" data-dupev="${esc(v.id)}" title="Duplica" aria-label="Duplica">⧉</button>${mine(v) ? `<button class="ghost icon" data-delev="${esc(v.id)}" title="Elimina" aria-label="Elimina">🗑</button>` : ''}</span></li>`).join('')
    || '<li class="hint">Nessun evento con questi filtri.</li>';
}

/* ---------- Clic, campi e logo ---------- */
const root = $('#settings');
root.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button, [data-open], .edlogo-drop');
  if (!b) return;
  const e = ed(), d = b.dataset;
  if (b.hasAttribute('data-back')) return back();
  if (b.hasAttribute('data-import')) return $('#ed-import').click();
  if (b.hasAttribute('data-nologo')) return mut((x) => { x.logo = null; });
  if (d.open) { if (cur !== d.open) { fKind = 'all'; fQuery = ''; } cur = d.open; return render(); }
  if (d.new) { const c = copyEdition(getEdition(d.new), uniqueName(`La mia edizione`)); saveEdition(c); cur = c.id; tab = 'general'; render(); return toast(`Creata «${c.name}» partendo da ${getEdition(d.new).name}.`); }
  if (b.hasAttribute('data-use')) { setCurrent(e.id); render(); return toast(`«${e.name}» sarà usata nella prossima partita.`); }
  if (b.hasAttribute('data-dup')) { const c = copyEdition(e, uniqueName(`${e.name} (copia)`)); const err = saveEdition(c); cur = c.id; render(); return toast(err || `Creata «${c.name}».`); }
  if (b.hasAttribute('data-ren')) { tab = 'general'; render(); const f = $('#ed-name'); f.focus(); return f.select(); }
  if (b.hasAttribute('data-del')) { if (confirm(`Eliminare l'edizione «${e.name}»? Non si può annullare (puoi prima esportarla).`)) { deleteEdition(e.id); cur = currentEdition().id; render(); } return; }
  if (b.hasAttribute('data-exp')) return download(e);
  if (d.tabset) { tab = d.tabset; return render(); }
  if (b.classList.contains('edlogo-drop')) return pickLogo();
  if (b.hasAttribute('data-resetph')) return mut((x) => { x.phases = { ...DEFAULT_PHASES }; });
  if (d.level) return mut((x) => { x.hazards.level = d.level; });
  if (d.fph) { fPhase = d.fph; return render(); }
  if (d.fkind) { fKind = d.fkind; return render(); }
  if (d.all) {
    const ids = new Set(filtered(e).map((v) => v.id)), set = (x) => x.events.forEach((v) => { if (ids.has(v.id)) v.on = d.all === '1'; });
    const test = structuredClone(e); set(test);
    if (!health(test).ok && health(e).ok && !confirm(`Spegnendo questi ${ids.size} eventi l'edizione non si potrà più giocare. Continuare?`)) return;
    return mut(set);
  }
  if (b.hasAttribute('data-newev')) return openEditor(null);
  if (d.edit) return openEditor(e.events.find((v) => v.id === d.edit));
  if (d.dupev) { const src = e.events.find((v) => v.id === d.dupev); return openEditor({ ...structuredClone(src), id: null, on: true }); }
  if (d.delev) { if (confirm('Eliminare questo evento?')) mut((x) => { x.events = x.events.filter((v) => v.id !== d.delev); }); }
});
root.addEventListener('change', (ev) => {
  const t = ev.target;
  // Nome e fasi si salvano senza ridisegnare: il clic che ha tolto il fuoco al campo non va perso.
  if (t.id === 'ed-name' && t.value.trim()) {
    const wasLocked = ed().locked;
    mut((x) => { x.name = uniqueName(t.value.trim().slice(0, 40), x.id); }, wasLocked);
    if (!wasLocked) { const n = ed().name; t.value = n; $('.edhead h3').textContent = n; $('.edrow.sel b').textContent = n; }
  }
  if (t.dataset.phase) mut((x) => { x.phases[t.dataset.phase] = t.value.trim().slice(0, 40) || DEFAULT_PHASES[t.dataset.phase]; }, ed().locked);
  if (t.dataset.hz || t.dataset.toggle) {
    const wasLocked = ed().locked; // sull'edizione di base nasce una copia: allora si ridisegna tutto
    if (t.dataset.hz) mut((x) => { x.hazards.off = x.hazards.off.filter((k) => k !== t.dataset.hz); if (!t.checked) x.hazards.off.push(t.dataset.hz); }, wasLocked);
    else {
      mut((x) => { x.events.find((y) => y.id === t.dataset.toggle).on = t.checked; }, wasLocked);
      if (!wasLocked) { t.closest('.evrow').classList.toggle('off', !t.checked); refreshHealth(); }
    }
  }
  if (t.id === 'ed-import') importFile(t);
});
root.addEventListener('keydown', (ev) => {
  const t = ev.target;
  if (ev.key === 'Enter' && (t.id === 'ed-name' || t.dataset.phase)) t.blur();
  if ((ev.key === 'Enter' || ev.key === ' ') && t.classList.contains('edlogo-drop')) { ev.preventDefault(); pickLogo(); }
  if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && t.getAttribute('role') === 'tab') { tab = tab === 'general' ? 'events' : 'general'; draw(); $(`[data-tabset="${tab}"]`).focus(); }
});
root.addEventListener('input', (ev) => {
  if (ev.target.id === 'ev-q') { fQuery = ev.target.value; renderList(); }
  if (ev.target.dataset.phase) ev.target.closest('label').nextElementSibling.textContent = phaseLabel({ ...ed().phases, [ev.target.dataset.phase]: ev.target.value || DEFAULT_PHASES[ev.target.dataset.phase] }, ev.target.dataset.phase, 3);
});
// Dopo un interruttore: salute e conteggi senza ridisegnare l'elenco (la posizione di scorrimento resta).
function refreshHealth() {
  const e = ed(), on = e.events.filter((v) => v.on).length, box = $('.health');
  if (box) { const tmp = document.createElement('div'); tmp.innerHTML = events(e); box.replaceWith(tmp.querySelector('.health')); }
  $('[data-tabset="events"] small').textContent = `${on}/${e.events.length}`;
  const sm = $('.edrow.sel small');
  if (sm) sm.innerHTML = sm.innerHTML.replace(/^\d+/, on);
}

async function setLogo(src) {
  const id = cur;
  try {
    const img = await cropImage(src);
    if (cur !== id) return toast('Il logo è arrivato dopo che hai cambiato edizione: non l\'ho applicato.');
    mut((x) => { x.logo = img; });
  } catch (err) { toast(err.message); }
}
function pickLogo() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => inp.files[0] && setLogo(inp.files[0]);
  inp.click();
}
document.addEventListener('mouseover', (ev) => { hover = !!ev.target.closest?.('.edlogo-drop'); }); // anche uscendo dalla pagina delle impostazioni
root.addEventListener('dragover', (ev) => { if (ev.target.closest('.edlogo-drop')) { ev.preventDefault(); ev.target.closest('.edlogo-drop').classList.add('over'); } });
root.addEventListener('dragleave', (ev) => ev.target.closest('.edlogo-drop')?.classList.remove('over'));
root.addEventListener('drop', (ev) => {
  if (!ev.target.closest('.edlogo-drop')) return;
  ev.preventDefault();
  const f = ev.dataTransfer.files[0], url = ev.dataTransfer.getData('text/uri-list') || ev.dataTransfer.getData('text/plain');
  if (f) setLogo(f); else if (url) setLogo(url.split('\n')[0].trim());
});
root.addEventListener('contextmenu', (ev) => {
  if (!ev.target.closest('.edlogo-drop')) return;
  ev.preventDefault();
  const url = prompt('Incolla il link di un\'immagine:', '');
  if (url?.trim()) setLogo(url.trim());
});
document.addEventListener('paste', (ev) => {
  if ($('#screen-settings').hidden || tab !== 'general' || ev.target.matches('input, textarea') || !(hover || document.activeElement?.classList.contains('edlogo-drop'))) return;
  const item = [...ev.clipboardData.items].find((x) => x.type.startsWith('image/'));
  const text = ev.clipboardData.getData('text');
  if (item) setLogo(item.getAsFile()); else if (/^https?:\/\//.test(text)) setLogo(text.trim());
});

/* ---------- Esporta e importa ---------- */
function download(e) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(exportEdition(e), null, 1)], { type: 'application/json' }));
  a.download = `edizione-${e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'personalizzata'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function importFile(inp) {
  const f = inp.files[0];
  inp.value = '';
  if (!f) return;
  if (f.size > 5e6) return toast('File troppo grande per essere un\'edizione (massimo 5 MB): non ho cambiato nulla.');
  let c = null;
  try { const o = JSON.parse(await f.text()); if (o?.type === 'hg-edition' || Array.isArray(o?.events)) c = sanitizeEdition(o); } catch { /* file non valido */ }
  if (!c) return toast('Questo file non è un\'edizione valida: non ho cambiato nulla.');
  c.name = uniqueName(c.name);
  const err = saveEdition(c);
  cur = c.id; tab = 'general'; fKind = 'all'; fQuery = '';
  render();
  toast(err || `Importata «${c.name}» con ${c.events.length} ${c.events.length === 1 ? "evento" : "eventi"}.`);
}

/* ---------- Editor di un evento ---------- */
const dlg = document.createElement('dialog');
dlg.className = 'sheet evedit';
document.body.appendChild(dlg);

function openEditor(src) {
  draft = src ? { ...structuredClone(src), text: toReadable(src.t) } : { id: null, on: true, phases: [fPhase === 'all' ? 'day' : fPhase], n: 1, k: [], d: [], wt: 1, text: '' };
  draft.orig = draft.text;
  if (draft.w) { draft.need = draft.need || 'arma'; if (draft.use) draft.use = draft.need; delete draft.w; } // «deve avere un'arma» = «deve avere: arma»
  renderEditor();
  dlg.showModal();
  $('#evt', dlg).focus();
}

// Dal modulo all'evento: testo interno e indici sempre dentro il numero di tributi.
function built() {
  const e = { ...draft, t: toInternal(draft.text.trim()) };
  delete e.text;
  const inRange = (a) => (a || []).filter((i) => i < e.n);
  for (const f of ['k', 'd', 'hurt', 'heal', 'leave']) { if (e[f]) e[f] = inRange(e[f]); if (f !== 'k' && f !== 'd' && e[f] && !e[f].length) delete e[f]; }
  if (e.give) { e.give = e.give.filter((g) => g[0] < e.n); if (!e.give.length) delete e.give; }
  if (e.rel) { e.rel = Array.from({ length: e.n - 1 }, (_, i) => e.rel[i] || 'any'); if (e.rel.every((r) => r === 'any')) delete e.rel; }
  for (const f of ['w', 'eat', 'ally', 'betray', 'flee', 'need', 'use', 'cond', 'minDay']) if (!e[f]) delete e[f];
  for (const f of ['zk', 'arena']) if (e[f] && !e[f].length) delete e[f];
  if (e.n === 1) { delete e.ally; delete e.betray; } // controlli nascosti con un solo tributo
  if (!e.need && !e.w) delete e.use;
  return e;
}

function renderEditor() {
  const e = built(), v = validateEvent(e), n = draft.n;
  const P = Array.from({ length: n }, (_, i) => i);
  const ins = (txt, label) => `<button class="ghost tok" data-ins="${esc(txt)}" type="button">${label}</button>`;
  const out = (i) => (draft.d.includes(i) ? 'muore' : (draft.hurt || []).includes(i) ? 'ferito' : 'vive');
  const giveOf = (i) => (draft.give || []).find((g) => g[0] === i);
  const adv = draft.advOpen ?? !!(draft.need || draft.give?.length || draft.eat || draft.heal || draft.rel || draft.ally || draft.leave || draft.betray || draft.flee || draft.cond || draft.minDay || draft.zk || draft.arena);
  dlg.innerHTML = `<form method="dialog" class="evform">
    <h3>${draft.id ? 'Modifica evento' : 'Nuovo evento'}</h3>
    <details class="evguide" ${draft.guideOpen ? 'open' : ''}><summary>❓ Guida: come si crea un evento</summary>${GUIDE}</details>
    <label class="lbl" for="evt">Testo</label>
    <div class="inserts">${P.map((i) => ins(`P${i + 1}`, `P${i + 1}`)).join('')}<span class="sep"></span>${P.map((i) => ins(`{o/a P${i + 1}}`, `o/a P${i + 1}`)).join('')}<span class="sep"></span>${ins('{lui/lei P1}', 'lui/lei P1')}<span class="sep"></span>${ins('{arma P1}', 'arma P1')}${ins('{oggetto P1}', 'oggetto P1')}${P.map((i) => ins(`{dono P${i + 1}}`, `dono P${i + 1}`)).join('')}<span class="sep"></span>${ins('{gruppo P1}', 'gruppo P1')}${ins('{zona}', 'zona')}</div>
    <textarea id="evt" rows="2" maxlength="260" placeholder="Es.: P1 uccide a sassate P2">${esc(draft.text)}</textarea>
    <div class="evprev"><span>Anteprima:</span> <span id="evprev">${draft.text.trim() ? preview(e.t, undefined, e) : '<i class="hint">scrivi qualcosa…</i>'}</span> <button class="ghost tok" type="button" data-swap title="Scambia maschile e femminile">⇄ M/F</button></div>
    <ul class="everr">${v.errors.map((x) => `<li class="bad">⛔ ${esc(x)}</li>`).join('')}${v.warnings.map((x) => `<li class="warn">⚠️ ${esc(x)}</li>`).join('')}</ul>
    <div class="evgrid">
      <div><label class="lbl">Fasi</label><div class="seg2">${EVENT_PHASES.map((p) => `<button class="ghost" type="button" data-ph="${p}" aria-pressed="${draft.phases.includes(p)}">${PH_ICON[p]} ${PHASE_NAMES[p]}</button>`).join('')}</div></div>
      <div><label class="lbl">Tributi coinvolti</label><div class="seg2">${[1, 2, 3, 4].map((k) => `<button class="ghost" type="button" data-n="${k}" aria-pressed="${n === k}">${k}</button>`).join('')}</div></div>
      <div><label class="lbl">Frequenza</label><div class="seg2">${FREQ.map(([w, l]) => `<button class="ghost" type="button" data-wt="${w}" aria-pressed="${Math.abs(draft.wt - w) < 0.01 || (w === 1 && !FREQ.some(([x]) => Math.abs(draft.wt - x) < 0.01))}">${l}</button>`).join('')}</div></div>
    </div>
    <label class="lbl">Cosa succede a ciascuno</label>
    <div class="outs">${P.map((i) => `<div class="outrow"><b>P${i + 1}</b><div class="seg2">${['vive', 'ferito', 'muore'].map((o) => `<button class="ghost" type="button" data-out="${i}:${o}" aria-pressed="${out(i) === o}">${{ vive: '🙂 vive', ferito: '🩸 ferito', muore: '💀 muore' }[o]}</button>`).join('')}</div>
      <label class="sw"><input type="checkbox" data-kill="${i}" ${draft.k.includes(i) ? 'checked' : ''} ${out(i) === 'muore' ? 'disabled' : ''}><span>🗡️ uccide</span></label></div>`).join('')}</div>
    <p class="hint">${e.d.length ? `💀 Evento fatale${e.k.length ? '' : ': senza nessuno che uccide, la colpa è dell\'arena'}.` : '🕊️ Evento non fatale.'}</p>
    <details class="advanced" ${adv ? 'open' : ''}><summary>Opzioni avanzate</summary>
      <fieldset class="advgrp"><legend>⏳ Quando può capitare</legend><p class="hint">Se una di queste condizioni non è vera, l'evento non viene scelto.</p>
        <div class="advgrid">
          <label>P1 deve avere <select data-sel="need"><option value="">— niente</option>${CATS.map((c) => `<option value="${c}" ${draft.need === c ? 'selected' : ''}>${CAT_NAME[c]}</option>`).join('')}</select></label>
          <label>Solo se P1 <select data-sel="cond"><option value="">— sempre</option>${CONDS.map((c) => `<option value="${c}" ${draft.cond === c ? 'selected' : ''}>${COND_NAME[c]}</option>`).join('')}</select></label>
          ${P.slice(1).map((i) => `<label>P${i + 1} è <select data-rel="${i - 1}">${Object.entries(REL_NAME).map(([r, l]) => `<option value="${r}" ${(draft.rel?.[i - 1] || 'any') === r ? 'selected' : ''}>${l}${r === 'ally' || r === 'foe' ? ' di P1' : ''}</option>`).join('')}</select></label>`).join('')}
          <label>Solo dal giorno <input type="number" data-num="minDay" min="0" max="30" value="${draft.minDay || 0}"></label>
        </div>
        <label class="lbl">Solo in queste zone <small>(nessuna = ovunque)</small></label><div class="seg2 small">${KINDS.map((k) => `<button class="ghost" type="button" data-zk="${k}" aria-pressed="${!!draft.zk?.includes(k)}">${KIND_NAME[k]}</button>`).join('')}</div>
        <label class="lbl">Solo in queste arene <small>(nessuna = tutte)</small></label><div class="seg2 small">${ARENAS.map((a) => `<button class="ghost" type="button" data-ar="${a.id}" aria-pressed="${!!draft.arena?.includes(a.id)}">${esc(a.name)}</button>`).join('')}</div>
      </fieldset>
      <fieldset class="advgrp"><legend>🎒 Oggetti</legend><p class="hint">Nel testo, «oggetto P1» è ciò che P1 doveva avere; «dono P1» è ciò che riceve qui.</p>
        <div class="advgrid">
          <label class="sw"><input type="checkbox" data-flag="use" ${draft.use ? 'checked' : ''} ${draft.need ? '' : 'disabled'}><span>P1 consuma ${draft.need ? `l'oggetto richiesto (${CAT_NAME[draft.need]})` : 'l\'oggetto richiesto <small>(scegli prima cosa deve avere)</small>'}</span></label>
          ${P.map((i) => { const g = giveOf(i); return `<label>P${i + 1} riceve <select data-give="${i}"><option value="">— niente</option>${CATS.map((c) => `<option value="${c}" ${g?.[1] === c ? 'selected' : ''}>${CAT_NAME[c]}</option>`).join('')}</select>${g?.[1] === 'arma' ? ` <input data-givename="${i}" value="${esc(g[2] || '')}" placeholder="nome (facoltativo)" maxlength="40">` : ''}</label>`; }).join('')}
        </div>
      </fieldset>
      <fieldset class="advgrp"><legend>✨ Cosa cambia dopo</legend>
        <div class="advgrid">
          <label class="sw"><input type="checkbox" data-flag="heal" ${draft.heal?.length ? 'checked' : ''}><span>P1 guarisce dalle ferite</span></label>
          <label class="sw"><input type="checkbox" data-flag="eat" ${draft.eat ? 'checked' : ''}><span>Tutti mangiano (fame azzerata)</span></label>
          ${n > 1 ? `<label class="sw"><input type="checkbox" data-flag="ally" ${draft.ally ? 'checked' : ''}><span>Formano un'alleanza</span></label>` : ''}
          <label class="sw"><input type="checkbox" data-flag="leave" ${draft.leave?.length ? 'checked' : ''}><span>P1 lascia la sua alleanza</span></label>
          ${n > 1 ? `<label class="sw"><input type="checkbox" data-flag="betray" ${draft.betray ? 'checked' : ''}><span>Tradimento (chi uccide era alleato di chi muore)</span></label>` : ''}
          <label class="sw"><input type="checkbox" data-flag="flee" ${draft.flee ? 'checked' : ''}><span>P1 si sposta in una zona vicina</span></label>
        </div>
      </fieldset>
    </details>
    <div class="toolbar end"><button class="ghost" value="cancel" formnovalidate>Annulla (Esc)</button><button type="button" data-save ${v.errors.length ? 'disabled' : ''}>Salva (Invio)</button></div>
  </form>`;
}

// Aggiorna errori e anteprima senza ridisegnare la casella di testo (il cursore resta dov'è).
function refreshEditor() {
  const e = built(), v = validateEvent(e);
  $('#evprev', dlg).innerHTML = draft.text.trim() ? preview(e.t, undefined, e) : '<i class="hint">scrivi qualcosa…</i>';
  $('.everr', dlg).innerHTML = `${v.errors.map((x) => `<li class="bad">⛔ ${esc(x)}</li>`).join('')}${v.warnings.map((x) => `<li class="warn">⚠️ ${esc(x)}</li>`).join('')}`;
  $('[data-save]', dlg).disabled = !!v.errors.length;
}
function redraw() { const pos = $('#evt', dlg)?.selectionStart; draft.advOpen = $('.advanced', dlg)?.open; draft.guideOpen = $('.evguide', dlg)?.open; keepFocus(dlg, renderEditor); const t = $('#evt', dlg); if (pos != null) t.setSelectionRange(pos, pos); }

function saveDraft() {
  const e = built();
  if (validateEvent(e).errors.length) return;
  delete e.advOpen; delete e.guideOpen; delete e.orig;
  const isNew = !e.id;
  if (isNew) e.id = `ev-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const note = mut((x) => { const i = x.events.findIndex((y) => y.id === e.id); if (i >= 0) x.events[i] = e; else x.events.unshift(e); });
  draft = null;
  dlg.close();
  ($(`[data-edit="${CSS.escape(e.id)}"]`) || $('[data-newev]'))?.focus();
  toast([note, isNew ? 'Evento aggiunto: lo trovi in cima all\'elenco.' : 'Evento salvato.'].filter(Boolean).join(' '));
}

dlg.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'evt') { draft.text = t.value; return refreshEditor(); }
  if (t.dataset.givename) { const g = draft.give.find((x) => x[0] === +t.dataset.givename); g[2] = t.value; return; }
  if (t.dataset.num) { draft[t.dataset.num] = Math.max(0, Math.min(30, parseInt(t.value, 10) || 0)); refreshEditor(); }
});
// Invio salva da qualunque campo (altrimenti il modulo premerebbe «Annulla», il suo primo pulsante).
dlg.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing && ev.target.matches('#evt, input:not([type=checkbox])') && !ev.shiftKey) { ev.preventDefault(); saveDraft(); } });
// Esc o Annulla con un testo cambiato: prima di buttarlo via, chiedo.
const dirty = () => draft && draft.text.trim() !== draft.orig.trim();
dlg.addEventListener('cancel', (ev) => { if (dirty() && !confirm('Chiudere senza salvare l\'evento?')) ev.preventDefault(); });
dlg.addEventListener('change', (ev) => {
  const t = ev.target, d = t.dataset;
  if (d.kill) { const i = +d.kill; draft.k = t.checked ? [...draft.k, i] : draft.k.filter((x) => x !== i); }
  if (d.flag) {
    if (d.flag === 'heal') draft.heal = t.checked ? [0] : [];
    else if (d.flag === 'leave') draft.leave = t.checked ? [0] : [];
    else if (d.flag === 'use') draft.use = t.checked ? draft.need : undefined;
    else draft[d.flag] = t.checked;
  }
  if (d.sel) { draft[d.sel] = t.value || undefined; if (d.sel === 'need' && draft.use) draft.use = t.value || undefined; }
  if (d.give) { const i = +d.give; draft.give = (draft.give || []).filter((g) => g[0] !== i); if (t.value) draft.give.push([i, t.value]); }
  if (d.rel) { draft.rel = draft.rel || []; draft.rel[+d.rel] = t.value; }
  if (d.kill || d.flag || d.sel || d.give || d.rel) redraw();
});
dlg.addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.value === 'cancel' && dirty() && !confirm('Chiudere senza salvare l\'evento?')) return ev.preventDefault();
  if (d.ins) {
    const t = $('#evt', dlg), s = t.selectionStart ?? t.value.length, sp = s && !/\s$/.test(t.value.slice(0, s)) && /^P/.test(d.ins) ? ' ' : '';
    t.setRangeText(sp + d.ins, s, t.selectionEnd ?? s, 'end');
    draft.text = t.value; t.focus(); return refreshEditor();
  }
  if (b.hasAttribute('data-save')) return saveDraft();
  if (b.hasAttribute('data-swap')) { maleFirst = !maleFirst; samples = null; return refreshEditor(); }
  if (d.ph) { const p = d.ph; draft.phases = draft.phases.includes(p) ? draft.phases.filter((x) => x !== p) : [...draft.phases, p]; }
  if (d.n) draft.n = +d.n;
  if (d.wt) draft.wt = +d.wt;
  if (d.out) {
    const [i, o] = d.out.split(':'), k = +i;
    draft.d = draft.d.filter((x) => x !== k); draft.hurt = (draft.hurt || []).filter((x) => x !== k);
    if (o === 'muore') { draft.d.push(k); draft.k = draft.k.filter((x) => x !== k); }
    if (o === 'ferito') draft.hurt.push(k);
  }
  if (d.zk) { const z = draft.zk || []; draft.zk = z.includes(d.zk) ? z.filter((x) => x !== d.zk) : [...z, d.zk]; }
  if (d.ar) { const a = draft.arena || []; draft.arena = a.includes(d.ar) ? a.filter((x) => x !== d.ar) : [...a, d.ar]; }
  if (d.ph || d.n || d.wt || d.out || d.zk || d.ar) redraw();
});
