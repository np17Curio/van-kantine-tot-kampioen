import { S, mod, tmp } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { stuurBericht, telefoon, registreerActie } from '../telefoon.js';
import { roddel } from '../media/roddel.js';
import { isProf } from './sponsors.js';
import { zetGeheim, betraptEvent } from './vreemdgaan.js';
import { afspraakEvent } from './flirt-afspraak.js';
import { kanIntiem, vraagIntiem } from './intiem.js';
import { flirtPlek, reisEvent } from './afstand.js';
import { thuisLand } from '../../data/landen.js';
import { exVerleden, exWrok, exReactie } from './exen.js';
import { kansFactor } from './argwaan.js';
import { genegeerd, karakterInfo, kiesKarakter } from './flirt-karakter.js';
import { gesprekBezig, startGesprek, zetGesprekEinde } from './flirt-gesprek.js';
import { eindeWeek, kanRelatieVragen, vraagRelatie } from './affaire-einde.js';
import { isSpeler, perRol } from './rol.js';

/* ===================== Flirten via de telefoon ===================== */
// Heb je bij het feesten nummers uitgewisseld (vreemdgaan.js), dan appt die persoon je: S.sp.flirt.
// S.sp.flirt = {naam, gevoel (0-100), fase:'appen'|'afspreken'|'affaire'|'voorbij', weken, afspraken, sinds:{jaar, ronde},
//   wacht (weken tot het volgende appje), open (id van een appje zonder antwoord), stil (weken niet gereageerd), recent, vraag, dubbel}
// Je antwoordt in de Berichten-app (actie 'flirt'): terugflirten, afspreken (flirt-afspraak.js), afhouden of blokkeren.
// Naast de flirt houdt S.sp.relatie.gevoel bij hoeveel jij nog van je partner houdt (los van band: hoe het tussen jullie gaat).
// Wordt het gevoel voor de flirt groter dan voor je partner, dan moet je kiezen (verliefdEvent).

// Meerdere contacten tegelijk: S.sp.flirts = [flirt, ...] (oude opslag: één S.sp.flirt, die wordt omgezet).
// "Focus" (S.sp.flirtFocus) = met wie je nu bezig bent (de chat, een afspraak): flirt() zonder naam geeft die,
// of anders het contact met het meeste gevoel. flirt(naam) geeft een bepaald contact.
export const MAX_FLIRTS = 2;
const sp = () => S.sp;
function lijst(){
  const s = S && S.sp; if (!s) return [];
  if (s.flirt !== undefined){ const l = s.flirts || (s.flirts = []); if (s.flirt && s.flirt.fase !== 'voorbij' && !l.some(x => x.naam === s.flirt.naam)) l.push(s.flirt); delete s.flirt; }
  return s.flirts || (s.flirts = []);
}
export const flirts = () => lijst().filter(f => f.fase !== 'voorbij');
export function flirt(naam){
  const l = flirts(); if (naam != null) return l.find(f => f.naam === naam) || null;
  return l.find(f => f.naam === S.sp.flirtFocus) || l.slice().sort((a, b) => b.gevoel - a.gevoel)[0] || null;
}
export const zetFocus = naam => { if (S && S.sp) S.sp.flirtFocus = naam; };
// (uit de lijst halen: de flirt is voorbij of wordt je partner)
function weg(f){ const l = lijst(), i = l.indexOf(f); if (i >= 0) l.splice(i, 1); if (S.sp.flirtFocus === f.naam) S.sp.flirtFocus = null; }
// Hoeveel je van je partner houdt (oude opslag: begint bij de band)
function partnerGevoel(){ const r = sp().relatie; if (!r) return null; if (r.gevoel == null) r.gevoel = clamp(Math.round(r.band ?? 60), 0, 100); return r.gevoel; }

export function modGevoel(wie, n){
  if (wie === 'partner'){ const r = sp().relatie; if (!r) return; partnerGevoel(); r.gevoel = clamp(Math.round(r.gevoel + n), 0, 100); return; }
  const f = flirt(); if (f) f.gevoel = clamp(Math.round(f.gevoel + n), 0, 100);
}

export function gevoelens(){
  const r = S && S.sp && S.sp.relatie, l = S && S.sp ? flirts().slice().sort((a, b) => b.gevoel - a.gevoel) : [];
  const partner = r ? {naam:r.naam, v:partnerGevoel()} : null;
  const alle = l.map(f => ({naam:f.naam, v:f.gevoel, fase:f.fase})), fl = alle[0] || null;
  // flirt = het contact met het meeste gevoel; alle = iedereen (meerdere affaires tegelijk)
  return {partner, flirt:fl, alle, verliefd:!!fl && (partner ? fl.v > partner.v : fl.v >= 50)};
}

// Begint het contact (of maakt het weer warm als het dezelfde persoon is). warmte: extra gevoel (na een nacht samen)
export function startFlirt(naam, warmte = 0){
  const s = sp(); if (!s || s.leeftijd < 18 || !naam) return;
  const f = flirt(naam);
  if (f){ f.gevoel = clamp(f.gevoel + 5 + warmte, 0, 100); f.stil = 0; return f; }
  // Meerdere tegelijk kan (tot MAX_FLIRTS). Vol? Dan maakt alleen een los appcontact met weinig gevoel plaats.
  if (flirts().length >= MAX_FLIRTS){ const zwak = flirts().filter(x => x.fase === 'appen' && x.gevoel < 30).sort((a, b) => a.gevoel - b.gevoel)[0]; if (!zwak) return null; stopFlirt(null, zwak.naam); }
  const nieuw = {naam, gevoel:clamp(randInt(15, 25) + warmte, 0, 100), fase:'appen', weken:0, afspraken:0, sinds:{jaar:S.jaar, ronde:S.ronde},
    wacht:randInt(1, 2), open:null, stil:0, recent:[], vraag:0, afgehouden:0, karakter:kiesKarakter(), ...((s.exen || []).includes(naam) ? {} : {land:thuisLand()})}; // (een ex woont waar die woont: afstand.js)
  lijst().push(nieuw);
  return nieuw;
}

// Beëindigt het contact. Openstaande appjes van de flirt kun je niet meer beantwoorden.
export function stopFlirt(tekst, naam){
  const f = flirt(naam); if (!f) return tekst;
  // (onthouden: later kun je in de chat weer contact zoeken, zie hervatFlirt)
  (sp().flirtOud || (sp().flirtOud = {}))[f.naam] = {gevoel:f.gevoel, fase:f.fase, afspraken:f.afspraken || 0, nachten:f.nachten || 0, gezoend:!!f.gezoend, karakter:f.karakter};
  f.fase = 'voorbij'; f.open = null;
  for (const b of telefoon().berichten) if (b.van === f.naam && b.soort === 'flirt' && b.beantwoord == null) delete b.antw;
  const g = sp().relatie && sp().relatie.geheim;
  if (g && g.naam === f.naam) g.affaire = false; // (het geheim blijft, maar de affaire is voorbij)
  weg(f);
  return tekst;
}

/* ---------- de appjes ---------- */
// Antwoorden: F = terugflirten (+gevoel), AF = afspreken, K = kort/neutraal (n kan negatief zijn), H = afhouden,
// UIT = stoppen (in een affaire), BL = blokkeren
const F = (l, n = 4) => ({l, actie:'flirt', doe:'flirt', n});
const AF = l => ({l, actie:'flirt', doe:'afspreken'});
const K = (l, n = 1) => ({l, actie:'flirt', doe:'kort', n});
const H = l => ({l, actie:'flirt', doe:'afhouden'});
const UIT = l => ({l, actie:'flirt', doe:'uitmaken'});
const BL = l => ({l, actie:'flirt', doe:'blokkeer'});

// Per fase een lijst [tekst, ...antwoorden]; null = past nu niet (bijvoorbeeld zonder partner)
function appjes(soort, n){
  const r = sp().relatie, lief = r && r.naam;
  const bezet = lief ? `Ik heb een ${pa.vriend}.` : 'Ik zoek niks serieus.';
  if (soort === 'eerste') return [
    [`Hey, met ${n} van zaterdag 😊 Ben je nog goed thuisgekomen?`, F('Ja hoor! Leuk dat je appt 😊', 4), K('Ja, prima. Was gezellig.'), H(lief ? `Was leuk, maar ik heb een ${pa.vriend}. Dat weet je toch?` : 'Was leuk, maar laten we het daarbij houden.')],
    [`Ik moet nog steeds lachen om dat verhaal van je 😂 Hoe is het?`, F('Goed! Nog beter nu jij appt 😏', 5), K('Haha, goed hoor. Met jou?'), BL('Niet reageren en blokkeren')],
    [`Je bent mijn nummer toch niet vergeten hè? 😏 x ${n}`, F('Hoe kan ik dat nou vergeten 😉', 5), K('Nee hoor. Hoi!'), H(`Sorry, ik had dat niet moeten doen. ${bezet}`)]];
  if (soort === 'appen') return [
    [`Wat doe je vanavond? Ik verveel me 🙄`, F('Aan jou denken 😏', 5), K('Niks bijzonders, beetje Netflix.'), H(lief ? `Lekker op de bank met ${lief}.` : perRol('Vroeg naar bed. Morgen training.', 'Vroeg naar bed. Morgen training geven.', 'Vroeg naar bed. Morgen een vergadering op de club.'))],
    [`Ik heb je gegoogeld 🙈 Je bent best bekend, hè?`, F('Ha, en? Onder de indruk? 😎', 4), K('Valt wel mee hoor.'), H('Dat hoort bij het vak. Verder niks spannends.')],
    [`Wat voor muziek luister jij eigenlijk? Ik maak een playlist 🎶`, F('Zet er maar iets op voor ons tweeën 😉', 5), K('Vooral hiphop in de kleedkamer.', 2), H('Vraag maar aan iemand anders, ik heb weinig tijd.')],
    [`Mijn ${pa.vriendinnen} vragen steeds wie je bent 😅`, F('Zeg maar: iemand heel speciaals 😏', 5), K('Zeg maar: gewoon iemand die je kent.'), H('Zeg maar dat ik bezet ben.')],
    [`Ik droomde vannacht over je. Niet vragen waarover 🙈`, F('Nu wil ik het juist weten 😏', 6), K('Haha, oké dan.'), H('Dit gaat me een beetje te ver.')],
    [perRol(`Hoe was je training? Ben je moe? 💪`, `Hoe was je training? Hebben ze een beetje geluisterd? 💪`, `Hoe was je dag op de club? Ben je moe? 💪`), F('Kapot. Kom je me masseren? 😉', 6), K('Zwaar, maar goed. Dank je.', 2), H('Ja, ik ga zo slapen. Doei.')],
    [`Ik zit in de trein en ik verveel me dood. Vermaak me 😜`, F('Stuur een selfie, dan verzin ik wat 😏', 5), K('Lees een boek 😄', 2), H('Sorry, druk. Spreek je later.')],
    [`Eerlijk: denk je nog weleens aan die avond? 🤭`, F('Vaker dan goed voor me is 😳', 6), AF('Laten we het overdoen. Koffie? ☕'), H(lief ? `Ik denk vooral aan ${lief}.` : 'Niet echt, eerlijk gezegd.')],
    [`Zin om een keer koffie te drinken? Gewoon als vrienden hoor 😇`, AF('Ja, leuk! Wanneer? ☕'), F('"Gewoon als vrienden" 😏 Tuurlijk.', 4), H(`Liever niet. ${bezet}`)],
    [perRol(`Ik zag een filmpje van je op voetbal. Niet slecht! ⚽`, `Ik zag je op tv langs de lijn. Jij kunt streng kijken, zeg 😳`, `Ik zag je in de krant. Clubeigenaar! Indrukwekkend 😳`), F('Niet slecht?? Ik ben geweldig 😎', 4), K('Haha, dankjewel.', 2), H('Dank je. Ik moet weer gaan.')],
    lief && [`Weet ${lief} eigenlijk dat wij appen? 😬`, F('Wat niet weet, wat niet deert 🤫', 5), K('Het is toch gewoon appen?'), H('Je hebt gelijk. We moeten hiermee stoppen.')],
    [`Goedemorgen! ☀️ Gewoon even zeggen dat ik aan je dacht.`, F('Goedemorgen mooi mens 😘', 6), K('Goedemorgen! Fijne dag.', 2), H('Lief, maar doe dat maar niet meer.')],
    [`Ik ben zaterdag in de stad. Toevallig jij ook? 👀`, AF('Toevallig wel 😏 Waar spreken we af?'), K('Nee, ik heb een wedstrijd.'), H('Nee, en ook niet toevallig.')],
    [`Wat is jouw ideale date? Vraag voor iemand 😇`, F('Jij, ik en een fles wijn 🍷', 6), K('Pizza en een film. Simpel.', 2), H('Daar ga ik niet op in.')]];
  if (soort === 'afspreken') return [
    [`Ik kan nog steeds niet stoppen met glimlachen na vorige keer 😊`, F('Ik ook niet 🙈', 5), AF('Snel weer afspreken?'), H('Het was leuk, maar het moet eenmalig blijven.')],
    [`Wanneer zie ik je weer? 🥺`, AF('Deze week nog. Ik regel iets.'), F('Snel. Ik mis je al 😘', 5), H('Even niet. Het is te riskant.')],
    [`Ik ken een tentje waar niemand je herkent 🤫`, AF('Klinkt perfect. Stuur het adres.'), F('Jij denkt ook aan alles 😏', 4), H('Ik wil niet stiekem doen.')],
    [`Je rook zo lekker vorige keer. Wat voor parfum is dat? 😳`, F('Kom maar dichterbij ruiken 😏', 6), K('Gewoon iets van de drogist 😄', 2), H('Zeg ik niet. Laten we het rustig aan doen.')],
    [`Ik heb vanavond het huis voor mezelf... 🙊`, AF('Ik kom eraan 🏃'), F('Niet zo plagen jij 😏', 4), H(lief ? `Ik blijf thuis bij ${lief}.` : 'Ik blijf thuis vanavond.')],
    [`Wat zijn we eigenlijk? 🤔`, F('Iets heel speciaals 💕', 7), K('Goede vrienden toch?', -3), H(`Niks. ${bezet}`)],
    [`Ik moest vandaag de hele dag aan je denken. Ik kan me nergens op concentreren 😩`, F('Ik ook niet. Wat doe je met me? 😅', 6), AF('Laten we elkaar dan gewoon zien.'), H('Probeer het los te laten. Dat moet ik ook.')],
    [`Kom je kijken? Ik zit zaterdag op de tribune 😉`, F(perRol('Dan scoor ik voor jou 😘', 'Dan winnen we voor jou 😘'), 6), K('Leuk! Zwaai maar.', 2), H('Liever niet. Iedereen ziet je daar.')],
    [`Zullen we een weekendje weg? Niemand hoeft het te weten 🏖️`, AF('Ik zeg ja. Begin maar met zoeken 😍'), F('Droom maar lekker verder 😏', 3), H('Dat gaat echt te ver.')],
    [`Ik heb je foto als achtergrond gezet. Is dat raar? 🙈`, F('Nee, schattig 😍', 5), K('Een beetje wel haha'), H('Haal hem weg, straks ziet iemand het!')]];
  if (soort === 'affaire') return [
    [`Ik mis je nu al. Wanneer weer? 🔥`, AF('Morgen. Zelfde hotel?'), F('Ik jou ook. Elke minuut 😘', 5), UIT('We moeten hiermee stoppen.')],
    lief && [`Hoe lang moeten we dit nog geheimhouden? 😔`, F('Nog even. Ik moet het goed doen.', 3), K('Ik weet het niet. Geef me tijd.', 0), UIT('Misschien moeten we gewoon stoppen.')],
    [`Ik wil wakker worden naast je. Niet steeds stiekem weggaan 💔`, F('Dat wil ik ook 💕', 7), AF('Dit weekend. De hele nacht. Beloofd.'), UIT('Dat kan niet. Het spijt me.')],
    lief && [`Vertel je het ${lief}? Of moet ik het doen? 😤`, F('Ik vertel het. Echt. Binnenkort.', 3), H('Dreig me niet. Dit is tussen ons.'), UIT('Weet je wat? Het is klaar.')],
    lief && [`Ik zag jullie samen op Instagram. Dat deed pijn 😢`, F('Dat is maar voor de buitenwereld. Jij bent het.', 5), K('Wat had je dan verwacht?', -4), UIT('Dan is het beter als we stoppen.')],
    [`Zelfde kamer als vorige keer? 🗝️`, AF('Ik ben er om 9 uur 😏'), F('Ik kan niet wachten 🔥', 4), H('Deze week niet. Te druk.')],
    [`Je bent het beste wat me in tijden is overkomen 💕`, F('Jij voor mij ook. Echt waar.', 7), K('Lief van je 😊', 2), UIT('Dat moet je niet zeggen. Dit heeft geen toekomst.')],
    [`Iemand vroeg me of wij iets hebben. Ik zei nee 🤐`, F('Goed zo. Ons geheimpje 🤫', 3), K('Oei. Pas op wat je zegt.'), UIT('Laten we stoppen voordat het uitkomt.')],
    [`Ik heb een cadeautje voor je gekocht. Maar waar laat je dat thuis? 😅`, F('Ik verstop het in mijn voetbaltas 😂', 4), AF('Geef het me vanavond maar 😘'), UIT('Hou het maar. Dit moet stoppen.')],
    [`Soms denk ik: stel dat we gewoon samen zijn. Gek hè? 🥹`, F('Helemaal niet gek. Ik denk het ook.', 8), K('Laten we niet te ver vooruit denken.', 0), UIT('Dat gaat niet gebeuren. Sorry.')],
    [`Ik lig in bad en denk aan jou 🛁`, F('Niet doen, ik zit in de spelersbus 🥵', 5), AF('Doe open, ik kom eraan.'), H('Ik zit aan tafel. Even niet.')]];
  // je reageert niet meer
  return [
    [`Hallo?? Ben je er nog? 😅`, F('Sorry! Druk geweest. Ik mis je 😘', 3), K('Ja, druk. Sorry.'), BL('Blokkeren')],
    [`Oké, ik zie dat je het gelezen hebt hoor 🙄`, F('Sorry, ik dacht de hele dag aan je 😳', 3), H('Ik weet niet of dit een goed idee is.'), BL('Blokkeren')],
    [`Heb ik iets verkeerd gezegd? 😕`, F('Nee joh! Jij bent leuk 😊', 3), H(lief ? 'Nee. Maar ik heb een relatie.' : 'Nee. Ik heb gewoon geen tijd.'), BL('Blokkeren')],
    [`Ik laat je maar even met rust dan.`, F('Nee, niet doen! Sorry 🙈', 4), K('Ja, misschien is dat beter.', -4), BL('Blokkeren')]];
}

const icoon = f => { try { return karakterInfo(f).icoon || '💋'; } catch { return f.fase === 'appen' ? '😏' : '💋'; } };
// Een appje van de flirt (zonder antwoorden: een korte reactie)
const zeg = (f, tekst, antw = null) => stuurBericht({van:f.naam, tekst, soort:'flirt', icoon:icoon(f), antw});

// Je relatie is voorbij (eindRelatie in gebeurtenissen.js): je geheime contacten praten niet meer over je ex-partner alsof die er nog is.
// Open appjes over je ex kun je niet meer beantwoorden, een gesprek over je partner stopt, en je affaire reageert op het nieuws.
export function naBreukFlirts(r){
  if (!r || !r.naam || !sp()) return;
  const ex = r.naam;
  for (const f of [...lijst()]){
    if (f.naam === r.verlatenVoor) continue; // (die wordt je nieuwe partner)
    for (const b of telefoon().berichten) if (b.van === f.naam && b.antw && b.beantwoord == null && (b.tekst || '').includes(ex)){ delete b.antw; if (f.open === b.id) f.open = null; }
    if (f.gesprek && !gesprekBezig(f)) f.gesprek = null;
    if (f.gesprek){ const b = telefoon().berichten.find(x => x.id === f.gesprek.b); if (b && (b.tekst || '').includes(ex)){ delete b.antw; f.gesprek = null; f.open = null; } }
    if (f.verhaal && f.verhaal.lief === ex && f.verhaal.k !== 'ultimatum') f.verhaal = null;
    f.dubbel = false; if (!f.pad) f.vraag = randInt(2, 4); // (een dubbelleven is voorbij; over een paar weken kan "Wat zijn wij eigenlijk?" komen)
    if (f.fase === 'appen' && f.gevoel < 40) continue;
    const door = r.vreemdMet === f.naam;
    zeg(f, door ? pick([`${ex} weet het van ons, hè? En nu is het uit... 😔`, `Ik hoorde het. Het is uit met ${ex}. Door mij, of niet? 😟`])
      : pick([`Ik hoorde dat het uit is met ${ex}. Gaat het wel met je? 🥺`, `Is het echt voorbij met ${ex}? Dus... je bent vrij? 😳`, `Ik zag het online. Jij en ${ex} zijn uit elkaar? 😮`]),
      [F(pick(['Ja. Het is voorbij. Misschien is dat goed zo.', 'Ja. En eerlijk? Ik dacht meteen aan jou.']), 6), K('Ik wil er even niet over praten.', 0), H('Ik heb even tijd voor mezelf nodig.')]);
  }
}

function stuurAppje(f){
  const soort = f.stil > 0 ? 'negeer' : !f.recent.length ? 'eerste' : f.fase;
  const lijst = appjes(soort, f.naam).map((x, i) => x && {x, k:soort[0] + i}).filter(Boolean);
  const vrij = lijst.filter(o => !f.recent.includes(o.k));
  const o = pick(vrij.length ? vrij : lijst);
  f.recent = [...f.recent, o.k].slice(-8);
  // oudere appjes zonder antwoord: die kun je niet meer beantwoorden (het gesprek is verder)
  for (const b of telefoon().berichten) if (b.van === f.naam && b.soort === 'flirt' && b.beantwoord == null) delete b.antw;
  const [tekst, ...antw] = o.x;
  const b = zeg(f, tekst, antw);
  f.open = b ? b.id : null;
}

// Een gesprek (flirt-gesprek.js) loopt uit op een afspraak, de vraag om intiem te worden, of het einde
zetGesprekEinde((f, e) => {
  if (!flirt(f.naam)) return;
  zetFocus(f.naam);
  if (e === 'afspreken') afspreken(f);
  else if (e === 'intiem'){ if (kanIntiem('flirt')) vraagIntiem('flirt'); }
  else if (e === 'stop'){ stopFlirt(null, f.naam); if (sp().relatie) modGevoel('partner', 3); mod('focus', 2); }
});

/* ---------- je antwoord (vanuit de Berichten-app) ---------- */
const REACTIES = ['😘', 'Hihi 🙈', 'Stop, ik zit te blozen 😳', 'Jij bent echt erg 😏', '❤️', 'Je weet precies wat je moet zeggen hè 😌'];
registreerActie('flirt', (b, a) => {
  const f = flirt(b.van); if (!f) return;
  zetFocus(f.naam); f.stil = 0; f.open = null;
  const doe = a.doe;
  if (doe === 'flirt'){
    modGevoel('flirt', a.n || 4); mod('moraal', 1);
    if (rnd() < .4) modGevoel('partner', -1);
    if (rnd() < .35) zeg(f, pick(REACTIES));
  } else if (doe === 'kort'){
    modGevoel('flirt', a.n ?? 1);
  } else if (doe === 'afhouden'){
    modGevoel('flirt', -randInt(6, 10)); modGevoel('partner', 1); f.afgehouden = (f.afgehouden || 0) + 1;
    if (f.gevoel < 12 || (f.afgehouden >= 2 && rnd() < .5)){ zeg(f, 'Oké, duidelijk. Ik zal je niet meer lastigvallen.'); stopFlirt(null, f.naam); mod('focus', 2); }
    else if (rnd() < .5) zeg(f, 'Oké oké, ik zal me gedragen 😇');
  } else if (doe === 'uitmaken'){
    zeg(f, pick(['Echt? Na alles? 💔', 'Oké. Ik had het kunnen weten. 💔', 'Je gaat hier spijt van krijgen.']));
    stopFlirt(null, f.naam); modGevoel('partner', 4); mod('moraal', -3); mod('focus', 3);
  } else if (doe === 'blokkeer'){
    stopFlirt(null, f.naam); modGevoel('partner', 3); mod('focus', 2);
  } else if (doe === 'afspreken') afspreken(f);
});

// Afspreken: de afspraak zelf is een event (flirt-afspraak.js, telt ook f.afspraken). De telefoon gaat dicht.
// Zonder partner (dat event is voor stiekem afspreken) houden we het bij een appje en tellen we zelf.
function afspreken(f, jijVraagt = false){
  zetFocus(f.naam);
  // woont hij/zij in een ander land (of een andere stad, na je transfer): dan is afspreken een reis (afstand.js)
  const land = flirtPlek(f);
  if (land){
    S.ev = reisEvent('flirt', f.naam, land, () => { zetFocus(f.naam); const ev = afspraakEvent(jijVraagt); if (ev) return ev;
      f.afspraken = (f.afspraken || 0) + 1; if (f.fase === 'appen') f.fase = 'afspreken'; modGevoel('flirt', 5); mod('moraal', 2); zeg(f, pick(['Wat een weekend. Ik mis je nu al 🥺', 'Het was het wachten waard ❤️'])); return null; }, f.gevoel);
    S.fase = 'event'; tmp.telefoon = false; tmp.telChat = null; return;
  }
  modGevoel('flirt', 2); modGevoel('partner', -1);
  const ev = afspraakEvent(jijVraagt);
  if (ev){ S.ev = ev; S.fase = 'event'; tmp.telefoon = false; tmp.telChat = null; return; }
  f.afspraken = (f.afspraken || 0) + 1; if (f.fase === 'appen') f.fase = 'afspreken'; modGevoel('flirt', 3); mod('moraal', 2);
  zeg(f, pick(['Leuk! Het was echt gezellig gisteren 😊', 'Wat een avond. Wanneer weer? 😍', 'Ik kan nog steeds niet stoppen met lachen. Tot snel x']));
}

/* ---------- elke week (game/week.js, na vreemdWeek) ---------- */
export function flirtWeek(eerste){
  const s = sp(); if (eerste || !s || s.leeftijd < 18) return;
  const r = s.relatie;
  // je gevoel voor je partner: groeit als het goed gaat thuis, zakt als het slecht gaat of als je met je hoofd bij een ander zit
  if (r){
    partnerGevoel();
    const b = r.band ?? 50;
    if (b >= 75 && rnd() < .4) modGevoel('partner', 1);
    else if (b <= 30 && rnd() < .5) modGevoel('partner', -1);
  }
  // elk contact apart: appjes, gevoelens, afkoelen
  for (const f of [...flirts()]){ zetFocus(f.naam); flirtWeekEen(f, r); }
  zetFocus(null);
  const l = flirts(); if (!l.length) return;
  // meerdere tegelijk: dat kost je rust (focus), maar soms voel je je onweerstaanbaar
  const serieus = l.filter(f => f.fase !== 'appen');
  if (serieus.length >= 2){ mod('focus', -(serieus.length - 1)); if (rnd() < .3){ mod('moraal', 3); S.week && S.week.tekst.push(`Je telefoon staat niet stil. ${serieus.map(f => f.naam).join(', ')}: iedereen wil jou. Je voelt je onweerstaanbaar. Hoe lang nog?`); } }
  if (S.wachtEv) return;
  // je partner kijkt op je telefoon: hoe meer contacten, hoe groter de kans
  if (r){
    const kansen = l.filter(f => f.stil === 0).map(f => [f, .003 + (f.fase === 'afspreken' ? .003 : 0) + (f.fase === 'affaire' ? .006 : 0) + (f.dubbel ? .01 : 0)]);
    for (const x of kansen) x[1] *= 1 + (l.length - 1) * .8; // (twee affaires tegelijk: veel meer kans dat het uitkomt)
    const tot = kansen.reduce((t, [, k]) => t + k, 0);
    if (rnd() < tot * kansFactor()){
      let x = rnd() * tot, f = kansen[0][0]; for (const [ff, k] of kansen){ if ((x -= k) <= 0){ f = ff; break; } }
      zetGeheim(f.naam, r.geheim && r.geheim.naam === f.naam ? r.geheim.ernst : 1, f.fase === 'affaire');
      const extra = l.length > 1 ? ` En niet alleen met ${f.naam}...` : '';
      S.wachtEv = betraptEvent(r.geheim, pick([`${r.naam} pakt je telefoon als je onder de douche staat en leest je berichten met ${f.naam}`, `Er komt een appje van ${f.naam} binnen terwijl ${r.naam} naast je zit en je scherm ziet`]) + extra);
      return;
    }
  }
  // twee (of meer) tegelijk: het kan botsen (zie botsEvent)
  if (serieus.length >= 2 && rnd() < .15 + serieus.length * .06){ S.wachtEv = botsEvent(serieus); return; }
  // verliefd worden, een nieuwe relatie (niet meteen: eerst een pad) en hoe een affaire afloopt: affaire-einde.js
  eindeWeek(l, r);
}
// Eén contact, één week
function flirtWeekEen(f, r){
  f.weken++;
  // niet gereageerd op het vorige appje: het koelt af, en na drie weken stopt het vanzelf
  if (f.open != null){
    const b = telefoon().berichten.find(x => x.id === f.open);
    f.open = null;
    if (b && b.beantwoord == null && b.antw){ f.stil++; f.gesprek = null; // (het karakter bepaalt hoe ze reageert: boos, verdrietig, of juist nieuwsgierig)
      const g = genegeerd(f); if (g.tekst) zeg(f, g.tekst); modGevoel('flirt', g.gevoel || 0);
      if (g.stop){ stopFlirt(null, f.naam); return; } }
  }
  // de fase volgt de afspraken (flirt-afspraak.js: na een paar afspraken en een nacht samen wordt het een affaire)
  const g = r && r.geheim;
  if (g && g.affaire && g.naam === f.naam) f.fase = 'affaire';
  if (f.fase === 'appen' && f.afspraken > 0) f.fase = 'afspreken';
  // je partner weet het (opgebiecht) maar het gaat door: dan is er weer een geheim
  if (r && !r.geheim && f.fase !== 'appen') zetGeheim(f.naam, f.fase === 'affaire' ? 3 : 1, f.fase === 'affaire');
  // gevoelens
  if (f.stil === 0){
    if (f.fase === 'affaire'){ modGevoel('flirt', randInt(1, 3)); modGevoel('partner', -(1 + (rnd() < .5 ? 1 : 0))); mod('focus', -1); }
    else if (f.fase === 'afspreken'){ if (rnd() < .5) modGevoel('flirt', 1); modGevoel('partner', -1); }
    else if (r && rnd() < .3) modGevoel('partner', -1);
  }
  if (f.vraag > 0) f.vraag--;
  // een appje van de flirt
  if (--f.wacht <= 0 && !gesprekBezig(f)){ if (f.stil > 0 || !startGesprek(f)) stuurAppje(f); f.wacht = f.gevoel >= 50 ? 1 : randInt(1, 2); }
}

/* ---------- meerdere tegelijk: dat kan goed gaan, en slecht ---------- */
function botsEvent(l){
  const [a, b] = l.slice().sort(() => rnd() - .5), s = sp(), r = s.relatie;
  const soort = pick(['zaterdag', 'ontdekt', 'ontdekt', 'samen']);
  const gv = (f, n) => { f.gevoel = clamp(f.gevoel + n, 0, 100); };
  const stop = (f, t) => { zeg(f, t); stopFlirt(null, f.naam); };
  if (soort === 'zaterdag') return {soort:'prive', beeld:'berichten', tekst:`Twee appjes tegelijk. ${a.naam}: "Zaterdagavond bij mij? 😘" ${b.naam}: "Zaterdag heb ik het huis voor mezelf... 🙊" Allebei op dezelfde avond.`, opts:[
    {l:`Naar ${a.naam}`, f(){ gv(a, 5); gv(b, -8); if (b.gevoel < 25 && rnd() < .4){ stop(b, 'Laat maar. Ik weet wel waar ik sta.'); return `Je kiest voor ${a.naam}. ${b.naam} is er klaar mee en appt niet meer.`; } return `Je kiest voor ${a.naam}. ${b.naam} stuurt alleen "Oké." terug. Dat zit niet goed.`; }},
    {l:`Naar ${b.naam}`, f(){ gv(b, 5); gv(a, -8); if (a.gevoel < 25 && rnd() < .4){ stop(a, 'Laat maar. Ik weet wel waar ik sta.'); return `Je kiest voor ${b.naam}. ${a.naam} is er klaar mee en appt niet meer.`; } return `Je kiest voor ${b.naam}. ${a.naam} stuurt alleen "Oké." terug. Dat zit niet goed.`; }},
    {l:'Allebei: eerst de een, dan de ander', f(){ mod('fit', -6);
      if (rnd() < .5){ gv(a, 3); gv(b, 3); mod('moraal', 6); return `Om acht uur bij ${a.naam}, om middernacht bij ${b.naam}. Het lukt. Niemand merkt iets. Je voelt je onaantastbaar, en doodmoe.`; }
      gv(a, -10); gv(b, -10); mod('moraal', -4); mod('focus', -4);
      return `Je komt veel te laat bij ${b.naam}, met de geur van ${a.naam} nog aan je jas. "Waar was jij?" Het wordt een ijzige avond.`; }},
    {l:'Allebei afzeggen en thuisblijven', f(){ gv(a, -4); gv(b, -4); modGevoel('partner', 3); mod('focus', 3);
      return r ? `Je zegt allebei af en kijkt een film met ${r.naam}. Het voelt rustig. Even.` : 'Je zegt allebei af en blijft thuis. Even rust in je hoofd.'; }}]};
  if (soort === 'ontdekt') return {soort:'prive', beeld:'berichten', tekst:`${a.naam} heeft een foto van jou en ${b.naam} gezien. "Wie is dat?! Ik dacht dat ik de enige was naast ${r ? r.naam : 'niemand'}."`, opts:[
    {l:'Liegen: "Gewoon een vriend(in)"', f(){ if (rnd() < .5){ gv(a, -3); return `${a.naam} kijkt je lang aan, maar laat het rusten. Voor nu.`; }
      gv(a, -20); if (a.gevoel < 30 || rnd() < .4){ stop(a, 'Je bent een leugenaar. Ik ben klaar met je.'); if (isProf() && rnd() < .4) roddel(`${s.naam} heeft meerdere geheime liefdes`, `Een ex-liefde van ${s.naam} vertelt alles: "Ik was niet de enige."`); return `${a.naam} gelooft er niks van en blokkeert je.`; }
      return `${a.naam} gelooft je niet, maar blijft. Het vertrouwen is wel weg.`; }},
    {l:'Eerlijk zijn: je ziet meerdere mensen', f(){ if (rnd() < .35){ gv(a, -5); mod('moraal', 2); return `"Oké... eigenlijk wist ik het wel." ${a.naam} haalt ${pa.zijn} schouders op. "Zolang ik maar niet tweede ben."`; }
      stop(a, 'Ik ben niet een van de velen. Doei.'); mod('moraal', -3); return `${a.naam} is gekwetst en stopt ermee.`; }},
    {l:`Kiezen voor ${a.naam}: stoppen met ${b.naam}`, f(){ stop(b, 'Wauw. Oké. Succes dan met je nieuwe.'); gv(a, 8); return `Je appt ${b.naam} dat het voorbij is. ${a.naam} is gerustgesteld. Nog één geheim minder.`; }}]};
  // samen: ze vinden elkaar en spannen samen (slecht), of het blijft een geheim (goed)
  if (rnd() < .5) return {soort:'prive', beeld:'berichten', tekst:`Je krijgt een appje in een nieuwe groep. De leden: jij, ${a.naam} en ${b.naam}. "We moeten praten." Ze hebben elkaar gevonden.`, opts:[
    {l:'Je excuses aanbieden aan allebei', f(){ stop(a, 'Te laat.'); gv(b, -15); if (b.gevoel < 35) stop(b, 'Ik ook. Doei.'); mod('moraal', -6); mod('focus', -4);
      if (r && rnd() < .5){ zetGeheim(a.naam, 2); r.geheim.foto = true; } return `Je typt een lang excuus. ${a.naam} verlaat de groep. ${b.naam} blijft nog even, maar het is nooit meer zoals het was.`; }},
    {l:'De groep verlaten en je telefoon uitzetten', f(){ stop(a, 'Lafaard.'); stop(b, 'Lafaard.'); mod('moraal', -5);
      if (isProf()) roddel(`Twee geheime liefdes van ${s.naam} vertellen alles`, `Ze ontdekten elkaar en besloten samen naar een roddelblad te stappen.`);
      if (r){ zetGeheim(a.naam, 2); r.geheim.foto = true; } return 'Je verlaat de groep. Een dag later zijn ze allebei weg. En ze hebben met een roddelblad gepraat...'; }}]};
  return {soort:'prive', tekst:`Een rustige week. ${a.naam} en ${b.naam} hebben geen idee van elkaar. Je plant alles tot op de minuut. Twee levens, perfect op elkaar afgestemd.`, opts:[
    {l:'Lekker zo doorgaan', f(){ gv(a, 2); gv(b, 2); mod('moraal', 5); mod('focus', -3); return 'Je voelt je de koning van de wereld. Niemand weet iets. Nog niet.'; }},
    {l:`Toch maar stoppen met ${b.naam}`, f(){ stop(b, 'Oké... jammer. Het was leuk.'); mod('focus', 3); return `Je zegt ${b.naam} vriendelijk gedag. Eén geheim minder om bij te houden.`; }}]};
}

/* ---------- zelf appen (vanuit de chat in de Berichten-app) ---------- */
// Je hoeft niet te wachten tot de ander appt: je kunt zelf iets sturen (hooguit 2 keer per week).
// Elk soort appje heeft per fase een paar teksten en passende reacties: [jouw tekst, [reacties bij weinig gevoel], [reacties bij veel gevoel]].
const ZELF_MAX = 2;
const ZELF = {
  hoi:{l:'👋 Even hoi zeggen', gevoel:1, partner:0, tekst:{
    appen:['Hey! Hoe is het met je? 😊', 'Hoi! Wat ben je aan het doen?', 'Hé, nog een beetje bijgekomen van zaterdag? 😄'],
    afspreken:['Hey jij 😊 Hoe was je dag?', 'Ik verveel me. Vermaak me 😜', 'Hoi! Alles goed daar?'],
    affaire:['Hé mooi mens. Hoe is het? 😘', 'Ik zit in de spelersbus en denk aan jou 🙈', 'Goedemorgen jij ☀️']},
    reactie:[['Goed hoor! Leuk dat je appt 😊', 'Haha hoi! Beetje druk, maar goed.', 'Hey! Alles goed, en met jou?'], ['Nu nog beter 😍', 'Ik dacht net aan jou! 🙈', 'Eindelijk! Ik zat al te wachten 😘']]},
  flirt:{l:'😏 Flirten', gevoel:4, partner:-1, tekst:{
    appen:['Ik moet steeds aan je lach denken 😏', 'Je zag er zaterdag echt goed uit, weet je dat?', 'Ben jij altijd zo leuk of alleen met mij? 😉'],
    afspreken:['Ik kan niet ophouden met aan je denken 🙈', 'Ik mis je stem al 😏', 'Je bent echt gevaarlijk voor mijn concentratie 😅'],
    affaire:['Ik wil je zien. Nu. 🔥', 'Ik ruik je parfum nog op mijn jas 😍', 'Elke minuut zonder jou duurt te lang 😘']},
    reactie:[['Haha, jij durft 😅', 'Oei, waar komt dat ineens vandaan? 🙈', 'Haha, lief van je.'], ['Stop, ik zit te blozen 😳', 'Jij bent echt erg 😏 Maar ga door.', 'Ik ook aan jou. Veel te vaak 😍']]},
  compliment:{l:'💐 Een compliment geven', gevoel:3, partner:0, tekst:{
    appen:['Je bent echt grappig, weet je dat?', 'Ik vond het echt leuk om je te leren kennen.'],
    afspreken:['Ik praat met niemand zo makkelijk als met jou.', 'Jij maakt mijn dag altijd beter 😊'],
    affaire:['Bij jou kan ik helemaal mezelf zijn.', 'Je bent het mooiste wat me dit jaar is overkomen 💕']},
    reactie:[['Aww, dank je 😊', 'Haha, dankjewel!', 'Wat lief 😊'], ['Dat is het liefste wat iemand ooit tegen me zei 🥹', 'Jij ook voor mij. Echt. 💕', 'Nu moet ik huilen 🥹❤️']]},
  afspreken:{l:'☕ Voorstellen om af te spreken', gevoel:0, partner:0, tekst:{
    appen:['Zin om een keer koffie te drinken? ☕', 'Zullen we een keer afspreken?'],
    afspreken:['Wanneer zie ik je weer?', 'Zin om deze week af te spreken? 😊'],
    affaire:['Zelfde plek als vorige keer? 🗝️', 'Ik moet je zien. Vanavond?']},
    reactie:[['Hmm, ik weet niet of dat slim is 😅 Misschien later.', 'Deze week lukt niet, sorry!'], ['Ja! Ik dacht al dat je het nooit zou vragen 😍', 'Graag! Zeg maar waar 😊']]},
  intiem:{get l(){ return '🔥 Zeggen dat je met ' + pa.hem + ' naar bed wilt'; }, tekst:{
    appen:['Ik wil je. Niet alleen appen.'], afspreken:['Ik wil met je naar bed. Daar, ik zeg het gewoon 🙈'], affaire:['Ik wil je. Vannacht. 🔥']}},
  relatie:{get l(){ return `💞 Vragen of ${pa.ze} een relatie met je wil`; }, tekst:{
    appen:['Ik wil meer dan dit. Wil je met me gaan?'], afspreken:['Ik moet je iets vragen. Zullen we het gewoon proberen, wij samen? ❤️'],
    affaire:['Ik ben vrij. Er is niemand meer. Ik wil jou. Echt, officieel ❤️', 'Niks meer stiekem. Wil je met me samen zijn?']}},
  stop:{l:'✋ Zeggen dat je wilt stoppen', tekst:{
    appen:['Sorry, ik denk dat we dit niet moeten doen. Ik heb een relatie.'],
    afspreken:['Ik denk dat we moeten stoppen. Het is niet eerlijk.'],
    affaire:['Ik kan dit niet meer. We moeten stoppen.']}},
};
const zelfSleutel = () => `${S.jaar}-${S.ronde}`;
// Hoeveel appjes mag je deze week nog zelf sturen?
export function zelfAppenOver(naam){ const f = flirt(naam); if (!f) return 0; if (f.zelfWeek !== zelfSleutel()) return ZELF_MAX; return Math.max(0, ZELF_MAX - (f.zelfN || 0)); }
// De keuzes in de chat: [{k, l}]
export function zelfAppOpties(naam){ const f = flirt(naam); if (!f || zelfAppenOver(naam) <= 0) return []; zetFocus(f.naam); // (kanIntiem kijkt naar de focus)
  return Object.entries(ZELF).filter(([k]) => (k !== 'stop' || sp().relatie) && (k !== 'intiem' || kanIntiem('flirt')) && (k !== 'relatie' || kanRelatieVragen(f))).map(([k, z]) => ({k, l:z.l})); }
// Jouw appje: als bericht in het gesprek (eigen: rechts in de chat), daarna de reactie van de ander
export function zelfAppen(k, naam){
  const f = flirt(naam), z = ZELF[k]; if (!f || !z || zelfAppenOver(f.naam) <= 0) return;
  zetFocus(f.naam);
  if (f.zelfWeek !== zelfSleutel()){ f.zelfWeek = zelfSleutel(); f.zelfN = 0; }
  f.zelfN++;
  const fase = z.tekst[f.fase] ? f.fase : 'appen';
  const mijn = stuurBericht({van:f.naam, tekst:pick(z.tekst[fase]), soort:'flirt', icoon:icoon(f)});
  if (mijn){ mijn.eigen = true; mijn.gelezen = true; }
  // je reageert ook op een open appje: de oude antwoordknoppen verdwijnen, en ze is niet meer "genegeerd"
  for (const b of telefoon().berichten) if (b.van === f.naam && b.soort === 'flirt' && b.beantwoord == null && b.antw) delete b.antw;
  f.stil = 0; f.open = null;
  if (k === 'intiem'){ vraagIntiem('flirt'); return; } // (ja of nee: intiem.js)
  if (k === 'relatie'){ const t = vraagRelatie(f); if (t && S.week && S.week.tekst) S.week.tekst.push(t); return; } // (affaire-einde.js: ja, eerst bewijzen, even afstand of nee)
  if (k === 'stop'){ zeg(f, pick(['Echt? Na alles? 💔', 'Oké. Ik had het kunnen weten. 💔', 'Oké. Ik snap het wel. Succes met alles 👋'])); stopFlirt(null, f.naam); modGevoel('partner', 4); mod('focus', 3); return; }
  const warm = f.gevoel >= 35;
  if (k === 'afspreken'){
    if (!warm && rnd() < .5){ zeg(f, pick(z.reactie[0])); modGevoel('flirt', -1); return; }
    zeg(f, pick(z.reactie[1])); afspreken(f, true); return;
  }
  modGevoel('flirt', z.gevoel + (rnd() < .3 ? 1 : 0)); if (z.partner && rnd() < .5) modGevoel('partner', z.partner); mod('moraal', 1);
  zeg(f, pick(z.reactie[warm ? 1 : 0]));
}

/* ---------- weer contact zoeken met iemand van vroeger ---------- */
// In de chat met een oud contact (iemand met wie je flirtte of een affaire had) kun je opnieuw appen. Of hij/zij nog wil,
// hangt af van het gevoel van toen. Meerdere tegelijk kan, tot MAX_FLIRTS.
export function exFlirt(van){
  if (flirt(van)) return false;
  return telefoon().berichten.some(b => b.van === van && b.soort === 'flirt') || !!(sp().flirtOud && sp().flirtOud[van]);
}
// Kan het nu? null = ja, anders een tekst waarom niet
export function hervatBlok(van){
  if (flirts().length >= MAX_FLIRTS) return `Je hebt nu al ${MAX_FLIRTS} geheime contacten. Meer houd je niet bij.`;
  if (sp().relatie && sp().relatie.naam === van) return 'Jullie zijn nu samen.';
  return null;
}
// basis (optioneel): {gevoel} = de band die je nu met een ex hebt (telefoon-contact.js); dan telt die in plaats van het gevoel van toen
export function hervatFlirt(naam, basis){
  const s = sp(); if (!s || hervatBlok(naam) || flirt(naam)) return;
  const oud = (s.flirtOud && s.flirtOud[naam]) || {gevoel:40, fase:'afspreken', afspraken:1}; // (oude save: niks onthouden)
  const mijn = stuurBericht({van:naam, tekst:pick(['Hé... ik moest ineens aan je denken. Hoe is het?', 'Ik mis je. Kunnen we praten?', 'Sorry voor alles. Mag ik je weer eens zien?']), soort:'flirt', icoon:'💋'});
  if (mijn){ mijn.eigen = true; mijn.gelezen = true; }
  // een ex-partner vergeet niet wat er gebeurde (exen.js): wrok drukt het gevoel, en wie je bedroog zegt eerst wat ervan
  const ver = exVerleden(naam), wrok = ver ? exWrok(naam) : 0;
  const nu = basis && basis.gevoel != null;
  const gevoel = clamp((nu ? basis.gevoel : oud.gevoel ?? 40) - 8 - Math.round(wrok * (nu ? .3 : .8)), 0, 100);
  if (ver && ver.vreemd && wrok >= 40){ stuurBericht({van:naam, tekst:exReactie(naam, 'terug') || 'Na wat je hebt gedaan? Nee.', soort:'flirt', icoon:'💔'}); return; }
  if (gevoel < 20 && (ver || rnd() < .6)){ stuurBericht({van:naam, tekst:pick(['Nee. Het is klaar. Laat me met rust.', 'Ik ben eroverheen. Succes.']), soort:'flirt', icoon:'💔'}); if (s.flirtOud && s.flirtOud[naam]) s.flirtOud[naam].gevoel = Math.max(0, gevoel - 10); return; }
  const fase = oud.fase === 'voorbij' || !oud.fase ? 'afspreken' : oud.fase;
  const nieuw = {naam, gevoel, fase, weken:0, afspraken:oud.afspraken || 0, nachten:oud.nachten || 0, gezoend:!!oud.gezoend, sinds:{jaar:S.jaar, ronde:S.ronde},
    wacht:randInt(1, 2), open:null, stil:0, recent:[], vraag:2, afgehouden:0, karakter:oud.karakter || kiesKarakter()};
  lijst().push(nieuw);
  if (s.relatie && fase === 'affaire') zetGeheim(naam, 3, true);
  // een ex-partner terwijl je single bent: het gaat over opnieuw proberen, en dat kun je meteen beantwoorden (affaire-einde.js: exTerugJa)
  if (ver && !(s.relatie && !s.relatie.uit)){
    zeg(nieuw, pick(gevoel >= 45 ? ['Ik mis je ook. Zullen we het nog een keer proberen, wij samen? ❤️', 'Ik denk nog elke dag aan ons. Wil jij het ook opnieuw proberen?'] : ['Ik weet niet of dit slim is... maar ik mis je ook. Wil je het echt opnieuw proberen?', 'Hm. Als je het echt meent, wil ik het misschien wel weer proberen.']),
      [{l:'Ja. Laten we het opnieuw proberen ❤️', actie:'exTerug'}, F('Laten we eerst maar eens afspreken 😊', 3), {...K('Rustig aan. We zien wel.', 0), sim:true}]);
    return;
  }
  zeg(nieuw, pick(gevoel >= 45 ? ['Eindelijk. Ik heb je zo gemist 🥺', 'Ik dacht dat ik nooit meer iets van je zou horen ❤️', 'Ik ook aan jou. Elke dag.'] : ['Hm. Oké. Je mag het proberen.', 'Ik weet niet of dit slim is... maar ik mis je ook.', 'Wauw, jij durft. Oké, vertel.']));
}
