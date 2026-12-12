// Interfaccia: schermate, cast, immagini, partita.
import { PRESETS, ARENAS, SPONSORS, DISTRICT_COLORS } from './data.js';
import { createGame, step, sponsor, queueHazard, queueFeast, aliveList } from './engine.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MODES = [
  { id: 'spettatore', name: 'Spettatore', desc: 'Guarda i Giochi svolgersi turno dopo turno. Puoi mandare sponsor gratis a chi vuoi.' },
  { id: 'stratega', name: 'Stratega', desc: 'Controlli l\'arena: scateni pericoli, indici il banchetto e mandi sponsor.' },
  { id: 'mentore', name: 'Mentore', desc: 'Scegli un tributo e guidalo alla vittoria con un budget di sponsor che cresce con le sue imprese.' },
];

const saved = JSON.parse(localStorage.getItem('hg-settings') || '{}');
let mode = saved.mode || 'spettatore';
let arenaId = saved.arenaId || ARENAS[0].id;
let mentorId = 0;
let cast = loadCast();
let selected = null; // indice della card scelta per Ctrl+V
let game = null;

function loadCast() {
  try { const c = JSON.parse(localStorage.getItem('hg-cast')); if (Array.isArray(c) && c.length) return c.map(clean); } catch { /* cast corrotto: si riparte dal predefinito */ }
  return PRESETS.e74.tributes.map((t) => ({ ...t, img: null }));
}
function save() {
  localStorage.setItem('hg-settings', JSON.stringify({ mode, arenaId }));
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
  if (name === 'setup') renderSetup();
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));

function avatar(t, cls = '') {
  const color = DISTRICT_COLORS[(t.district - 1) % 12];
  if (t.img) return `<img class="av ${cls}" src="${esc(t.img)}" alt="" style="border-color:${color}">`;
  const ini = t.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return `<span class="av ini ${cls}" style="background:${color}">${esc(ini)}</span>`;
}

/* ---------- Modalità ---------- */
$('#modes').innerHTML = MODES.map((m) => `<button class="card" data-mode="${m.id}"><h3>${m.name}</h3><p>${m.desc}</p></button>`).join('');
$('#modes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode]');
  if (!b) return;
  mode = b.dataset.mode;
  save();
  show('setup');
});

/* ---------- Setup ---------- */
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
  $('#tributes').innerHTML = cast.map((t, i) => `
    <div class="tribute ${selected === i ? 'sel' : ''}" data-i="${i}">
      <div class="drop" data-i="${i}" tabindex="0" title="Clicca per scegliere, trascina o incolla un'immagine">${avatar(t)}</div>
      <input class="name" data-i="${i}" value="${esc(t.name)}" maxlength="40" aria-label="Nome">
      <div class="row">
        <label>Distr. <input type="number" class="district" data-i="${i}" min="1" max="99" value="${t.district}"></label>
        <select class="gender" data-i="${i}" aria-label="Genere"><option value="m" ${t.gender === 'm' ? 'selected' : ''}>M</option><option value="f" ${t.gender === 'f' ? 'selected' : ''}>F</option></select>
        <button class="del ghost" data-i="${i}" title="Rimuovi" aria-label="Rimuovi tributo">✕</button>
      </div>
    </div>`).join('');
  $('#arenas').innerHTML = ARENAS.map((a) => `<button class="card ${a.id === arenaId ? 'on' : ''}" data-arena="${a.id}"><h3>${a.name}</h3><p>${a.desc}</p></button>`).join('');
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
  if (e.target.classList.contains('district')) t.district = clean({ ...t, district: e.target.value }).district;
  if (e.target.classList.contains('gender')) t.gender = e.target.value;
  save();
});
tribs.addEventListener('change', (e) => { if (e.target.matches('.district')) renderSetup(); else if (e.target.matches('.name')) renderMentor(); });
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

/* ---------- Partita ---------- */
$('#start').addEventListener('click', startGame);
$('#replay').addEventListener('click', startGame);
$('#quit').addEventListener('click', () => { if (confirm('Abbandonare la partita?')) show('setup'); });

function startGame() {
  const arena = ARENAS.find((a) => a.id === arenaId);
  game = createGame({ tributes: cast.map((t) => ({ ...t, name: t.name.trim() || 'Tributo' })), arena, mode, mentorId });
  $('#panel-gm').hidden = mode !== 'stratega';
  $('#gm-hazards').innerHTML = arena.hazards.map((h, i) => `<button data-h="${i}">${esc(h.name)}</button>`).join('');
  $('#sponsor-items').innerHTML = SPONSORS.map((s) => `<button data-sp="${s.key}">${s.icon} ${s.name}${mode === 'mentore' ? ` <small>${s.cost}</small>` : ''}</button>`).join('');
  $('#sponsor-msg').textContent = $('#gm-msg').textContent = '';
  show('game');
  next();
}

$('#next').addEventListener('click', () => (game.finished ? showEnd() : next()));

function next() {
  const res = step(game);
  $('#phase-title').textContent = res.title;
  $('#phase-sub').textContent = res.subtitle;
  const dead = res.phase === 'fallen';
  $('#lines').innerHTML = res.lines.map((l) => {
    const text = esc(l.text).replace(/\{(\d)\}/g, (_, i) => `<b>${esc(game.tributes[l.ids[i]].name)}</b>`);
    return `<li class="${l.sponsor ? 'sponsor' : ''} ${dead ? 'dead' : ''}"><span class="avs">${l.ids.map((id) => avatar(game.tributes[id])).join('')}</span><span>${text}</span></li>`;
  }).join('');
  $('#next').textContent = game.finished ? 'Risultati →' : 'Avanti →';
  renderSide();
}

function renderSide() {
  const alive = aliveList(game);
  $('#alive-count').textContent = `${alive.length}/${game.tributes.length} vivi`;
  $('#budget').textContent = mode === 'mentore' ? `— budget: ${game.budget}` : '';
  const targets = mode === 'mentore' ? alive.filter((t) => t.id === game.mentorId) : alive;
  const cur = $('#sponsor-target').value;
  $('#sponsor-target').innerHTML = targets.map((t) => `<option value="${t.id}" ${String(t.id) === cur ? 'selected' : ''}>${esc(t.name)} (D${t.district})</option>`).join('')
    || '<option value="">Nessuno da sponsorizzare</option>';
  const icons = Object.fromEntries(SPONSORS.map((s) => [s.key, s.icon]));
  $('#roster').innerHTML = [...game.tributes].sort((a, b) => b.alive - a.alive || a.district - b.district).map((t) => `
    <li class="${t.alive ? '' : 'out'} ${t.id === game.mentorId && mode === 'mentore' ? 'mine' : ''}">
      ${avatar(t, 'small')}
      <span class="who">${esc(t.name)} <small>D${t.district}</small></span>
      <span class="st">${t.alive ? `${t.hurt ? '🩸' : ''}${t.items.map((i) => icons[i.cat]).join('')}` : '💀'}${t.kills ? ` ⚔${t.kills}` : ''}</span>
    </li>`).join('');
}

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
  $('#gm-msg').textContent = `${game.arena.hazards[b.dataset.h].name}: avverrà al prossimo giorno o notte.`;
});
$('#gm-feast').addEventListener('click', () => {
  if (game.feastDone) { $('#gm-msg').textContent = 'Il banchetto c\'è già stato.'; return; }
  queueFeast(game);
  $('#gm-msg').textContent = 'Banchetto indetto per il prossimo giorno o notte.';
});

/* ---------- Fine ---------- */
function showEnd() {
  const w = game.tributes[game.winner];
  $('#winner').innerHTML = w ? `${avatar(w, 'big')}<h2>${esc(w.name)}</h2><p>Distretto ${w.district} — ${w.kills} uccisioni</p>
    ${mode === 'mentore' ? `<p class="verdict">${w.id === game.mentorId ? 'Il tuo tributo ha vinto! 🎉' : 'Il tuo tributo non ce l\'ha fatta.'}</p>` : ''}` : '<h2>Nessun vincitore</h2>';
  const order = [game.winner, ...[...game.deathOrder].reverse()].filter((x) => x !== null);
  $('#ranking').innerHTML = order.map((id, i) => {
    const t = game.tributes[id];
    const by = t.killedBy?.length ? t.killedBy.map((k) => esc(game.tributes[k].name)).join(', ') : (t.alive ? '—' : 'arena / stenti');
    return `<tr><td>${i + 1}</td><td>${avatar(t, 'small')} ${esc(t.name)}</td><td>${t.district}</td><td>${t.kills}</td><td>${by}</td><td>${t.alive ? '—' : t.deathDay}</td></tr>`;
  }).join('');
  show('end');
}

show('mode');
