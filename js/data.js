// Contenuti: cast predefiniti, arene, sponsor, armi.

export const DISTRICT_COLORS = ['#c9a227', '#8a8f98', '#3fa7d6', '#1f8a8a', '#e0b84b', '#7a5c99',
  '#3b7d3b', '#b5523b', '#c7a96b', '#8b5a2b', '#6b8e23', '#555555'];

export const WEAPONS = ['una spada', 'arco e frecce', 'coltelli da lancio', 'una lancia', 'un tridente',
  'un\'ascia', 'un falcetto', 'una mazza chiodata', 'un machete', 'una fionda'];

export const SPONSORS = [
  { key: 'acqua', name: 'Acqua', cost: 15, icon: '💧' },
  { key: 'cibo', name: 'Pane del distretto', cost: 20, icon: '🍞' },
  { key: 'kit', name: 'Kit di sopravvivenza', cost: 35, icon: '🎒' },
  { key: 'medicina', name: 'Medicine', cost: 40, icon: '💊' },
  { key: 'arma', name: 'Arma', cost: 50, icon: '🗡️' },
];

const t = (name, district, gender) => ({ name, district, gender });
const unnamed = (d, g) => t(`${g === 'm' ? 'Ragazzo' : 'Ragazza'} del Distretto ${d}`, d, g);

export const PRESETS = {
  e74: {
    label: '74ª edizione',
    tributes: [
      t('Marvel', 1, 'm'), t('Glimmer', 1, 'f'), t('Cato', 2, 'm'), t('Clove', 2, 'f'),
      unnamed(3, 'm'), unnamed(3, 'f'), unnamed(4, 'm'), unnamed(4, 'f'),
      unnamed(5, 'm'), t('Faccia di Volpe', 5, 'f'), unnamed(6, 'm'), unnamed(6, 'f'),
      unnamed(7, 'm'), unnamed(7, 'f'), unnamed(8, 'm'), unnamed(8, 'f'),
      unnamed(9, 'm'), unnamed(9, 'f'), unnamed(10, 'm'), unnamed(10, 'f'),
      t('Thresh', 11, 'm'), t('Rue', 11, 'f'), t('Peeta Mellark', 12, 'm'), t('Katniss Everdeen', 12, 'f'),
    ],
  },
  e75: {
    label: '75ª edizione (Edizione della Memoria)',
    tributes: [
      t('Gloss', 1, 'm'), t('Cashmere', 1, 'f'), t('Brutus', 2, 'm'), t('Enobaria', 2, 'f'),
      t('Beetee', 3, 'm'), t('Wiress', 3, 'f'), t('Finnick Odair', 4, 'm'), t('Mags', 4, 'f'),
      unnamed(5, 'm'), unnamed(5, 'f'), unnamed(6, 'm'), unnamed(6, 'f'),
      t('Blight', 7, 'm'), t('Johanna Mason', 7, 'f'), t('Woof', 8, 'm'), t('Cecelia', 8, 'f'),
      unnamed(9, 'm'), unnamed(9, 'f'), unnamed(10, 'm'), unnamed(10, 'f'),
      t('Chaff', 11, 'm'), t('Seeder', 11, 'f'), t('Peeta Mellark', 12, 'm'), t('Katniss Everdeen', 12, 'f'),
    ],
  },
  e10: {
    label: '10ª edizione (Ballata dell\'usignolo e del serpente)',
    tributes: [
      t('Facet', 1, 'm'), t('Velvereen', 1, 'f'), t('Marcus', 2, 'm'), t('Sabyn', 2, 'f'),
      t('Circ', 3, 'm'), t('Teslee', 3, 'f'), t('Mizzen', 4, 'm'), t('Coral', 4, 'f'),
      t('Hy', 5, 'm'), t('Sol', 5, 'f'), t('Otto', 6, 'm'), t('Ginnee', 6, 'f'),
      t('Treech', 7, 'm'), t('Lamina', 7, 'f'), t('Bobbin', 8, 'm'), t('Wovey', 8, 'f'),
      t('Panlo', 9, 'm'), t('Sheaf', 9, 'f'), t('Tanner', 10, 'm'), t('Brandy', 10, 'f'),
      t('Reaper', 11, 'm'), t('Dill', 11, 'f'), t('Jessup', 12, 'm'), t('Lucy Gray Baird', 12, 'f'),
    ],
  },
  'vuoto': {
    label: 'Cast vuoto (inventa i tuoi tributi)',
    tributes: Array.from({ length: 24 }, (_, i) => unnamed(Math.floor(i / 2) + 1, i % 2 ? 'f' : 'm')),
  },
};

export { ARENAS } from './arenas.js?v=16';
