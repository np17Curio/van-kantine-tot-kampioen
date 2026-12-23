import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { AANTAL_RONDES } from '../../data/gegevens.js';
import { roddel } from '../media/roddel.js';
import { isProf } from './sponsors.js';
import { steriel } from './sterilisatie.js';
import { onrust } from '../speler/kalmte.js';
import { isVrouw, pa, partnerVrouw } from '../../core/geslacht.js';

/* ===================== One night stand ===================== */
// Bij het stappen (liefde.js gaStappen) kun je iemand mee naar huis nemen. Meestal gebeurt er daarna niks, maar soms
// komt er een paar weken later een vervolg (S.sp.ons.gevolg, via S.wachtEv): een stalker, een zwangerschap of chantage.
export const ons = () => S.sp.ons || (S.sp.ons = {keer:0, gevolg:null, alimentatie:null});
const kans = () => clamp(.5 + (S.sp.moraal - 60) / 300 + Math.min(S.sp.rep, 60) / 250, .2, .85);
// Kan het gevolg 'zwanger' (een man en een vrouw, en jij of zij raakt zwanger)?
const zwangerMogelijk = () => isVrouw() !== partnerVrouw() && !steriel(); // (gesteriliseerd: sterilisatie.js)
const zwijggeld = () => Math.max(2000, Math.min(500000, Math.round(S.sp.salaris * .08 / 500) * 500));
const advocaat = () => Math.max(1500, Math.min(60000, Math.round(S.sp.salaris * .02 / 500) * 500));
export const alimentatiePerWeek = () => Math.max(40, Math.min(8000, Math.round(S.sp.salaris * .06 / 52 / 10) * 10));

// De avond zelf: geeft de tekst terug (een optie in het stappen-event)
export function meeNaarHuis(naam){
  const sp = S.sp, o = ons();
  if (rnd() > kans()) { mod('moraal', -2); return `Je vraagt of ${naam} nog mee wil naar jouw huis. ${pa.Ze} lacht: "Leuk geprobeerd." ${pa.Ze} gaat met ${pa.vriendinnen} naar huis.`; }
  nachtGevolg(naam);
  if (isProf() && rnd() < .35) roddel(`${sp.naam} verlaat club met onbekende schone`, `Om 3 uur 's nachts stapten ${sp.naam} en een onbekende samen in een taxi.`);
  return pick([`Jullie dansen tot sluitingstijd en ${naam} gaat mee naar jouw huis. De volgende ochtend drinken jullie nog een kop koffie, dan gaat ${pa.ze} weer.`,
    `Het klikt meteen. ${naam} gaat mee naar huis. 's Ochtends is ${pa.ze} al weg, met een briefje op tafel: "Was leuk! x"`]);
}
// Een nacht met iemand (ook buiten de club: relatie-spanning.js): moraal, en misschien een vervolg (stalker, zwangerschap, chantage)
export function nachtGevolg(naam){
  const o = ons();
  o.keer++; mod('moraal', 6); mod('fit', -4); mod('focus', -2);
  // wat gebeurt er nog? (alleen als er nog niks loopt)
  if (!o.gevolg){
    const r = rnd(), bekend = isProf();
    const soort = r < .14 ? 'stalker' : r < .14 + (zwangerMogelijk() ? .12 : 0) ? 'zwanger' : r < .3 + (bekend ? .12 : 0) && bekend ? 'chantage' : null;
    if (soort) o.gevolg = {soort, naam, over:randInt(2, 5), stap:0};
  }
}

// Elke week (game/week.js): het vervolg aftellen, en de alimentatie betalen
export function onsWeek(eerste){
  const sp = S.sp, o = sp.ons; if (!o || eerste) return;
  if (o.alimentatie){ const b = Math.min(sp.geld, o.alimentatie.perWeek); sp.geld -= b; }
  const g = o.gevolg; if (!g || g.soort === 'flirtZwanger') return; // (zwanger van je flirt: intiem.js)
  if (--g.over > 0 || S.wachtEv) return;
  const ev = g.soort === 'stalker' ? stalkerEvent(g) : g.soort === 'zwanger' ? zwangerEvent(g) : chantageEvent(g);
  if (ev) S.wachtEv = ev;
}
const klaar = () => { ons().gevolg = null; };
const opnieuw = (g, w) => { g.stap++; g.over = w; };

// ---------- een stalker ----------
function stalkerEvent(g){
  const sp = S.sp, n = g.naam;
  const tekst = g.stap === 0 ? `Sinds jullie nacht samen stuurt ${n} je tientallen berichten per dag. Vanochtend stond ${pa.ze} ineens voor je deur.`
    : g.stap === 1 ? `${n} houdt niet op. ${pa.Ze} staat na de training bij het hek van het trainingscomplex en heeft een nieuw account aangemaakt om je te blijven volgen.`
    : `Het wordt eng: ${n} weet waar je boodschappen doet en welke route je naar huis rijdt. Je slaapt er slecht van.`;
  onrust(4 + g.stap * 3, 'Een stalker'); mod('focus', -4);
  const verder = (t, weken) => { opnieuw(g, weken); mod('moraal', -4); return t; };
  return {soort:'prive', beeld:'berichten', tekst, opts:[
    {l:'Rustig met ' + pa.hem + ' praten', f(){ if (rnd() < .55 - g.stap * .15){ klaar(); mod('moraal', 3); return `Je legt ${n} rustig uit dat het bij één nacht blijft. ${pa.Ze} moet even huilen, maar ${pa.ze} begrijpt het. Je hoort niks meer.`; }
      return verder(`Je praat met ${n}, maar ${pa.ze} hoort alleen wat ${pa.ze} wil horen. "Ik wist dat je om me gaf!"`, randInt(2, 4)); }},
    {l:'Overal blokkeren', f(){ if (rnd() < .45){ klaar(); return `Je blokkeert ${n} op je telefoon en al je accounts. Na een paar weken stilte lijkt het over.`; }
      return verder(`Je blokkeert ${n}, maar ${pa.ze} maakt meteen nieuwe accounts aan. De berichten worden bozer.`, randInt(2, 3)); }},
    {l:'Naar de politie (en de club)', f(){ klaar(); ons().contactverbod = {naam:n, tot:S.jaar + 1}; mod('moraal', -2); if (isProf()) roddel(`${sp.naam} doet aangifte tegen stalker`, `De club bevestigt dat er een contactverbod is. "We staan achter ${sp.naam}."`);
      return `Je doet aangifte. ${n} krijgt een contactverbod en de beveiliging van de club let extra op. Eindelijk rust.`; }},
    {l:'Negeren en hopen dat het overgaat', f(){ return verder('Je doet alsof er niks aan de hand is. Het gaat niet over.', randInt(2, 4)); }}]};
}

// ---------- zwanger ----------
function zwangerEvent(g){
  const sp = S.sp, n = g.naam, weken = Math.max(12, AANTAL_RONDES - g.over - 4);
  klaar();
  // een speelster: jij bent zelf zwanger
  if (isVrouw()) return {soort:'prive', beeld:'test', tekst:`Je bent al een paar dagen misselijk. Je doet een test: je bent zwanger, van ${n}, van die ene nacht.`, opts:[
    {l:'Het kindje houden, en ' + n + ' vertellen', f(){ sp.zwanger = weken; mod('moraal', 4); const r = rnd() < .5;
      return r ? `${n} schrikt, maar wil erbij zijn. Jullie gaan het samen opvoeden, ook al zijn jullie geen stel.` : `${n} wil er niks mee te maken hebben. Jij gaat het alleen doen, met je familie om je heen.`; }},
    {l:'Een relatie proberen met ' + n, f(){ sp.zwanger = weken; if (!sp.relatie){ sp.relatie = {naam:n, band:40, weken:0}; return `Jullie besluiten het een kans te geven. Een vreemd begin, maar ${n} doet zijn best.`; } return 'Je hebt al een relatie. Dat wordt een moeilijk gesprek...'; }}]};
  return {soort:'prive', beeld:'test', tekst:`${n} belt je, met trillende stem. "Ik moet je iets vertellen. Ik ben zwanger. En het is van jou."`, opts:[
    {l:'Je verantwoordelijkheid nemen: je wordt vader', f(){ sp.exZw = {weken, naam:n}; ons().alimentatie = {naam:n, perWeek:alimentatiePerWeek()}; mod('moraal', 2); mod('focus', -5);
      // (de pers weet van niks: pas als de moeder het vertelt, staat het in de krant: geheim-kind.js)
      return `Je schrikt, maar je gaat ervoor. Jij en ${n} voeden het kindje samen op, ook al zijn jullie geen stel. Je betaalt ${geldTxt(alimentatiePerWeek())} per week alimentatie.`; }},
    {l:'Een relatie proberen met ' + n, f(){ sp.exZw = {weken, naam:n}; if (!sp.relatie){ sp.relatie = {naam:n, band:40, weken:0}; mod('moraal', 4); return `Jullie besluiten het een kans te geven, voor het kindje. Een vreemd begin, maar wie weet.`; }
      ons().alimentatie = {naam:n, perWeek:alimentatiePerWeek()}; if (sp.relatie) sp.relatie.band = clamp(sp.relatie.band - 30, 0, 100); return `Je hebt al een relatie. ${sp.relatie.naam} is er kapot van. Je betaalt ${geldTxt(alimentatiePerWeek())} per week voor het kindje.`; }},
    {l:'Om een DNA-test vragen', f(){ if (rnd() < .3){ mod('moraal', 8); return `De uitslag komt: het kindje is niet van jou. Opgelucht haal je adem. ${n} verontschuldigt zich.`; }
      sp.exZw = {weken, naam:n}; ons().alimentatie = {naam:n, perWeek:alimentatiePerWeek()}; mod('moraal', -4);
      return `De test is duidelijk: het is van jou. ${n} is gekwetst dat je eraan twijfelde. Je betaalt ${geldTxt(alimentatiePerWeek())} per week alimentatie.`; }}]};
}

// ---------- chantage ----------
function chantageEvent(g){
  const sp = S.sp, n = g.naam, som = zwijggeld() * (g.stap + 1), adv = advocaat();
  const pers = () => { mod('rep', -6); mod('moraal', -8); onrust(8, 'Chantage'); roddel(`Pikante foto's van ${sp.naam} uitgelekt`, `${n} vertelt alles over een nacht met de voetballer. De club wil niet reageren.`); };
  return {soort:'prive', beeld:'camera', tekst:`${n} stuurt je een bericht: ${pa.ze} heeft foto's en berichten van jullie nacht samen. "Voor ${geldTxt(som)} vergeet ik alles. Anders gaan ze naar de roddelbladen."`, opts:[
    {l:`Betalen (${geldTxt(som)})`, f(){ sp.geld = Math.max(0, sp.geld - som); mod('moraal', -4);
      if (rnd() < .35 && g.stap < 2){ opnieuw(g, randInt(4, 8)); return `Je betaalt. ${n} bedankt je en verdwijnt. Voor nu... want wie één keer betaalt, wordt vaak nog een keer gebeld.`; }
      klaar(); return `Je betaalt ${geldTxt(som)}. ${n} wist alles, zegt ${pa.ze}. Je hoort niks meer.`; }},
    {l:`Een advocaat inschakelen (${geldTxt(adv)})`, f(){ sp.geld = Math.max(0, sp.geld - adv); klaar();
      if (rnd() < .8) return `Je advocaat stuurt ${n} een brief: chantage is strafbaar. Het blijft stil. De foto's verschijnen nooit.`;
      pers(); return `Je advocaat dreigt met aangifte, maar ${n} zet de foto's toch online. Het is overal in het nieuws.`; }},
    {l:'Weigeren: "Doe maar"', f(){ klaar(); if (rnd() < .55){ pers(); return `${n} doet wat ${pa.ze} zei. De foto's staan in de roddelbladen en je teamgenoten lachen je uit in de kleedkamer.`; }
      mod('moraal', 3); return `${n} blufte. Er verschijnt niks. Je hebt het goed ingeschat.`; }}]};
}
