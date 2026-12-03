import { S } from '../../core/state.js';
import { clamp, pick } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { KRANTEN, metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { mijnSel } from './ploeg.js';

/* ===================== Trainer: de presentatie van een nieuwe speler ===================== */
// Na een aankoop presenteer je je nieuwe speler in het stadion (render/presentatiescene.js): jij kiest zijn rugnummer, hij tekent,
// jullie houden samen zijn shirt omhoog, hij gaat hooghouden voor het publiek en jij zegt iets tegen de pers.
// Wat het oplevert: fans (een mooie show), sfeer in de groep en het humeur van de speler zelf.

// Welke nummers passen bij zijn positie (de eerste die vrij is, is het voorstel)
const GELIEFD = {K:[1, 12, 16, 22, 30], V:[4, 3, 5, 2, 15, 6, 13], M:[8, 10, 6, 14, 18, 20, 23], A:[9, 11, 7, 19, 17, 21, 99]};
export const vindSpeler = n => mijnSel().find(x => x.n === n) || null;
export function rugnummers(x){
  const bezet = new Set(mijnSel().filter(y => y !== x && y.nr).map(y => y.nr)), vrij = n => !bezet.has(n);
  const voorkeur = (GELIEFD[x.pos] || []).filter(vrij), rest = Array.from({length:98}, (_, i) => i + 1).filter(n => vrij(n) && !voorkeur.includes(n));
  return {voorstel:voorkeur[0] ?? rest[0], lijst:[...voorkeur.slice(0, 5), ...rest.filter(n => n <= 40).slice(0, 8 - Math.min(5, voorkeur.length))].sort((a, b) => a - b)};
}
// Een nummer dat bij hem iets betekent: de 10 of de 9 is een statement, de 1 voor een keeper ook
export function nummerReactie(x, nr){
  if (nr === 10 && x.pos !== 'K') return `"De 10? Wauw. Die ga ik eer aandoen."`;
  if (nr === 9 && x.pos === 'A') return '"De 9. Een echte spits hoort de 9 te dragen."';
  if (nr === 1 && x.pos === 'K') return '"De 1. Dan weet iedereen wie de eerste keeper is."';
  if (nr === 99) return '"99? Ha! Dat onthouden de fans wel."';
  if (nr >= 30) return '"Een hoog nummer, prima. Ik laat op het veld wel zien wie ik ben."';
  return pick(['"Mooi nummer. Dat ga ik dragen met trots."', '"Prima! Ik kan niet wachten om het aan te trekken."', '"Dat nummer gaat geluk brengen."']);
}
// Wat jij tegen de pers zegt over je nieuwe speler
export const PRESENTATIE_QUOTES = [
  {soort:'b', icoon:'🧩', t:'"Hij is precies wat we nog misten."', hint:'Hij voelt zich welkom. Fans +2', fans:2, blij:true},
  {soort:'z', icoon:'💪', t:'"Hij moet zich eerst bewijzen, net als iedereen."', hint:'Eerlijk voor de groep. Sfeer +3', moraal:3},
  {soort:'u', icoon:'🏆', t:'"Met hem gaan we prijzen pakken!"', hint:'De fans gaan los (+5), het bestuur vindt het wat veel beloofd (-2)', fans:5, bestuur:-2},
];
// Hoe goed was de show met hooghouden?
export function hoogUitslag(n){
  if (n >= 25) return {fans:4, t:`${n} keer! Het stadion staat op zijn kop.`};
  if (n >= 15) return {fans:3, t:`${n} keer hooghouden. De fans scanderen zijn naam.`};
  if (n >= 8) return {fans:2, t:`${n} keer hooghouden. Mooi applaus.`};
  if (n >= 3) return {fans:1, t:`${n} keer hooghouden. Netjes.`};
  return {fans:0, t:n === 1 ? 'Maar 1 keer hooghouden… Het publiek lacht een beetje.' : `Maar ${n} keer hooghouden… Het publiek lacht een beetje.`};
}
// Alles verwerken. k = {nr, hoog (aantal keer, of null als er niet hoog gehouden is), quote (index of null)}. Geeft de regels voor het overzicht
export function rondPresentatieAf(n, k = {}){
  const T0 = S.trainer, x = vindSpeler(n); if (!T0 || !x) return [];
  const regels = [], c = CLUBS[T0.club];
  x.nr = k.nr || rugnummers(x).voorstel; regels.push(`Rugnummer ${x.nr}`);
  let fans = 0;
  if (k.hoog != null){ const h = hoogUitslag(k.hoog); fans += h.fans; regels.push(`Hooghouden: ${k.hoog} keer`);
    if (k.hoog >= 20) krantMelding(`Showtime bij ${c.n}!`, `Nieuwe aanwinst ${metVoorletter(x)} houdt de bal ${k.hoog} keer hoog bij zijn presentatie. Het publiek gaat uit zijn dak.`, KRANTEN[c.t]);
    else if (k.hoog <= 1) krantMelding(`Valse start voor ${metVoorletter(x)}`, `Bij zijn presentatie bij ${c.n} rolt de bal al na ${k.hoog === 1 ? 'één keer' : 'nul keer'} hooghouden weg. "Ik was zenuwachtig," lacht de nieuwe aanwinst.`, KRANTEN[c.t]); }
  const q = PRESENTATIE_QUOTES[k.quote];
  if (q){ fans += q.fans || 0;
    if (q.moraal){ T0.moraal = clamp((T0.moraal ?? 60) + q.moraal, 20, 100); regels.push(`Sfeer in de groep +${q.moraal}`); }
    if (q.bestuur){ T0.bestuur = clamp((T0.bestuur ?? 60) + q.bestuur, 0, 100); regels.push(`Bestuur ${q.bestuur}`); }
    if (q.blij){ x.boos = 0; x.ontevreden = 0; regels.push(`${metVoorletter(x)} voelt zich meteen thuis`); } }
  if (fans){ T0.fans = clamp((T0.fans ?? 50) + fans, 0, 100); regels.push(`Fans +${fans}`); }
  return regels;
}
