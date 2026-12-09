import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, pick, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { thuisLand } from '../../data/landen.js';
import { thuis } from './buitenland-leven.js';
import { bezoekMetWedstrijd, vliegPrijs } from './kinderen.js';

/* ===================== Op afstand: je ex (of flirt) woont in een ander land ===================== */
// Woont je ex met jullie kinderen in Engeland en speel jij in Spanje, dan kun je niet "even langskomen".
// Afspreken of samen naar bed gaan wordt dan een reis: erheen vliegen (geld, en in een wedstrijdweek moe),
// vragen of hij/zij naar jou komt, of het bij appen houden. Word je weer een stel, dan is het eerst een latrelatie,
// tot iemand verhuist.

// Waar woont deze ex? Bij jullie kinderen (die wonen bij hem/haar), anders waar je woonde toen het uitging.
export function exLand(naam){
  const sp = S && S.sp; if (!sp) return null;
  const k = (sp.kinderen || []).find(x => x.ouder === naam && !x.bijMij && (x.land || null));
  if (k) return k.land || thuis();
  const x = sp.exInfo && sp.exInfo[naam];
  return (x && x.land) || null;
}
// Waar woont deze flirt? (een nieuwe flirt woont waar jij woont; een ex: exLand)
export function flirtLand(f){
  if (!f) return null;
  if (f.land) return f.land;
  return (S.sp.exen || []).includes(f.naam) ? exLand(f.naam) : null;
}
// Waar woont deze persoon (je partner, een flirt, een ex)? Voor de naam van een baby (gezin.js)
export function woonLand(naam){
  const sp = S && S.sp; if (!sp || !naam) return thuisLand();
  const r = sp.relatie; if (r && !r.uit && r.naam === naam) return r.afstand || thuisLand();
  const f = (sp.flirts || []).find(x => x.naam === naam); if (f) return flirtLand(f) || thuisLand();
  return exLand(naam) || thuisLand();
}
export const verWeg = land => (land && land !== thuisLand() ? land : null);
export const flirtVerWeg = f => verWeg(flirtLand(f));
export const partnerVerWeg = () => { const r = S.sp && S.sp.relatie; return r && !r.uit ? verWeg(r.afstand) : null; };

// Het reis-event. wie: 'flirt' of 'partner'. dan(): het event dat daarna komt (de nacht samen, de afspraak), of null.
export function reisEvent(wie, naam, land, dan, gevoel = 50){
  const sp = S.sp, p = vliegPrijs(land), wed = bezoekMetWedstrijd();
  const verder = () => { const ev = dan(); if (ev) S.volgEv = ev; };
  return {soort:'prive', beeld:'berichten', tekst:pick([
      `${naam} woont in ${land}, jij in ${thuisLand()}. "Ik wil je ook zien... maar hoe dan?"`,
      `"Ik wil je zien," appt ${naam}. Alleen zit er een vlucht tussen jullie: ${pa.ze} woont in ${land}.`,
      `Er zit een land tussen jou en ${naam}. ${pa.Ze} woont in ${land}. Wat doe je?`]), opts:[
    {l:`Naar ${land} vliegen (${geldTxt(p)})${wed ? ' · wedstrijdweek' : ''}`, f(){
      if ((sp.geld || 0) < p) return 'Daar heb je niet genoeg geld voor.';
      sp.geld -= p; if (wed){ mod('fit', -4); mod('focus', -3); }
      verder();
      return pick([`Je boekt de laatste vlucht naar ${land}. ${naam} staat je op te wachten in de aankomsthal.`, `Na de training rechtstreeks naar het vliegveld. Twee uur later sta je in ${land}.`])
        + (wed ? ' Met een wedstrijd voor de deur is het wel krap: je bent moe.' : ''); }},
    {l:`Vragen of ${pa.ze} naar jou toe komt`, f(){
      if (rnd() < clamp(.2 + gevoel / 120 + (wie === 'partner' ? .2 : 0), .15, .9)){ verder();
        return pick([`${naam} boekt een vlucht. Vrijdagavond haal je ${pa.hem} op van het vliegveld.`, `"Oké. Ik kom. Maar jij haalt me op!" Zaterdag landt ${naam} in ${thuisLand()}.`]); }
      return pick([`"Ik kan hier echt niet zomaar weg. Een andere keer?"`, `"Dat lukt deze week niet. Ik heb hier ook mijn leven."`]); }},
    {sim:true, l:'Het voor nu bij appen en videobellen houden', f(){ mod('moraal', 1);
      return pick([`Jullie videobellen tot diep in de nacht. "Binnenkort," belooft ${naam}.`, `Jullie houden het bij appjes. Het kriebelt, maar ${land} is ver weg.`]); }},
  ]};
}

// Weer samen met iemand die in een ander land woont: wie verhuist er? (affaire-einde.js: maakPartner)
export function verhuisEvent(naam, land){
  const sp = S.sp, r = sp.relatie, kids = (sp.kinderen || []).filter(k => k.ouder === naam && !k.bijMij);
  return {soort:'prive', tekst:`Jij en ${naam} zijn weer samen. Alleen: ${pa.ze} woont in ${land}${kids.length ? ` met ${kids.map(k => k.naam).join(' en ')}` : ''}, jij in ${thuisLand()}. Hoe gaan jullie dat doen?`, opts:[
    {l:`Vragen of ${naam} naar ${thuisLand()} verhuist`, f(){
      if (rnd() < clamp(.35 + ((r.band ?? 50) - 50) / 100 - kids.length * .05, .15, .8)){
        r.afstand = null; r.band = clamp((r.band ?? 50) + 4, 0, 100); for (const k of kids) k.land = thuisLand();
        return `${naam} zegt ja. Een maand later staan de verhuisdozen bij jou in de gang${kids.length ? `, en ${kids.length > 1 ? 'de kinderen rennen' : kids[0].naam + ' rent'} door het huis` : ''}.`; }
      r.band = clamp((r.band ?? 50) - 2, 0, 100);
      return `"Mijn leven is hier. Mijn werk, mijn familie${kids.length ? ', de school van de kinderen' : ''}. Dat kan ik niet zomaar achterlaten." Het wordt een latrelatie.`; }},
    {sim:true, l:'Een latrelatie: heen en weer vliegen', f(){ return `Jullie spreken af om elkaar zo vaak mogelijk te zien. Het wordt veel vliegen en veel videobellen.`; }},
  ]};
}

// Elke week: een latrelatie kost moeite (game/week.js via spanningWeek)
export function afstandWeek(){
  const r = S.sp && S.sp.relatie; if (!r || r.uit || !r.afstand) return;
  if (!verWeg(r.afstand)){ r.afstand = null; return; } // (jij woont er nu ook: geen afstand meer)
  if (rnd() < .3) r.band = clamp((r.band ?? 50) - 1, 0, 100);
}
