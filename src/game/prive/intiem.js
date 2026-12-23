import { S, mod, tmp } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { AANTAL_RONDES } from '../../data/gegevens.js';
import { isVrouw, pa, partnerVrouw } from '../../core/geslacht.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { roddel } from '../media/roddel.js';
import { isProf } from './sponsors.js';
import { alimentatiePerWeek, ons } from './onenightstand.js';
import { steriel } from './sterilisatie.js';
import { flirtPlek, partnerVerWeg, reisEvent } from './afstand.js';
import { flirt, modGevoel, stopFlirt, zetFocus } from './flirt.js';
import { zetGeheim } from './vreemdgaan.js';

/* ===================== Intimiteit (18+, alleen in woorden) ===================== */
// Je kunt je partner (Privé-tabblad) of je flirt (zelf appen, flirt.js) vragen of hij/zij met je naar bed wil.
// Hij/zij zegt ja of nee: dat hangt af van jullie band en gevoel. Een nee is een nee. Bij een ja kies je met of zonder
// bescherming; zonder is de kans op een zwangerschap veel groter (alleen bij een man en een vrouw). Nooit expliciet: de deur gaat dicht.
// Een zwangerschap van je partner of van jezelf merk je een paar weken later (intiemWeek, vanuit game/week.js).

const KANS_MET = .03, KANS_ZONDER = .5; // kans op een zwangerschap per keer (flirt)
// Met je partner: gewoon samen naar bed kan een kindje geven. Hoe groot de kans is hangt af van jullie situatie (samenwonen, net een baby, al veel kinderen)
function kansPartner(){
  const sp = S.sp, r = sp.relatie, n = (sp.kinderen || []).length;
  if (sp.leeftijd < 20 || n >= 5) return KANS_MET;
  return r.babyRust > 0 ? .15 : n >= 3 ? .3 : r.samen ? .5 : .35;
}
const zwangerMogelijk = () => isVrouw() !== partnerVrouw() && !steriel(); // (gesteriliseerd: sterilisatie.js)
export const intiemGedaan = wie => !!(S.week && S.week.intiem && S.week.intiem[wie]);
// Kan het nu? wie = 'partner' | 'flirt'
export function kanIntiem(wie){
  const sp = S.sp; if (!sp || sp.leeftijd < 18 || !S.week || intiemGedaan(wie)) return false;
  if (wie === 'partner') return !!sp.relatie;
  const f = flirt(); return !!(f && (f.fase !== 'appen' || f.gevoel >= 40));
}
// Al zwanger (van wie dan ook): dan geen nieuwe zwangerschap
const alZwanger = wie => { const sp = S.sp, r = sp.relatie; return !!(sp.zwanger > 0 || (wie === 'partner' && r && (r.zwanger > 0 || r.zwangerTest > 0)) || (wie === 'flirt' && (sp.exZw || sp.flirtZw || (ons().gevolg && /zwanger/i.test(ons().gevolg.soort))))); };

// Hoe groot is de kans dat hij/zij ja zegt?
function jaKans(wie){
  const sp = S.sp;
  if (wie === 'partner'){ const r = sp.relatie; return clamp(.45 + ((r.band ?? 50) - 50) / 90 + ((r.gevoel ?? 60) - 60) / 200 + (sp.moraal - 60) / 400, .15, .92); }
  const f = flirt(); return clamp(.2 + f.gevoel / 110 + (f.fase === 'affaire' ? .2 : 0), .1, .95);
}

// De vraag stellen: zet het event klaar (en doet de telefoon dicht als je vanuit de chat vroeg)
export function vraagIntiem(wie){
  if (!kanIntiem(wie)) return;
  const sp = S.sp; (S.week.intiem || (S.week.intiem = {}))[wie] = true;
  const naam = wie === 'partner' ? sp.relatie.naam : flirt().naam;
  const ja = rnd() < jaKans(wie);
  tmp.telefoon = false; tmp.telChat = null;
  if (!ja){ S.ev = neeEvent(wie, naam); S.fase = 'event'; return; }
  // woont hij/zij in een ander land: eerst moet een van jullie vliegen (afstand.js)
  const land = wie === 'partner' ? partnerVerWeg() : flirtPlek(flirt());
  if (land){ S.ev = reisEvent(wie, naam, land, () => jaEvent(wie, naam, true), wie === 'partner' ? (sp.relatie.band ?? 50) : flirt().gevoel); S.fase = 'event'; return; }
  S.ev = jaEvent(wie, naam); S.fase = 'event';
}

function neeEvent(wie, naam){
  const tekst = wie === 'partner' ? pick([`Je kruipt tegen ${naam} aan en fluistert dat je ${pa.hem} wilt. ${naam} glimlacht moe. "Vanavond niet, ik ben kapot. Morgen?"`,
      `Je zegt tegen ${naam} dat je zin in ${pa.hem} hebt. ${pa.Ze} schudt ${pa.zijn} hoofd. "Sorry, ik zit er even niet zo in."`,
      `Je vraagt ${naam} of ${pa.ze} mee naar de slaapkamer gaat. "Niet vandaag, oké?" ${pa.Ze} geeft je een kus op je wang.`])
    : pick([`Je appt ${naam} dat je met ${pa.hem} naar bed wilt. Het blijft even stil. Dan: "Wow. Ik weet niet of ik daar al klaar voor ben."`,
      `Je zegt ${naam} eerlijk wat je wilt. ${pa.Ze} lacht ongemakkelijk. "Rustig aan, jij. Zo ver zijn we nog niet."`,
      `"Ik wil je. Vannacht." ${naam} reageert pas na een uur: "Ik vind je echt leuk, maar nee. Nog niet."`]);
  return {soort:'prive', tekst, opts:[
    {l:'Dat is oké, je respecteert het', f(){ if (wie === 'partner') bandPartner(2); else { zetFocus(naam); modGevoel('flirt', 2); } mod('moraal', -1);
      return wie === 'partner' ? `"Natuurlijk, geen probleem." ${naam} kruipt tegen je aan. Gewoon samen op de bank is ook fijn.` : `"Geen haast," stuur je terug. ${naam} stuurt een hartje. Het voelt goed dat je het niet forceert.`; }},
    {l:'Teleurgesteld zijn', f(){ mod('moraal', -3); if (wie === 'partner') bandPartner(-2); else { zetFocus(naam); modGevoel('flirt', -2); }
      return `Je zegt niks, maar je bent teleurgesteld. ${naam} merkt het, en de rest van de avond is wat ongemakkelijk.`; }}]};
}

function jaEvent(wie, naam, reis = false){
  const tekst = reis ? pick([`Eindelijk zijn jullie samen. ${naam} sluit de deur van de hotelkamer en trekt je naar zich toe.`, `Na weken alleen maar appen staan jullie eindelijk tegenover elkaar. Lang praten doen jullie niet.`])
    : wie === 'partner' ? pick([`Je zegt tegen ${naam} dat je ${pa.hem} wilt. ${pa.Ze} kijkt je aan, pakt je hand en trekt je mee naar de slaapkamer.`,
      `"Zin in een vroege avond?" ${naam} begrijpt je meteen en lacht. "Ik dacht dat je het nooit zou vragen."`,
      `Na het eten zeg je het gewoon: je wilt ${pa.hem}. ${naam} zet de tv uit. "Kom maar."`])
    : pick([`Je appt ${naam} dat je met ${pa.hem} naar bed wilt. Binnen een minuut: "Ik ook. Kom naar mij toe." 🔥`,
      `Je zegt ${naam} wat je wilt. ${pa.Ze} bijt op ${pa.zijn} lip. "Ik zit al weken op die vraag te wachten."`,
      `"Ik wil je." ${naam} stuurt een adres en één woord terug: "Nu."`]);
  const opts = zwangerMogelijk() && !alZwanger(wie) ? wie === 'partner' ? [
    {sim:true, l:'Samen naar bed gaan', f(){ return samen(wie, naam, kansPartner()); }},
    {l:'Samen naar bed, met bescherming', f(){ return samen(wie, naam, KANS_MET); }}] : [
    {l:'Met bescherming', f(){ return samen(wie, naam, KANS_MET); }},
    {l:'Zonder bescherming', f(){ return samen(wie, naam, KANS_ZONDER) + ' Achteraf schiet het even door je hoofd: zonder bescherming...'; }}]
    : [{l:'Samen naar bed gaan', f(){ return samen(wie, naam, 0); }}];
  opts.push({l:'Toch niet, je bedenkt je', f(){ if (wie === 'partner') bandPartner(-1); else { zetFocus(naam); modGevoel('flirt', -3); modGevoel('partner', 1); }
    return `Op het laatste moment bedenk je je. "Sorry, ik kan het toch niet." ${naam} is verbaasd, maar laat het rusten.`; }});
  return {soort:'prive', tekst, opts};
}

function samen(wie, naam, kans){
  const sp = S.sp;
  mod('moraal', 6); mod('fit', -2);
  let tekst;
  if (wie === 'partner'){ const r = sp.relatie; bandPartner(5); modGevoel('partner', 3);
    tekst = pick(['De deur gaat dicht. Wat er daarna gebeurt, blijft tussen jullie twee.', `Later liggen jullie lachend naast elkaar. "Dat moeten we vaker doen," zegt ${naam}.`, `Het licht gaat uit. De volgende ochtend zingt ${naam} onder de douche.`]);
    if (kans && rnd() < kans){ r.zwangerTest = randInt(3, 5); r.zwangerVan = 'partner'; } }
  else { zetFocus(naam); const f = flirt(naam); modGevoel('flirt', 7); modGevoel('partner', -3); mod('focus', -3);
    f.nachten = (f.nachten || 0) + 1; f.gezoend = true;
    if (sp.relatie){ if (f.fase !== 'affaire' && f.nachten >= 2){ f.fase = 'affaire'; zetGeheim(naam, 3, true); } else zetGeheim(naam, 2); }
    else if (f.fase === 'appen') f.fase = 'afspreken';
    tekst = pick([`Je staat om middernacht bij ${naam} voor de deur. De deur gaat open, en dicht. De rest is van jullie.`, 'Jullie vinden elkaar in een hotelkamer. Je telefoon gaat uit. Morgen is ver weg.', `De nacht bij ${naam} vliegt voorbij. Om zes uur sluip je naar buiten.`]);
    if (kans && rnd() < kans) flirtZwanger(naam); }
  return tekst;
}
const bandPartner = n => { const r = S.sp.relatie; if (r) r.band = clamp((r.band ?? 50) + n, 0, 100); };

// Na een nacht samen in een afspraak (flirt-afspraak.js): je weet niet of jullie voorzichtig waren
// Na een afspraak vraagt het spel (als volgende event) of jullie voorzichtig zijn. Staat er al een ander event klaar, dan een kleine kans.
export function misschienZwangerFlirt(naam){
  if (!zwangerMogelijk() || alZwanger('flirt')) return;
  if (!S.volgEv){ S.volgEv = beschermingEvent(naam); return; }
  if (rnd() < .15) flirtZwanger(naam);
}
function beschermingEvent(naam){
  return {soort:'prive', tekst:pick([`Het is laat, de kleren liggen al op de grond. ${naam} fluistert: "Heb jij iets bij je?"`, `Midden in de nacht, half in slaap, trekt ${naam} je weer naar zich toe. Er ligt niks meer op het nachtkastje.`, `${naam} kijkt je aan. "Moeten we niet voorzichtig zijn?"`]), opts:[
    {sim:true, l:'Met bescherming', f(){ if (rnd() < KANS_MET) flirtZwanger(naam); return 'Jullie zijn voorzichtig. Je hoofd is er gerust op. Bijna helemaal.'; }},
    {l:'Zonder bescherming', f(){ if (rnd() < KANS_ZONDER) flirtZwanger(naam); mod('moraal', 1); return `Jullie denken er niet over na. Pas als je 's ochtends naar huis rijdt, schiet het door je hoofd: zonder bescherming. Met ${naam}.`; }}]};
}
// (een eigen plek, los van de andere gevolgen van een one night stand in onenightstand.js)
function flirtZwanger(naam){ const sp = S.sp; if (sp.flirtZw || sp.exZw) return; sp.flirtZw = {naam, over:randInt(3, 5)}; }

/* ---------- elke week (game/week.js) ---------- */
export function intiemWeek(eerste){
  const sp = S.sp; if (eerste || !sp || S.wachtEv) return;
  const r = sp.relatie;
  if (r && r.zwangerTest > 0 && --r.zwangerTest === 0){ S.wachtEv = partnerZwangerEvent(r); return; }
  if (sp.flirtZw && --sp.flirtZw.over <= 0){ const n = sp.flirtZw.naam; sp.flirtZw = null; S.wachtEv = flirtZwangerEvent(n); return; }
  const g = sp.ons && sp.ons.gevolg; // (oude opslag)
  if (g && g.soort === 'flirtZwanger' && --g.over <= 0){ sp.ons.gevolg = null; S.wachtEv = flirtZwangerEvent(g.naam); }
}

function partnerZwangerEvent(r){
  const sp = S.sp, ik = isVrouw(), n = r.naam, weken = AANTAL_RONDES - 4;
  const zet = () => { if (ik) sp.zwanger = weken; else r.zwanger = weken; };
  return {soort:'prive', beeld:'test', tekst:ik ? `Je bent al een week misselijk. Je doet een test: twee streepjes. Je bent zwanger, van ${n}. Gepland was het niet.` : `${n} komt de badkamer uit met een test in ${pa.zijn} hand. Twee streepjes. "Ik ben zwanger." Gepland was het niet.`, opts:[
    {l:'Superblij: jullie gaan ervoor!', f(){ zet(); bandPartner(10); modGevoel('partner', 6); mod('moraal', 10);
      if (isProf()) roddel(`${sp.naam} en ${n} verwachten een kindje`, 'Het stel maakt het blije nieuws bekend op social media.');
      return `Jullie vallen elkaar in de armen. Over ongeveer ${weken} weken worden jullie ouders!`; }},
    {l:'Schrikken, maar er samen voor gaan', f(){ zet(); bandPartner(3); mod('focus', -4);
      return `Het is even slikken. Dan pakt ${n} je hand. "We kunnen dit." Over ongeveer ${weken} weken is het zover.`; }}]};
}

function flirtZwangerEvent(naam){
  const sp = S.sp, r = sp.relatie, weken = AANTAL_RONDES - 6, f = flirt(naam);
  if (isVrouw()) return {soort:'prive', beeld:'test', tekst:`Je bent al dagen misselijk. Je doet een test: zwanger. En het is niet van ${r ? r.naam : 'je ex'}. Het is van ${naam}.`, opts:[
    {l:'Het kindje houden en het iedereen vertellen', f(){ sp.zwanger = weken; mod('moraal', -2); mod('focus', -6);
      if (r){ if (r.geheim) r.geheim = null; return eindRelatie(`Je vertelt ${r.naam} de waarheid. Dat het van ${naam} is. ${r.naam} pakt ${pa.zijn} spullen.`) + ` Je bent zwanger: over ongeveer ${weken} weken is het zover.`; }
      return `Je vertelt ${naam} het nieuws. Over ongeveer ${weken} weken is het zover.`; }},
    ...(r ? [{l:`Bij ${r.naam} weggaan en met ${naam} verder`, f(){ sp.zwanger = weken; const t = eindRelatie(`Je kiest voor ${naam} en het kindje. ${r.naam} is er kapot van.`); if (f) f.fase = 'voorbij';
      sp.relatie = {naam, band:55, weken:0, gevoel:70}; return `${t} Je bent nu samen met ${naam}. Over ongeveer ${weken} weken wordt het kindje geboren.`; }}] : [])]};
  return {soort:'prive', beeld:'test', tekst:`${naam} belt je, met trillende stem. "Ik moet je iets vertellen. Ik ben zwanger. Het is van jou."${r ? ` ${r.naam} zit in de kamer ernaast.` : ''}`, opts:[
    {sim:true, l:'Je verantwoordelijkheid nemen', f(){ sp.exZw = {weken, naam}; ons().alimentatie = {naam, perWeek:alimentatiePerWeek()}; mod('focus', -6);
      // (de pers weet van niks: pas als de moeder het vertelt, staat het in de krant: geheim-kind.js)
      if (r){ bandPartner(-40); r.geheim = null; r.weetKind = naam; if ((r.band ?? 50) < 20) return eindRelatie(`Je vertelt ${r.naam} alles. Over ${naam}, over het kindje. ${r.naam} vertrekt die avond nog.`) + ` Je betaalt ${geldTxt(alimentatiePerWeek())} per week voor het kindje.`;
        return `Je vertelt ${r.naam} alles. Het wordt de zwaarste nacht van jullie leven, maar ${pa.ze} blijft. Voor nu. Je betaalt ${geldTxt(alimentatiePerWeek())} per week voor het kindje.`; }
      return `Je schrikt, maar je gaat ervoor. Je betaalt ${geldTxt(alimentatiePerWeek())} per week voor het kindje.`; }},
    ...(r ? [{l:`${r.naam} verlaten en met ${naam} verder`, f(){ const t = eindRelatie(`Je kiest voor ${naam} en jullie kindje. ${r.naam} is er kapot van.`); if (f) f.fase = 'voorbij';
      sp.relatie = {naam, band:55, weken:0, gevoel:70, zwanger:weken}; if (isProf()) roddel(`${sp.naam} verlaat ${r.naam} voor zwangere ${naam}`, 'Een dramatische wending in het liefdesleven van de voetballer.');
      return `${t} Je trekt in bij ${naam}. Over ongeveer ${weken} weken wordt jullie kindje geboren.`; }}] : []),
    {l:'Om een DNA-test vragen', f(){ if (rnd() < .25){ mod('moraal', 6); if (f) stopFlirt(null, naam); return `De test is duidelijk: het kindje is niet van jou. ${naam} schaamt zich. Jullie contact is voorbij.`; }
      sp.exZw = {weken, naam}; ons().alimentatie = {naam, perWeek:alimentatiePerWeek()}; zetFocus(naam); modGevoel('flirt', -10);
      if (r){ bandPartner(-40); r.geheim = null; r.weetKind = naam; }
      return `De test is duidelijk: het is van jou. ${naam} is gekwetst dat je twijfelde.${r ? ` En ${r.naam} weet nu alles.` : ''} Je betaalt ${geldTxt(alimentatiePerWeek())} per week voor het kindje.`; }}]};
}
