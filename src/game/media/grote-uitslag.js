import { pick } from '../../core/utils.js';
import { krantMelding } from './roddel.js';
import { ik } from '../../core/geslacht.js';

/* ===================== Hele grote uitslagen in de krant ===================== */
// Een uitslag met 4 of meer goals verschil (of een doelpuntenfestijn zoals 5-4) haalt de voorpagina.
// Voor jouw eigen wedstrijden: als speler (wedstrijd.js) en als trainer (trainer.js). Andere clubs: competitienieuws.js.
export const GROOT_VERSCHIL = 4;
export const isGroot = (a, b) => Math.abs(a - b) >= GROOT_VERSCHIL || (a + b >= 8 && Math.abs(a - b) <= 2);
export const soortGroot = (a, b) => Math.abs(a - b) >= GROOT_VERSCHIL ? (a > b ? 'winst' : 'verlies') : 'spektakel';

// o: {wij, zij, a (onze goals), b (hun goals), trainer (naam van de trainer, als jij dat bent), ik (jouw naam als speler), goals (jouw goals), bron}
export function groteUitslagKrant(o){
  const {wij, zij, a, b} = o; if (!isGroot(a, b)) return null;
  const s = soortGroot(a, b), sc = `${a}-${b}`, vs = Math.abs(a - b), record = vs >= 6;
  let kop, tekst;
  if (s === 'winst'){
    kop = record ? pick([`Historische ${sc}! ${wij} vernedert ${zij}`, `${wij} schrijft geschiedenis: ${sc} tegen ${zij}`])
      : pick([`${wij} walst over ${zij} heen: ${sc}`, `${sc}! ${wij} speelt ${zij} van de mat`, `Doelpuntenregen: ${wij} wint met ${sc} van ${zij}`]);
    tekst = o.trainer ? pick([`Trainer ${o.trainer} zag ${ik.zijn} ploeg alles laten zien. "Dit is wat we elke dag trainen."`, `"Hier droom je van als trainer," zegt ${o.trainer} na afloop. De fans zongen tot lang na het laatste fluitsignaal.`])
      : o.goals ? `${o.ik} was met ${o.goals === 1 ? 'een goal' : o.goals + ' goals'} een van de uitblinkers. De supporters van ${wij} zullen deze middag niet snel vergeten.`
      : `Een middag om nooit te vergeten voor de supporters van ${wij}. ${zij} ging volledig onderuit.`;
  } else if (s === 'verlies'){
    kop = record ? pick([`Pak slaag: ${wij} gaat met ${b}-${a} onderuit tegen ${zij}`, `Zwarte dag voor ${wij}: ${a}-${b} tegen ${zij}`])
      : pick([`Blamage voor ${wij}: ${a}-${b} tegen ${zij}`, `${zij} deelt een pak slaag uit aan ${wij}`, `Afgang! ${wij} kansloos tegen ${zij} (${a}-${b})`]);
    tekst = o.trainer ? pick([`Trainer ${o.trainer} staat onder druk. "Dit is onacceptabel. Ik neem de volle verantwoordelijkheid."`, `De fans van ${wij} verlieten het stadion al ruim voor het einde. Er wordt hardop getwijfeld aan trainer ${o.trainer}.`])
      : `De supporters van ${wij} floten hun ploeg uit. ${o.ik ? `Ook ${o.ik} kon het tij niet keren.` : 'Niemand ontsprong de dans.'}`;
  } else {
    kop = pick([`Spektakel! ${wij} en ${zij} spelen ${sc}`, `Doelpuntenfestijn: ${wij} - ${zij} eindigt in ${sc}`, `Wat een wedstrijd: ${sc} tussen ${wij} en ${zij}`]);
    tekst = `Het publiek kreeg waar voor zijn geld: ${a + b} doelpunten in één middag.${o.goals ? ` ${o.ik} scoorde er ${o.goals === 1 ? 'een' : o.goals} van.` : ''}`;
  }
  krantMelding(kop, tekst, o.bron);
  return {kop, s};
}
