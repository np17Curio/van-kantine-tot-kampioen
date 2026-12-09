import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, pick, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { flirts, stopFlirt, zetFocus } from './flirt.js';
import { flirtVerWeg } from './afstand.js';
import { betraptEvent } from './vreemdgaan.js';
import { modArgwaan } from './argwaan.js';
import { stuurBericht } from '../telefoon.js';

/* ===================== Een affaire en een transfer ===================== */
// Heb je een affaire en ga je naar een andere club, dan blijft hij/zij achter. Dat maakt vertrekken lastiger:
// - als de transferperiode opengaat, appt je affaire. Soms smeekt hij/zij je te blijven, soms dreigt hij/zij
//   alles aan je partner te vertellen als je weggaat (f.dreigt). Zelf vind je het ook moeilijk om weg te gaan.
// - na de transfer woont je affaire in je oude stad (of land): afspreken wordt een reis (afstand.js: flirtPlek),
//   en je kiest wat je doet: stoppen, op afstand doorgaan, zwijggeld, of vragen of hij/zij meeverhuist.

const serieus = f => f.fase === 'affaire' || (f.fase === 'afspreken' && (f.nachten || 0) > 0);
const affaire = () => flirts().filter(f => serieus(f) && !flirtVerWeg(f)).sort((a, b) => b.gevoel - a.gevoel)[0] || null;
const partner = () => { const r = S.sp.relatie; return r && !r.uit ? r : null; };

// De transferperiode is open en er zijn clubs die je willen (transfers.js). Geeft een zin voor de intro, of ''.
export function affaireVenster(V){
  const sp = S.sp, f = affaire(); if (!f || !V || !(V.bods || []).length || V.modus === 'clubloos') return '';
  if (f.vensterJaar === `${S.jaar}${V.soort}`) return ''; f.vensterJaar = `${S.jaar}${V.soort}`;
  const r = partner(), dreigt = !!r && rnd() < clamp(.25 + (f.gevoel - 50) / 120 + (f.karakter === 'jaloers' || f.karakter === 'roddel' ? .2 : f.karakter === 'getrouwd' ? -.3 : 0), .1, .7);
  f.dreigt = dreigt;
  if (dreigt) stuurBericht({van:f.naam, soort:'flirt', icoon:'😠', tekst:pick([
    `Ik hoor dat er clubs voor je bellen. Als jij vertrekt en mij hier laat zitten, weet ${r.naam} het binnen een dag.`,
    `Denk maar niet dat je zomaar kunt verhuizen en mij kunt vergeten. Ga je weg, dan vertel ik ${r.naam} alles.`]),
    antw:[{l:'Doe niet zo dom. We praten erover.', sim:true}, {l:'Dreig me niet.'}]});
  else stuurBericht({van:f.naam, soort:'flirt', icoon:'🥺', tekst:pick([
    'Ik las dat je misschien weggaat. Zeg dat het niet waar is 🥺',
    'Als je naar een andere club gaat, zie ik je dan nog wel? Ik wil je niet kwijt.']),
    antw:[{l:'Ik weet het nog niet. Ik denk aan jou ❤️', sim:true}, {l:'Het is mijn carrière.'}]});
  if (f.gevoel >= 60) mod('focus', -2);
  return dreigt ? `En dan is er ${f.naam}: als je vertrekt, dreigt ${pa.ze} alles aan ${r.naam} te vertellen.`
    : f.gevoel >= 55 ? `Eerlijk gezegd vind je het ook moeilijk om weg te gaan. Dan zie je ${f.naam} bijna nooit meer.` : '';
}

// Na de transfer (transfers.js: wissel): je flirts blijven achter in je oude stad of land.
export function affaireVerhuis(oudId, oudLand, oudNaam, landWissel){
  const sp = S.sp, teksten = [];
  for (const f of flirts()){
    if (flirtVerWeg(f)) continue; // (woonde al ver weg)
    if (!f.land) f.land = oudLand;
    if (!landWissel){ f.stadId = oudId; f.stadLand = oudLand; f.stad = oudNaam; }
  }
  const f = flirts().filter(serieus).sort((a, b) => b.gevoel - a.gevoel)[0];
  if (!f || S.wachtEv) return '';
  if (f.gevoel >= 55){ mod('moraal', -3); teksten.push(`Het afscheid van ${f.naam} valt je zwaarder dan je had gedacht.`); }
  S.wachtEv = afscheidEvent(f, landWissel ? oudLand : oudNaam, landWissel);
  return teksten.join(' ');
}

function afscheidEvent(f, waar, landWissel){
  const sp = S.sp, r = partner(), dreigt = !!(f.dreigt && r), p = Math.round(Math.max(15000, (sp.geld || 0) * .05) / 1000) * 1000;
  const vertelt = hoe => { f.dreigt = false; if (!r) return null; return betraptEvent({naam:f.naam, ernst:3, affaire:true}, hoe); };
  const opts = [
    {l:`Het uitmaken met ${f.naam}`, f(){
      stopFlirt(null, f.naam); mod('moraal', -2);
      if (dreigt && rnd() < .55){ const ev = vertelt(`${f.naam} heeft ${r.naam} gebeld en alles verteld`); if (ev) S.volgEv = ev;
        return `"Dan weet ${r.naam} het vanavond," appt ${f.naam}. Een uur later gaat je telefoon. Het is ${r.naam}.`; }
      return dreigt ? `${f.naam} is woedend, maar zegt uiteindelijk niks tegen ${r.naam}. Je durft pas na een paar weken weer rustig te slapen.`
        : `Het is een kort, pijnlijk gesprek. "Ik wist dat dit zou komen," zegt ${f.naam}. Dan is het voorbij.`; }},
    {sim:true, l:'Op afstand doorgaan', f(){
      f.gevoel = clamp(f.gevoel - 8, 0, 100); f.dreigt = false; zetFocus(f.naam); mod('focus', -2);
      return landWissel ? `Jullie besluiten het niet op te geven. Afspreken betekent voortaan vliegen. Niemand mag het weten.`
        : `Jullie gaan door. Afspreken betekent voortaan uren rijden naar je oude stad. Het wordt nog lastiger om het geheim te houden.`; }},
    ...(dreigt ? [{l:`${f.naam} geld geven zodat ${pa.ze} zwijgt (${geldTxt(p)})`, f(){
      if ((sp.geld || 0) < p) return 'Zoveel geld heb je niet.';
      sp.geld -= p; stopFlirt(null, f.naam); mod('moraal', -4);
      if (rnd() < .25){ const ev = vertelt(`${f.naam} heeft het geld gehouden en ${r.naam} toch alles verteld`); if (ev) S.wachtEv = ev; }
      return `Je maakt het geld over. "Oké. Je hoort niks meer van me." Je hoopt maar dat dat waar is.`; }}] : []),
    {l:`Vragen of ${f.naam} meeverhuist`, f(){
      if (rnd() < clamp(.15 + (f.gevoel - 50) / 100, .08, .6)){
        f.land = null; f.stadId = null; f.stad = null; f.gevoel = clamp(f.gevoel + 10, 0, 100); f.dreigt = false;
        if (r) modArgwaan(15);
        return `${f.naam} zegt ja. Een maand later woont ${pa.ze} in dezelfde stad als jij.${r ? ` Het voelt spannend, en gevaarlijk: ${r.naam} woont er ook.` : ''}`; }
      return `"Alles achterlaten voor iemand die al bezet is? Nee."${dreigt ? ` En ${f.naam} herhaalt ${pa.zijn} dreigement.` : ''}`; }},
  ];
  const tekst = dreigt
    ? `${f.naam} belt je de avond voor je vertrek. "Je gaat dus echt. Weet wel: als je mij laat vallen, vertel ik ${r.naam} alles."`
    : `Je laatste avond ${landWissel ? `in ${waar}` : `voor de verhuizing`}. ${f.naam} zit bij je in de auto en zegt een hele tijd niks. "En nu? Wat zijn wij nu?"`;
  return {soort:'prive', beeld:'berichten', tekst, opts};
}
