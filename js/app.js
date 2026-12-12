// Interfaccia: schermate, cast, immagini, trasmissione, scheda tributo.
import { PRESETS, ARENAS, SPONSORS, DISTRICT_COLORS } from './data.js?v=3';
import { createGame, step, sponsor, queueHazard, queueFeast, aliveList, members, factionOf, zoneOf } from './engine.js?v=3';
import { arenaSVG, mountMap, FACTION_COLORS } from './map.js?v=3';
import { commentary, HOSTS } from './commentary.js?v=3';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dcolor = (d) => DISTRICT_COLORS[(d - 1) % 12];
const fcolor = (fid) => FACTION_COLORS[(fid - 1) % FACTION_COLORS.length];
const ICONS = Object.fromEntries(SPONSORS.map((s) => [s.key, s.icon]));
const dayName = (d) => (d ? `giorno ${d}` : 'bagno di sangue');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MODES = [
  { id: 'spettatore', icon: '📺', name: 'Spettatore', desc: 'Goditi lo spettacolo da Capitol City.', pts: ['La storia scorre turno dopo turno', 'Sponsor gratis a chi vuoi'] },
  { id: 'stratega', icon: '🎛️', name: 'Stratega', desc: 'Siedi nella sala di controllo dell\'arena.', pts: ['Scateni pericoli zona per zona', 'Indici il banchetto', 'Sponsor gratis'] },
  { id: 'mentore', icon: '🎖️', name: 'Mentore', desc: 'Un solo tributo. Riportalo a casa.', pts: ['Budget limitato', 'Cresce con le imprese del tuo tributo', 'Sponsor solo per lui o lei'] },
];

const saved = JSON.parse(localStorage.getItem('hg-settings') || '{}');
let mode = saved.mode || 'spettatore';
let arenaId = saved.arenaId || ARENAS[0].id;
let voiceOn = !!saved.voice;
let mentorId = 0;
let cast = loadCast();
let selected = null; // card su cui incollare con Ctrl+V
let game = null, map = null, revealing = null, auto = false, autoTimer = null, ticker = [];

function loadCast() {
  try { const c = JSON.parse(localStorage.getItem('hg-cast')); if (Array.isArray(c) && c.length) return c.map(clean); } catch { /* cast corrotto: si riparte dal predefinito */ }
  return PRESETS.e74.tributes.map((t) => ({ ...t, img: null }));
}
function save() {
  localStorage.setItem('hg-settings', JSON.stringify({ mode, arenaId, voice: voiceOn }));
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

function show(name) {
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== `screen-${name}`; });
  document.querySelectorAll('#steps li').forEach((li) => li.classList.toggle('on', li.dataset.step === name));
  document.body.classList.toggle('ingame', name === 'game');
  if (name === 'setup') renderSetup();
  if (name !== 'game') stopAuto();
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));

function avatar(t, cls = '') {
  const style = `--dc:${dcolor(t.district)}`;
  const dead = t.alive === false ? ' dead' : '';
  if (t.img) return `<img class="av ${cls}${dead}" src="${esc(t.img)}" alt="" style="${style}">`;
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
  renderMentor();
}
function renderMentor() {
  $('#mentor-pick').hidden = mode !== 'mentore';
  mentorId = Math.min(mentorId, cast.length - 1);
  $('#mentor-select').innerHTML = cast.map((t, i) => `<option value="${i}" ${i === mentorId ? 'selected' : ''}>${esc(t.name)} — Distretto ${t.district}</option>`).join('');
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
  const isUrl = typeof src === 'string';
  if (isUrl && !/^https?:\/\//.test(src)) return alert('Link non valido.');
  try {
    const img = new Image();
    if (isUrl) img.crossOrigin = 'anonymous';
    img.src = isUrl ? src : URL.createObjectURL(src);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 160, 160);
    cast[i].img = c.toDataURL('image/jpeg', 0.85);
  } catch {
    if (!isUrl) return alert('Questo file non sembra un\'immagine.');
    // Il sito non permette di copiare l'immagine: teniamo il link così com'è (potrebbe smettere di funzionare).
    cast[i].img = src;
  }
  save(); renderSetup();
}

$('#arenas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-arena]');
  if (b) { arenaId = b.dataset.arena; save(); renderSetup(); }
});
$('#mentor-select').addEventListener('change', (e) => { mentorId = +e.target.value; });

/* ---------- Trasmissione ---------- */
$('#start').addEventListener('click', startGame);
$('#replay').addEventListener('click', startGame);
$('#quit').addEventListener('click', () => { if (confirm('Abbandonare la partita?')) { window.speechSynthesis?.cancel(); show('setup'); } });

function startGame() {
  const arena = ARENAS.find((a) => a.id === arenaId);
  game = createGame({ tributes: cast.map((t) => ({ ...t, name: t.name.trim() || 'Tributo' })), arena, mode, mentorId });
  map = mountMap($('#map'), game, openSheet);
  if (mode === 'mentore') map.mark(mentorId);
  $('#tab-gm').hidden = mode !== 'stratega';
  $('#gm-hazards').innerHTML = arena.hazards.map((h, i) => `<button data-h="${i}" class="ghost">${FX_ICON[h.fx] || '⚠️'} ${esc(h.name)}</button>`).join('');
  $('#sponsor-items').innerHTML = SPONSORS.map((s) => `<button data-sp="${s.key}" class="ghost">${s.icon} ${s.name}${mode === 'mentore' ? ` <small>${s.cost}</small>` : ''}</button>`).join('');
  $('#sponsor-msg').textContent = $('#gm-msg').textContent = '';
  ticker = [`Benvenuti agli Hunger Games: ${arena.name}`];
  selectTab('feed');
  show('game');
  next();
}
const FX_ICON = { fog: '🌫️', fire: '🔥', water: '🌊', beasts: '🐺', storm: '⚡', cold: '❄️', poison: '☠️', quake: '🪨', blood: '🩸' };

$('#next').addEventListener('click', () => { if (revealing) { revealing.skip = true; revealing.wake?.(); } else if (game.finished) showEnd(); else next(); });
$('#auto').addEventListener('click', () => { auto ? stopAuto() : startAuto(); });
$('#voice').addEventListener('click', () => {
  voiceOn = !voiceOn;
  if (!voiceOn) window.speechSynthesis?.cancel();
  save(); syncButtons();
});
function startAuto() { auto = true; syncButtons(); if (!revealing && !game.finished) next(); }
function stopAuto() { auto = false; clearTimeout(autoTimer); syncButtons(); }
function syncButtons() {
  $('#auto').setAttribute('aria-pressed', auto); $('#auto').textContent = auto ? '⏸' : '▶';
  $('#voice').setAttribute('aria-pressed', voiceOn); $('#voice').textContent = voiceOn ? '🔊' : '🔇';
  $('#next').textContent = revealing ? 'Salta ⏭' : game?.finished ? 'Risultati →' : 'Avanti →';
}

async function next() {
  clearTimeout(autoTimer);
  commentRun++;
  window.speechSynthesis?.cancel();
  const res = step(game);
  const ph = $('.phase');
  ph.classList.remove('anim'); void ph.offsetWidth; ph.classList.add('anim');
  $('#phase-title').textContent = res.title;
  $('#phase-sub').textContent = res.subtitle;
  $('#lines').innerHTML = '';
  $('#commentator').hidden = true;
  const dying = res.lines.flatMap((l) => l.dead || []);
  map.update(res.hazard, { keepAlive: dying });
  $('#hazard-banner').hidden = !res.hazard;
  if (res.hazard) $('#hazard-banner').textContent = `${FX_ICON[res.hazard.fx] || '⚠️'} ${res.hazard.name}`;
  if (res.phase === 'fallen' && res.lines.length) cannon();
  news(res);

  // Gli eventi entrano uno alla volta; "Salta" li mostra tutti.
  revealing = { skip: false };
  syncButtons();
  const delay = res.phase === 'reaping' ? 40 : auto ? 1100 : 650;
  if (res.subtitle && res.phase !== 'reaping') addLine(`<li class="intro">${esc(res.subtitle)}</li>`);
  for (const l of res.lines) {
    const cls = [l.sponsor && 'sponsor', l.dead?.length && 'death', res.phase === 'fallen' && 'fallen'].filter(Boolean).join(' ');
    addLine(`<li class="${cls}"><span class="avs">${l.ids.slice(0, 4).map((id) => avatar(res.phase === 'fallen' ? { ...game.tributes[id], alive: true } : game.tributes[id])).join('')}</span><span>${names(l.text, l.ids)}</span></li>`);
    map.pulse(l.ids);
    if (l.dead?.length) map.kill(l.dead);
    if (!revealing.skip) await new Promise((r) => { revealing.wake = r; setTimeout(r, delay); });
  }
  map.update(res.hazard);
  revealing = null;
  syncButtons();
  renderSide();
  await comment(commentary(res, game));
  if (auto && !game.finished) autoTimer = setTimeout(() => { if (auto && !revealing) next(); }, 1200);
  if (game.finished) stopAuto();
}

function addLine(html) {
  const ul = $('#lines');
  ul.insertAdjacentHTML('beforeend', html);
  const tab = $('#tab-feed');
  tab.scrollTop = tab.scrollHeight;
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
  $('#ticker-track').innerHTML = [...ticker].reverse().map((t) => `<span>${esc(t)}</span>`).join('');
}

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

let commentRun = 0;
async function comment(list) {
  const box = $('#commentator');
  const run = ++commentRun; // un nuovo turno interrompe il commento precedente
  window.speechSynthesis?.cancel();
  for (const c of list) {
    if (run !== commentRun || $('#screen-game').hidden) return;
    const host = HOSTS[c.who];
    box.hidden = false;
    box.className = `commentator ${c.who}`;
    void box.offsetWidth;
    $('#host-av').textContent = host.short;
    $('#host-av').style.background = host.color;
    $('#host-name').textContent = host.name;
    const p = $('#host-text');
    p.textContent = '';
    const voice = speak(c.text, host);
    for (let i = 0; i <= c.text.length && run === commentRun; i += 2) { p.textContent = c.text.slice(0, i); await sleep(18); }
    p.textContent = c.text;
    box.classList.add('done');
    await Promise.all([voice, sleep(voiceOn ? 300 : 1600)]);
  }
}

/* ---------- Pannelli ---------- */
document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) selectTab(b.dataset.tab); });
function selectTab(name) {
  document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === name));
  document.querySelectorAll('.side .tab').forEach((t) => { t.hidden = t.id !== `tab-${name}`; });
}

const hungerText = (h) => (h <= 1 ? ['Sazio', 'ok'] : h <= 2 ? ['Affamato', 'warn'] : ['Allo stremo', 'bad']);

function renderSide() {
  const alive = aliveList(game);
  $('#alive-count').textContent = `${alive.length}/${game.tributes.length} in vita`;
  $('#budget').textContent = mode === 'mentore' ? `Budget: ${game.budget} 🪙` : 'Sponsor illimitati';
  const targets = mode === 'mentore' ? alive.filter((t) => t.id === game.mentorId) : alive;
  const cur = $('#sponsor-target').value;
  $('#sponsor-target').innerHTML = targets.map((t) => `<option value="${t.id}" ${String(t.id) === cur ? 'selected' : ''}>${esc(t.name)} (D${t.district})</option>`).join('')
    || '<option value="">Nessuno da sponsorizzare</option>';
  $('#roster').innerHTML = [...game.tributes].sort((a, b) => b.alive - a.alive || a.district - b.district).map((t) => `
    <button class="rcard ${t.alive ? '' : 'out'}" data-id="${t.id}">${avatar(t, 'small')}
      <span class="who"><b>${esc(t.name)}</b><small>D${t.district} · ${t.alive ? `${t.hurt ? '🩸 ' : ''}${t.items.map((i) => ICONS[i.cat]).join('')}${t.kills ? ` ⚔${t.kills}` : ''}` : `† ${dayName(t.deathDay)}`}</small>
      ${t.alive ? `<span class="fbar"><i style="width:${Math.max(8, 100 - t.hunger * 25)}%;background:${t.hunger >= 3 ? 'var(--red)' : t.hunger >= 2 ? 'var(--gold)' : 'var(--green)'}"></i></span>` : ''}</span></button>`).join('');
  const facs = game.factions.map((f) => ({ f, m: members(game, f.id) })).filter((x) => x.m.length);
  const solos = alive.filter((t) => !t.ally);
  $('#factions').innerHTML = (facs.length ? facs.map(({ f, m }) => `<div class="faction" style="--fc:${fcolor(f.id)}"><h4>${esc(f.name)} <small>${m.length} membri · dal ${f.day ? `giorno ${f.day}` : 'bagno di sangue'}</small></h4>
      <div class="mem">${m.map((t) => `<button data-id="${t.id}">${avatar(t, 'small')} ${esc(t.name)}</button>`).join('')}</div></div>`).join('') : '<p class="hint">Nessuna alleanza attiva.</p>')
    + (solos.length ? `<div class="faction" style="--fc:#8a8174"><h4>Solitari <small>${solos.length}</small></h4><div class="mem">${solos.map((t) => `<button data-id="${t.id}">${avatar(t, 'small')} ${esc(t.name)}</button>`).join('')}</div></div>` : '');
}

// Qualsiasi nome o card cliccabile apre la scheda.
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-id]');
  if (el && game && (el.closest('.side') || el.closest('.sheet') || el.closest('.awards'))) openSheet(+el.dataset.id);
});

function openSheet(id) {
  const t = game.tributes[id];
  const f = factionOf(game, t);
  const [hTxt, hCls] = hungerText(t.hunger);
  const allies = f ? members(game, f.id).filter((m) => m.id !== id) : [];
  const killers = (t.killedBy || []).map((k) => game.tributes[k].name);
  const chips = [
    t.alive ? '<span class="ok">● In vita</span>' : `<span class="bad">† Caduto ${t.deathDay ? 'il giorno ' + t.deathDay : 'al bagno di sangue'}${killers.length ? ` · ucciso da ${esc(killers.join(' e '))}` : ''}</span>`,
    t.alive && (t.hurt ? '<span class="bad">🩸 Ferito</span>' : '<span class="ok">In salute</span>'),
    t.alive && `<span class="${hCls}">${hTxt}</span>`,
    t.alive && (f ? `<span style="color:${fcolor(f.id)}">⚑ ${esc(f.name)}</span>` : '<span>Solitario</span>'),
    mode === 'mentore' && id === game.mentorId && '<span class="warn">🎖️ Il tuo tributo</span>',
  ].filter(Boolean).join('');
  const days = t.alive ? game.day : t.deathDay;
  $('#sheet-body').innerHTML = `
    <div class="sheet-head" style="--dc:${dcolor(t.district)}">${avatar(t)}<div><h3>${esc(t.name)}</h3>
      <p>Distretto ${t.district}${t.alive ? ` · 📍 ${esc(zoneOf(game, t).name)}` : ''}</p><div class="chips">${chips}</div></div></div>
    <div class="sheet-body">
      <div class="stats"><div><b>${t.kills}</b><small>uccisioni</small></div><div><b>${days}</b><small>giorni nell'arena</small></div><div><b>${t.items.length}</b><small>oggetti</small></div></div>
      <h4>Inventario</h4><div class="inv">${t.items.length ? t.items.map((i) => `<span>${ICONS[i.cat]} ${esc(i.name)}</span>`).join('') : '<span class="hint">Vuoto</span>'}</div>
      ${t.alive ? `<h4>Alleati</h4><div class="inv">${allies.length ? allies.map((a) => `<span class="linkname" data-id="${a.id}">${esc(a.name)}</span>`).join('') : '<span class="hint">Nessuno: combatte da solo</span>'}</div>` : ''}
      ${t.victims.length ? `<h4>Vittime</h4><div class="inv">${t.victims.map((v) => `<span class="linkname" data-id="${v}">† ${esc(game.tributes[v].name)}</span>`).join('')}</div>` : ''}
      ${t.alive && !game.finished && (mode !== 'mentore' || id === game.mentorId) ? `<h4>Sponsor</h4><div class="items">${SPONSORS.map((s) => `<button class="ghost" data-quick="${s.key}">${s.icon} ${s.name}${mode === 'mentore' ? ` <small>${s.cost}</small>` : ''}</button>`).join('')}</div><p class="msg" id="quick-msg"></p>` : ''}
      <h4>Cronologia</h4><ul class="history">${t.log.map((l) => `<li><small>${esc(l.label)}</small>${names(l.text, l.ids)}</li>`).join('') || '<li>Nessun evento ancora.</li>'}</ul>
    </div>`;
  $('#sheet').dataset.id = id;
  if (!$('#sheet').open) $('#sheet').showModal();
}
$('#sheet-close').addEventListener('click', () => $('#sheet').close());
$('#sheet').addEventListener('click', (e) => {
  if (e.target === $('#sheet')) $('#sheet').close(); // clic fuori dalla scheda
  const q = e.target.closest('[data-quick]');
  if (q) {
    const id = +$('#sheet').dataset.id;
    const err = sponsor(game, id, q.dataset.quick);
    $('#quick-msg').textContent = err || 'Inviato! Arriverà al prossimo turno.';
    renderSide();
  }
});

$('#sponsor-items').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sp]');
  if (!b || !game) return;
  const id = parseInt($('#sponsor-target').value, 10);
  const err = Number.isNaN(id) ? 'Scegli un tributo.' : sponsor(game, id, b.dataset.sp);
  $('#sponsor-msg').textContent = err || `Inviato! Il paracadute arriverà a ${game.tributes[id].name} al prossimo turno.`;
  renderSide();
});
$('#gm-hazards').addEventListener('click', (e) => {
  const b = e.target.closest('[data-h]');
  if (!b) return;
  queueHazard(game, +b.dataset.h);
  $('#gm-msg').textContent = `${game.arena.hazards[b.dataset.h].name}: in arrivo al prossimo turno.`;
});
$('#gm-feast').addEventListener('click', () => {
  if (game.feastDone) { $('#gm-msg').textContent = 'Il banchetto c\'è già stato.'; return; }
  queueFeast(game);
  $('#gm-msg').textContent = 'Banchetto indetto per il prossimo turno.';
});

/* ---------- Fine ---------- */
function showEnd() {
  window.speechSynthesis?.cancel();
  const w = game.tributes[game.winner];
  $('#winner').innerHTML = w ? `<span class="crown">👑</span>${avatar(w, 'big')}<h2>${esc(w.name)}</h2><p>Distretto ${w.district} · ${w.kills} uccisioni · ${game.day} giorni nell'arena</p>
    ${mode === 'mentore' ? `<p class="verdict">${w.id === game.mentorId ? 'Il tuo tributo è tornato a casa! 🎉' : 'Il tuo tributo non ce l\'ha fatta.'}</p>` : ''}` : '<h2>Nessun vincitore</h2>';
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
  confetti();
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
