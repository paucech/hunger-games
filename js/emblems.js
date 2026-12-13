// Stemmi dei distretti (disegni originali, 24×24): foto predefinita di chi non ne ha una.
const S = 'fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="#fff"';
export const EMBLEMS = {
  1: { name: 'Lusso', svg: `<path ${S} d="M6 4h12l4 5-10 11L2 9z M2 9h20 M8 9l4 11 4-11 M9 4l-1 5 M15 4l1 5"/>` },
  2: { name: 'Muratura', svg: `<path ${S} d="M3 5h18v14H3z M3 9.7h18 M3 14.3h18 M9 5v4.7 M15 5v4.7 M6 9.7v4.6 M12 9.7v4.6 M18 9.7v4.6 M9 14.3V19 M15 14.3V19"/>` },
  3: { name: 'Tecnologia', svg: `<circle ${S} cx="12" cy="12" r="6.5"/><circle ${S} cx="12" cy="12" r="2.5"/><path ${S} d="M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9 7 7 M17 17l2.1 2.1 M4.9 19.1 7 17 M17 7l2.1-2.1"/>` },
  4: { name: 'Pesca', svg: `<path ${S} d="M2.5 12c3.5-5.5 10.5-6 14.5 0-4 6-11 5.5-14.5 0z M17 12l4.5-4v8z"/><circle ${F} cx="7" cy="11" r="1.1"/>` },
  5: { name: 'Energia', svg: `<path ${F} d="M13.5 2 4 14h7l-1.5 8L19 10h-7z"/>` },
  6: { name: 'Trasporti', svg: `<path ${S} d="M7 3h10a3 3 0 0 1 3 3v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3z M4 10h16 M8 17l-2.5 4 M16 17l2.5 4"/><circle ${F} cx="8" cy="13.5" r="1.2"/><circle ${F} cx="16" cy="13.5" r="1.2"/>` },
  7: { name: 'Legname', svg: `<path ${F} d="M12 2 6.5 9.5h3L5 16h5v6h4v-6h5l-4.5-6.5h3z"/>` },
  8: { name: 'Tessile', svg: `<path ${S} d="M6 3h12 M6 21h12 M8.5 3v18 M15.5 3v18 M8.5 7.5l7 2.5 M8.5 11.5l7 2.5 M8.5 15.5l7 2.5"/>` },
  9: { name: 'Grano', svg: `<path ${S} d="M12 22V5"/><path ${F} d="M12 6c-1.8-1-1.8-3 0-4.2 1.8 1.2 1.8 3.2 0 4.2z M12 10.5C9 10.5 7.5 8.5 7.5 7c2.3 0 4.5 1.3 4.5 3.5z M12 10.5c3 0 4.5-2 4.5-3.5-2.3 0-4.5 1.3-4.5 3.5z M12 15C9 15 7.5 13 7.5 11.5c2.3 0 4.5 1.3 4.5 3.5z M12 15c3 0 4.5-2 4.5-3.5-2.3 0-4.5 1.3-4.5 3.5z"/>` },
  10: { name: 'Bestiame', svg: `<path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" d="M7 20v-8a5 5 0 0 1 10 0v8"/><path ${S} d="M5 20h4 M15 20h4"/>` },
  11: { name: 'Agricoltura', svg: `<path ${F} d="M12 7.5c-3-2-8-1-8 5 0 5 3 9 5 9 1 0 2-.6 3-.6s2 .6 3 .6c2 0 5-4 5-9 0-6-5-7-8-5z"/><path ${S} d="M12 7.5c0-2 1-4 3-5.5"/>` },
  12: { name: 'Carbone', svg: `<path ${S} d="M3.5 9.5Q12 1 20.5 9.5 M12 5.3 9 22"/>` },
};

export const emblem = (d) => (EMBLEMS[d] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${EMBLEMS[d].svg}</svg>` : null);
