import { S } from '../../core/state.js';

/* ===================== Wat ben je nu: speler, trainer of clubeigenaar? ===================== */
// Appjes en gebeurtenissen in je privéleven kijken hiernaar: als trainer schrijft niemand meer "je speelde goed".
export const rol = () => !S ? 'speler' : S.trainer && !S.trainer.gestopt ? 'trainer' : S.eigenaar && !S.eigenaar.gestopt ? 'eigenaar' : S.analist && !S.analist.gestopt ? 'analist' : 'speler';
export const isSpeler = () => rol() === 'speler';
export const isTrainer = () => rol() === 'trainer';
export const isEigenaar = () => rol() === 'eigenaar';
// kies(speler, trainer, eigenaar): de tekst die bij je rol past (analist: die van de eigenaar, anders die van de speler)
export const perRol = (speler, trainer = speler, eigenaar = trainer) => { const r = rol(); return r === 'trainer' ? trainer : r === 'eigenaar' || r === 'analist' ? eigenaar : speler; };
