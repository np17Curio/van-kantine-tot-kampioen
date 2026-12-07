import { S, mod, ovr, attr } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { TRAINBAAR, weekFactor } from '../../data/gegevens.js';
import { selectie } from '../competitie/spelers.js';
import { onrust } from '../speler/kalmte.js';
import { ck } from '../transfers/buitenland.js';
import { leeftijdGroei, plafond, verhoog } from '../week.js';
import { vormBonus } from '../competitie/vorm.js';
import { pers } from '../speler/persoonlijkheid.js';
import { taalStraf } from '../prive/buitenland-leven.js';
import { team } from '../../core/geslacht.js';
import { groepjesWeek } from './groepjes.js';

/* ===================== Kleedkamer: je band met teamgenoten ===================== */
// Per club een eigen kleedkamer. Bij een nieuwe club begin je opnieuw
export function kleedkamer(){
  const sp = S.sp;
  if (!sp.kleed || sp.kleed.club !== ck(sp.club)){ const rel = {}, oud = (sp.oudeClubs || {})[ck(sp.club)]; selectie(sp.club).forEach(x => rel[x.n] = oud && oud.rel[x.n] !== undefined ? oud.rel[x.n] : clamp(48 + randInt(-12, 12), 0, 100)); sp.kleed = {club:ck(sp.club), rel}; }
  const sel = selectie(sp.club); sel.forEach(x => { if (sp.kleed.rel[x.n] === undefined) sp.kleed.rel[x.n] = 50; });
  return sp.kleed;
}
export const band = naam => kleedkamer().rel[naam] ?? 50;
export function zetBand(naam, d){ const k = kleedkamer(); if (d > 0) d *= pers('band'); k.rel[naam] = clamp((k.rel[naam] ?? 50) + d, 0, 100); if (d <= -5) onrust(-d * .5 * pers('ruzie'), `Ruzie met ${naam}`); }
export function iedereen(d){ selectie(S.sp.club).forEach(x => zetBand(x.n, d)); }
export const chemie = () => { const r = Object.values(kleedkamer().rel); return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 50; };
export const bandLabel = v => v >= 80 ? ['Maatje', 'r-veilig'] : v >= 60 ? ['Goed', 'r-veilig'] : v >= 40 ? ['Neutraal', 'r-gem'] : v >= 20 ? ['Koel', 'r-riskant'] : ['Vijand', 'r-riskant'];
// Teamsterkte: sfeer in de groep en een opgepept team (aanvoerder) helpen een beetje (sfeer ±1, opgepept hooguit +1,5)
export const teamBonus = () => clamp((chemie() - 50) / 50, -1, 1) + Math.min(1.5, (S.week && S.week.boost) || 0) + pers('teamBonus') - taalStraf();
// De kracht van jouw ploeg in een wedstrijd. Jij, de sfeer, het oppeppen en de tactiek helpen samen hooguit 3 punten:
// genoeg om een sterkere ploeg soms te verrassen, niet om het verschil in sterkte weg te poetsen.
// Daarbovenop de teamvorm (de laatste uitslagen in de competitie, ±2).
export const EXTRA_MAX = 3;
export function teamKracht(basis, {speelt = false, thuis = false, tactiek = 0, bonus = true} = {}){
  const jij = speelt ? clamp((ovr(S.sp) - basis) * .15, -2, 2) : 0;
  return basis + (thuis ? 2 : 0) + clamp(jij + (bonus ? teamBonus() : 0) + tactiek, -EXTRA_MAX, EXTRA_MAX) + (bonus ? vormBonus(S.sp.club) : 0);
}
export function maatActie(naam, id){
  const sp = S.sp, w = S.week; if (w.maat) return; const x = selectie(sp.club).find(y => y.n === naam); if (!x) return;
  let t;
  if (id === 'praten'){ const d = randInt(4, 9); zetBand(naam, d); t = pick([`Je drinkt na de training een kop koffie met ${naam}. Jullie praten over van alles.`, `${naam} vertelt je over ${team.zijn} familie. Je leert ${team.hem} beter kennen.`, `Jij en ${naam} kletsen in de kantine tot de schoonmaker het licht uitdoet.`]) + ` Band +${d}.`; }
  else if (id === 'trainen'){ const d = randInt(7, 11); zetBand(naam, d); mod('fit', -6); const k = pick(TRAINBAAR); const groei = rnd() < .2 * weekFactor() * leeftijdGroei() && sp.a[k] < plafond(); if (groei) verhoog(k, 1);
    t = `Je blijft met ${naam} na de training om extra te oefenen. Band +${d}.${groei ? ` Je ${attr(k).toLowerCase()} gaat +1 omhoog.` : ''}`; }
  else if (id === 'grap'){ if (rnd() < .6){ zetBand(naam, 8); iedereen(1); t = `Je verstopt de schoenen van ${naam} in de vriezer. ${team.Hij} lacht zich kapot, net als de rest. Band +8.`; }
    else { zetBand(naam, -12); t = `Je grap valt verkeerd bij ${naam}. ${team.Hij} praat de rest van de week niet tegen je. Band −12.`; } }
  else if (id === 'uitpraten'){ const d = band(naam) < 40 ? randInt(10, 16) : randInt(3, 6); zetBand(naam, d); t = `Je neemt ${naam} apart en jullie praten de spanning uit. Band +${d}.`; }
  if (!t) return; w.maat = naam; w.tekst.push(t);
}
// Elke week: banden zakken langzaam terug richting neutraal
export function kleedWeek(eerste){ if (eerste) return; const k = kleedkamer(); for (const n in k.rel) k.rel[n] += (50 - k.rel[n]) * .03;
  try { groepjesWeek(eerste); } catch (e){ console.warn('groepjes', e); } } // (groepjes, de concurrent en ruzie in de kleedkamer: team/groepjes.js)
