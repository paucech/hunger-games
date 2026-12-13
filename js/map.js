// Mappa SVG dell'arena: terreno disegnato dalle zone, pericoli animati, segnalini dei tributi.
import { DISTRICT_COLORS } from './data.js?v=16';
import { EMBLEMS } from './emblems.js?v=16';

const NS = 'http://www.w3.org/2000/svg';
const W = 1000, H = 650, TOK = 17;
const KIND = {
  cornucopia: '#a8915a', forest: '#2f5d34', jungle: '#2f7040', water: '#2d6a8a', rocks: '#6f6c63', meadow: '#7f9d4c',
  desert: '#cdb17a', salt: '#e2ddd0', ruins: '#5d5a55', ice: '#d3e6ec', swamp: '#4f603b',
};
const BASE = { forest: '#20391f', jungle: '#1b4228', meadow: '#4f6d33', desert: '#ae905a', ruins: '#36342f', ice: '#8fa9b4' };
export const FACTION_COLORS = ['#e8505b', '#4fc3f7', '#ffd54f', '#ba68c8', '#81c784', '#ff8a65', '#f06292', '#4db6ac', '#9575cd', '#aed581'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Numeri pseudo-casuali stabili: la stessa arena viene disegnata sempre uguale.
function rng(seed) { let x = 0; for (const c of String(seed)) x = (x * 31 + c.charCodeAt(0)) | 0; return () => { x = (x * 1103515245 + 12345) | 0; return ((x >>> 16) & 0x7fff) / 0x7fff; }; }

function blob(z, seed) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, rad = z.r * (0.82 + r() * 0.3);
    pts.push([z.x + Math.cos(a) * rad * 1.15, z.y + Math.sin(a) * rad * 0.85]);
  }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let d = `M${mid(pts[13], pts[0]).join(',')}`;
  pts.forEach((p, i) => { d += ` Q${p.join(',')} ${mid(p, pts[(i + 1) % 14]).join(',')}`; });
  return d + 'Z';
}

function wedge(z) {
  const c = [500, 325], r1 = 120, r2 = 315, a1 = (z.angle - 15) * Math.PI / 180, a2 = (z.angle + 15) * Math.PI / 180;
  const p = (r, a) => `${c[0] + Math.cos(a) * r},${c[1] + Math.sin(a) * r * 0.95}`;
  return `M${p(r1, a1)} L${p(r2, a1)} A${r2},${r2 * 0.95} 0 0 1 ${p(r2, a2)} L${p(r1, a2)} A${r1},${r1 * 0.95} 0 0 0 ${p(r1, a1)}Z`;
}

export const zonePath = (arena, z) => (arena.layout === 'clock' && z.angle !== undefined ? wedge(z)
  : arena.layout === 'clock' ? `M${z.x - 62},${z.y} a62,58 0 1,0 124,0 a62,58 0 1,0 -124,0Z` : blob(z, arena.id + z.id));

// Piccoli disegni per dare carattere a ogni tipo di zona.
function decor(z, seed) {
  const r = rng(seed + 'd'), out = [];
  const spots = (n, f) => { for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = r() * z.r * 0.65; f(z.x + Math.cos(a) * d * 1.1, z.y + Math.sin(a) * d * 0.75, r()); } };
  const k = z.kind;
  if (k === 'forest' || k === 'jungle') spots(12, (x, y, s) => out.push(k === 'forest'
    ? `<path d="M${x},${y - 14 - s * 6} l9,${18 + s * 6} h-18z" fill="#1d4023" opacity=".85"/>`
    : `<circle cx="${x}" cy="${y}" r="${7 + s * 6}" fill="#1f5a31" opacity=".8"/>`));
  if (k === 'water' || k === 'swamp') spots(7, (x, y) => out.push(`<path d="M${x - 12},${y} q6,-6 12,0 t12,0" stroke="#bfe3f2" stroke-width="2" fill="none" opacity=".5"/>`));
  if (k === 'rocks') spots(7, (x, y, s) => out.push(`<path d="M${x - 10},${y + 6} l${6 + s * 4},-${14 + s * 6} l${8 + s * 4},${10} l4,${6}z" fill="#4c4a44"/>`));
  if (k === 'meadow') spots(16, (x, y, s) => out.push(`<circle cx="${x}" cy="${y}" r="2.5" fill="${['#f4d35e', '#ee6c4d', '#f7f7ff', '#c77dff'][Math.floor(s * 4)]}"/>`));
  if (k === 'desert' || k === 'salt') spots(6, (x, y) => out.push(`<path d="M${x - 18},${y} q18,-12 36,0" stroke="#9c7f4a" stroke-width="2" fill="none" opacity=".5"/>`));
  if (k === 'ice') spots(6, (x, y, s) => out.push(`<path d="M${x},${y} l${8 - s * 16},10 l6,8" stroke="#8fb1bd" stroke-width="1.5" fill="none"/>`));
  if (k === 'ruins') spots(8, (x, y, s) => out.push(`<rect x="${x}" y="${y}" width="${8 + s * 10}" height="${10 + s * 14}" fill="#46433e" stroke="#2c2a27"/>`));
  if (k === 'cornucopia') out.push(`<g transform="translate(${z.x - 34},${z.y - 22})"><path d="M0,26 C10,-4 50,-8 68,6 L62,30 C44,20 18,26 6,40 Z" fill="url(#gold)" stroke="#5c4514" stroke-width="2"/><ellipse cx="65" cy="18" rx="6" ry="13" fill="#2b2312"/></g>`);
  return out.join('');
}

const label = (name) => { const n = name.replace(/^lo spicchio delle (\d+)$/, 'ore $1').replace(/^(il |lo |la |l'|i |gli |le )/i, ''); return n[0].toUpperCase() + n.slice(1); };

// Ogni SVG ha id propri (le mappe in miniatura e quella grande convivono nella pagina).
export function arenaSVG(arena, opts = {}) {
  const sfx = opts.mini ? `m-${arena.id}` : 'g';
  return arenaRaw(arena, opts).replace(/id="(\w+)"/g, `id="$1-${sfx}"`).replace(/url\(#(\w+)\)/g, `url(#$1-${sfx})`);
}
function arenaRaw(arena, { mini = false } = {}) {
  const zones = arena.zones.map((z) => `<path class="zone" data-z="${z.id}" d="${zonePath(arena, z)}" fill="${KIND[z.kind]}" filter="url(#rough)"/>${decor(z, arena.id + z.id)}`).join('');
  const lines = mini ? '' : arena.links.map(([a, b]) => { const p = arena.zones[a], q = arena.zones[b]; return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" class="trail"/>`; }).join('');
  // Etichette fuori dal centro, dove si raccolgono i segnalini.
  const lpos = (z) => (z.angle !== undefined
    ? [500 + Math.cos(z.angle * Math.PI / 180) * 292, 330 + Math.sin(z.angle * Math.PI / 180) * 280]
    : [z.x, z.y + z.r * 0.95 + 4]);
  const labels = mini ? '' : arena.zones.map((z) => { const [x, y] = lpos(z); return `<text x="${x}" y="${y}" class="zlabel">${esc(label(z.name))}</text>`; }).join('');
  const clock = arena.layout === 'clock' ? '<ellipse cx="500" cy="325" rx="120" ry="114" fill="#2d6a8a"/>' : '';
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="${NS}" class="arena-svg ${mini ? 'mini' : ''}" role="img" aria-label="Mappa: ${esc(arena.name)}">
    <defs>
      <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="14"/></filter>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .18 0"/></filter>
      <filter id="fxnoise"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3"><animate attributeName="baseFrequency" values=".012;.02;.012" dur="9s" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" scale="40"/><feGaussianBlur stdDeviation="6"/></filter>
      <linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#f6dd8a"/><stop offset=".5" stop-color="#d4a64a"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
      <radialGradient id="vignette"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
      <pattern id="fogpat" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="14" height="14" fill="#0b0d12" fill-opacity=".72"/><line x1="0" y1="0" x2="0" y2="14" stroke="#9fb3c8" stroke-opacity=".28" stroke-width="5"/></pattern>
      <clipPath id="tokclip"><circle r="${TOK - 2}"/></clipPath>
    </defs>
    <rect width="${W}" height="${H}" fill="${BASE[arena.base] || '#2a2a2a'}"/>
    ${clock}${zones}${lines}
    <rect width="${W}" height="${H}" filter="url(#grain)"/>
    <rect width="${W}" height="${H}" fill="url(#vignette)"/>
    ${labels}
    ${mini ? '' : `<rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="28" class="forcefield"/>`}
    <g class="fx-layer"></g><g class="fog-layer"></g><g class="plan-layer"></g><g class="tok-layer"></g>
  </svg>`;
}

// Disegna la mappa in un contenitore e restituisce le funzioni per aggiornarla.
export function mountMap(el, s, onPick, onZone) {
  el.innerHTML = arenaSVG(s.arena);
  const svg = el.querySelector('svg'), fx = svg.querySelector('.fx-layer'), layer = svg.querySelector('.tok-layer');
  const toks = new Map(), plan = svg.querySelector('.plan-layer');
  let placing = null, fogSet = null; // { fx, allowed, onPlace(zone), target, onTarget(id) } mentre lo Stratega piazza un pericolo
  const path = (zid, cls) => `<path class="${cls}" d="${zonePath(s.arena, s.arena.zones[zid])}"/>`;
  for (const t of s.tributes) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'tok');
    g.dataset.id = t.id;
    const color = DISTRICT_COLORS[(t.district - 1) % 12];
    const ini = t.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    g.innerHTML = `<title>${esc(t.name)} — D${t.district}</title><circle class="ring" r="${TOK + 3}"/><circle r="${TOK}" fill="${color}"/>`
      + (t.img ? `<image href="${esc(t.img)}" x="${-TOK + 2}" y="${-TOK + 2}" width="${(TOK - 2) * 2}" height="${(TOK - 2) * 2}" clip-path="url(#tokclip-g)" preserveAspectRatio="xMidYMid slice"/>`
        : EMBLEMS[t.district] ? `<g class="temb" transform="translate(-10.2 -10.2) scale(.85)">${EMBLEMS[t.district].svg}</g>`
          : `<text class="tini" dy=".35em">${esc(ini)}</text>`);
    g.addEventListener('click', (e) => {
      if (placing?.target) { e.stopPropagation(); placing.onTarget(t.id); } else onPick(t.id);
    });
    layer.appendChild(g);
    toks.set(t.id, g);
  }

  // tribs: [{id, zone, alive, ally}] dello stato da mostrare (può essere un momento passato).
  function update(tribs, hazard) {
    // Gruppi per zona, alleati vicini tra loro.
    const byZone = new Map();
    for (const t of tribs) {
      if (!t.alive) continue;
      if (!byZone.has(t.zone)) byZone.set(t.zone, []);
      byZone.get(t.zone).push(t);
    }
    for (const [zid, list] of byZone) {
      const z = s.arena.zones[zid];
      list.sort((a, b) => (a.ally || 99) - (b.ally || 99) || a.id - b.id);
      list.forEach((t, i) => {
        // Spirale attorno al centro della zona.
        const ring = i === 0 ? 0 : Math.ceil((Math.sqrt(1 + 4 * i / 3) - 1) / 2 + 0.0001);
        const a = i * 2.4, d = ring * (TOK * 2.2);
        const x = z.x + Math.cos(a) * d, y = z.y - 6 + Math.sin(a) * d * 0.8;
        const g = toks.get(t.id);
        g.style.transform = `translate(${x}px, ${y}px)`;
        g.querySelector('.ring').setAttribute('stroke', t.ally ? FACTION_COLORS[(t.ally - 1) % FACTION_COLORS.length] : 'transparent');
      });
    }
    for (const t of tribs) {
      const g = toks.get(t.id);
      g.classList.toggle('dead', !t.alive);
      g.classList.toggle('fogged', !!fogSet && !fogSet.includes(t.zone) && !g.classList.contains('mine')); // nebbia: non sai dove sono
    }
    fx.innerHTML = hazard ? (hazard.list || [hazard]).flatMap((h) => h.zones.map((zid) => `<path class="fx fx-${h.fx}" d="${zonePath(s.arena, s.arena.zones[zid])}" filter="url(#fxnoise-g)"/>`)).join('') : '';
  }
  const pulse = (ids) => ids.forEach((id) => { const g = toks.get(id); if (!g) return; g.classList.remove('hl'); void g.getBBox(); g.classList.add('hl'); });
  const mark = (ids) => toks.forEach((g, k) => g.classList.toggle('mine', ids.includes(k)));
  const nearest = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return s.arena.zones.reduce((b, z) => (Math.hypot(z.x - p.x, z.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? z : b)).id;
  };
  let planned = [];
  const drawPlan = (hover = null) => {
    plan.innerHTML = planned.map(([zid, fxk]) => path(zid, `plan fx-${fxk}`)).join('')
      + (placing && !placing.target ? placing.allowed.map((z) => path(z, 'allowed')).join('') : '')
      + (hover !== null ? path(hover, `fx fx-${placing.fx} preview`) : '');
  };
  // Anteprima: passando col mouse si vede dove colpirà il pericolo.
  svg.addEventListener('mousemove', (e) => {
    if (!placing || placing.target) return;
    const z = nearest(e);
    drawPlan(placing.allowed.includes(z) ? z : null);
  });
  svg.addEventListener('mouseleave', () => placing && drawPlan());
  // Clic sulla mappa (non su un segnalino): zona più vicina al punto, per piazzare pericoli o dare ordini.
  svg.addEventListener('click', (e) => {
    if (e.target.closest('.tok')) return;
    const z = nearest(e);
    if (placing && !placing.target) { if (placing.allowed.includes(z)) placing.onPlace(z); return; }
    if (onZone) onZone(z);
  });
  const setPlacing = (p) => { placing = p; el.classList.toggle('placing', !!p); el.classList.toggle('aiming', !!p?.target); drawPlan(); };
  const setPlanned = (list) => { planned = list; drawPlan(); }; // [[zona, fx]] dei pericoli in programma
  // Nebbia: le zone fuori vista sono velate, tratteggiate e segnate con un punto di domanda.
  const fogL = svg.querySelector('.fog-layer');
  const fog = (zs) => {
    fogSet = zs;
    svg.querySelectorAll('.zone').forEach((p) => p.classList.toggle('fogged', !!zs && !zs.includes(+p.dataset.z)));
    fogL.innerHTML = zs ? s.arena.zones.filter((z) => !zs.includes(z.id)).map((z) => `<path class="fogveil" d="${zonePath(s.arena, z)}" fill="url(#fogpat-g)"/><text class="fogq" x="${z.x}" y="${z.y}" dy=".35em">?</text>`).join('') : '';
    el.classList.toggle('fogon', !!zs);
  };
  return { update, pulse, mark, setPlacing, setPlanned, fog };
}
