// Salvataggio delle edizioni nel browser e ritaglio delle immagini (foto del cast e loghi).
import { baseEditions, copyEdition, sanitizeEdition } from './editions.js?v=13';

const KEY = 'hg-editions', CUR = 'hg-edition';
const BASES = baseEditions();
let user = load();
// Un'altra scheda aperta ha salvato: ricarico, così non cancello le sue edizioni.
addEventListener('storage', (e) => { if (e.key === KEY) user = load(); });

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    if (!Array.isArray(list)) return [];
    // I dati salvati passano dalla stessa pulizia dei file importati, ma tengono il loro id.
    return list.map((x) => { const e = sanitizeEdition(x); if (e && typeof x.id === 'string') e.id = x.id; return e; }).filter(Boolean);
  } catch { return []; }
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(user)); return null; } catch { return 'Spazio di salvataggio pieno: questa modifica resterà solo finché la pagina è aperta. Esporta l\'edizione o rimpicciolisci il logo.'; }
}

export const listEditions = () => [...BASES, ...user];
export const getEdition = (id) => listEditions().find((e) => e.id === id) || null;
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }; // memoria bloccata dal browser
export const currentEdition = () => getEdition(read(CUR)) || BASES.find((e) => e.id === 'completa');
export function setCurrent(id) { try { localStorage.setItem(CUR, id); } catch { /* memoria piena: vale solo fino al ricaricamento */ } }
// Restituisce un messaggio se il browser non ha più spazio (l'edizione resta comunque in memoria).
export function saveEdition(ed) {
  if (ed.locked) return null;
  const i = user.findIndex((e) => e.id === ed.id);
  if (i >= 0) user[i] = ed; else user.push(ed);
  return persist();
}
export function deleteEdition(id) {
  user = user.filter((e) => e.id !== id);
  if (read(CUR) === id) setCurrent('completa');
  return persist();
}
// Le edizioni di base non si modificano: alla prima modifica nasce una copia, che diventa quella in uso.
export function editableCopy(ed) {
  if (!ed.locked) return ed;
  const names = new Set(listEditions().map((e) => e.name));
  let name = `${ed.name} (copia)`;
  for (let k = 2; names.has(name); k++) name = `${ed.name} (copia ${k})`;
  const c = copyEdition(ed, name);
  saveEdition(c);
  setCurrent(c.id);
  return c;
}
export function uniqueName(name, exceptId = null) {
  const names = new Set(listEditions().filter((e) => e.id !== exceptId).map((e) => e.name));
  let n = name;
  for (let k = 2; names.has(n); k++) n = `${name} (${k})`;
  return n;
}

// Ritaglia quadrato e riduce a 160 px: l'immagine diventa piccola e indipendente dal link originale.
// Se il sito non permette di copiarla, restituisce il link così com'è (potrebbe smettere di funzionare).
export async function cropImage(src) {
  const isUrl = typeof src === 'string';
  if (isUrl && !/^https?:\/\//.test(src)) throw new Error('Link non valido.');
  try {
    const img = new Image();
    if (isUrl) img.crossOrigin = 'anonymous';
    img.src = isUrl ? src : URL.createObjectURL(src);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 160, 160);
    return c.toDataURL('image/jpeg', 0.85);
  } catch {
    if (!isUrl) throw new Error('Questo file non sembra un\'immagine.');
    return src;
  }
}
