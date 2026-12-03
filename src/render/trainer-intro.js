import { S, tmp } from '../core/state.js';
import { render } from '../core/ui.js';
import { volgendeWedstrijd } from '../game/trainer.js';
import { trainerDuel } from '../game/trainer/simuleer.js';
import { instel } from './pitch.js';

/* ===================== De opkomst van de trainer: wanneer, en eerst de scène dan de wedstrijd ===================== */
// Dezelfde instelling als de opkomst als speler (instel().opkomst): 'belangrijk' (standaard), 'altijd' of 'uit'.
// Eén keer per wedstrijd (T0.introGezien); met de 🎬-knop kun je hem altijd zelf nog eens zien.
const sleutel = W => `${S.jaar}|${S.ronde}|${W.opp}|${W.beker ? W.beker.k + W.beker.ronde : ''}`;
export function trainerIntroNodig(W = volgendeWedstrijd()){
  const T0 = S && S.trainer, s = instel().opkomst || 'belangrijk';
  if (!T0 || !W || s === 'uit' || tmp.simBezig || T0.introGezien === sleutel(W)) return false;
  return s === 'altijd' || !!trainerDuel(W);
}
let SCENE = null;
export function speelTrainerIntro(W = volgendeWedstrijd()){
  if (!W) return Promise.resolve();
  if (S.trainer) S.trainer.introGezien = sleutel(W);
  return (SCENE || (SCENE = import('./trainer-opkomstscene.js'))).then(m => m.speelTrainerOpkomst(W, trainerDuel(W)))
    .catch(e => console.warn('opkomst trainer', e));
}
// Een knop-actie die bij een belangrijke wedstrijd eerst de opkomst laat zien, en daarna fn (live of snel spelen) uitvoert
export const metIntro = fn => () => {
  const W = volgendeWedstrijd();
  if (!trainerIntroNodig(W)) return fn();
  const klaar = sleutel(W);
  speelTrainerIntro(W).then(() => { const nu = volgendeWedstrijd(); if (S && S.fase === 'trainer' && nu && sleutel(nu) === klaar){ fn(); render(); } });
};
