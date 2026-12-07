import { S, mod } from '../../core/state.js';
import { clamp, pick, rnd, randInt } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { roddel } from '../media/roddel.js';
import { isProf } from './sponsors.js';
import { flirt, modGevoel, stopFlirt } from './flirt.js';
import { zetGeheim } from './vreemdgaan.js';
import { misschienZwangerFlirt } from './intiem.js';

/* ===================== Afspreken met de flirt ===================== */
// Je appt al een tijdje met iemand die je bij het uitgaan hebt ontmoet (flirt.js). Nu spreken jullie af: afspraakEvent().
// Waar je afspreekt hangt af van hoe ver het al is (fase en gevoel). Hoe intiemer de plek, hoe groter het geheim (vreemdgaan.js):
// een zoen = ernst 1, een nacht = ernst 2, en na een paar afspraken en een nacht samen wordt het een affaire (ernst 3).
// Bekend? Dan kan een fan of een fotograaf jullie spotten (roddel + geheim.foto: dan komt het sneller uit).

const band = (n) => { const r = S.sp.relatie; if (r) r.band = clamp((r.band ?? 50) + n, 0, 100); };
const betaal = (b) => { S.sp.geld = Math.max(0, (S.sp.geld || 0) - b); };
const prijs = (gewoon, prof) => isProf() ? prof : gewoon;
const lief = () => S.sp.relatie.naam;
const partnerWoord = () => S.sp.relatie.getrouwd ? pa.man : pa.vriend;

// Een afspraak telt: van appen naar afspreken
function weer(f){ f.afspraken = (f.afspraken || 0) + 1; if (f.fase === 'appen') f.fase = 'afspreken'; }
// De eerste zoen (of weer een zoen): het geheim is minstens ernst 1
function zoen(f){ const eerste = !f.gezoend; f.gezoend = true; zetGeheim(f.naam, 1); mod('moraal', 2); return eerste; }
// Een nacht samen: ernst 2. Al vaker afgesproken? Dan is het een affaire.
function nacht(f){
  misschienZwangerFlirt(f.naam); // (intiem.js: een kleine kans op een zwangerschap)
  f.nachten = (f.nachten || 0) + 1; f.gezoend = true; mod('fit', -2); mod('focus', -3);
  if (f.fase !== 'affaire' && (f.afspraken >= 3 || f.nachten >= 2)){ f.fase = 'affaire'; zetGeheim(f.naam, 3, true); return true; }
  zetGeheim(f.naam, f.fase === 'affaire' ? 3 : 2, f.fase === 'affaire'); return false;
}
// Gespot door een fan of fotograaf (alleen als je bekend bent)
function gespot(f, kans, kop, tekst){
  if (!isProf() || rnd() > kans) return '';
  const r = S.sp.relatie; if (!r.geheim) zetGeheim(f.naam, 1);
  r.geheim.foto = true; roddel(kop, tekst); mod('focus', -2);
  return pick([' Bij het weggaan zie je een telefoon jullie kant op wijzen. Klik.', ' Later die avond staat er een foto van jullie samen online.', ' Aan de overkant van de straat staat een man met een grote camera.']);
}
const affaireZin = (f) => ` Dit is geen flirt meer. Jij en ${f.naam} hebben een affaire.`;
// Soms komt er na de afspraak nog een gesprek of een twijfelmoment
const misschienGesprek = (f) => { if (!S.volgEv && f.afspraken >= 2 && rnd() < .25) S.volgEv = rnd() < .5 ? gesprekEvent(f) : twijfelEvent(f); };

export function afspraakEvent(jijVraagt = false){
  const sp = S.sp, r = sp.relatie, f = flirt();
  if (!f || !r || f.fase === 'voorbij') return null;
  const n = f.naam, g = f.gevoel ?? 30, aff = f.fase === 'affaire', bekend = isProf();
  const opts = [
    {l:'Koffie in een rustig café', f(){ return koffie(f); }},
    {l:'Een wandeling maken', f(){ return wandeling(f); }},
    {l:'Uit eten in een restaurant', f(){ return restaurant(f); }}];
  if (g >= 45 || f.afspraken >= 2 || aff) opts.push({l:`Bij ${n} thuis`, f(){ return thuis(f); }});
  if (g >= 65 || aff) opts.push({l:'Een hotel buiten de stad', f(){ return hotel(f); }});
  opts.push({l:'Toch afzeggen', f(){ return afzeggen(f); }});
  // jij stelde het zelf voor (zelf appen in de chat, flirt.js): dan een intro die daarbij past
  const tekst = jijVraagt ? pick([`${n} zegt ja! Nu nog bedenken waar jullie heen gaan. ${lief()} denkt dat je ${aff ? 'met je ploeggenoten op stap gaat' : 'gewoon even weg bent'}.`,
      `"Graag!" appt ${n} terug. Je hart bonkt. Waar spreken jullie af?`])
    : aff ? pick([`${n} appt: "Ik mis je. Wanneer zie ik je weer?" ${lief()} denkt dat je een avondje met je ploeggenoten gaat eten.`,
      `Jullie zien elkaar nu elke week, stiekem. ${n} stuurt een hartje. ${lief()} vraagt wat je vanavond gaat doen.`])
    : f.afspraken ? pick([`${n} wil je weer zien. "Zelfde tijd, andere plek?" Je kijkt naar ${lief()}, die op de bank tv zit te kijken.`,
      `Je denkt nog steeds aan jullie vorige afspraak. ${n} appt: "Zin in een herhaling? 😊"`])
    : pick([`Na weken appen vraagt ${n} het eindelijk: "Zullen we gewoon een keer afspreken?" Je hart slaat een slag over. ${lief()} weet van niks.`,
      `${n} stuurt: "Ik ben het appen een beetje zat. Ik wil je zien." Je kijkt even om je heen, alsof iemand meeleest.`]);
  return {soort:'prive', beeld:'berichten', tekst:tekst + (bekend && !aff ? ' Iedereen kent jouw gezicht, dus het moet een beetje onopvallend.' : ''), opts};
}

// ---------- de plekken ----------
function koffie(f){
  const n = f.naam; weer(f); betaal(prijs(8, 15)); modGevoel('flirt', randInt(3, 6)); mod('moraal', 2);
  let t = pick([`Een klein café om de hoek, bijna leeg. Jullie praten twee uur lang en de koffie wordt koud. ${n} lacht om dingen die ${lief()} nooit grappig vindt.`,
    `Jullie zitten bij het raam met een cappuccino. Het gaat over alles en niks. Bij het afscheid blijft ${n} even te lang staan.`,
    `${n} is te laat en verontschuldigt zich met een stuk appeltaart. Het voelt licht en makkelijk. Misschien te makkelijk.`,
    `Jullie zitten achterin het café, met jouw pet diep over je ogen. ${n} vindt het hilarisch: "Ben je een geheim agent of zo?"`]);
  if ((f.gevoel ?? 0) >= 55 && rnd() < .3){ const e = zoen(f); t += e ? ` Buiten, bij de fiets, zoent ${n} je ineens. Kort. Je fietst met een bonkend hart naar huis.` : ` Bij het afscheid een zoen. Het voelt al bijna gewoon.`; }
  t += gespot(f, .12, `${S.sp.naam} gezellig aan de koffie`, `${S.sp.naam} werd gespot in een café met een onbekende. Wie is het?`);
  misschienGesprek(f); return t;
}

function wandeling(f){
  const n = f.naam; weer(f); modGevoel('flirt', randInt(4, 7)); mod('moraal', 2); mod('fit', 1);
  let t = pick([`Jullie lopen langs het water tot het donker wordt. ${n} vertelt over ${pa.zijn} jeugd en jij vertelt dingen die je nog nooit aan iemand hebt verteld.`,
    `Een lange wandeling door het bos. Er is niemand. ${n} pakt even je hand en laat hem dan weer los, alsof het per ongeluk was.`,
    `Het begint te regenen. Jullie schuilen onder een boom en moeten allebei lachen. Doorweekt, maar je voelt je beter dan in weken.`,
    `Jullie lopen over het strand met jullie schoenen in de hand. De wind is koud. ${n} kruipt een beetje dichter tegen je aan.`]);
  if ((f.gevoel ?? 0) >= 40 && rnd() < .45){ const e = zoen(f); t += e ? ` Dan blijft ${n} staan en kijkt je aan. De eerste zoen. Je weet dat er nu geen weg terug is.` : ` Jullie zoenen onder een lantaarnpaal, alsof niemand jullie kan zien.`; mod('focus', -2); }
  t += gespot(f, .08, `${S.sp.naam} hand in hand gespot`, `Een wandelaar zag ${S.sp.naam} met een onbekende langs het water. "Ze leken heel close."`);
  misschienGesprek(f); return t;
}

function restaurant(f){
  const n = f.naam; weer(f); betaal(prijs(80, 260)); modGevoel('flirt', randInt(5, 8)); mod('moraal', 3);
  let t = pick([`Een restaurant met kaarsjes op tafel. ${n} ziet er prachtig uit. Jullie delen een toetje en de ober denkt dat jullie een stel zijn.`,
    `Jullie eten in een Italiaans restaurantje. Wijn, pasta, en ${n} die steeds net iets te lang naar je kijkt.`,
    `Een sushirestaurant in een andere stad, voor de zekerheid. ${n} kan niet met stokjes eten en jullie liggen dubbel.`,
    `Een duur restaurant met witte tafelkleden. Halverwege het hoofdgerecht pakt ${n} onder tafel je hand.`]);
  // herkend worden: in een restaurant zitten jullie lang op één plek
  t += gespot(f, .3, `${S.sp.naam} romantisch uit eten, maar niet met ${lief()}`, `${S.sp.naam} genoot van een etentje bij kaarslicht. Het gezelschap: zeker niet ${lief()}.`);
  if (!S.volgEv && rnd() < .3){ S.volgEv = belEvent(f); return t + ` Dan trilt je telefoon op tafel. Op het scherm: ${lief()}.`; }
  if ((f.gevoel ?? 0) >= 50 && rnd() < .35){ const e = zoen(f); t += e ? ` Buiten, in de schaduw van een portiek, zoenen jullie voor het eerst.` : ` Bij de taxi nog een lange zoen.`; }
  misschienGesprek(f); return t;
}

function thuis(f){
  const n = f.naam; weer(f); modGevoel('flirt', randInt(6, 10)); modGevoel('partner', -randInt(2, 4)); mod('moraal', 4);
  let t = pick([`${n} kookt voor je in ${pa.zijn} kleine appartement. Overal staan planten en er ligt een kat op de bank. Het voelt warm. Huiselijk, zelfs.`,
    `Jullie kijken een film bij ${n} thuis, maar van de film zien jullie weinig.`,
    `${n} laat je foto's zien van vroeger. Jullie zitten op de grond met een fles wijn en praten tot diep in de nacht.`]);
  zoen(f);
  if ((f.gevoel ?? 0) >= 55 && rnd() < .6){
    const aff = nacht(f);
    t += pick([` Het licht gaat uit. Je blijft de nacht.`, ` Je zou om elf uur naar huis gaan. Het wordt de volgende ochtend.`, ` ${n} doet de deur op slot. De rest van de nacht is van jullie.`]);
    t += ` Thuis zeg je tegen ${lief()} dat je bij een ploeggenoot hebt geslapen.` + (aff ? affaireZin(f) : '');
  } else t += pick([` Bij de deur een lange zoen. Je loopt naar je auto en blijft daar nog tien minuten zitten.`, ` Jullie zoenen op de bank, maar om middernacht ga je toch naar huis. Net op tijd.`]);
  t += gespot(f, .1, `${S.sp.naam} 's nachts gezien in vreemde straat`, `Een buurtbewoner zag ${S.sp.naam} om 3 uur 's nachts een appartement verlaten.`);
  misschienGesprek(f); return t;
}

function hotel(f){
  const n = f.naam; weer(f); betaal(prijs(180, 650)); modGevoel('flirt', randInt(7, 11)); modGevoel('partner', -randInt(3, 6)); mod('moraal', 4);
  zoen(f); const aff = nacht(f);
  let t = pick([`Een hotel op het platteland, een uur rijden. Je checkt in onder een valse naam. ${n} wacht al op de kamer. De deur gaat dicht.`,
    `Een kasteelhotel met uitzicht op de heide. Room service, een open haard, en niemand die jullie kent. Jullie blijven de nacht.`,
    `Een anoniem hotel bij een snelweg. Niet romantisch, maar dat maakt niet uit. ${n} trekt de gordijnen dicht.`,
    `Een boetiekhotel aan zee. 's Ochtends ontbijten jullie op bed en kijken naar de golven. Je telefoon ligt de hele tijd uit.`]);
  t += ` ${lief()} denkt dat je op trainingskamp bent.` + (aff ? affaireZin(f) : '');
  t += gespot(f, .18, `${S.sp.naam} stiekem in hotel`, `Een hotelgast herkende ${S.sp.naam}, die incheckte met iemand die niet ${lief()} is.`);
  misschienGesprek(f); return t;
}

function afzeggen(f){
  const n = f.naam; modGevoel('flirt', -randInt(6, 10)); modGevoel('partner', randInt(3, 6)); band(2); mod('focus', 2);
  if ((f.gevoel ?? 0) < 20 && rnd() < .4){ stopFlirt(`${n} is het zat en reageert niet meer.`);
    return `Je zegt af. Alweer. ${n} stuurt alleen nog: "Laat maar. Succes met je leven." Daarna blijft het stil.`; }
  return pick([`Je typt "sorry, het lukt toch niet" en zet je telefoon uit. Je kookt die avond voor ${lief()}. ${pa.Ze} is verrast en blij.`,
    `Je zegt af met een smoes over een blessure. ${n} reageert met één woord: "Oké." Je gaat met ${lief()} naar de film.`,
    `Halverwege de rit draai je om. Je appt ${n} dat er iets tussen kwam. Thuis geef je ${lief()} een lange knuffel.`,
    `Je zegt af. ${n} stuurt een verdrietig emoji. Het knaagt, maar het voelt ook goed.`]);
}

// ---------- vervolg: je partner belt tijdens het diner ----------
function belEvent(f){
  const n = f.naam, l = lief();
  return {soort:'prive', beeld:'berichten', tekst:`${l} belt. ${n} kijkt je vragend aan. Het restaurant is druk en er speelt muziek.`, opts:[
    {l:'Opnemen en liegen', f(){ mod('moraal', -2);
      if (rnd() < .3){ band(-6); modGevoel('partner', -3); mod('focus', -3);
        return pick([`"Ik zit met een paar ploeggenoten bij de club." Op de achtergrond roept een ober "uw tafel voor twee!". ${l} is even stil. "O. Oké." ${pa.Ze} gelooft je niet helemaal.`,
          `Je liegt dat je bij je zaakwaarnemer zit. Op dat moment lacht ${n} hardop. "Wie is dat?" vraagt ${l}. "Eh... de tv."`]); }
      return pick([`Je loopt naar de wc en neemt op. "Ik ben bij een ploeggenoot, het wordt laat." ${l} wenst je een fijne avond. Je voelt je een rotzak.`,
        `"Ik zit in de auto, slecht bereik." Je hangt snel op. ${n} trekt een wenkbrauw op. "Ben je daar goed in, liegen?"`]); }},
    {l:'Niet opnemen', f(){ mod('focus', -2);
      if (rnd() < .4){ band(-3); return `Je drukt ${l} weg. Daarna belt ${pa.ze} nog twee keer. De rest van het diner kun je je niet meer concentreren.`; }
      modGevoel('flirt', 2); return `Je legt je telefoon met het scherm naar beneden. ${n} glimlacht: "Vanavond ben je van mij." Later appt ${l} alleen: "Slaap lekker x".`; }},
    {l:'Eerlijk zijn: je zit met iemand te eten', f(){ band(-12); modGevoel('partner', -5); modGevoel('flirt', -4); mod('moraal', -3); mod('focus', 2);
      return pick([`"Ik zit met ${n} te eten. Iemand die ik bij het uitgaan heb leren kennen." Het is lang stil aan de lijn. "We praten thuis wel." ${n} schuift ongemakkelijk op ${pa.zijn} stoel.`,
        `Je vertelt ${l} waar je bent en met wie. "Gewoon vrienden," zeg je erbij. ${pa.Ze} hangt op zonder iets te zeggen. ${n} vraagt om de rekening.`]); }}]};
}

// ---------- vervolg: een gesprek ----------
function gesprekEvent(f){
  const n = f.naam, l = lief(), wie = partnerWoord();
  const vraag = f.fase === 'affaire' ? `"Ga je bij je ${wie} weg?" vraagt ${n}. "Ik wil niet altijd de tweede zijn."` : `"Wat zijn wij eigenlijk?" vraagt ${n} ineens. "Ik moet het weten."`;
  return {soort:'prive', tekst:`${f.nachten ? 'Jullie liggen naast elkaar en staren naar het plafond.' : 'Jullie zitten nog even in de auto, de motor uit.'} ${vraag}`, opts:[
    {l:`Zeggen dat je om ${n} geeft`, f(){ modGevoel('flirt', randInt(6, 9)); modGevoel('partner', -4); mod('moraal', 2);
      return pick([`"Ik denk de hele dag aan jou." ${n} kruipt tegen je aan. Je meent het. Dat is juist het probleem.`,
        `"Jij bent de enige bij wie ik mezelf kan zijn." ${n} glimlacht. Thuis kijk je ${l} een stuk minder vaak in de ogen.`]); }},
    {l:'Beloven dat je het gaat uitmaken', f(){ f.belofte = true; modGevoel('flirt', randInt(8, 12)); modGevoel('partner', -6); mod('focus', -3);
      return `"Ik ga het ${l} vertellen. Echt. Binnenkort." ${n} kijkt je lang aan. "Beloofd?" Je knikt. Je weet zelf niet of je liegt.`; }},
    {l:'Ontwijken: "Laten we het gezellig houden"', f(){ modGevoel('flirt', -randInt(4, 7)); mod('moraal', -1);
      return pick([`${n} draait zich om. "Altijd hetzelfde met jou." Het blijft even stil.`, `${n} zucht. "Prima. Gezellig houden." Het klinkt helemaal niet gezellig.`]); }},
    {l:`Toegeven dat je van ${l} houdt`, f(){ modGevoel('partner', randInt(5, 8)); modGevoel('flirt', -randInt(10, 15)); mod('focus', 2);
      return `"Ik hou van ${l}. Ik weet niet wat ik hier doe." ${n} kleedt zich zwijgend aan. "Dan moet je misschien naar huis gaan."`; }}]};
}

// ---------- vervolg: een moment van twijfel ----------
function twijfelEvent(f){
  const n = f.naam, l = lief();
  const tekst = pick([`Je komt thuis. ${l} heeft op je gewacht en is op de bank in slaap gevallen. Op je telefoon staat een bericht van ${n}: "Ik mis je nu al."`,
    `${l} vertelt over ${pa.zijn} dag, maar je hoort er niks van. Je denkt aan ${n}.`,
    `In de kleedkamer vraagt een ploeggenoot hoe het thuis gaat. "Goed hoor," zeg je. In je tas trilt je telefoon: ${n}.`]);
  return {soort:'prive', tekst, opts:[
    {l:`${n} terugappen`, f(){ modGevoel('flirt', randInt(3, 5)); mod('focus', -2);
      return `Je appt tot diep in de nacht, onder de dekens, met het scherm op de laagste stand. ${l} slaapt naast je.`; }},
    {l:`Even afstand nemen van ${n}`, f(){ modGevoel('flirt', -randInt(5, 8)); modGevoel('partner', randInt(3, 5)); band(2); mod('focus', 3);
      return `Je zet ${n} op stil. Een week lang probeer je er gewoon te zijn voor ${l}. Het voelt vreemd, maar ook rustig.`; }},
    {l:'Er helemaal mee stoppen', f(){ modGevoel('partner', randInt(5, 8)); mod('moraal', -3); mod('focus', 4);
      stopFlirt(`Je maakt een einde aan het contact met ${n}.`);
      return pick([`Je stuurt ${n} een lang bericht. Dat het niet eerlijk is. Niet tegenover ${l} en niet tegenover ${pa.hem}. Daarna verwijder je het nummer.`,
        `Je spreekt nog één keer af, om het te zeggen. ${n} huilt. Jij ook, in de auto, op weg naar huis.`]); }}]};
}
