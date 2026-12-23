import { S, club, mod } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { thuisLand } from '../../data/landen.js';
import { eindRelatie } from '../gebeurtenissen.js';

/* ===================== Verhuurd worden of terugkeren: gaat je partner mee? ===================== */
// Leer je iemand kennen bij je huurclub, dan woont die daar. Ga je terug naar je eigen club, dan moeten jullie praten:
// gaat hij/zij mee, komt hij/zij later, wordt het een latrelatie, of is het klaar? Andersom ook: je wordt verhuurd.
// r.vraag = {id, n, land, terug, naar}: het gesprek dat nog moet komen (de eerste week bij je nieuwe club).
// Blijft je partner achter: r.stad = {id, n, land} (zelfde land) of r.afstand = land (afstand.js). r.komt = weken tot de verhuizing.

const rel = () => { const r = S.sp && S.sp.relatie; return r && !r.uit ? r : null; };
const ver = r => !!(r && ((r.afstand && r.afstand !== thuisLand()) || r.stad));
export const partnerVer = () => ver(rel());
// Wonen jullie echt in één huis? (anders geen appjes als "kom je snel thuis?")
export const woontSamen = () => { const r = rel(); return !!r && !ver(r) && !!(r.samen || r.getrouwd); };
export const partnerPlek = () => { const r = rel(); return !ver(r) ? '' : r.stad ? `in de buurt van ${r.stad.n}` : `in ${r.afstand}`; };

/* ---------- appjes die passen bij hoe jullie wonen ---------- */
const HUIS = /\bthuis\b|sleutels|\bkat\b|afwas|wekker|brood meenemen|pannenkoeken|vanavond eten\?|koken vanavond|op de bank|bij mijn zus slapen|tot vanavond|eraan! En een verrassing/i;
const DICHTBIJ = /vanavond|vanmiddag|zaterdag|zondag|dit weekend|dagje|stranddag|salsa|appartement|knuffel|massage|recept|filmavond|\bdate\b|uit eten|tafel gereserveerd|bioscoop/i;
export function pastBijWonen(x){
  if (woontSamen()) return true;
  const t = Array.isArray(x) ? x.join(' ') : String(x);
  return !HUIS.test(t) && !(partnerVer() && DICHTBIJ.test(t));
}
// (blijft er niks over, dan liever de hele lijst dan een lege)
export const passendeAppjes = l => { const p = l.filter(pastBijWonen); return p.length ? p : l; };

/* ---------- het gesprek klaarzetten (o23.js: gaHuren en terugVanHuur, vóór je van club wisselt) ---------- */
// terug: je gaat terug naar je eigen club. Dan is het alleen een vraag als jullie elkaar tijdens de huur leerden kennen
export function zetPartnerVraag(terug, naar){
  const r = rel(), sp = S.sp; if (!r || r.vraag || ver(r)) return false; // (loopt er al een vraag, dan woont je partner nog op de oude plek)
  if (terug && (r.weken || 0) > (sp.sindsTransfer || 0) + 1) return false;
  r.vraag = {id:sp.club, n:club().n, land:thuisLand(), terug:!!terug, naar};
  return true;
}
const hier = () => { const r = rel(); r.stad = null; r.afstand = null; r.komt = 0; };
function blijftAchter(q){
  const r = rel(); r.samen = false;
  if (q.land !== thuisLand()){ r.afstand = q.land; for (const k of S.sp.kinderen || []) if (k.ouder === r.naam && !k.bijMij) k.land = q.land; }
  else r.stad = {id:q.id, n:q.n, land:q.land};
}
const kansMee = () => { const r = rel(); return clamp(.1 + (r.band ?? 50) / 125 + (r.weken || 0) / 200 + (r.samen ? .12 : 0) + (r.getrouwd ? .25 : 0) - (r.vraag && r.vraag.land !== thuisLand() || r.afstand ? .15 : 0), .08, .95); };
const jong = () => S.sp.leeftijd < 18;

function meeTekst(q){
  const r = rel(), n = r.naam, samen = woontSamen();
  if (rnd() < .3){
    blijftAchter(q); r.komt = randInt(3, 7); r.band = clamp((r.band ?? 50) + 4, 0, 100);
    return `"Ja. Maar ik moet hier eerst nog dingen afmaken." ${n} komt over ${r.komt} weken naar je toe.`; }
  hier(); r.band = clamp((r.band ?? 50) + 6, 0, 100); mod('moraal', 6);
  return samen ? `"Natuurlijk ga ik mee. Waar jij bent, is thuis." Een week later staan jullie dozen in de gang.`
    : `"Ja. Ik ga met je mee." ${n} zoekt een eigen kamer bij jou in de buurt, want jullie wonen nog niet samen.`;
}
function lat(q){
  const r = rel(); blijftAchter(q); r.band = clamp((r.band ?? 50) - 3, 0, 100);
  return `Jullie blijven samen, maar op afstand. ${r.naam} blijft ${partnerPlek()} wonen. Het wordt veel reizen en videobellen.`;
}
function neeEvent(q){
  const r = rel(), n = r.naam;
  const waarom = jong() ? '"Mijn ouders vinden dat nooit goed. Ik zit nog op school."' : (r.weken || 0) < 10 ? '"Ik vind je echt leuk. Maar we kennen elkaar nog maar kort. Dit gaat me te snel."'
    : pick(['"Mijn werk is hier. Dat kan ik niet zomaar opgeven."', '"Mijn familie en vrienden wonen hier. Ik wil hier niet weg."', '"Ik ben net met mijn opleiding bezig. Ik kan nu niet weg."']);
  return {soort:'prive', tekst:`${waarom} ${n} gaat niet met je mee. Wat nu?`, opts:[
    {sim:true, l:'Samen blijven, maar op afstand', f(){ return lat(q); }},
    ...(jong() ? [] : [{l:'Nog één keer vragen', f(){
      if (rnd() < kansMee() * .4) return `${n} zwijgt lang. ` + meeTekst(q);
      r.band = clamp((r.band ?? 50) - 6, 0, 100); return `"Vraag het me alsjeblieft niet nog een keer." ${n} is er verdrietig van. ` + lat(q); }}]),
    {l:'Het uitmaken', f(){ return eindRelatie(`Jullie huilen allebei. "Dit werkt niet op afstand." Het is over tussen jou en ${n}.`); }}]};
}
function vraagEvent(q){
  const r = rel(), n = r.naam, nu = club().n;
  const tekst = q.terug
    ? `Je huurperiode bij ${q.n} zit erop en je speelt weer bij ${nu}. Maar ${n} leerde je dáár kennen, en ${pa.ze} woont daar nog. "Jij gaat weg. En wij dan?"`
    : `Je speelt nu bij ${nu}. ${n} woont nog in de buurt van ${q.n}. "Jij gaat weg. En wij dan?"`;
  return {soort:'prive', tekst, opts:[
    {sim:true, l:`Vragen of ${n} met je meegaat`, f(){
      if (!jong() && rnd() < kansMee()) return meeTekst(q);
      if ((r.band ?? 50) < 35 && rnd() < .6) return eindRelatie(`${n} schudt ${pa.zijn} hoofd. "Het ging al niet goed tussen ons. Laten we stoppen." Het is uit.`);
      S.volgEv = neeEvent(q); return `${n} kijkt weg en zegt even niks.`; }},
    {l:'Samen blijven, maar op afstand', f(){ return lat(q); }},
    {l:'Het uitmaken', f(){ return eindRelatie(`Je zegt ${n} dat het beter is om te stoppen, nu je weggaat. ${pa.Ze} had dit niet verwacht.`); }}]};
}

/* ---------- elke week (game/week.js) ---------- */
export function partnerVerhuisWeek(eerste){
  const r = rel(), sp = S.sp; if (!r) return;
  // je speelt (weer) waar je partner woont: geen afstand meer
  if (r.stad && !sp.clubloos && r.stad.id === sp.club && r.stad.land === thuisLand()) hier();
  if (r.stad && !eerste && !r.komt && rnd() < .3) r.band = clamp((r.band ?? 50) - 1, 0, 100); // (op afstand kost moeite)
  if (r.komt > 0){
    if (!ver(r)) r.komt = 0;
    else if (!eerste && --r.komt <= 0){ hier(); r.band = clamp((r.band ?? 50) + 5, 0, 100); mod('moraal', 6); S.week.tekst.push(`${r.naam} is verhuisd en woont nu bij jou in de buurt. Geen lange reizen meer!`); }
  }
  const q = r.vraag; if (!q || sp.clubloos) return;
  if (q.id === sp.club && q.land === thuisLand()){ r.vraag = null; return; } // (de huurclub kocht je: je blijft gewoon)
  if (S.wachtEv || S.ev) return; // (volgende week)
  r.vraag = null; S.wachtEv = vraagEvent(q);
}

/* ---------- later nog eens vragen (privé-tab) ---------- */
export const magVerhuisVragen = () => { const r = rel(); return !!r && ver(r) && !r.komt && !jong() && (r.gevraagd == null || (r.weken || 0) - r.gevraagd >= 6); };
export function vraagVerhuizen(){
  if (!magVerhuisVragen()) return;
  const r = rel(), n = r.naam; r.gevraagd = r.weken || 0;
  if (rnd() < kansMee() * .7){ r.komt = randInt(2, 5); r.band = clamp((r.band ?? 50) + 4, 0, 100); S.week.tekst.push(`"Oké. Ik mis je te veel." ${n} komt over ${r.komt} weken bij jou in de buurt wonen.`); }
  else { r.band = clamp((r.band ?? 50) - 1, 0, 100); S.week.tekst.push(`${n} wil nog niet verhuizen. "Geef me tijd." Over een paar weken kun je het nog eens vragen.`); }
}
