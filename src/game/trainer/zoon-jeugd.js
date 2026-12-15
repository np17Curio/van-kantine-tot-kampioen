import { S, mod } from '../../core/state.js';
import { clamp, randInt, rnd } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { kinderen, kindLeeftijd } from '../prive/gezin.js';
import { kindInfo, ouderNaam } from '../prive/kinderen.js';
import { kindProf, kindVoetbal } from '../prive/kindvoetbal.js';
import { krantMelding } from '../media/roddel.js';
import { KRANTEN } from '../media/nieuws.js';
import { jeugd, teamVan } from './jeugd.js';

/* ===================== Trainer: je eigen kind naar jouw jeugdopleiding ===================== */
// Speelt je zoon (of je dochter, als je in het vrouwenvoetbal traint) bij een andere club in de jeugd, dan kun je vanaf 15 jaar
// vragen of hij naar jouw jeugdopleiding komt (de O16, of het team van zijn leeftijd). Eén keer per seizoen.
// Of hij wil, hangt af van jullie band. Woont hij in een ander land, dan moet ook zijn moeder (de andere ouder) akkoord gaan,
// en komt hij bij jou wonen. In jouw jeugd telt hij gewoon mee (wedstrijden, goals, cijfers); naar het eerste gaat hij zoals elk talent.
export const MIN_LFT_ACADEMIE = 15, MAX_LFT_ACADEMIE = 18;
const achternaam = () => { const d = String(S.sp.naam || '').trim().split(/\s+/); return d.length > 1 ? d.slice(1).join(' ') : d[0] || 'Junior'; };
// Zit dit kind in jouw jeugdopleiding?
export const inMijnJeugd = k => { const J = S.trainer && S.trainer.jeugd; return !!(J && J.club === S.trainer.club && J.spelers.some(x => x.kind && x.kindNaam === k.naam)); };
const isMijnWereld = k => k.jongen === (S.wereld !== 'v');
// Welke kinderen kun je nu vragen? (met de reden als het niet kan: dan staat de knop uit)
export function kinderenVoorJeugd(){
  const J = jeugd(); if (!J) return [];
  return kinderen().filter(k => isMijnWereld(k) && !k.geenVoetbal && !k.eigenWeg && kindLeeftijd(k) >= MIN_LFT_ACADEMIE - 1 && kindLeeftijd(k) <= MAX_LFT_ACADEMIE && !inMijnJeugd(k) && !kindProf(k))
    .map(k => { const i = kindInfo(k), V = kindVoetbal(k), lft = kindLeeftijd(k);
      const nee = lft < MIN_LFT_ACADEMIE ? `${k.naam} is pas ${lft}. Vanaf ${MIN_LFT_ACADEMIE} kun je ${k.jongen ? 'hem' : 'haar'} vragen.` : k.jeugdVraag === S.jaar ? `Je hebt het dit seizoen al gevraagd. Volgend seizoen kan het weer.` : null;
      return {k, i, V, lft, nee, buiten:!i.bijJou && !i.zelfdeLand, team:lft >= 19 ? 'O23' : `O${clamp(lft + 1, 16, 19)}`}; });
}
// Hoe groot is de kans dat je kind ja zegt (de band), en dat de andere ouder akkoord gaat (als je kind in een ander land woont)
export const kansKind = k => clamp((k.band - 25) / 55, .05, .97);
export const kansOuder = k => clamp(.25 + (k.band - 50) / 120 + (kindLeeftijd(k) >= 17 ? .15 : 0), .1, .8);
const woordKans = p => p >= .8 ? 'vrijwel zeker' : p >= .6 ? 'waarschijnlijk' : p >= .4 ? 'misschien' : p >= .2 ? 'twijfelachtig' : 'onwaarschijnlijk';
export const kansTekst = (k, buiten) => `${k.naam} zegt ${woordKans(kansKind(k))} ja (jullie band: ${Math.round(k.band)})${buiten ? `; ${ouderNaam(k)} gaat ${woordKans(kansOuder(k))} akkoord` : ''}.`;

// De vraag: wil je naar mijn club komen?
export function vraagKindNaarJeugd(naam){
  const J = jeugd(), k = kinderen().find(x => x.naam === naam); if (!J || !k) return null;
  const r = kinderenVoorJeugd().find(x => x.k === k); if (!r || r.nee) return r ? r.nee : null;
  k.jeugdVraag = S.jaar;
  const c = CLUBS[S.trainer.club], hij = k.jongen ? 'hij' : 'zij', Hij = k.jongen ? 'Hij' : 'Zij', hem = k.jongen ? 'hem' : 'haar', zijn = k.jongen ? 'zijn' : 'haar';
  const pap = S.sp.vrouw ? 'Mam' : 'Pap', oudeClub = r.V ? r.V.club : 'zijn club';
  // je kind zelf
  if (rnd() >= kansKind(k)){
    k.band = clamp(k.band - 2, 0, 100);
    return k.band < 40 ? `"Bij jou? Nee. Ik blijf bij ${oudeClub}." ${k.naam} wil er niets van weten. Jullie band is daar niet goed genoeg voor.`
      : `${k.naam} denkt er lang over na. "Ik heb het hier naar mijn zin bij ${oudeClub}, ${pap.toLowerCase()}. Misschien volgend jaar." ${Hij} wil (nog) niet.`;
  }
  // woont je kind in een ander land: de andere ouder moet akkoord gaan, en je kind komt bij jou wonen
  if (r.buiten){
    if (rnd() >= kansOuder(k)){ k.band = clamp(k.band + 2, 0, 100);
      return `${k.naam} wil wel! Maar ${ouderNaam(k)} niet: "${Hij} gaat niet in z'n eentje naar ${thuisLand()} verhuizen voor voetbal. ${Hij} blijft hier, bij mij." ${k.naam} is teleurgesteld, maar weet nu dat jij ${hem} wilde hebben.`; }
    k.bijMij = true; k.land = thuisLand(); k.band = clamp(k.band + 8, 0, 100); mod('moraal', 6);
  } else k.band = clamp(k.band + 5, 0, 100);
  const x = neemOpInJeugd(k, J); mod('moraal', 4);
  krantMelding(`Trainer ${S.sp.naam} haalt eigen ${k.jongen ? 'zoon' : 'dochter'} naar de jeugd`, `${k.naam} ${achternaam()} (${r.lft}) komt over van ${oudeClub} en gaat spelen in de ${teamVan(x)} van ${c.n}.`, KRANTEN[c.t]);
  return r.buiten
    ? `${k.naam} zegt meteen ja. Na een lang gesprek gaat ook ${ouderNaam(k)} akkoord: ${k.naam} verhuist naar ${thuisLand()} en komt bij jou wonen. Vanaf nu speelt ${hij} in de ${teamVan(x)} van ${c.n}.`
    : `"Echt? Bij jou?" ${k.naam} vliegt je om de nek. Vanaf nu speelt ${hij} in de ${teamVan(x)} van ${c.n}, met ${zijn} eigen achternaam op ${zijn} shirt.`;
}
// Je kind in je jeugdopleiding: zijn positie en talent uit zijn jeugdvoetbal
function neemOpInJeugd(k, J){
  const V = kindVoetbal(k) || {talent:55, pos:'M'}, s = CLUBS[S.trainer.club].s, lft = kindLeeftijd(k), an = achternaam(), t = (V.talent - 55) / 3;
  const n = J.spelers.some(x => x.n === an) ? `${an} jr.` : an;
  const kk = clamp(Math.round(s - 32 + (lft - 15) * 2.5 + t + randInt(-2, 2)), 18, 85), pot = clamp(Math.round(s - 8 + (V.talent - 55) / 2 + randInt(-3, 5)), kk + 2, 95);
  const x = {v:k.naam[0], n, pos:V.pos || 'M', k:kk, kStart:kk, pot, lft, sinds:S.jaar, parel:V.talent >= 80, wed:0, g:0, as:0, tot:{wed:0, g:0, as:0}, kind:true, kindNaam:k.naam};
  J.spelers.push(x); if (k.vb){ k.vb.club = CLUBS[S.trainer.club].n; k.vb.prof = true; } // (in het overzicht van je kinderen: nu jouw club)
  (J.nieuws = J.nieuws || []).unshift({t:`${k.naam} ${an} (${lft}), je eigen ${k.jongen ? 'zoon' : 'dochter'}, komt naar de ${teamVan(x)}.`});
  return x;
}
// Elke week (jeugd.js): wordt je kind 15, dan hoor je dat het kan (één keer per seizoen), en de leeftijd van je kind in de jeugd klopt
export function zoonJeugdWeek(J){
  for (const x of J.spelers) if (x.kind){ const k = kinderen().find(y => y.naam === x.kindNaam); if (k) x.lft = kindLeeftijd(k); }
  const r = kinderenVoorJeugd().find(r => !r.nee && r.k.jeugdTip !== S.jaar); if (!r || !S.week || !S.week.tekst) return;
  r.k.jeugdTip = S.jaar;
  S.week.tekst.push(`${r.k.naam} is ${r.lft} en speelt in de ${r.V ? `${r.V.sz ? r.V.sz.team : ''} van ${r.V.club}` : 'jeugd'}. In je tab Jeugd kun je ${r.k.jongen ? 'hem' : 'haar'} vragen of ${r.k.jongen ? 'hij' : 'zij'} naar jouw ${r.team} wil komen.`);
}
