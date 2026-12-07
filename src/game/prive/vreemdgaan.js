import { S, mod } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { roddel } from '../media/roddel.js';
import { isProf } from './sponsors.js';
import { meeNaarHuis, ons } from './onenightstand.js';
import { nieuweNaam } from './liefde.js';

/* ===================== Vreemdgaan ===================== */
// Heb je een relatie en ga je feesten (verleidingen.js feesten), dan kan iemand met je flirten: verleidingEvent().
// Wat je doet blijft geheim in S.sp.relatie.geheim = {naam, ernst, weken, affaire}: ernst 1 = gezoend, 2 = een nacht, 3 = een affaire.
// Elke week (vreemdWeek, vanuit game/week.js) kan het uitkomen (hoe erger en hoe bekender je bent, hoe groter de kans),
// of knaagt je schuldgevoel en kun je het zelf opbiechten. Na een tijd zonder dat iemand iets merkt, zakt het weg.
// (Met de relatie verdwijnt ook het geheim: het hoort bij deze relatie.)

const band = (n) => { const r = S.sp.relatie; if (r) r.band = clamp((r.band ?? 50) + n, 0, 100); };
function zetGeheim(naam, ernst, affaire = false){
  const r = S.sp.relatie; if (!r) return;
  const g = r.geheim;
  r.geheim = {naam, ernst:Math.max(ernst, g ? g.ernst : 0), weken:0, affaire:affaire || !!(g && g.affaire && g.naam === naam)};
  r.vreemd = (r.vreemd || 0) + 1;
}

// Kans dat iemand je benadert tijdens het feesten (vaker als je bekend bent, minder als het thuis heel goed gaat)
export const verleidingKans = () => { const sp = S.sp, r = sp.relatie; if (!r || r.uit || sp.leeftijd < 18) return 0; return clamp(.35 + (isProf() ? .15 : 0) - ((r.band ?? 50) - 50) / 250, .2, .6); };

export function verleidingEvent(){
  const sp = S.sp, r = sp.relatie, naam = nieuweNaam(), lief = r.naam, bekend = isProf();
  return {soort:'prive', tekst:`Het is al laat. ${naam} komt naast je staan aan de bar${bekend ? ' en weet precies wie je bent' : ''}. ${pa.Ze} lacht om alles wat je zegt en blijft dicht bij je staan. ${lief} ligt thuis te slapen.`, opts:[
    {l:`Zeggen dat je een ${pa.vriend} hebt`, f(){ band(2); mod('moraal', 1);
      return `"Sorry, ik heb een ${pa.vriend}." ${naam} haalt ${pa.zijn} schouders op en loopt weg. Je appt ${lief} dat je ${pa.hem} mist.`; }},
    {l:'Nummers uitwisselen', f(){ zetGeheim(naam, 1); mod('moraal', 2);
      S.sp.relatie.geheim.app = randInt(2, 4); // (over een paar weken appt hij/zij je)
      return `Jullie wisselen nummers uit. "Gewoon als vrienden", zeg je tegen jezelf. Op weg naar huis zet je je telefoon op stil.`; }},
    {l:`${naam} zoenen`, f(){ zetGeheim(naam, 1); mod('moraal', 3); mod('focus', -3);
      if (bekend && rnd() < .3){ roddel(`${sp.naam} zoenend gespot in nachtclub`, `Op beelden is ${sp.naam} te zien met iemand die duidelijk niet ${lief} is.`); r.geheim.foto = true; }
      return `Het gebeurt gewoon. Een zoen in een donker hoekje van de club. Even later sta je buiten en bonkt je hart. Wat heb je gedaan?`; }},
    {l:'Mee naar huis gaan', f(){ const voor = ons().keer, t = meeNaarHuis(naam);
      if (ons().keer === voor) return t; // (hij/zij wilde niet)
      zetGeheim(naam, 2); mod('focus', -4);
      if (bekend && rnd() < .25) r.geheim.foto = true;
      return `${t} Je telefoon heeft drie gemiste oproepen van ${lief}.`; }},
    {l:`Meteen naar huis, naar ${lief}`, f(){ band(3); mod('focus', 2);
      return `Je pakt je jas en neemt een taxi naar huis. ${lief} wordt half wakker en vraagt of het leuk was. "Ja, maar thuis is beter."`; }}]};
}

// ---------- elke week ----------
export function vreemdWeek(eerste){
  const sp = S.sp, r = sp.relatie; if (eerste || !r || !r.geheim || S.wachtEv) return;
  const g = r.geheim; g.weken++;
  if (g.affaire){ mod('moraal', 1); mod('focus', -2); }
  // de ander appt je (na nummers uitwisselen of een nacht): een affaire beginnen of niet
  if (g.app != null && --g.app <= 0){ g.app = null; S.wachtEv = affaireEvent(g); return; }
  const kans = clamp((.03 + g.ernst * .03 + (g.affaire ? .06 : 0) + (g.foto ? .12 : 0) + (isProf() ? .03 : 0)) * (g.weken > 10 ? .4 : 1), 0, .4);
  if (rnd() < kans){ S.wachtEv = betraptEvent(g); return; }
  if (rnd() < .08 + g.ernst * .03){ S.wachtEv = schuldEvent(g); return; }
  // lang niks gemerkt (en geen affaire meer): het zakt weg
  if (!g.affaire && g.weken > 16 + g.ernst * 4){ r.geheim = null; }
}

function affaireEvent(g){
  const r = S.sp.relatie, n = g.naam;
  return {soort:'prive', beeld:'berichten', tekst:`Een berichtje van ${n}: "Ik moet steeds aan je denken. Zien we elkaar weer? 😏" ${r.naam} zit naast je op de bank.`, opts:[
    {l:'Afspreken: stiekem verder', f(){ g.affaire = true; g.ernst = 3; g.weken = 0; mod('moraal', 4); mod('focus', -4);
      return `Je typt snel iets terug en legt je telefoon met het scherm naar beneden. Jullie spreken af in een hotel buiten de stad. Een affaire.`; }},
    {l:`${n} blokkeren`, f(){ g.app = null; mod('focus', 2);
      return `Je blokkeert ${n} en verwijdert het gesprek. Wat er gebeurd is, blijft hopelijk in die ene avond.`; }},
    {l:'Niet reageren', f(){ if (rnd() < .4) g.app = randInt(3, 6);
      return `Je laat het bericht op gelezen staan. Misschien geeft ${n} het op.`; }}]};
}

function schuldEvent(g){
  const r = S.sp.relatie, n = r.naam;
  mod('focus', -3);
  const opts = [
    {l:`Het opbiechten aan ${n}`, f(){ return opbiechten(g); }},
    {l:'Je mond houden', f(){ mod('focus', -3); g.weken = Math.max(0, g.weken - 2);
      return `Je zegt niks. ${n} vraagt of er iets is. "Nee hoor, gewoon moe." Het voelt als een steen in je maag.`; }}];
  if (g.affaire) opts.splice(1, 0, {l:`Stoppen met ${g.naam}, maar niks zeggen`, f(){ g.affaire = false; g.weken = 0; mod('moraal', -2);
    return `Je zegt ${g.naam} dat het voorbij is. ${pa.Ze} is boos, maar laat je met rust. Nu moet het geheim alleen nog geheim blijven.`; }});
  return {soort:'prive', tekst:`${n} maakt je ontbijt en geeft je een kus. "Ik ben zo blij met jou." Je schuldgevoel knaagt.${g.affaire ? ` Op je telefoon staat een bericht van ${g.naam}.` : ''}`, opts};
}

function opbiechten(g){
  const r = S.sp.relatie, n = r.naam;
  band(-(10 + g.ernst * 12)); mod('moraal', -6); r.geheim = null;
  if ((r.band ?? 50) < 20 || (g.ernst === 3 && rnd() < .5)) return eindRelatie(`Je vertelt ${n} alles. ${pa.Ze} zegt een hele tijd niks. Dan: "Ga weg." Het is voorbij.`);
  mod('focus', 4);
  return `Je vertelt ${n} alles. Er wordt gehuild en geschreeuwd, de hele nacht. Maar ${pa.ze} blijft. "Ik wil je geloven. Verpest het niet nog een keer."`;
}

function betraptEvent(g){
  const sp = S.sp, r = sp.relatie, n = r.naam;
  const hoe = g.foto ? `${n} heeft de foto's in een roddelblad gezien` : pick([`${n} heeft de berichten van ${g.naam} op je telefoon gelezen`, `Een vriend van ${n} heeft je gezien met ${g.naam}`, `${n} vond een bonnetje van een hotel in je jaszak`]);
  mod('moraal', -8); mod('focus', -8);
  if (isProf() && !g.foto && rnd() < .5) roddel(`Relatiecrisis bij ${sp.naam}`, `${sp.naam} zou zijn vreemdgegaan. ${n} is woedend.`);
  return {soort:'prive', beeld:'berichten', tekst:`${hoe}. ${pa.Ze} staat met rode ogen in de kamer. "Is het waar?"`, opts:[
    {l:'Alles eerlijk toegeven', f(){ return opbiechten(g); }},
    {l:'Keihard ontkennen', f(){
      if (!g.foto && g.ernst === 1 && rnd() < .45){ band(-8); r.geheim.weken = 0;
        return `"Je ziet spoken." ${n} twijfelt, maar laat het voor nu rusten. Je komt er nog net mee weg. Voor nu.`; }
      r.geheim = null; band(-45); mod('moraal', -4);
      if ((r.band ?? 50) < 25) return eindRelatie(`${n} gelooft je niet. Liegen maakt het alleen maar erger. ${pa.Ze} pakt een tas en vertrekt.`);
      return `${n} prikt er meteen doorheen. Dat je ook nog liegt, maakt het nog erger. Het blijft wekenlang ijzig stil in huis.`; }},
    {l:r.getrouwd ? 'Zelf de scheiding aanvragen' : 'Het zelf uitmaken', f(){ return eindRelatie(`Je zegt niks terug. Je pakt je spullen. Het is voorbij met ${n}.`); }}]};
}
