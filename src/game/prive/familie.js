import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, pick, rnd } from '../../core/utils.js';
import { thuisLand } from '../../data/landen.js';
import { TAAL, inBuitenland, thuis, vluchtPrijs } from './buitenland-leven.js';
import { kindLeeftijd } from './gezin.js';
import { weekFactor } from '../../data/gegevens.js';
import { focusBoost } from '../wedstrijd/momenten.js';
import { isSpeler } from './rol.js';

/* ===================== Familie: je ouders ===================== */
export const ouders = () => { const o = S.sp.ouders || (S.sp.ouders = {boos:false, trots:false}); if (o.band === undefined) o.band = 70; return o; };
// Waar wonen je ouders (o.land; standaard je geboorteland) en woon jij nog bij ze? Ver weg = niet in het land waar jij nu woont.
export const oudersLand = () => (S.sp && S.sp.ouders && S.sp.ouders.land) || thuis();
export const woontBijOuders = () => !!(S.sp && (S.sp.woning || 'ouders') === 'ouders');
export const oudersVer = () => oudersLand() !== thuisLand();
// Naar een ander land terwijl je nog thuis woont? Dan verhuizen je ouders mee, of je gaat op jezelf wonen (onder de 18: bij een gastgezin van de club).
// Elke week (game/week.js), ook in de eerste week van een seizoen: zo vangt het elke manier van verhuizen op (transfer, huur, O23, terug naar huis).
function opJezelf(land){ const sp = S.sp, jong = sp.leeftijd < 18; sp.woning = jong ? 'gastgezin' : 'studio';
  return jong ? `De club regelt een gastgezin voor je in ${land}. Je hebt een eigen kamertje, en je gastmoeder kookt elke avond.` : `Je huurt een studio in ${land} (€80 per week). Voor het eerst woon je echt op jezelf.`; }
export function oudersWonenWeek(){
  const sp = S.sp; if (!sp || !isSpeler() || !S.week) return; const o = ouders(), land = thuisLand(), was = oudersLand();
  if (sp.woning === 'gastgezin' && was === land){ sp.woning = 'ouders'; S.week.tekst.push('Je woont weer bij je ouders. Je moeder heeft je kamer nog precies zo gelaten.'); return; }
  if (was === land) return;
  if (!woontBijOuders()){ if (was !== thuis()){ o.land = null; S.week.tekst.push(`Je ouders verhuizen terug naar ${thuis()}. Ze woonden alleen in ${was} om bij jou te zijn.`); } return; }
  if (land === thuis()){ o.land = null; S.week.tekst.push(`Je ouders verhuizen met je mee terug naar ${land}. Ze zijn blij weer thuis te zijn.`); return; } // (ze woonden alleen voor jou in het buitenland)
  if (S.wachtEv || (S.fase === 'event' && S.ev)) return; // (een andere gebeurtenis gaat voor: volgende week)
  const jong = sp.leeftijd < 18;
  S.wachtEv = {soort:'prive', tekst:`Je speelt nu in ${land}, maar je woont nog bij je ouders in ${was}. Elke dag op en neer kan niet. Wat doe je?`, opts:[
    {l:'Vragen of je ouders met je meeverhuizen', sim:jong, f(){
      if (rnd() < clamp(.2 + o.band / 200 + (jong ? .3 : 0) - (sp.leeftijd >= 21 ? .15 : 0), .05, .9)){ o.land = land; o.band = clamp(o.band + 5, 0, 100); mod('moraal', 5); if (sp.buitenland) sp.heimwee = clamp((sp.heimwee || 0) - 15, 0, 100);
        return `Je ouders zeggen ja! Je vader regelt het met zijn werk en je moeder pakt de dozen in. Ze verhuizen met je mee naar ${land}. Je woont gewoon thuis, alleen nu in ${land}.`; }
      mod('moraal', -2); return `Je ouders kunnen niet zomaar weg uit ${was}: werk, opa en oma, vrienden. "We komen zo vaak mogelijk langs." ${opJezelf(land)}`; }},
    {l:jong ? 'Bij een gastgezin van de club gaan wonen' : 'Op jezelf gaan wonen', sim:!jong, f(){ o.band = clamp(o.band - 2, 0, 100); mod('moraal', 2);
      return `${opJezelf(land)} Je moeder huilt bij het afscheid. "Bel je elke dag?"`; }}]};
}
export function ouderActie(id){
  const sp = S.sp, w = S.week, o = ouders(); if (w.ouder) return; let t;
  // In het buitenland wonen je ouders ver weg: videobellen in plaats van langsgaan, en voor je wedstrijd moeten ze vliegen
  if (oudersVer() && id === 'eten'){ o.band = clamp(o.band + 4, 0, 100); mod('moraal', 2); t = `Je videobelt met je ouders in ${oudersLand()}. ${pick(['Je moeder laat zien wat ze vanavond eten. Je krijgt er heimwee van.', 'Je vader wil alles weten over je nieuwe club.', 'Ze houden de telefoon veel te dichtbij, maar het is gezellig.'])}`; }
  else if (oudersVer() && id === 'wedstrijd'){ const p = ouderVliegPrijs(); if (sp.geld < p) return; sp.geld -= p; o.band = clamp(o.band + 9, 0, 100); mod('moraal', 4); t = `Je laat je ouders overvliegen (${geldTxt(p)}). Ze zitten op de tribune met een spandoek met jouw naam, in het ${TAAL[thuisLand()] || 'Engels'} nog wel.`; }
  else if (id === 'eten'){ o.band = clamp(o.band + 6, 0, 100); mod('moraal', 3); focusBoost(2); t = sp.leeftijd < 18 ? 'Je helpt je moeder met koken en jullie eten met z\'n allen aan tafel. Je vader vraagt honderd dingen over je training.' : `Je gaat zondag bij je ouders eten. ${pick(['Je moeder heeft je lievelingseten gemaakt.', 'Je vader laat trots de krantenknipsels over jou zien.', 'Net als vroeger: stamppot en verhalen.'])}`; }
  else if (id === 'helpen'){ o.band = clamp(o.band + 6, 0, 100); let ex = ''; if (o.boos && rnd() < .35){ o.boos = false; ex = ' Je ouders zien dat je je best doet. Ze zijn niet meer boos.'; } t = `Je stofzuigt, ruimt de vaatwasser in en brengt het vuilnis buiten zonder dat iemand het vraagt.${ex}`; }
  else if (id === 'wedstrijd'){ o.band = clamp(o.band + 7, 0, 100); mod('moraal', 3); t = `Je ouders staan langs de lijn bij je wedstrijd. Je vader heeft een spandoek gemaakt met jouw naam.`; }
  else if (id === 'bellen'){ o.band = clamp(o.band + 3, 0, 100); t = `Je belt je moeder even. Na een uur hangen jullie op. "Eet je wel genoeg groente?"`; }
  else if (id === 'cadeau'){ const p = ouderCadeau(); if (sp.geld < p) return; sp.geld -= p; o.band = clamp(o.band + 10, 0, 100); mod('moraal', 3); t = `Je verrast je ouders met ${p >= 5000 ? 'een reis naar Italië' : p >= 1000 ? 'een nieuwe tv' : 'een etentje in een goed restaurant'}. Je moeder huilt van blijdschap.`; }
  if (!t) return; w.ouder = id; w.tekst.push(t);
}
export const ouderVliegPrijs = () => 2 * vluchtPrijs();
export const ouderCadeau =() => Math.max(60, Math.min(8000, Math.round(S.sp.geld * .02 / 10) * 10));
export function kindActie(){ const sp = S.sp, w = S.week, k = (sp.kinderen || []); if (!k.length || w.kind) return; w.kind = true; mod('moraal', 5); focusBoost(2); const x = pick(k), lft = kindLeeftijd(x);
  w.tekst.push(lft < 2 ? `Je speelt de hele middag met ${x.naam} op de vloer. ${x.jongen ? 'Hij' : 'Zij'} lacht om alles.` : lft < 6 ? `Je leert ${x.naam} een balletje trappen in de tuin. Talent!` : `Je gaat met ${x.naam} naar de dierentuin. ${x.jongen ? 'Hij' : 'Zij'} wil alles weten over de leeuwen.`); }
// Elke week: een goede band met je ouders geeft rust, een slechte kost moraal. Jong? Dan krijg je soms wat extra zakgeld
export function familieWeek(eerste){ if (eerste) return; const sp = S.sp, o = ouders();
  o.band = clamp(o.band - .5 * weekFactor(), 0, 100);
  if (o.band >= 75) mod('moraal', 1); else if (o.band < 30) mod('moraal', -1);
  if (sp.leeftijd < 18 && o.band >= 70 && rnd() < .2){ sp.geld += 20; S.week.tekst.push('Je vader stopt je stiekem €20 toe. "Niet tegen je moeder zeggen."'); }
}
