// Interfaccia: schermate, cast, immagini, trasmissione, scheda tributo.
import { PRESETS, ARENAS, SPONSORS, DISTRICT_COLORS } from './data.js?v=15';
import { createGame, step, sponsor, setOrder, priceOf, buyRumor, rumorPrice, rollStats, trainingScore, STATS, queueHazard, queueFeast, unqueue, allowedZones, MAX_QUEUE, playing, playerOptions, act, resolveScene, sceneInfo, useItem, atZone } from './engine.js?v=15';
import { neighbors } from './arenas.js?v=15';
import { emblem, EMBLEMS } from './emblems.js?v=15';
import { arenaSVG, mountMap, FACTION_COLORS } from './map.js?v=15';
import { commentary, HOSTS } from './commentary.js?v=15';
import { pools, health, phaseLabel, feastReady } from './editions.js?v=15';
import { listEditions, currentEdition, setCurrent, cropImage } from './store.js?v=15';
import { openSettings } from './settings.js?v=15';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dcolor = (d) => DISTRICT_COLORS[(d - 1) % 12];
const fcolor = (fid) => FACTION_COLORS[(fid - 1) % FACTION_COLORS.length];
const ICONS = Object.fromEntries(SPONSORS.map((s) => [s.key, s.icon]));
// Già pronto per l'HTML: i nomi delle fasi li scrive l'utente (anche da file importati).
const dayName = (d) => esc(d ? phaseLabel(game?.phases, 'day', d) : phaseLabel(game?.phases, 'bloodbath', 0));
const feastName = () => esc(phaseLabel(game.phases, 'feast'));
// Le edizioni di base mantengono il marchio classico; quelle dell'utente mostrano il proprio nome.
// In diretta va solo un nome scelto davvero: le copie automatiche («Completa (copia)») restano «PANEM TV».
const BASE_NAMES = listEditions().filter((e) => e.locked).map((e) => e.name);
const brandOf = (ed) => { const n = ed.name.replace(/(\s*\((copia|\d+)( \d+)?\))+$/i, '').trim(); return ed.locked || !n || BASE_NAMES.includes(n) ? null : n; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MODES = [
  { id: 'spettatore', icon: '📺', name: 'Spettatore', desc: 'Goditi lo spettacolo da Capitol City.', pts: ['La storia scorre turno dopo turno', 'Sponsor gratis a chi vuoi'] },
  { id: 'stratega', icon: '🎛️', name: 'Stratega', desc: 'Siedi nella sala di controllo dell\'arena.', pts: ['Scateni pericoli zona per zona', 'Indici il banchetto', 'Sponsor gratis'] },
  { id: 'tributo', icon: '🏹', name: 'Tributo', desc: 'Sei tu nell\'arena. Sopravvivi.', pts: ['Una scelta a ogni turno', 'Vedi solo ciò che vede il tuo tributo', 'Incontri, pericoli, alleanze'] },
  { id: 'mentore', icon: '🎖️', name: 'Mentore', desc: 'Un distretto da riportare a casa.', pts: ['Addestramento, voti e intervista con Caesar', 'Ordini quotidiani ai tuoi tributi', 'Denaro dalla popolarità, sponsor sempre più cari'] },
];

const saved = JSON.parse(localStorage.getItem('hg-settings') || '{}');
let mode = saved.mode || 'spettatore';
let arenaId = saved.arenaId || ARENAS[0].id;
let voiceOn = !!saved.voice;
let mentorDistrict = saved.district || 12;
let difficulty = saved.difficulty || 'media';
let playerIdx = saved.player ?? 23;
let cast = loadCast();
let selected = null; // card su cui incollare con Ctrl+V
let game = null, map = null, auto = false, ticker = [], frames = [], cur = { p: 0, i: 0 }, lastP = -1;

function loadCast() {
  try { const c = JSON.parse(localStorage.getItem('hg-cast')); if (Array.isArray(c) && c.length) return c.map(clean); } catch { /* cast corrotto: si riparte dal predefinito */ }
  return PRESETS.e74.tributes.map((t) => ({ ...t, img: null }));
}
function save() {
  try { localStorage.setItem('hg-settings', JSON.stringify({ mode, arenaId, voice: voiceOn, district: mentorDistrict, difficulty, player: playerIdx })); } catch { /* memoria piena: le scelte valgono fino al ricaricamento */ }
  try { localStorage.setItem('hg-cast', JSON.stringify(cast)); } catch { alert('Spazio di salvataggio pieno: alcune immagini non verranno ricordate. Esporta il cast per non perderlo.'); }
}
// Valida i dati che arrivano da file importati o dal salvataggio.
function clean(t) {
  const img = typeof t?.img === 'string' && /^(data:image\/|https?:\/\/)/.test(t.img) ? t.img : null;
  return {
    name: String(t?.name || 'Tributo').slice(0, 40),
    district: Math.min(99, Math.max(1, parseInt(t?.district, 10) || 1)),
    gender: t?.gender === 'f' ? 'f' : 'm',
    img,
  };
}

let shown = null;
function show(name) {
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== `screen-${name}`; });
  document.querySelectorAll('#steps li').forEach((li) => li.classList.toggle('on', li.dataset.step === name));
  document.body.classList.toggle('ingame', name === 'game');
  $('[data-step="training"]').hidden = mode !== 'mentore' && mode !== 'tributo';
  if (name === 'setup') renderSetup();
  if (name === 'settings') { const from = shown && shown !== 'settings' && shown !== 'game' ? shown : 'setup'; openSettings(() => show(from), from); }
  shown = name;
  if (name !== 'game') stopAuto();
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));

function avatar(t, cls = '') {
  const style = `--dc:${dcolor(t.district)}`;
  const dead = t.alive === false ? ' dead' : '';
  if (t.img) return `<img class="av ${cls}${dead}" src="${esc(t.img)}" alt="" style="${style}">`;
  const em = emblem(t.district);
  if (em) return `<span class="av ini emb ${cls}${dead}" style="${style}" title="Distretto ${t.district} · ${EMBLEMS[t.district].name}">${em}</span>`;
  const ini = t.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return `<span class="av ini ${cls}${dead}" style="${style}">${esc(ini)}</span>`;
}
const names = (text, ids) => esc(text).replace(/\{(\d)\}/g, (_, i) => `<b data-id="${ids[i]}">${esc(game.tributes[ids[i]].name)}</b>`);

// Atmosfera: braci e riflesso dorato sulle card.
$('.embers').innerHTML = Array.from({ length: 28 }, () => `<i style="left:${Math.random() * 100}%;--dx:${(Math.random() - .5) * 200}px;animation-duration:${8 + Math.random() * 10}s;animation-delay:${-Math.random() * 18}s"></i>`).join('');
document.addEventListener('mousemove', (e) => {
  const c = e.target.closest?.('.card');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`);
  c.style.setProperty('--my', `${e.clientY - r.top}px`);
});

/* ---------- Ruolo ---------- */
$('#modes').innerHTML = MODES.map((m, i) => `<button class="card" data-mode="${m.id}" style="animation:enter .5s ${i * 0.1}s both">
  <span class="mode-ic">${m.icon}</span><h3>${m.name}</h3><p>${m.desc}</p><ul>${m.pts.map((p) => `<li>${p}</li>`).join('')}</ul></button>`).join('');
$('#modes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode]');
  if (!b) return;
  mode = b.dataset.mode;
  save();
  show('setup');
});

/* ---------- Tributi e arena ---------- */
$('#preset').innerHTML = Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('');
$('#load-preset').addEventListener('click', () => {
  if (!confirm('Sostituire il cast attuale? Nomi e immagini andranno persi (puoi prima esportarlo).')) return;
  cast = PRESETS[$('#preset').value].tributes.map((t) => ({ ...t, img: null }));
  save(); renderSetup();
});
$('#add-tribute').addEventListener('click', () => {
  const d = Math.floor(cast.length / 2) % 12 + 1;
  cast.push({ name: `Tributo ${cast.length + 1}`, district: d, gender: cast.length % 2 ? 'f' : 'm', img: null });
  save(); renderSetup();
});
$('#export').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(cast)], { type: 'application/json' }));
  a.download = 'cast-hunger-games.json';
  a.click();
});
$('#import').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data) || data.length < 2) throw new Error();
    cast = data.slice(0, 48).map(clean);
    save(); renderSetup();
  } catch { alert('File non valido.'); }
});

function renderSetup() {
  const byD = new Map();
  cast.forEach((t, i) => { if (!byD.has(t.district)) byD.set(t.district, []); byD.get(t.district).push(i); });
  $('#tributes').innerHTML = [...byD.keys()].sort((a, b) => a - b).map((d, n) => `
    <div class="district" style="--dc:${dcolor(d)};animation-delay:${Math.min(n, 12) * 0.03}s"><h3>Distretto ${d}</h3><div class="pair">${byD.get(d).map((i) => {
    const t = cast[i];
    return `<div class="tribute ${selected === i ? 'sel' : ''}" data-i="${i}">
        <div class="drop" data-i="${i}" tabindex="0" title="Clicca, trascina o incolla un'immagine">${avatar(t)}</div>
        <input class="name" data-i="${i}" value="${esc(t.name)}" maxlength="40" aria-label="Nome">
        <div class="row">
          <label>D <input type="number" class="district-in" data-i="${i}" min="1" max="99" value="${t.district}"></label>
          <select class="gender" data-i="${i}" aria-label="Genere"><option value="m" ${t.gender === 'm' ? 'selected' : ''}>M</option><option value="f" ${t.gender === 'f' ? 'selected' : ''}>F</option></select>
          <button class="del ghost" data-i="${i}" title="Rimuovi" aria-label="Rimuovi tributo">✕</button>
        </div></div>`;
  }).join('')}</div></div>`).join('');
  $('#arenas').innerHTML = ARENAS.map((a) => `<button class="card ${a.id === arenaId ? 'on' : ''}" data-arena="${a.id}">${arenaSVG(a, { mini: true })}<div class="body"><h3>${a.name}</h3><p>${a.desc}</p></div></button>`).join('');
  document.querySelectorAll('#difficulty [data-diff]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.diff === difficulty));
  const cur = currentEdition(), hh = health(cur);
  $('#edition').innerHTML = listEditions().map((e) => `<option value="${esc(e.id)}" ${e.id === cur.id ? 'selected' : ''}>${e.locked ? '🔒 ' : ''}${esc(e.name)} · ${e.events.filter((x) => x.on).length} eventi</option>`).join('');
  $('#edition-msg').textContent = hh.ok ? '' : `⚠️ ${hh.blocking[0]} Sistemala con «Modifica edizioni».`;
  $('#start').disabled = !hh.ok;
  $('#start').title = hh.ok ? '' : 'Questa edizione non si può giocare: guarda il messaggio sotto «Edizione».';
  renderMentor();
}
$('#edition').addEventListener('change', (e) => { setCurrent(e.target.value); renderSetup(); });
$('#difficulty').addEventListener('click', (e) => { const b = e.target.closest('[data-diff]'); if (b) { difficulty = b.dataset.diff; save(); renderSetup(); } });
function renderMentor() {
  $('#mentor-pick').hidden = mode !== 'mentore' && mode !== 'tributo';
  if (mode === 'tributo') {
    playerIdx = Math.min(playerIdx, cast.length - 1);
    $('#pick-title').textContent = 'Il tuo tributo';
    $('#pick-hint').textContent = 'Entrerai nell\'arena nei suoi panni: lo addestrerai, lo presenterai a Caesar e deciderai ogni sua mossa.';
    $('#mentor-select').innerHTML = cast.map((t, i) => `<option value="${i}" ${i === playerIdx ? 'selected' : ''}>${esc(t.name || 'Tributo')} — Distretto ${t.district}</option>`).join('');
    return;
  }
  $('#pick-title').textContent = 'Il tuo distretto';
  $('#pick-hint').textContent = 'Farai da mentore a tutti i tributi del distretto: li addestrerai, li presenterai a Caesar e li guiderai nell\'arena.';
  const ds = [...new Set(cast.map((t) => t.district))].sort((a, b) => a - b);
  if (!ds.includes(mentorDistrict)) mentorDistrict = ds[ds.length - 1];
  $('#mentor-select').innerHTML = ds.map((d) => `<option value="${d}" ${d === mentorDistrict ? 'selected' : ''}>Distretto ${d} — ${cast.filter((t) => t.district === d).map((t) => esc(t.name)).join(', ')}</option>`).join('');
}

const tribs = $('#tributes');
tribs.addEventListener('input', (e) => {
  const i = +e.target.dataset.i, t = cast[i];
  if (!t) return;
  if (e.target.classList.contains('name')) t.name = e.target.value;
  if (e.target.classList.contains('district-in')) t.district = clean({ ...t, district: e.target.value }).district;
  if (e.target.classList.contains('gender')) t.gender = e.target.value;
  save();
});
tribs.addEventListener('change', (e) => { if (e.target.matches('.district-in')) renderSetup(); else if (e.target.matches('.name')) renderMentor(); });
tribs.addEventListener('click', (e) => {
  const del = e.target.closest('.del');
  if (del) { if (cast.length > 2) { cast.splice(+del.dataset.i, 1); selected = null; save(); renderSetup(); } return; }
  const drop = e.target.closest('.drop');
  if (!drop) return;
  selected = +drop.dataset.i; // resta scelta anche se si chiude il selettore: poi Ctrl+V incolla qui
  tribs.querySelectorAll('.tribute').forEach((el) => el.classList.toggle('sel', +el.dataset.i === selected));
  pickFile(selected);
});
tribs.addEventListener('mouseover', (e) => { const d = e.target.closest('.drop'); if (d) selected = +d.dataset.i; });
tribs.addEventListener('contextmenu', (e) => {
  const drop = e.target.closest('.drop');
  if (!drop) return;
  e.preventDefault();
  const i = +drop.dataset.i;
  const url = prompt('Incolla il link di un\'immagine (lascia vuoto per rimuovere la foto):', '');
  if (url === null) return;
  if (!url.trim()) { cast[i].img = null; save(); renderSetup(); } else setImage(i, url.trim());
});
tribs.addEventListener('dragover', (e) => { if (e.target.closest('.drop')) { e.preventDefault(); e.target.closest('.drop').classList.add('over'); } });
tribs.addEventListener('dragleave', (e) => e.target.closest('.drop')?.classList.remove('over'));
tribs.addEventListener('drop', (e) => {
  const drop = e.target.closest('.drop');
  if (!drop) return;
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  const url = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
  if (f) setImage(+drop.dataset.i, f); else if (url) setImage(+drop.dataset.i, url.split('\n')[0].trim());
});
document.addEventListener('paste', (e) => {
  if (selected === null || $('#screen-setup').hidden || e.target.matches('input')) return;
  const item = [...e.clipboardData.items].find((x) => x.type.startsWith('image/'));
  const text = e.clipboardData.getData('text');
  if (item) setImage(selected, item.getAsFile());
  else if (/^https?:\/\//.test(text)) setImage(selected, text.trim());
});

function pickFile(i) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.onchange = () => inp.files[0] && setImage(i, inp.files[0]);
  inp.click();
}

// Ritaglia quadrato e riduce a 160px: l'immagine diventa piccola e indipendente dal link originale.
async function setImage(i, src) {
  try { cast[i].img = await cropImage(src); } catch (e) { return alert(e.message); }
  save(); renderSetup();
}

$('#arenas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-arena]');
  if (b) { arenaId = b.dataset.arena; save(); renderSetup(); }
});
$('#mentor-select').addEventListener('change', (e) => { if (mode === 'tributo') playerIdx = +e.target.value; else mentorDistrict = +e.target.value; save(); });

/* ---------- Centro d'addestramento (Mentore) ---------- */
const STAT_LABEL = { str: '💪 Forza', agi: '🏃 Agilità', sur: '🌿 Sopravvivenza', cha: '✨ Carisma' };
const ANGLE_INFO = {
  umile: ['🙏 Umile', 'Poca fama, ma gli altri ti prendono meno di mira.', 'Che modestia! Capitol City adora chi non se la tira.'],
  spietato: ['🗡️ Spietato', 'Colpisce più forte, ma trova alleati con fatica.', 'Brrr! Mi sono venuti i brividi, signore e signori.'],
  affascinante: ['✨ Affascinante', 'Più fama e più alleanze.', 'Il pubblico è conquistato! Che sorriso!'],
  ribelle: ['🔥 Ribelle', 'Fama altissima, ma gli Strateghi ti puntano con i pericoli.', 'Parole audaci... gli Strateghi stanno prendendo appunti.'],
  innamorati: ['💞 Innamorati sventurati', 'Fama enorme per entrambi; partono già alleati.', 'Una storia d\'amore nell\'arena! Il pubblico è in lacrime!'],
};
const POINTS = 8;
let prep = null, tStage = 1, shownStage = 0;

function openTraining() {
  const ids = mode === 'tributo' ? [playerIdx] : cast.map((t, i) => i).filter((i) => cast[i].district === mentorDistrict);
  if (!ids.length) return alert('Scegli un distretto che abbia almeno un tributo.');
  const tribs = cast.map((t) => ({ ...t, name: t.name.trim() || 'Tributo', stats: rollStats(t.district), angle: null, score: null }));
  prep = { ids, tribs, base: {}, left: {}, show: {} };
  ids.forEach((i) => { prep.base[i] = { ...tribs[i].stats }; prep.left[i] = POINTS; prep.show[i] = 'str'; });
  tStage = 1; shownStage = 0;
  show('training');
  renderTraining();
}

function renderTraining() {
  const { ids, tribs } = prep;
  const head = (i) => `<div class="thead" style="--dc:${dcolor(tribs[i].district)}">${avatar(tribs[i])}<div><b>${esc(tribs[i].name)}</b><small>Distretto ${tribs[i].district}</small></div></div>`;
  const stages = ['Addestramento', 'Sessione privata', 'Intervista con Caesar'];
  let body = '';
  if (tStage === 1) {
    body = `<p class="hint">Hai ${POINTS} punti per ogni tributo. Le caratteristiche contano per tutta la partita: la forza vince gli scontri, l'agilità salva dai pericoli, la sopravvivenza trova cibo e resiste alle ferite, il carisma porta alleati.</p>
      <div class="tcards">${ids.map((i) => `<div class="tcard">${head(i)}<p class="left">Punti da assegnare: <b>${prep.left[i]}</b></p>
        ${STATS.map((k) => `<div class="srow"><span>${STAT_LABEL[k]}</span><span class="sbar"><i style="width:${tribs[i].stats[k] * 10}%"></i></span><b>${tribs[i].stats[k]}</b>
          <button class="ghost" data-st="${k}" data-i="${i}" data-d="-1" ${tribs[i].stats[k] <= prep.base[i][k] ? 'disabled' : ''} aria-label="Togli un punto">−</button>
          <button class="ghost" data-st="${k}" data-i="${i}" data-d="1" ${!prep.left[i] || tribs[i].stats[k] >= 10 ? 'disabled' : ''} aria-label="Aggiungi un punto">+</button></div>`).join('')}</div>`).join('')}</div>
      <div class="toolbar end"><button class="big glow" data-stage="2">Sessione privata →</button></div>`;
  } else if (tStage === 2) {
    const scored = tribs[0].score !== null;
    body = `<p class="hint">Ogni tributo ha pochi minuti davanti agli Strateghi: scegli quale abilità mostrare. Il voto (da 1 a 12) decide quanta attenzione e quanti sponsor riceverà.</p>
      <div class="tcards">${ids.map((i) => `<div class="tcard">${head(i)}<div class="items">${STATS.map((k) => `<button class="ghost" data-show="${k}" data-i="${i}" aria-pressed="${prep.show[i] === k}" ${scored ? 'disabled' : ''}>${STAT_LABEL[k]} ${tribs[i].stats[k]}</button>`).join('')}</div></div>`).join('')}</div>
      ${scored ? `<h3 class="section-title">I voti degli Strateghi</h3><div class="scores">${[...tribs.keys()].sort((a, b) => tribs[b].score - tribs[a].score).map((i, n) => `<div class="score ${ids.includes(i) ? 'mine' : ''}" style="animation-delay:${n * 0.06}s">${avatar(tribs[i], 'small')}<span>${esc(tribs[i].name)}<small>D${tribs[i].district}</small></span><b>${tribs[i].score}</b></div>`).join('')}</div>
        <div class="toolbar end"><button class="big glow" data-stage="3">Alle interviste →</button></div>`
        : '<div class="toolbar end"><button class="big glow" id="evaluate">Presentati agli Strateghi</button></div>'}`;
  } else {
    const angles = Object.keys(ANGLE_INFO).filter((a) => a !== 'innamorati' || ids.length >= 2);
    const ready = ids.every((i) => tribs[i].angle);
    body = `<p class="hint">Caesar Flickerman ti aspetta sotto i riflettori. Che personaggio interpreterà ogni tributo?</p>
      <div class="tcards">${ids.map((i) => `<div class="tcard">${head(i)}<p class="left">Voto: <b>${tribs[i].score}</b></p>
        <div class="angles">${angles.map((a) => `<button class="angle ${tribs[i].angle === a ? 'on' : ''}" data-angle="${a}" data-i="${i}"><b>${ANGLE_INFO[a][0]}</b><small>${ANGLE_INFO[a][1]}</small></button>`).join('')}</div>
        ${tribs[i].angle ? `<p class="caesar">🎙️ <i>«${ANGLE_INFO[tribs[i].angle][2]}»</i></p>` : ''}</div>`).join('')}</div>
      <div class="toolbar end"><button class="big glow" id="enter" ${ready ? '' : 'disabled'}>Entra nell'arena →</button></div>`;
  }
  $('#training').classList.toggle('anim', shownStage !== tStage); // anima solo al cambio di fase, non a ogni clic
  shownStage = tStage;
  $('#training').innerHTML = `<div class="toolbar"><button class="ghost" data-back>← ${tStage === 1 ? 'Tributi' : stages[tStage - 2]}</button></div>
    <h2 class="section-title">${stages[tStage - 1]} <small class="stagecount">${tStage}/3</small></h2>${body}`;
}

$('#training').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const i = +b.dataset.i, t = prep.tribs[i];
  if (b.dataset.st) { t.stats[b.dataset.st] += +b.dataset.d; prep.left[i] -= +b.dataset.d; }
  if (b.dataset.show) prep.show[i] = b.dataset.show;
  if (b.id === 'evaluate') prep.tribs.forEach((x, k) => { x.score = trainingScore(x.stats, prep.ids.includes(k) ? prep.show[k] : undefined); });
  if (b.dataset.angle) {
    const a = b.dataset.angle;
    // Gli innamorati sono una coppia: la scelta vale per tutti i tributi del distretto.
    if (a === 'innamorati') prep.ids.forEach((k) => { prep.tribs[k].angle = a; });
    else { if (t.angle === 'innamorati') prep.ids.forEach((k) => { prep.tribs[k].angle = null; }); t.angle = a; }
  }
  if (b.dataset.stage) tStage = +b.dataset.stage;
  if (b.hasAttribute('data-back')) { if (tStage === 1) return show('setup'); tStage--; if (tStage === 1) prep.tribs.forEach((x) => { x.score = null; }); }
  if (b.id === 'enter') return startGame(prep.tribs);
  renderTraining();
});

/* ---------- Trasmissione ---------- */
$('#start').addEventListener('click', () => {
  const hh = health(currentEdition());
  if (!hh.ok) return alert(`Questa edizione non si può giocare:\n${hh.blocking.join('\n')}\n\nAccendi qualche evento in Impostazioni › Edizioni.`);
  gameEd = structuredClone(currentEdition()); // la partita usa l'edizione com'è adesso
  return mode === 'mentore' || mode === 'tributo' ? openTraining() : startGame(cast.map((t) => ({ ...t, name: t.name.trim() || 'Tributo' })));
});
$('#replay').addEventListener('click', () => startGame(lastTribs)); // stessi tributi, stessa edizione, nuova partita
let gameEd = null;
$('#quit').addEventListener('click', () => { if (confirm('Abbandonare la partita?')) { window.speechSynthesis?.cancel(); show('setup'); } });

let lastTribs = null;
function startGame(tribs) {
  const arena = ARENAS.find((a) => a.id === arenaId);
  lastTribs = tribs;
  const mentorIds = mode === 'mentore' ? tribs.map((t, i) => i).filter((i) => tribs[i].district === mentorDistrict) : [];
  game = createGame({ tributes: tribs, arena, mode, mentorIds, difficulty, playerId: mode === 'tributo' ? playerIdx : null, events: pools(gameEd), phases: gameEd.phases, hazards: gameEd.hazards });
  game.brand = brandOf(gameEd);
  $('.chan').innerHTML = `${gameEd.logo && game.brand ? `<img class="edlogo" src="${esc(gameEd.logo)}" alt="">` : ''}${esc(game.brand || 'PANEM TV')}`;
  picking = null; choosingZone = null;
  map = mountMap($('#map'), game, openSheet, pickZone);
  map.mark(mode === 'tributo' ? [playerIdx] : mentorIds);
  // Chi agisce (Tributo, Mentore, Stratega) ha i comandi in una colonna fissa a sinistra, non in una scheda.
  const col = mode !== 'spettatore';
  ['roster', 'factions'].forEach((k) => { document.querySelector(`[data-tab="${k}"]`).hidden = mode === 'tributo'; });
  document.querySelector('[data-tab="sponsor"]').hidden = col;
  $('#me-col').hidden = !col;
  $('.stage').classList.toggle('withcol', col);
  (col ? $('#me-col') : $('#tab-sponsor')).appendChild($('#ctrl'));
  $('.ticker').hidden = mode === 'tributo';
  document.querySelector('[data-tab="sponsor"]').textContent = { mentore: 'Mentore', stratega: 'Regia', tributo: 'Tu' }[mode] || 'Sponsor';
  $('#gm-panel').hidden = mode !== 'stratega';
  gmSel = null; gmAim = false; gmMsg = '';
  $('#sponsor-items').innerHTML = SPONSORS.map((s) => `<button data-sp="${s.key}" class="ghost">${s.icon} ${s.name}${mode === 'mentore' ? ` <small>${s.cost}</small>` : ''}</button>`).join('');
  $('#sponsor-msg').textContent = '';
  ticker = [`Benvenuti ${game.brand ? `a «${game.brand}»` : 'agli Hunger Games'}: ${arena.name}`];
  frames = [];
  lastP = -1;
  stopAuto();
  selectTab('feed');
  show('game');
  newFrame();
  cur = { p: 0, i: startIndex(frames[0]) };
  render(true);
}
const FX_ICON = { fog: '🌫️', fire: '🔥', water: '🌊', beasts: '🐺', storm: '⚡', cold: '❄️', poison: '☠️', quake: '💥', blood: '🩸' };

/* ---------- Riproduzione: un fotogramma per fase, un passo per azione ---------- */
// Istantanea dello stato: serve per tornare indietro senza svelare il futuro.
function snap() {
  return {
    tributes: game.tributes.map((t) => ({
      id: t.id, zone: t.zone, alive: t.alive, ally: t.ally, hurt: t.hurt, hunger: t.hunger, items: t.items.map((i) => ({ ...i })),
      kills: t.kills, victims: [...t.victims], killedBy: t.killedBy, deathDay: t.deathDay, logLen: t.log.length, energy: t.energy,
    })),
    factions: game.factions.map((f) => ({ ...f })), day: game.day, budget: game.budget, pops: game.tributes.map((t) => t.pop),
  };
}
const vt = (sn, id) => ({ ...game.tributes[id], ...sn.tributes[id] }); // nome/foto fissi + stato dell'istantanea
const snapMembers = (sn, fid) => sn.tributes.filter((t) => t.alive && t.ally === fid).map((t) => vt(sn, t.id));

function newFrame(run = () => step(game)) {
  const before = snap();
  const res0 = run(), after = snap();
  const res = fogRes(res0, before, after);
  frames.push({ res, before, after, comments: commentary(res, game), seen: false });
}
const lastIndex = (f) => f.res.lines.length - 1;
const startIndex = (f) => (['reaping', 'fallen', 'end'].includes(f.res.phase) ? lastIndex(f) : Math.min(0, lastIndex(f)));
const atEnd = () => cur.i >= lastIndex(frames[cur.p]);
const atLive = () => cur.p === frames.length - 1;
// Fino all'ultima azione i pannelli mostrano lo stato di inizio fase, così non anticipano chi morirà.
const panelSnap = () => (atEnd() ? frames[cur.p].after : frames[cur.p].before);

function forward() {
  const f = frames[cur.p];
  if (!atEnd()) { cur.i++; return render(true); }
  if (!atLive()) { cur.p++; cur.i = startIndex(frames[cur.p]); return render(true); }
  if (game.finished) return showEnd();
  if (needsChoice()) { const c = $('#choices'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); return; }
  newFrame();
  cur = { p: frames.length - 1, i: startIndex(frames[frames.length - 1]) };
  render(true);
  return f;
}
function back() {
  stopAuto();
  if (cur.i > startIndex(frames[cur.p])) cur.i--;
  else if (cur.p > 0) { cur.p--; cur.i = lastIndex(frames[cur.p]); } else return;
  render(false);
}
function jump(p) { stopAuto(); cur = { p, i: lastIndex(frames[p]) }; render(false); }

function render(anim) {
  const f = frames[cur.p], res = f.res;
  if (cur.p !== lastP) {
    const ph = $('.phase');
    ph.classList.remove('anim'); void ph.offsetWidth; ph.classList.add('anim');
    lastP = cur.p;
  }
  $('#phase-title').textContent = res.title;
  // Momento della giornata ben visibile; le scene del Tributo ereditano quello della fase da cui nascono.
  let q = cur.p;
  while (q > 0 && frames[q].res.phase === 'scene') q--;
  const ph = frames[q].res.phase, dd = frames[q].after.day;
  const L = (k, n = dd) => phaseLabel(game.phases, k, n);
  const [clk, cls] = { reaping: [`🔔 ${L('reaping')}`, 'calm'], bloodbath: [`⚔️ ${L('bloodbath')}`, 'blood'], day: [`☀️ ${L('day')}`, 'day'], night: [`🌙 ${L('night')}`, 'night'], fallen: [`🌆 Sera · ${L('day')}`, 'night'], end: [`🏆 ${L('end')}`, 'calm'] }[ph] || ['', 'calm'];
  $('#clock').textContent = clk;
  $('#clock').className = `clock ${cls}`;
  $('#map').classList.toggle('night', ph === 'night' || ph === 'fallen');
  $('#phase-sub').textContent = res.subtitle;
  const shown = res.lines.slice(0, cur.i + 1);
  const intro = res.subtitle && res.phase !== 'reaping' ? `<li class="intro">${esc(res.subtitle)}</li>` : '';
  $('#lines').innerHTML = intro + shown.map((l, k) => {
    const cls = [l.sponsor && 'sponsor', l.dead?.length && 'death', res.phase === 'fallen' && 'fallen', anim && k === shown.length - 1 && 'new'].filter(Boolean).join(' ');
    return `<li class="${cls}"><span class="avs">${l.ids.slice(0, 4).map((id) => avatar({ ...game.tributes[id], alive: true })).join('')}</span><span>${names(l.text, l.ids)}</span></li>`;
  }).join('');
  const tab = $('#tab-feed');
  tab.scrollTop = tab.scrollHeight;
  $('#step-count').textContent = res.lines.length > 1 && !['reaping', 'fallen'].includes(res.phase) ? `${cur.i + 1}/${res.lines.length}` : '';

  // Mappa: posizioni della fase, morti solo fino all'azione mostrata.
  const dead = new Set(shown.flatMap((l) => l.dead || []));
  // Al bagno di sangue sono tutti alla Cornucopia finché la fase non si chiude.
  const pos = res.phase === 'bloodbath' && !atEnd() ? f.before : f.after;
  const me = mode === 'tributo' ? pos.tributes[game.player] : null;
  map.fog(me?.alive && f.before.tributes[game.player].alive ? [me.zone, ...neighbors(game.arena, me.zone)] : null);
  map.update(pos.tributes.map((t) => ({ ...t, alive: f.before.tributes[t.id].alive && !dead.has(t.id) })), res.hazard);
  if (anim && shown.length) map.pulse(shown[shown.length - 1].ids);
  $('#hazard-banner').hidden = !res.hazard;
  if (res.hazard) $('#hazard-banner').textContent = `${FX_ICON[res.hazard.fx] || '⚠️'} ${res.hazard.name}`;

  if (mode === 'tributo') ['roster', 'factions'].forEach((k) => { document.querySelector(`[data-tab="${k}"]`).hidden = playing(game); });
  renderSide(panelSnap());
  syncButtons();
  renderChoices();
  if (atEnd()) {
    if (!f.seen) {
      f.seen = true;
      news(res);
      if (res.phase === 'fallen' && res.lines.length) cannon();
      comment(f.comments);
    } else showComment(f.comments[f.comments.length - 1], false);
  } else idleComment();
  renderRecap();
}

const CONCLUDE = { reaping: 'Al gong! →', bloodbath: 'Concludi il bagno di sangue', day: 'Concludi il giorno', night: 'Concludi la notte', fallen: 'Avanti nella notte →' };
function syncButtons() {
  $('#auto').setAttribute('aria-pressed', auto); $('#auto').textContent = auto ? '⏸ Pausa' : '▶ Auto';
  $('#voice').setAttribute('aria-pressed', voiceOn); $('#voice').textContent = voiceOn ? '🔊' : '🔇';
  if (!game || !frames.length) return;
  const phase = frames[cur.p].res.phase;
  $('#prev').disabled = cur.p === 0 && cur.i <= startIndex(frames[0]);
  $('#next').textContent = !atEnd() ? 'Avanti ▶' : atLive() && game.finished ? 'Risultati 🏆' : !atLive() ? 'Fase successiva →' : CONCLUDE[phase] || 'Avanti →';
  $('#next').classList.toggle('conclude', atEnd());
}

$('#next').addEventListener('click', () => forward());
$('#prev').addEventListener('click', back);
$('#auto').addEventListener('click', () => (auto ? stopAuto() : startAuto()));
$('#voice').addEventListener('click', () => {
  voiceOn = !voiceOn;
  if (!voiceOn) window.speechSynthesis?.cancel();
  save(); syncButtons();
});
document.addEventListener('keydown', (e) => {
  if ($('#screen-game').hidden || $('#sheet').open || e.target.matches('input, select, textarea')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); forward(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
});

// Riproduzione automatica: scorre le azioni; a fine fase aspetta il commento e poi conclude.
let autoRun = 0;
function startAuto() { auto = true; syncButtons(); autoLoop(++autoRun); }
function stopAuto() { auto = false; autoRun++; syncButtons(); }
async function autoLoop(run) {
  while (run === autoRun && !$('#screen-game').hidden) {
    if (atEnd()) { await commentDone; await sleep(900); } else await sleep(1300);
    if (run !== autoRun) return;
    if (atEnd() && atLive() && (game.finished || needsChoice())) return stopAuto();
    forward();
  }
}

function cannon() {
  const f = document.createElement('div');
  f.className = 'cannon';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 700);
}

function news(res) {
  for (const h of res.hl) {
    if (h.type === 'kill' || h.type === 'betray') h.d.forEach((d) => ticker.push(`† ${game.tributes[d].name} (D${game.tributes[d].district}) eliminato da ${h.k.map((k) => game.tributes[k].name).join(' e ')}`));
    if (h.type === 'death' || (h.type === 'hazard' && h.d.length)) (h.d || []).forEach((d) => ticker.push(`† ${game.tributes[d].name} (D${game.tributes[d].district}) ucciso dall'arena`));
    if (h.type === 'hazard') ticker.push(`Gli Strateghi scatenano: ${h.name}`);
    if (h.type === 'feast') ticker.push('Banchetto alla Cornucopia!');
    if (h.type === 'betray') ticker.push(`TRADIMENTO: ${game.tributes[h.k[0]].name} colpisce un alleato`);
    if (h.type === 'ally' && h.fid && res.phase !== 'bloodbath') ticker.push(`Nuova alleanza: «${game.factions.find((f) => f.id === h.fid)?.name}»`);
    if (h.type === 'sponsor') ticker.push(`Paracadute argentato per ${game.tributes[h.ids[0]].name}`);
  }
  ticker = ticker.slice(-14);
  const tr = $('#ticker-track');
  tr.innerHTML = [...ticker].reverse().map((t) => `<span>${esc(t)}</span>`).join('');
  tr.style.animationDuration = `${Math.max(20, tr.textContent.length / 9)}s`; // velocità di lettura costante
}

/* ---------- Pannello del mentore ---------- */
const ORDER_INFO = {
  libero: ['🎲', 'Libero', 'Si muove e agisce da solo, come gli altri tributi.'],
  nascondi: ['🙈', 'Nasconditi', 'Cerca le zone vuote ed è difficile da trovare. Il pubblico si annoia: −2 popolarità al giorno.'],
  caccia: ['🏹', 'Caccia', 'Va dove ci sono più avversari e attacca di più, ma rischia di più.'],
  alleati: ['🤝', 'Cerca alleati', 'Va verso i tributi soli e prova a stringere alleanze.'],
  provviste: ['🍖', 'Provviste', 'Va verso acqua e boschi e trova più facilmente cibo e oggetti.'],
  cornucopia: ['📯', 'Cornucopia', 'Si avvicina alla Cornucopia, una zona per turno.'],
  zona: ['📍', 'Spostati', 'Raggiunge la zona che scegli sulla mappa, una zona per turno. Utile per sfuggire ai pericoli annunciati.'],
};
let picking = null; // tributo che aspetta la scelta di una zona sulla mappa
let panelSn = null; // istantanea mostrata: niente spoiler su morti e popolarità
let mSel = null; // tributo selezionato nel pannello

function renderMentorPanel(sn = panelSn) {
  panelSn = sn;
  const on = mode === 'mentore';
  $('#mentor-panel').hidden = !on;
  ['#budget', '#sponsor-target', '#sponsor-items', '#sponsor-msg'].forEach((s) => { $(s).hidden = on || mode === 'tributo'; });
  if (!on) return;
  const view = (id) => ({ ...game.tributes[id], ...sn.tributes[id], pop: sn.pops[id] });
  if (!game.mentorIds.includes(mSel)) mSel = game.mentorIds.find((id) => view(id).alive) ?? game.mentorIds[0];
  const t = view(mSel);
  const live = t.alive && !game.finished;
  const target = t.order === 'zona' ? ` → ${esc(game.arena.zones[t.target].name)}` : '';
  const chips = game.mentorIds.map((id) => {
    const x = view(id);
    return `<button class="mchip ${id === mSel ? 'on' : ''} ${x.alive ? '' : 'out'}" data-sel="${id}">${avatar(x, 'small')}<span>${esc(x.name)}<small>${x.alive ? `📣 ${x.pop}` : '† caduto'}</small></span></button>`;
  }).join('');
  const sec = (title, body) => `<section class="msec"><h4>${title}</h4>${body}</section>`;
  $('#mentor-panel').innerHTML = `<div class="mtop"><span class="money">💰 ${game.budget}</span><small>${dayName(game.day)} · i prezzi salgono ogni giorno</small></div>
    <div class="mchips">${chips}</div>
    ${!live ? `<p class="hint">${t.alive ? 'I Giochi sono finiti.' : `${esc(t.name)} è caduto (${dayName(t.deathDay)}).`}</p>` : `
    <div class="popbar" title="Più è alta, più denaro ricevi ogni mattina"><span>Popolarità</span><span class="sbar"><i style="width:${t.pop}%"></i></span><b>${t.pop}</b></div>
    ${sec('🧭 Ordine', `<div class="orders">${Object.entries(ORDER_INFO).map(([k, [ic, label]]) => `<button class="ghost" data-order="${k}" aria-pressed="${picking === mSel ? k === 'zona' : t.order === k}">${ic} ${label}</button>`).join('')}</div>
      <p class="odesc"><b>${ORDER_INFO[t.order][1]}${target}</b> — ${ORDER_INFO[t.order][2]}</p>`)}
    ${sec('🪂 Sponsor', `<div class="spgrid">${SPONSORS.map((sp) => `<button class="ghost" data-msp="${sp.key}" ${game.budget < priceOf(game, sp.key) ? 'disabled' : ''}><span>${sp.icon} ${sp.name}</span><small>💰 ${priceOf(game, sp.key)}</small></button>`).join('')}</div>`)}`}
    ${sec('👂 Voce di corridoio', game.rumor ? `<p class="rumor">«${esc(game.rumor)}»</p>`
      : `<p class="hint">Un informatore di Capitol City ti dice cosa preparano gli Strateghi per domani.</p><button class="ghost" data-rumor ${game.finished || game.budget < rumorPrice(game) ? 'disabled' : ''}>Paga l'informatore · 💰 ${rumorPrice(game)}</button>`)}
    <p class="msg" id="mentor-msg">${picking !== null ? '📍 Clicca una zona sulla mappa.' : ''}</p>`;
}

$('#mentor-panel').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !game) return;
  let msg = '';
  if (b.dataset.sel) { mSel = +b.dataset.sel; picking = null; $('#map').classList.remove('picking'); }
  if (b.dataset.order === 'zona') { picking = mSel; $('#map').classList.add('picking'); }
  else if (b.dataset.order) { picking = null; $('#map').classList.remove('picking'); msg = setOrder(game, mSel, b.dataset.order) || ''; }
  if (b.dataset.msp) msg = sponsor(game, mSel, b.dataset.msp) || `Inviato! Il paracadute arriverà a ${game.tributes[mSel].name} al prossimo turno.`;
  if (b.hasAttribute('data-rumor')) msg = buyRumor(game).error || '';
  renderMentorPanel();
  if (msg) $('#mentor-msg').textContent = msg;
});

function pickZone(z) {
  if (picking === null) return;
  const err = setOrder(game, picking, 'zona', z);
  picking = null;
  $('#map').classList.remove('picking');
  renderMentorPanel();
  $('#mentor-msg').textContent = err || `Ordine dato: raggiungere ${game.arena.zones[z].name}.`;
}

/* ---------- Riepilogo dei giorni ---------- */
function renderRecap() {
  const seen = frames.filter((f, p) => p <= cur.p || f.seen);
  const blocks = [];
  seen.forEach((f, p) => {
    const { res } = f;
    if (res.phase === 'reaping' || res.phase === 'end') return;
    const deaths = res.lines.flatMap((l) => l.dead || []);
    const far = new Set(res.lines.filter((l) => l.far).flatMap((l) => l.dead));
    const allies = res.hl.filter((h) => h.type === 'ally' && h.fid).length;
    const chips = [
      res.hazard && `<span class="warn">${FX_ICON[res.hazard.fx] || '⚠️'} ${esc(res.hazard.name)}</span>`,
      res.hl.some((h) => h.type === 'feast') && '<span class="warn">🍽️ Banchetto</span>',
      res.hl.some((h) => h.type === 'betray') && '<span class="bad">🗡️ Tradimento</span>',
      allies && res.phase !== 'bloodbath' && `<span class="ok">⚑ ${allies} ${allies === 1 ? 'alleanza' : 'alleanze'}</span>`,
      res.phase !== 'fallen' && `<span>${res.lines.length} azioni</span>`,
    ].filter(Boolean).join('');
    if (res.phase === 'fallen') return;
    blocks.push(`<button class="recap ${p === cur.p ? 'on' : ''}" data-frame="${p}">
      <b>${esc(res.title)}</b><span class="chips">${chips}</span>
      <span class="rdeaths">${deaths.length ? deaths.map((d) => (far.has(d) ? '<span class="av ini small dead" title="Un colpo di cannone lontano">?</span>' : avatar({ ...game.tributes[d], alive: false }, 'small'))).join('') + ` <small>${deaths.length} ${deaths.length === 1 ? 'caduto' : 'caduti'}</small>` : '<small>Nessun caduto</small>'}</span></button>`);
  });
  $('#recap').innerHTML = blocks.reverse().join('') || `<p class="hint">Il riepilogo comparirà dopo «${dayName(0)}».</p>`;
}
$('#recap').addEventListener('click', (e) => { const b = e.target.closest('[data-frame]'); if (b) { jump(+b.dataset.frame); selectTab('feed'); } });

/* ---------- Commentatore ---------- */
let voices = [];
const loadVoices = () => { voices = (window.speechSynthesis?.getVoices() || []).filter((v) => v.lang?.toLowerCase().startsWith('it')); };
loadVoices();
window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);

function speak(text, host) {
  if (!voiceOn || !window.speechSynthesis) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'it-IT';
    const v = voices[host === HOSTS.claudius ? Math.min(1, voices.length - 1) : 0];
    if (v) u.voice = v;
    u.pitch = host.pitch; u.rate = host.rate;
    u.onend = u.onerror = resolve;
    speechSynthesis.speak(u);
    setTimeout(resolve, 15000); // rete di sicurezza se il browser non chiama onend
  });
}

function showComment(c, typing) {
  const box = $('#commentator');
  if (!c) return idleComment();
  const host = HOSTS[c.who];
  box.className = `commentator ${c.who}${typing ? '' : ' done'}`;
  $('#host-av').textContent = host.short;
  $('#host-av').style.background = host.color;
  $('#host-name').textContent = host.name;
  $('#host-text').textContent = typing ? '' : c.text;
}
function idleComment() {
  commentRun++;
  window.speechSynthesis?.cancel();
  $('#commentator').className = 'commentator idle';
  $('#host-av').textContent = '🎙️';
  $('#host-av').style.background = '#2a2620';
  $('#host-name').textContent = 'Studio di Capitol City';
  $('#host-text').textContent = 'Caesar e Claudius commenteranno alla fine del turno.';
}

let commentRun = 0, commentDone = Promise.resolve();
function comment(list) {
  const run = ++commentRun; // una nuova fase interrompe il commento precedente
  window.speechSynthesis?.cancel();
  commentDone = (async () => {
    for (const c of list) {
      if (run !== commentRun || $('#screen-game').hidden) return;
      showComment(c, true);
      const box = $('#commentator'), p = $('#host-text');
      void box.offsetWidth;
      const voice = speak(c.text, HOSTS[c.who]);
      for (let i = 0; i <= c.text.length && run === commentRun; i += 2) { p.textContent = c.text.slice(0, i); await sleep(18); }
      p.textContent = c.text;
      box.classList.add('done');
      await Promise.all([voice, sleep(voiceOn ? 300 : 1400)]);
    }
  })();
}

/* ---------- Pannelli ---------- */
document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) selectTab(b.dataset.tab); });
function selectTab(name) {
  document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === name));
  document.querySelectorAll('.side .tab').forEach((t) => { t.hidden = t.id !== `tab-${name}`; });
}

const hungerText = (h) => (h <= 1 ? ['Sazio', 'ok'] : h <= 2 ? ['Affamato', 'warn'] : ['Allo stremo', 'bad']);

function renderSide(sn) {
  const all = sn.tributes.map((t) => vt(sn, t.id));
  const alive = all.filter((t) => t.alive);
  $('#alive-count').textContent = `${alive.length}/${all.length} in vita`;
  $('#budget').textContent = 'Sponsor illimitati';
  renderMentorPanel(sn);
  renderGM();
  renderMe(sn);
  const targets = alive.filter((t) => game.tributes[t.id].alive);
  const curT = $('#sponsor-target').value;
  $('#sponsor-target').innerHTML = targets.map((t) => `<option value="${t.id}" ${String(t.id) === curT ? 'selected' : ''}>${esc(t.name)} (D${t.district})</option>`).join('')
    || '<option value="">Nessuno da sponsorizzare</option>';
  $('#roster').innerHTML = [...all].sort((a, b) => b.alive - a.alive || a.district - b.district).map((t) => `
    <button class="rcard ${t.alive ? '' : 'out'}" data-id="${t.id}">${avatar(t, 'small')}
      <span class="who"><b>${esc(t.name)}</b><small>D${t.district} · ${t.alive ? `${t.hurt ? '🩸 ' : ''}${t.items.map((i) => ICONS[i.cat]).join('')}${t.kills ? ` ⚔${t.kills}` : ''}` : `† ${dayName(t.deathDay)}`}</small>
      ${t.alive ? `<span class="fbar"><i style="width:${Math.max(8, 100 - t.hunger * 25)}%;background:${t.hunger >= 3 ? 'var(--red)' : t.hunger >= 2 ? 'var(--gold)' : 'var(--green)'}"></i></span>` : ''}</span></button>`).join('');
  const facs = sn.factions.map((f) => ({ f, m: snapMembers(sn, f.id) })).filter((x) => x.m.length);
  const solos = alive.filter((t) => !t.ally);
  $('#factions').innerHTML = (facs.length ? facs.map(({ f, m }) => `<div class="faction" style="--fc:${fcolor(f.id)}"><h4>${esc(f.name)} <small>${m.length} membri · 🤝 ${dayName(f.day)}</small></h4>
      <div class="mem">${m.map((t) => `<button data-id="${t.id}">${avatar(t, 'small')} ${esc(t.name)}</button>`).join('')}</div></div>`).join('') : '<p class="hint">Nessuna alleanza attiva.</p>')
    + (solos.length ? `<div class="faction" style="--fc:#8a8174"><h4>Solitari <small>${solos.length}</small></h4><div class="mem">${solos.map((t) => `<button data-id="${t.id}">${avatar(t, 'small')} ${esc(t.name)}</button>`).join('')}</div></div>` : '');
}

// Qualsiasi nome o card cliccabile apre la scheda.
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-id]');
  if (el && game && (el.closest('.side') || el.closest('.sheet') || el.closest('.awards'))) openSheet(+el.dataset.id);
});

let sheetId = null;
function openSheet(id) {
  if (mode === 'tributo' && playing(game) && id !== game.player && !$('#screen-game').hidden) {
    const t = game.tributes[id];
    $('#sheet-body').innerHTML = `<div class="sheet-head" style="--dc:${dcolor(t.district)}">${avatar({ ...t, alive: true })}<div><h3>${esc(t.name)}</h3><p>Distretto ${t.district} · voto degli Strateghi ${t.score}</p></div></div>
      <div class="sheet-body"><p class="hint">Sei nell'arena: di ${esc(t.name)} sai solo quello che hai visto con i tuoi occhi.</p></div>`;
    sheetId = id;
    if (!$('#sheet').open) $('#sheet').showModal();
    return;
  }
  // A fine partita la scheda mostra lo stato finale; durante la trasmissione, quello del momento rivisto.
  const sn = $('#screen-game').hidden ? snap() : panelSnap();
  const t = vt(sn, id);
  const f = sn.factions.find((x) => x.id === t.ally);
  const [hTxt, hCls] = hungerText(t.hunger);
  const allies = f ? snapMembers(sn, f.id).filter((m) => m.id !== id) : [];
  const killers = (t.killedBy || []).map((k) => game.tributes[k].name);
  const chips = [
    t.alive ? '<span class="ok">● In vita</span>' : `<span class="bad">† Caduto (${dayName(t.deathDay)})${killers.length ? ` · ucciso da ${esc(killers.join(' e '))}` : ''}</span>`,
    t.alive && (t.hurt ? '<span class="bad">🩸 Ferito</span>' : '<span class="ok">In salute</span>'),
    t.alive && `<span class="${hCls}">${hTxt}</span>`,
    t.alive && (f ? `<span style="color:${fcolor(f.id)}">⚑ ${esc(f.name)}</span>` : '<span>Solitario</span>'),
    game.mentorIds.includes(id) && '<span class="warn">🎖️ Il tuo tributo</span>',
  ].filter(Boolean).join('');
  const days = t.alive ? sn.day : t.deathDay;
  const canSponsor = game.tributes[id].alive && !game.finished && (mode === 'spettatore' || mode === 'stratega'); // il mentore usa il suo pannello, il tributo non si sponsorizza da solo
  $('#sheet-body').innerHTML = `
    <div class="sheet-head" style="--dc:${dcolor(t.district)}">${avatar(t)}<div><h3>${esc(t.name)}</h3>
      <p>Distretto ${t.district}${t.alive ? ` · 📍 ${esc(game.arena.zones[t.zone].name)}` : ''}</p><div class="chips">${chips}</div></div></div>
    <div class="sheet-body">
      <div class="stats"><div><b>${t.kills}</b><small>uccisioni</small></div><div><b>${days}</b><small>giorni nell'arena</small></div>${mode === 'mentore' ? `<div><b>${t.score}</b><small>voto degli Strateghi</small></div>` : `<div><b>${t.items.length}</b><small>oggetti</small></div>`}</div>
      ${mode === 'mentore' ? `<h4>Caratteristiche</h4>${STATS.map((k) => `<div class="srow"><span>${STAT_LABEL[k]}</span><span class="sbar"><i style="width:${t.stats[k] * 10}%"></i></span><b>${t.stats[k]}</b></div>`).join('')}
      <div class="srow"><span>📣 Popolarità</span><span class="sbar"><i style="width:${sn.pops[id]}%"></i></span><b>${sn.pops[id]}</b></div>` : ''}
      <h4>Inventario</h4><div class="inv">${t.items.length ? t.items.map((i) => `<span>${ICONS[i.cat]} ${esc(i.name)}</span>`).join('') : '<span class="hint">Vuoto</span>'}</div>
      ${t.alive ? `<h4>Alleati</h4><div class="inv">${allies.length ? allies.map((a) => `<span class="linkname" data-id="${a.id}">${esc(a.name)}</span>`).join('') : '<span class="hint">Nessuno: combatte da solo</span>'}</div>` : ''}
      ${t.victims.length ? `<h4>Vittime</h4><div class="inv">${t.victims.map((v) => `<span class="linkname" data-id="${v}">† ${esc(game.tributes[v].name)}</span>`).join('')}</div>` : ''}
      ${canSponsor ? `<h4>Sponsor</h4><div class="items">${SPONSORS.map((s) => `<button class="ghost" data-quick="${s.key}">${s.icon} ${s.name}${mode === 'mentore' ? ` <small>${s.cost}</small>` : ''}</button>`).join('')}</div><p class="msg" id="quick-msg"></p>` : ''}
      <h4>Cronologia</h4><ul class="history">${game.tributes[id].log.slice(0, t.logLen).map((l) => `<li><small>${esc(l.label)}</small>${names(l.text, l.ids)}</li>`).join('') || '<li>Nessun evento ancora.</li>'}</ul>
    </div>`;
  sheetId = id;
  if (!$('#sheet').open) $('#sheet').showModal();
}
$('#sheet-close').addEventListener('click', (e) => { e.stopPropagation(); $('#sheet').close(); });
$('#sheet').addEventListener('click', (e) => {
  if (e.target === $('#sheet')) $('#sheet').close(); // clic fuori dalla scheda
  const q = e.target.closest('[data-quick]');
  if (q) {
    const err = sponsor(game, sheetId, q.dataset.quick);
    $('#quick-msg').textContent = err || 'Inviato! Arriverà al prossimo turno.';
    renderSide(panelSnap());
  }
});

$('#sponsor-items').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sp]');
  if (!b || !game) return;
  const id = parseInt($('#sponsor-target').value, 10);
  const err = Number.isNaN(id) ? 'Scegli un tributo.' : sponsor(game, id, b.dataset.sp);
  $('#sponsor-msg').textContent = err || `Inviato! Il paracadute arriverà a ${game.tributes[id].name} al prossimo turno.`;
  renderSide(panelSnap());
});
/* ---------- Regia dello Stratega ---------- */
let gmSel = null, gmAim = false, gmMsg = '', gmMsgFor = '';
const nextLabel = () => (game.next === 'day' || game.next === 'bloodbath' || game.next === 'reaping' ? phaseLabel(game.phases, 'day', game.day + 1) : phaseLabel(game.phases, 'night', game.day));

function renderGM() {
  if (mode !== 'stratega' || !game) return;
  if (gmMsg) gmMsgFor ||= nextLabel();
  const hz = game.arena.hazards;
  const queued = game.queue.map((q, i) => {
    const what = q.type === 'feast' ? '🍽️ Banchetto alla Cornucopia'
      : `${FX_ICON[hz[q.index].fx] || '⚠️'} ${esc(hz[q.index].name)} → ${q.target !== null ? `🎯 insegue ${esc(game.tributes[q.target].name)}` : q.zone !== null ? esc(game.arena.zones[q.zone].name) : 'zona a caso'}`;
    return `<li><span>${what}</span><button class="ghost" data-unq="${i}" title="Annulla" aria-label="Annulla">✕</button></li>`;
  }).join('');
  const full = game.queue.filter((q) => q.type === 'hazard').length >= MAX_QUEUE;
  const sec = (title, body) => `<section class="msec"><h4>${title}</h4>${body}</section>`;
  const help = gmSel === null ? 'Scegli un pericolo, poi passa sulla mappa: vedrai dove colpirà. Clicca per piazzarlo.'
    : gmAim ? '🎯 Clicca il tributo da inseguire. Esc per annullare.' : 'Clicca una zona evidenziata sulla mappa. Esc per annullare.';
  $('#gm-panel').innerHTML = sec('⚡ Pericoli', `<div class="gm-haz">${hz.map((h, i) => (!game.hazardOn.includes(i) ? '' : `<button class="ghost" data-h="${i}" aria-pressed="${gmSel === i}" ${full || game.finished ? 'disabled' : ''}>${FX_ICON[h.fx] || '⚠️'} ${esc(h.name)}</button>`)).join('') || '<p class="hint">Tutti i pericoli di quest\'arena sono spenti in questa edizione.</p>'}</div>
      <button class="ghost aim" data-aim aria-pressed="${gmAim}" ${game.targetUsed || game.finished ? 'disabled' : ''}>${game.targetUsed ? '🎯 Bersaglio già usato in questa edizione' : '🎯 Prendi di mira un tributo (una volta sola)'}</button>
      <p class="hint">${help}</p>`)
    + sec(`📋 In programma · ${esc(nextLabel())}`, `${queued ? `<ul class="gm-list">${queued}</ul>` : '<p class="hint">Niente: decideranno gli altri Strateghi.</p>'}
      <button class="ghost wide" data-feast ${!feastReady(game.events.feast) || game.feastDone || game.queue.some((q) => q.type === 'feast') || game.finished ? 'disabled' : ''}>🍽️ ${game.feastDone ? `«${feastName()}» c'è già stato` : `Indici «${feastName()}»`}</button>
      <p class="msg">${gmMsgFor === nextLabel() ? esc(gmMsg) : ''}</p>`)
    + '<section class="msec"><h4>🪂 Sponsor</h4></section>';
  map.setPlanned(game.queue.filter((q) => q.type === 'hazard').map((q) => [q.target !== null ? game.tributes[q.target].zone : q.zone, hz[q.index].fx]).filter(([z]) => z !== null));
}

function gmPlace(opts) {
  gmMsgFor = '';
  gmMsg = queueHazard(game, gmSel, opts) || `${game.arena.hazards[gmSel].name}: in programma per ${nextLabel()}.`;
  gmStop();
}
function gmStop() { gmSel = null; gmAim = false; map.setPlacing(null); renderGM(); }
function gmArm() {
  if (gmSel === null) return map.setPlacing(null);
  map.setPlacing({ fx: game.arena.hazards[gmSel].fx, allowed: allowedZones(game, gmSel), target: gmAim,
    onPlace: (zone) => gmPlace({ zone }), onTarget: (target) => gmPlace({ target }) });
}
$('#gm-panel').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  gmMsg = ''; gmMsgFor = '';
  if (b.dataset.h) gmSel = gmSel === +b.dataset.h ? null : +b.dataset.h;
  if (b.hasAttribute('data-aim')) gmAim = !gmAim;
  if (b.dataset.unq) unqueue(game, +b.dataset.unq);
  if (b.hasAttribute('data-feast')) { gmMsg = queueFeast(game) || `«${phaseLabel(game.phases, 'feast')}» indetto per ${nextLabel()}.`; }
  gmArm();
  renderGM();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && gmSel !== null) gmStop(); });

/* ---------- Modalità Tributo: scelte, nebbia, pannello "Tu" ---------- */
const needsChoice = () => mode === 'tributo' && playing(game) && playerOptions(game).length > 0;
let choosingZone = null;

// Il tributo vede solo la sua zona e quelle vicine: il resto della cronaca resta un colpo di cannone lontano.
function fogRes(res, before, after) {
  if (mode !== 'tributo' || ['reaping', 'fallen', 'end'].includes(res.phase) || !before.tributes[game.player].alive) return res;
  const p = game.player, vis = new Set();
  [before.tributes[p].zone, after.tributes[p].zone].forEach((z) => { vis.add(z); neighbors(game.arena, z).forEach((n) => vis.add(n)); });
  const seen = (id) => id === p || vis.has(after.tributes[id].zone) || vis.has(before.tributes[id].zone);
  const lines = [];
  for (const l of res.lines) {
    if (l.ids.some(seen)) lines.push(l);
    else if (l.dead?.length) lines.push({ text: '💥 Un colpo di cannone risuona in lontananza.', ids: [], dead: l.dead, far: true });
  }
  if (!lines.length) lines.push({ text: 'Intorno a te, l\'arena tace.', ids: [] });
  const hl = res.hl.filter((h) => !['kill', 'betray', 'death', 'ally', 'sponsor'].includes(h.type) || [...(h.k || []), ...(h.d || []), ...(h.ids || [])].some(seen));
  return { ...res, lines, hl };
}

function renderChoices() {
  const box = $('#choices');
  const show = needsChoice() && atLive() && atEnd();
  box.hidden = !show;
  $('#next').hidden = show;
  if (!show) { if (choosingZone) { choosingZone = null; map.setPlacing(null); } return; }
  const sc = sceneInfo(game);
  const head = sc ? `<b>${sc.title === 'Incontro' ? '⚠️ Incontro' : `${FX_ICON[sc.fx] || '⚠️'} ${esc(sc.title)}`}</b> ${esc(sc.text)}`
    : game.next === 'bloodbath' ? '<b>⏳ Sessanta secondi.</b> Sei sulla piastra di lancio, la Cornucopia davanti a te. Al gong, cosa fai?'
      : `<b>${game.next === 'day' ? `☀️ ${esc(phaseLabel(game.phases, 'day', game.day + 1))}` : `🌙 ${esc(phaseLabel(game.phases, 'night', game.day))}`}</b> Sei ${esc(atZone(game.arena.zones[game.tributes[game.player].zone].name))}. Cosa fai?`;
  const risk = (n) => `<span class="risk r${n}" title="Rischio">${['Sicuro', 'Basso', 'Medio', 'Alto'][n]}</span>`;
  box.innerHTML = `<p class="chead">${head}</p>${choosingZone ? '<p class="hint">📍 Clicca una zona evidenziata sulla mappa. <button class="ghost" data-cancel>Annulla</button></p>' : ''}
    <div class="cgrid">${playerOptions(game).map((o) => `<button class="choice" data-choice="${o.key}" aria-pressed="${choosingZone === o.key}"><span class="cic">${o.icon}</span><span><b>${esc(o.label)}</b><small>${esc(o.desc)}</small></span>${risk(o.risk)}</button>`).join('')}</div>`;
}

function choose(key, arg = null) {
  choosingZone = null;
  map.setPlacing(null);
  stopAuto();
  if (game.scenes.length) newFrame(() => resolveScene(game, key));
  else { const err = act(game, key, arg); if (err) return renderChoices(); newFrame(); }
  cur = { p: frames.length - 1, i: startIndex(frames[frames.length - 1]) };
  render(true);
}
$('#choices').addEventListener('click', (e) => {
  if (e.target.closest('[data-cancel]')) { choosingZone = null; map.setPlacing(null); return renderChoices(); }
  const b = e.target.closest('[data-choice]');
  if (!b) return;
  const o = playerOptions(game).find((x) => x.key === b.dataset.choice);
  if (!o) return;
  if (o.zones) {
    choosingZone = o.key;
    map.setPlacing({ fx: 'move', allowed: o.zones, onPlace: (z) => choose(o.key, z) });
    return renderChoices();
  }
  choose(o.key);
});

function renderMe(sn) {
  const on = mode === 'tributo';
  $('#me-panel').hidden = !on;
  if (!on) return;
  const t = vt(sn, game.player), live = atLive() && atEnd() && playing(game);
  const bar = (label, v, cls = '') => `<div class="popbar ${cls}"><span>${label}</span><span class="sbar"><i style="width:${Math.max(0, v)}%"></i></span><b>${Math.round(Math.max(0, v))}</b></div>`;
  const f = sn.factions.find((x) => x.id === t.ally);
  const allies = f ? snapMembers(sn, f.id).filter((m) => m.id !== t.id) : [];
  const second = game.saveChance === 0 ? 'nessuna (Difficile)' : game.saved ? 'già usata' : `possibile (${Math.round(game.saveChance * 100)}%)`;
  const usable = { medicina: 'Curati', cibo: 'Mangia', acqua: 'Bevi' };
  $('#me-panel').innerHTML = `<div class="thead" style="--dc:${dcolor(t.district)}">${avatar(t)}<div><b>${esc(t.name)}</b><small>${t.alive ? `📍 ${esc(game.arena.zones[t.zone].name)}` : `† Caduto (${dayName(t.deathDay)})`}</small></div></div>
    ${t.alive ? `${bar(t.hurt ? '🩸 Salute' : '❤️ Salute', t.hurt ? 35 : 100, t.hurt ? 'bad' : '')}${bar('🍖 Sazietà', 100 - t.hunger * 22, t.hunger >= 3 ? 'bad' : '')}${bar('⚡ Energia', t.energy, t.energy < 30 ? 'bad' : '')}${bar('📣 Popolarità', sn.pops[t.id])}` : ''}
    <section class="msec"><h4>🎒 Inventario</h4>${t.items.length ? `<ul class="gm-list">${t.items.map((i) => `<li><span>${ICONS[i.cat]} ${esc(i.name)}</span>${live && usable[i.cat] ? `<button class="ghost" data-use="${i.cat}">${usable[i.cat]}</button>` : ''}</li>`).join('')}</ul>` : '<p class="hint">Vuoto. Cerca provviste o conquista il favore del pubblico: gli sponsor arrivano da soli.</p>'}
      <p class="msg" id="me-msg"></p></section>
    <section class="msec"><h4>🤝 Alleati</h4>${allies.length ? `<div class="inv">${allies.map((a) => `<span>${esc(a.name)}</span>`).join('')}</div>` : '<p class="hint">Nessuno.</p>'}</section>
    <section class="msec"><h4>🎯 Caratteristiche</h4>${STATS.map((k) => `<div class="srow"><span>${STAT_LABEL[k]}</span><span class="sbar"><i style="width:${t.stats[k] * 10}%"></i></span><b>${t.stats[k]}</b></div>`).join('')}
      <p class="hint">Seconda possibilità: ${second}.</p></section>`;
}
$('#me-panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-use]');
  if (!b) return;
  const msg = useItem(game, b.dataset.use);
  frames[frames.length - 1].after = snap(); // l'oggetto usato si vede subito
  renderSide(panelSnap());
  $('#me-msg').textContent = msg;
});

/* ---------- Fine ---------- */
function showEnd() {
  window.speechSynthesis?.cancel();
  const w = game.tributes[game.winner];
  const brand = game.brand ? `<p class="edbrand">${gameEd.logo ? `<img class="edlogo big" src="${esc(gameEd.logo)}" alt="">` : ''}${esc(game.brand)}</p>` : '';
  $('#winner').innerHTML = brand + (w ? `<span class="crown">👑</span>${avatar(w, 'big')}<h2>${esc(w.name)}</h2><p>Distretto ${w.district} · ${w.kills} uccisioni · ${game.day} giorni nell'arena</p>
    ${mode === 'tributo' ? `<p class="verdict">${w.id === game.player ? 'Hai vinto gli Hunger Games! Torni a casa da vincitore 🎉' : `${esc(game.tributes[game.player].name)} non ce l'ha fatta.`}</p>` : ''}
    ${mode === 'mentore' ? `<p class="verdict">${game.mentorIds.includes(w.id) ? 'Il tuo tributo è tornato a casa! Il Distretto ' + w.district + ' festeggia 🎉' : 'Nessuno dei tuoi tributi ce l\'ha fatta.'}</p>` : ''}` : '<h2>Nessun vincitore</h2>');
  const top = [...game.tributes].sort((a, b) => b.kills - a.kills)[0];
  const first = game.tributes[game.deathOrder[0]];
  const runner = game.tributes[game.deathOrder[game.deathOrder.length - 1]];
  const award = (label, t, extra) => (t ? `<div class="award" data-id="${t.id}">${avatar(t, 'small')}<div><small>${label}</small><b>${esc(t.name)}</b> ${extra}</div></div>` : '');
  $('#awards').innerHTML = award('Il più letale', top, `· ${top.kills} uccisioni`) + award('Secondo posto', runner, `· D${runner?.district}`) + award('Prima vittima', first, `· D${first?.district}`);
  const order = [game.winner, ...[...game.deathOrder].reverse()].filter((x) => x !== null);
  $('#ranking').innerHTML = order.map((id, i) => {
    const t = game.tributes[id];
    const by = t.killedBy?.length ? t.killedBy.map((k) => esc(game.tributes[k].name)).join(', ') : (t.alive ? '—' : 'l\'arena');
    return `<tr style="animation-delay:${Math.min(i, 24) * 0.03}s"><td>${i + 1}</td><td>${avatar(t, 'small')} ${esc(t.name)}</td><td>${t.district}</td><td>${t.kills}</td><td>${by}</td><td>${t.alive ? '—' : dayName(t.deathDay)}</td></tr>`;
  }).join('');
  show('end');
  const lost = (mode === 'tributo' && game.winner !== game.player) || (mode === 'mentore' && !game.mentorIds.includes(game.winner));
  if (w && !lost) confetti();
}

function confetti() {
  const colors = ['#f6dd8a', '#e0b354', '#fff6d6', '#e0453a', '#4fc3f7'];
  for (let i = 0; i < 80; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.cssText = `left:${Math.random() * 100}vw;background:${colors[i % 5]};--dx:${(Math.random() - .5) * 300}px;animation-duration:${2.5 + Math.random() * 2.5}s;animation-delay:${Math.random() * 0.8}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 6000);
  }
}

show('mode');
syncButtons();
