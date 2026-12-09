import { S, mod } from '../../core/state.js';
import { clamp, pick, randInt, rnd, shuffle } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { AANTAL_RONDES } from '../../data/gegevens.js';
import { registreerActie, stuurBericht, telefoon } from '../telefoon.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { roddel } from '../media/roddel.js';
import { isProf } from './sponsors.js';
import { zetGeheim, betraptEvent } from './vreemdgaan.js';
import { flirt, flirts, startFlirt, stopFlirt, modGevoel } from './flirt.js';
import { karakterInfo } from './flirt-karakter.js';
import { flirtVerWeg, verhuisEvent } from './afstand.js';
import { perRol } from './rol.js';

/* ===================== Hoe een affaire afloopt ===================== */
// Twee dingen, allebei op het flirt-object:
// f.pad = {stap:'afstand'|'opbouw', w, weken, afstand, volgende, momenten, score, ex, exNaam, uitstel}
//   "Eerst laten zien dat je het meent": pas na een aantal weken (met momenten onderweg) wordt het een relatie.
// f.verhaal = {k:'ultimatum'|'training'|'bericht'|'afloop'|'liefde', stap, weken, lief}
//   Een eind-verhaallijn van een paar weken. Elk contact krijgt er hooguit één (f.verhaalGehad).
// f.los = true: ze wil geen relatie, het blijft los. S.sp.verhaalRust: weken tot er weer een verhaallijn mag beginnen.
// S.sp.alleenSinds = {jaar, ronde}: sinds wanneer je single bent (na een breuk), zie rustNaBreuk().

const STD = {k:'', wilSerieus:.5, jaloers:.3, geduld:2, lekt:.2, getrouwd:false};
function kar(f){
  try { const k = typeof karakterInfo === 'function' ? karakterInfo(f) : null; return {...STD, ...(k || {})}; }
  catch { return STD; }
}
const zeg = (f, tekst) => stuurBericht({van:f.naam, tekst, soort:'flirt', icoon:'💋'});
const gv = (f, n) => { f.gevoel = clamp(Math.round(f.gevoel + n), 0, 100); };
const actief = f => !!(S.sp.flirts && S.sp.flirts.includes(f) && f.fase !== 'voorbij');
const partnerGevoel = r => r ? (r.gevoel ?? r.band ?? 60) : 0;

// Haalt de flirt uit de lijst zonder hem als 'voorbij' te archiveren (hij wordt je partner)
export function uitFlirtLijst(f){
  const s = S.sp; if (!s) return;
  s.flirts = (s.flirts || []).filter(x => x !== f && x.naam !== f.naam);
  if (s.flirtFocus === f.naam) s.flirtFocus = null;
  for (const b of telefoon().berichten) if (b.van === f.naam && b.soort === 'flirt' && b.beantwoord == null) delete b.antw;
}
// Na een breuk: even single (de hoofdsessie verlaagt dan de verleiding)
export function markeerBreuk(){ if (S.sp) S.sp.alleenSinds = {jaar:S.jaar, ronde:S.ronde}; }
export function rustNaBreuk(){
  const a = S && S.sp && S.sp.alleenSinds; if (!a || (S.sp.relatie && !S.sp.relatie.uit)) return false;
  const w = (S.jaar - a.jaar) * AANTAL_RONDES + (S.ronde - a.ronde);
  return w >= 0 && w < 6;
}
// Je partner verlaten (met roddel en de breuk-tijd)
function verlaat(tekst, f){
  const s = S.sp, lief = s.relatie.naam;
  if (isProf()) roddel(`${s.naam} verlaat ${lief} voor ${f.naam}`, `${s.naam} en ${lief} zijn uit elkaar. ${s.naam} zou al een tijdje iets hebben met ${f.naam}.`);
  s.relatie.verlatenVoor = f.naam; s.relatie.weetVreemd = true; s.relatie.vreemdMet = f.naam; // (je ex weet waarom: exen.js)
  const t = eindRelatie(tekst); markeerBreuk(); f.dubbel = false;
  return t;
}
function eindVerhaal(f){ f.verhaal = null; f.verhaalGehad = true; S.sp.verhaalRust = randInt(4, 6); }
// Stoppen met een laatste appje
function stop(f, appje){ if (appje) zeg(f, appje); eindVerhaal(f); stopFlirt(null, f.naam); }

/* ---------- 1. Een nieuwe relatie: eerst laten zien dat je het meent ---------- */
function startPad(f, ex = false, exNaam = null){
  const k = kar(f), momenten = shuffle(['vrienden', isProf() ? 'pers' : 'ouders', 'twijfel', ...(exNaam ? ['ex'] : [])]).slice(0, 2);
  f.pad = {stap:'opbouw', w:0, weken:randInt(5, 7) + (ex ? 2 : 0) + (k.wilSerieus < .4 ? 1 : 0), volgende:randInt(1, 2),
    momenten:['openbaar', ...momenten], score:0, ex, exNaam, afstand:0, uitstel:0};
  f.verhaal = null; f.verhaalGehad = true; f.dubbel = false; f.los = false;
}
// Hoe reageert ze als je voor haar kiest? ja (maar eerst bewijzen), even afstand, of helemaal niet
function reactie(f, ex, exNaam){
  const k = kar(f), n = f.naam, single = !S.sp.relatie || S.sp.relatie.uit;
  // (ben je single, dan staat er niks meer tussen jullie in: meer kans dat ze ja zegt)
  const kans = clamp(k.wilSerieus * .65 + f.gevoel / 100 * .35 - (k.getrouwd ? .25 : 0) - (rustNaBreuk() ? .05 : 0) + (single ? .15 : 0), .08, .9);
  const x = rnd();
  if (x < kans){ startPad(f, ex, exNaam); zeg(f, 'Geen haast. Laat me maar zien dat je het meent ❤️');
    return `${n} is stil aan de telefoon. Dan: "Ik wil het ook. Echt. Maar ik wil eerst zien dat je het meent. Stap voor stap." Geen officieel stel. Nog niet.`; }
  if (x < kans + .18 + Math.min(4, k.geduld) * .03){
    f.pad = {stap:'afstand', afstand:randInt(2, 4), ex, exNaam}; f.wacht = f.pad.afstand + 1; f.open = null;
    if (single) zeg(f, 'Dit gaat me te snel. Ik moet even nadenken. Ik laat wel van me horen.');
    return `"Dit gaat me te snel," zegt ${n}. "Ik moet even nadenken. Bel me niet. Ik laat wel van me horen." En dan is het stil.`; }
  // ze wil helemaal geen relatie
  if (k.getrouwd || rnd() < .5){
    stop(f, k.getrouwd ? 'Ik ga mijn eigen leven niet omgooien. Dat wist je toch? Sorry.' : 'Ik wilde alleen de spanning. Niet dit. Sorry 💔');
    mod('moraal', -6);
    if (single) return `${n} schrikt. "Een relatie? Ik dacht dat dit gewoon iets leuks was." ${pa.Ze} wil niks serieus. Een dag later reageert ${pa.ze} niet meer op je appjes.`;
    return `${n} schrikt. "Wacht, je hebt het écht gedaan? Voor mij?" ${pa.Ze} wilde alleen de spanning, geen relatie. Een dag later is ${pa.zijn} nummer geblokkeerd.`; }
  f.los = true; f.vraag = 12; f.verhaalGehad = false; mod('moraal', -3);
  if (single) zeg(f, 'Ik vind je echt leuk. Maar een relatie... nee. Laten we het gewoon leuk houden 😘');
  return `"Ik vind je leuk, echt. Maar ik wil geen relatie." ${n} wil het los houden: af en toe zien, niks beloven. Daar sta je dan.`;
}

const PAD_APPJES = ['Ik vond het zo fijn gisteren 🥰', 'Weet je dat ik steeds moet glimlachen als ik aan je denk?', 'Ik wil het echt goed doen dit keer. Met jou.',
  'Geen haast hè. Ik ben er nog ❤️', 'Slaap lekker jij 😴❤️', 'Mijn moeder vroeg naar je 🙈'];

function padWeek(f, r){
  const p = f.pad, n = f.naam;
  // een nieuwe partner tussendoor: dan is het over
  if (r && r.naam !== n && !r.uit){ zeg(f, `Je hebt iemand anders?? En ik dacht dat wij iets aan het opbouwen waren. Dag.`); f.pad = null; stopFlirt(null, n); mod('moraal', -3); return; }
  if (p.stap === 'afstand'){
    f.open = null; f.wacht = Math.max(f.wacht || 0, 2);
    if (--p.afstand > 0) return;
    if (rnd() < .2 + (1 - kar(f).wilSerieus) * .3){ zeg(f, 'Ik heb nagedacht. Ik denk dat het beter is als we stoppen. Pas goed op jezelf.'); f.pad = null; stop(f); mod('moraal', -4); return; }
    startPad(f, p.ex, p.exNaam); f.wacht = 1;
    zeg(f, 'Ik heb nagedacht. Ik wil het proberen. Maar rustig aan, oké? 🙂');
    return;
  }
  p.w++;
  if (p.w >= p.weken){ if (!S.wachtEv){ S.wachtEv = officieelEvent(f); f.vraag = Math.max(f.vraag || 0, 1); } return; }
  if (!S.wachtEv && p.w >= p.volgende && p.momenten.length){
    S.wachtEv = momentEvent(f, p.momenten.shift()); p.volgende = p.w + randInt(1, 2); f.vraag = Math.max(f.vraag || 0, 1); return; }
  if (rnd() < .4) zeg(f, pick(PAD_APPJES));
}
// Te weinig gevoel over: het pad breekt
function padBreekt(f, t){
  if (!actief(f) || f.gevoel >= 25) return t;
  zeg(f, 'Ik denk dat ik me vergist heb in ons. Sorry.'); f.pad = null; stop(f); mod('moraal', -5);
  return `${t} Een paar dagen later appt ${f.naam}: het gaat niet. Het is voorbij voordat het echt begon.`;
}
function momentEvent(f, k){
  const s = S.sp, p = f.pad, n = f.naam, ex = p.exNaam;
  const ok = (t, g, sc = 0) => { gv(f, g); p.score += sc; return padBreekt(f, t); };
  if (k === 'openbaar') return {soort:'prive', tekst:`Jullie gaan voor het eerst samen uit eten. Gewoon, in het openbaar. Geen pet, geen achteringang. ${n} is zenuwachtig. Er kijken mensen.`, opts:[
    {l:'Hand in hand over het terras', f(){ mod('moraal', 2); roddel(`${s.naam} gespot met ${n}`, `${s.naam} liep hand in hand met ${n} over een terras. Is dit de nieuwe liefde?`);
      return ok(`${n} knijpt in je hand en lacht. "Dus dit is het. Wij." Het voelt licht.`, 6, 1); }},
    {l:'Toch maar een rustig hoekje achterin', f(){ return ok(`${n} merkt het meteen. "Schaam je je voor me?" Het eten smaakt een beetje minder.`, -5); }},
    {l:'Een selfie van jullie twee posten', f(){ mod('moraal', 2); if (ex) mod('moraal', -2);
      return ok(`Binnen een uur honderden reacties. ${n} kijkt steeds op ${pa.zijn} telefoon en straalt.${ex ? ` Ook ${ex} heeft het gezien, hoor je later.` : ''}`, 8, 1); }}]};
  if (k === 'vrienden') return {soort:'prive', tekst:`${n} wil dat je ${pa.zijn} vrienden ontmoet. Zaterdagavond, een verjaardag. "Ze zijn een beetje kritisch. Ze weten hoe het begonnen is."`, opts:[
    {l:'Gaan en je best doen', f(){ if (rnd() < .6) return ok(`Na een ongemakkelijk begin lach je de hele avond met ze. Op de terugweg zegt ${n}: "Ze vinden je leuk!"`, 6, 1);
      return ok('Je doet je best, maar een vriendin zegt hardop: "Wie met jou vreemdgaat, gaat ook van jou vreemd." Au. Het blijft hangen.', 1); }},
    {l:'Afzeggen: je hebt een wedstrijd', f(){ mod('focus', 2); return ok(`"Natuurlijk. Voetbal." ${n} gaat alleen. Je krijgt die avond geen appje.`, -6); }},
    {l:'Gaan, maar vooral over voetbal praten', f(){ return ok('De mannen vinden je geweldig, de rest vindt je een beetje saai. Het was oké.', 2); }}]};
  if (k === 'ouders') return {soort:'prive', tekst:`${n} neemt je mee naar ${pa.zijn} ouders. Zondag, koffie met gebak. Iedereen weet hoe jullie elkaar hebben leren kennen.`, opts:[
    {l:'Eerlijk zijn over hoe het begon', f(){ if (rnd() < .5) return ok(`Het is even stil. Dan zegt de moeder van ${n}: "Fijn dat je eerlijk bent." Je mag blijven eten.`, 7, 1);
      return ok(`Het wordt een ijzige middag. Maar ${n} houdt de hele tijd je hand vast.`, 2); }},
    {l:'Charmant zijn en de afwas doen', f(){ return ok(`Je doet de afwas, prijst het gebak en vraagt naar de vakantiefoto's. ${n} kijkt je verliefd aan.`, 5, 1); }},
    {l:'Na een uur een smoes verzinnen', f(){ return ok(`"Training morgen vroeg." ${n} weet dat het niet waar is. In de auto is het stil.`, -7); }}]};
  if (k === 'pers') return {soort:'prive', tekst:`Een roddelblad belt je zaakwaarnemer. Ze hebben foto's van jou en ${n}. "Willen jullie reageren?"`, opts:[
    {l:'Bevestigen: "We zijn gelukkig"', f(){ mod('rep', -1); roddel(`${s.naam} bevestigt: "Ik ben gelukkig met ${n}"`, `${s.naam} laat weten dat het serieus is met ${n}.`);
      return ok(`${n} leest het en belt je meteen. "Je zei het gewoon. In de krant." ${pa.Ze} klinkt blij.`, 8, 1); }},
    {l:'"Geen commentaar"', f(){ return ok(`Geen commentaar. Veilig. ${n} zegt er niks van, maar had stiekem op meer gehoopt.`, -2); }},
    {l:`Ontkennen: "Gewoon een goede ${pa.vriend}"`, f(){ return ok(`${n} leest het de volgende ochtend. "Gewoon een goede ${pa.vriend}? Echt?"`, -12); }}]};
  if (k === 'ex') return {soort:'prive', beeld:'berichten', tekst:`${ex} appt je. "Ik mis je. Ik mis ons. Kunnen we praten? Eén keer maar."`, opts:[
    {l:'Niet op ingaan', f(){ mod('moraal', -2); return ok(`Je legt je telefoon weg. Het doet pijn, maar je kiest voor ${n}.`, 3, 1); }},
    {l:`Afspreken met ${ex}, gewoon praten`, f(){ if (rnd() < .5) return ok(`Iemand ziet jullie samen op een terras en vertelt het aan ${n}. "Je bent niet eens een maand weg bij ${ex} en nu al..." Dat komt hard aan.`, -15);
      mod('moraal', 3); return ok(`Jullie praten lang. Het is goed zo. Een afsluiting. Je vertelt het ${n} en ${pa.ze} waardeert het.`, 2); }},
    {l:`Het appje aan ${n} laten zien`, f(){ return ok(`"Dank je dat je het me laat zien." ${n} geeft je een kus. Vertrouwen, stap voor stap.`, 5, 1); }}]};
  // twijfel
  return {soort:'prive', tekst:`${n} is stil vanavond. Dan: "Gaat dit niet te snel? ${ex ? `Je hebt ${ex} voor mij verlaten. Hoe weet ik dat je mij niet ook zo verlaat?` : `Hoe weet ik dat je het meent?`}"`, opts:[
    {l:'Geruststellen: "Jij bent het. Echt."', f(){ if (rnd() < .5 + kar(f).wilSerieus * .3) return ok(`${n} kruipt tegen je aan. "Oké. Ik geloof je."`, 4, 1); return ok(`"Dat zeggen ze allemaal." Het helpt niet echt.`, -2); }},
    {l:'Ruimte geven: een week niks', f(){ p.weken++; f.wacht = 2; return ok(`Een week geen contact. Dan een appje: "Ik mis je. Dat is een goed teken, toch?"`, 2); }},
    {l:'Zelf ook twijfelen', f(){ gv(f, -8); if (f.gevoel < 40){ f.gevoel = 0; return padBreekt(f, `"Dan weet ik genoeg." ${n} pakt ${pa.zijn} jas.`); } return padBreekt(f, `Jullie praten tot diep in de nacht. Niets is meer zeker.`); }}]};
}
function officieelEvent(f){
  const p = f.pad, n = f.naam;
  if (f.gevoel < 35) return {soort:'prive', beeld:'berichten', tekst:`${n} belt. "Ik heb het geprobeerd. Echt. Maar het voelt niet meer zoals in het begin."`, opts:[
    {l:'Het accepteren', f(){ f.pad = null; stop(f, 'Het spijt me. Echt.'); mod('moraal', -5); return 'Het is voorbij voordat het echt begon. Het doet meer pijn dan je had gedacht.'; }},
    {l:'Om nog één kans vragen', f(){ if (rnd() < .4){ p.weken += 3; gv(f, 10); return `"Eén kans." ${n} zucht. "Maar dan moet je er echt zijn."`; }
      f.pad = null; stop(f); mod('moraal', -6); return `"Nee. Het is goed zo." ${n} hangt op.`; }}]};
  return {soort:'prive', tekst:`${p.w} weken verder. ${n} kijkt je aan over ${pa.zijn} koffie. "Ik geloof je. Je meent het echt, hè?"`, opts:[
    {l:`${n} vragen of ${pa.ze} je ${pa.vriend} wil zijn`, f(){ return maakPartner(f) + ` ${n} begint te stralen. "Ik dacht dat je het nooit zou vragen." Jullie zijn officieel samen.`; }},
    {l:'Nog even zo laten', f(){ p.uitstel = (p.uitstel || 0) + 1; p.weken += randInt(2, 3); gv(f, p.uitstel > 1 ? -10 : -3);
      if (f.gevoel < 25){ f.pad = null; stop(f, 'Ik wacht niet eeuwig. Dag.'); return `${n} is er klaar mee. Je hebt te lang gewacht.`; }
      return `"Oké... nog even dan." ${n} glimlacht, maar het is een dunne glimlach.`; }},
    {l:'Toch niet: het voelt niet goed', f(){ f.pad = null; stop(f, 'Na alles? Wauw. 💔'); mod('moraal', -4); return `Je zegt het eerlijk. ${n} loopt de deur uit zonder om te kijken.`; }}]};
}
function maakPartner(f){
  const s = S.sp, p = f.pad || {score:0};
  if (s.relatie && !s.relatie.uit) eindRelatie(`Je zegt ${s.relatie.naam} gedag.`);
  const land = flirtVerWeg(f); // (woont in een ander land: eerst een latrelatie, tot iemand verhuist: afstand.js)
  s.relatie = {naam:f.naam, band:clamp(45 + Math.round(f.gevoel / 5) + p.score * 3, 0, 100), weken:0, gevoel:f.gevoel, ...(land ? {afstand:land} : {})};
  if (land){ const ev = verhuisEvent(f.naam, land); if (S.fase === 'event' || S.ev) S.volgEv = S.volgEv || ev; else S.wachtEv = S.wachtEv || ev; }
  f.pad = null; f.verhaal = null; uitFlirtLijst(f); mod('moraal', 10);
  roddel(`${s.naam} en ${f.naam} officieel samen`, `Het is officieel: ${s.naam} heeft een relatie met ${f.naam}.`);
  return '';
}

// Een ex wil het opnieuw proberen en jij zegt ja (antwoord-actie 'exTerug' in de chat, of vanuit telefoon-contact.js).
// Veel gevoel: meteen weer samen. Redelijk: een korte periode laten zien dat je het meent (een pad van 2-4 weken), dan officieel.
// Te weinig gevoel: eerst maar weer eens afspreken. Heb je nu een partner, dan kan het niet.
export function exTerugJa(naam, gevoel){
  const s = S.sp; if (!s || !naam) return;
  if (s.relatie && !s.relatie.uit){ stuurBericht({van:naam, tekst:'Eerst je eigen relatie maar regelen, hè.', soort:'flirt', icoon:'💔'}); return; }
  let f = flirt(naam);
  if (!f){ f = startFlirt(naam, 0); if (!f) return; f.fase = 'afspreken'; if (gevoel != null) f.gevoel = clamp(gevoel, 0, 100); }
  if (f.pad) return;
  f.verhaal = null; f.los = false; f.dubbel = false;
  if (f.gevoel >= 60 && rnd() < .5){ zeg(f, pick(['Ik heb hier zo lang op gehoopt ❤️', 'Echt? Ja. Ja! Ik wil niks liever ❤️'])); maakPartner(f);
    if (S.week && S.week.tekst) S.week.tekst.push(`Jij en ${naam} zijn weer samen!`); return; }
  if (f.gevoel >= 25){ startPad(f, false, null); f.pad.weken = randInt(2, 4); gv(f, 5); zeg(f, pick(['Oké. Rustig aan dan. Maar ik wil het ook ❤️', 'Laten we het goed doen dit keer. Stap voor stap 🥹']));
    if (S.week && S.week.tekst) S.week.tekst.push(`Jij en ${naam} gaan het opnieuw proberen. Rustig aan: over een paar weken zien jullie of het echt weer goed zit.`); return; }
  gv(f, 5); zeg(f, 'Ho, niet zo snel. Laten we eerst maar weer eens afspreken.');
}
registreerActie('exTerug', (b, a) => exTerugJa(b.van, a.gevoel));

// Zelf vragen of ze een relatie wil (in de chat: flirt.js). Alleen als je single bent en er nog niks loopt.
export const kanRelatieVragen = f => !!(f && S.sp && !(S.sp.relatie && !S.sp.relatie.uit) && !f.pad && !f.verhaal && (f.fase !== 'appen' || (S.sp.exen || []).includes(f.naam)) && f.gevoel >= ((S.sp.exen || []).includes(f.naam) ? 20 : 30) && !paden().length);
export function vraagRelatie(f){ if (!kanRelatieVragen(f)) return null; f.vraag = 6; f.los = false; return reactie(f, false, null); }

/* ---------- het verliefd-moment (vervangt verliefdEvent/samenEvent) ---------- */
function verliefdEvent(f){
  const r = S.sp.relatie, n = f.naam, lief = r.naam;
  return {soort:'prive', beeld:'berichten', tekst:`Als je telefoon trilt, hoop je dat het ${n} is. Bij ${lief} voel je dat niet meer zo. Je kunt er niet meer omheen: je bent verliefd op ${n}.`, opts:[
    {l:`${lief} verlaten voor ${n}`, f(){
      const t = verlaat(`Je vertelt ${lief} dat je verliefd bent op iemand anders. ${lief} huilt, schreeuwt en gooit je spullen in een tas.`, f);
      return `${t} ${reactie(f, true, lief)}`; }},
    {l:`Stoppen met ${n}`, f(){
      stop(f, 'Ik snap het. Maar ik ga je missen. 💔'); modGevoel('partner', 6); mod('moraal', -5); mod('focus', 3);
      return `Je belt ${n} en zegt dat het voorbij is. Het doet meer pijn dan je dacht. Die avond kook je voor ${lief}. Je gaat ervoor.`; }},
    {sim:true, l:'Allebei houden: een dubbelleven', f(){
      f.dubbel = true; f.fase = 'affaire'; f.vraag = 10; zetGeheim(n, 3, true); gv(f, 3); mod('moraal', 2); mod('focus', -5);
      return `Je kiest niet. Overdag ben je bij ${lief}, 's avonds app je met ${n}. Twee telefoons, twee levens. Hoe lang houd je dit vol?`; }}]};
}
function samenEvent(f){
  const n = f.naam;
  return {soort:'prive', beeld:'berichten', tekst:`Je ziet ${n} nu bijna elke week. Je merkt dat je meer wilt dan dit. Op een avond vraagt ${pa.ze}: "Wat zijn wij eigenlijk?"`, opts:[
    {l:'Zeggen dat je het echt wilt proberen', f(){ return reactie(f, false, null); }},
    {sim:true, l:'Het luchtig houden', f(){ f.vraag = 8; gv(f, -3); if ((f.luchtig = (f.luchtig || 0) + 1) >= 2) f.los = true;
      return `"Laten we gewoon kijken hoe het loopt." ${n} knikt, maar je ziet dat ${pa.ze} op iets anders hoopte.`; }},
    {l:`Stoppen met ${n}`, f(){ stop(f); mod('moraal', -3);
      return `Je zegt eerlijk dat je niks serieus zoekt. ${n} is teleurgesteld en verwijdert je nummer.`; }}]};
}

/* ---------- 2. Eind-verhaallijnen ---------- */
// Welke verhaallijn past bij dit contact? (gewichten; 0 = kan niet)
function kiesVerhaal(f, r){
  const k = kar(f), g = f.gevoel, aff = f.fase === 'affaire';
  const w = {
    ultimatum: r && aff && !f.los ? .6 + k.wilSerieus * 1.5 + (k.geduld <= 2 ? .8 : 0) + (g >= 60 ? .5 : 0) : 0,
    training: .5 + k.jaloers * 1.5 + (g >= 60 ? .6 : 0) - (k.getrouwd ? .4 : 0),
    bericht: r && (aff || f.dubbel) ? k.jaloers * 1.6 + k.lekt * 1.6 + (g >= 60 && f.weken > 14 ? .4 : 0) : 0,
    afloop: .8 + (g < 45 ? 1.5 : 0) + (1 - k.wilSerieus) + (k.getrouwd ? 1.5 : 0) + (f.los ? 1 : 0),
    liefde: g >= 55 && !f.los && !paden().length ? k.wilSerieus * 2.2 + (f.weken > 15 ? .8 : 0) - (k.getrouwd ? .8 : 0) : 0};
  const l = Object.entries(w).filter(([, x]) => x > 0), tot = l.reduce((t, [, x]) => t + x, 0);
  let x = rnd() * tot; for (const [kk, v] of l){ if ((x -= v) <= 0) return kk; }
  return 'afloop';
}
function startVerhaal(f, r, k){
  const n = f.naam, lief = r ? r.naam : null;
  if (k === 'ultimatum'){
    f.verhaal = {k, stap:0, weken:randInt(2, 3) + (kar(f).geduld > 2 ? 1 : 0), lief};
    zeg(f, `Ik ben er klaar mee om de tweede te zijn. ${lief} of ik. Je hebt ${f.verhaal.weken} weken. Daarna kies ik.`); }
  else if (k === 'training'){ f.verhaal = {k, stap:0, weken:1, lief}; zeg(f, 'Ik moet je zien. Echt. Je reageert nauwelijks nog 😤'); }
  else if (k === 'bericht'){ f.verhaal = {k, stap:0, weken:randInt(1, 2), lief}; zeg(f, `Ik zag jullie weer samen op Instagram. Weet ${lief} eigenlijk wel wie je echt bent? 😤`); }
  else if (k === 'liefde'){ f.verhaal = {k, stap:0, weken:randInt(1, 2), lief}; zeg(f, 'Ik wil niet meer alleen maar stiekem. Ik wil jou. Gewoon, helemaal ❤️'); }
  else { f.verhaal = {k:'afloop', stap:0, weken:randInt(2, 3), lief}; f.wacht = (f.wacht || 1) + 1; zeg(f, 'Sorry, drukke week. Spreek je later x'); }
  f.verhaalGehad = true;
}
function verhaalWeek(f, r){
  const v = f.verhaal, n = f.naam, k = kar(f);
  // de partner om wie het ging is weg (of er is een ander)
  const weg = v.lief && (!r || r.naam !== v.lief || r.uit);
  if (weg && v.k === 'ultimatum'){ zeg(f, 'Je bent vrij? Echt? Oké. Dan gaan we het goed doen. Rustig aan.'); startPad(f, true, v.lief); return; }
  if (weg && (v.k === 'bericht' || v.k === 'liefde')){ eindVerhaal(f); return; }
  v.weken--;
  if (v.k === 'ultimatum'){
    if (v.weken > 0) return void zeg(f, v.weken === 1 ? `Nog één week. Ik meen het. ${v.lief} of ik.` : pick([`Nog ${v.weken} weken. Ik tel ze af ⏳`, `Heb je al nagedacht? Nog ${v.weken} weken.`]));
    if (!S.wachtEv) S.wachtEv = ultimatumEvent(f, r);
    return;
  }
  if (v.k === 'bericht'){
    if (v.weken > 0) return void zeg(f, pick([`Misschien moet ik ${v.lief} eens een berichtje sturen. Kennismaken 🙂`, 'Ik ben het zat om te doen alsof ik niet besta.']));
    if (rnd() < k.lekt * .5){ verstuur(f, r, false); return; } // ze doet het gewoon
    if (!S.wachtEv) S.wachtEv = berichtEvent(f, r);
    return;
  }
  if (v.k === 'afloop'){
    f.wacht = Math.max(f.wacht || 0, 2); gv(f, -2);
    if (v.stap === 1){ if (v.weken <= 0){ stop(f, 'Dank je. Voor alles. Pas goed op jezelf ❤️'); mod('moraal', 1); S.week && S.week.tekst.push(`Een laatste appje van ${n}. Daarna niks meer. Het is klaar, en dat is goed.`); } return; }
    if (v.weken > 0){ if (rnd() < .6) zeg(f, pick(['Haha ja. Druk hier ook.', 'Was leuk vorige keer. Echt.', 'Ik denk de laatste tijd veel na. Over ons. Over alles.'])); return; }
    if (!S.wachtEv) S.wachtEv = afloopEvent(f);
    return;
  }
  if (v.k === 'liefde'){
    if (v.weken > 0) return void zeg(f, pick(['Ik wil wakker worden naast je. Elke dag. Niet stiekem.', 'Ik heb het aan mijn beste vrienden verteld. Over jou. Over hoe ik me voel 🥹']));
    if (!S.wachtEv) S.wachtEv = liefdeEvent(f, r);
    return;
  }
  // training
  if (!S.wachtEv) S.wachtEv = trainingEvent(f, r);
}

// Ultimatum: kiezen bij de deadline
function ultimatumEvent(f, r){
  const n = f.naam, lief = r.naam, k = kar(f);
  return {soort:'prive', beeld:'berichten', tekst:`De tijd is om. ${n} belt. "En? ${lief} of ik?"`, opts:[
    {l:`${lief} verlaten`, f(){ const t = verlaat(`Je vertelt ${lief} dat het voorbij is. Dat er iemand anders is. Het wordt een lange, vreselijke nacht.`, f);
      startPad(f, true, lief); zeg(f, 'Je hebt het gedaan. Wauw. Oké. Nu laten zien dat het echt is ❤️');
      return `${t} ${n} huilt van opluchting. "Maar we doen het rustig aan. Ik wil eerst zien dat je het meent."`; }},
    {sim:true, l:`Kiezen voor ${lief}`, f(){ stop(f, 'Dan weet ik het. Word gelukkig. 💔'); modGevoel('partner', 5); mod('moraal', -4); mod('focus', 3);
      return `"Dan weet ik het." ${n} hangt op. Het is voorbij. Thuis zit ${lief} op de bank, niks vermoedend.`; }},
    {l:'Niks zeggen: je kunt niet kiezen', f(){
      if (rnd() < k.lekt + k.jaloers * .5){ zetGeheim(n, 3, true); eindVerhaal(f); stopFlirt(null, n);
        S.volgEv = betraptEvent(r.geheim, `Dan kiest ${n} zelf. ${lief} krijgt een lang bericht van ${n}. Met screenshots`);
        return `Je zegt niks. ${n} ook niet. Een uur later trilt de telefoon van ${lief}.`; }
      stop(f, 'Geen antwoord is ook een antwoord. Dag.'); mod('moraal', -4);
      return `Je zegt niks. ${n} hangt op en blokkeert je. ${pa.Ze} heeft gekozen.`; }}]};
}
// Ze staat bij de training
function trainingEvent(f, r){
  const n = f.naam, k = kar(f), s = S.sp;
  return {soort:'prive', tekst:perRol(`Na de training loop je naar de parkeerplaats. Daar staat ${n}, tegen je auto geleund. Een paar ploeggenoten kijken om. De trainer ook.`, `Na de training loop je naar de parkeerplaats. Daar staat ${n}, tegen je auto geleund. Een paar van je spelers kijken om. Je assistent ook.`, `Na een vergadering loop je naar de parkeerplaats van de club. Daar staat ${n}, tegen je auto geleund. Een paar medewerkers kijken om.`), opts:[
    {l:`${n} wegsturen`, f(){ gv(f, -12); mod('focus', 1);
      if (r && k.jaloers > .5 && rnd() < .6){ f.verhaal = {k:'bericht', stap:0, weken:1, lief:r.naam}; zeg(f, 'Je stuurt me weg alsof ik niks ben. Dat ga je merken.');
        return `"Niet hier!" sis je. ${n} kijkt je aan met tranen in ${pa.zijn} ogen. "Jij gaat hier spijt van krijgen."`; }
      if (f.gevoel < 35){ stop(f, 'Duidelijk. Ik ben weg.'); return `Je stuurt ${n} weg. ${pa.Ze} rijdt weg zonder om te kijken. Dat was het.`; }
      eindVerhaal(f); return `Je stuurt ${n} weg. Een ploeggenoot fluit. "Wie was dat?" Je zegt niks.`; }},
    {l:`${n} meenemen in je auto`, f(){ gv(f, 6); mod('focus', -3); mod('moraal', 2);
      roddel(`Wie is de mysterieuze bezoeker van ${s.naam}?`, `${s.naam} werd na de training opgewacht door ${n}. Samen reden ze weg.`);
      let t = `Je opent het portier. ${n} stapt in. In de kleedkamer wordt er de volgende dag gegniffeld. De trainer zegt niks, maar kijkt wel.`;
      if (r){ zetGeheim(n, 2, f.fase === 'affaire'); r.band = clamp((r.band ?? 50) - 4, 0, 100);
        if (rnd() < .25){ eindVerhaal(f); S.volgEv = betraptEvent(r.geheim, `Een ploeggenoot heeft het aan zijn vriendin verteld, en die kent ${r.naam}`); return t; } }
      if (f.gevoel >= 60){ f.verhaal = {k:'liefde', stap:0, weken:1, lief:r ? r.naam : null}; return t + ` In de auto zegt ${n}: "Ik wil dit niet meer stiekem."`; }
      eindVerhaal(f); return t; }},
    {sim:true, l:'Even praten, daar op de parkeerplaats', f(){ mod('focus', -1);
      if (f.gevoel >= 55 && k.wilSerieus > .45){ f.verhaal = {k:'liefde', stap:0, weken:1, lief:r ? r.naam : null}; return `Jullie praten een half uur. ${n} zegt het gewoon: "Ik ben verliefd op je. Wat doen we hiermee?"`; }
      f.verhaal = {k:'afloop', stap:0, weken:2, lief:r ? r.naam : null}; gv(f, -5);
      return `Jullie praten. Rustig. Ergens voelen jullie allebei dat dit niet eeuwig zo door kan gaan.`; }}]};
}
// Ze stuurt een bericht aan je partner
function verstuur(f, r, inEvent){
  const n = f.naam, lief = r.naam;
  zetGeheim(n, 3, true); eindVerhaal(f); stopFlirt(null, n);
  const ev = betraptEvent(r.geheim, `${lief} krijgt een lang bericht van ${n}. Over jullie. Met foto's`);
  if (inEvent) S.volgEv = ev; else S.wachtEv = ev;
}
function berichtEvent(f, r){
  const n = f.naam, lief = r.naam, k = kar(f);
  return {soort:'prive', beeld:'berichten', tekst:`${n} stuurt een screenshot: een bericht aan ${lief}, klaar om te verzenden. "Zeg me waarom ik niet op verzenden moet drukken."`, opts:[
    {sim:true, l:`Smeken of ${pa.ze} het niet doet`, f(){ if (rnd() < (1 - k.lekt) * .7){ gv(f, -5); eindVerhaal(f); mod('moraal', -3); return `Je smeekt. ${n} zegt lang niks. Dan: "Oké. Voor nu." Het bericht blijft staan. Je slaapt slecht.`; }
      verstuur(f, r, true); return `"Te laat." Je ziet twee blauwe vinkjes verschijnen.`; }},
    {l:`Het ${lief} zelf vertellen, voordat ${n} het doet`, f(){ zetGeheim(n, 3, true); eindVerhaal(f); stopFlirt(null, n);
      S.volgEv = betraptEvent(r.geheim, `Je gaat naast ${lief} zitten. "Ik moet je iets vertellen. Over ${n}"`); return `Je blokkeert ${n} en loopt naar de woonkamer. Je handen trillen.`; }},
    {l:`Het uitmaken met ${n}`, f(){ if (rnd() < k.lekt + .3){ verstuur(f, r, true); return `"Uitmaken? Met mij?" Een minuut later is het bericht verstuurd.`; }
      stop(f, 'Ik ga niks sturen. Je bent het niet eens waard.'); mod('moraal', -3); return `Je maakt het uit. ${n} stuurt het bericht niet. Het voelt als ontsnappen.`; }}]};
}
// Het loopt rustig af
function afloopEvent(f){
  const n = f.naam, k = kar(f);
  return {soort:'prive', beeld:'berichten', tekst:`${n} belt. Geen appje, een echt telefoongesprek. "Ik denk dat we allebei voelen dat het klaar is, toch?" Het is even stil.`, opts:[
    {l:'"Ja. Het was mooi."', f(){ stop(f, 'Dank je. Voor alles. Pas goed op jezelf ❤️'); mod('moraal', 2); mod('focus', 3);
      return `Jullie praten nog een uur. Over de leuke dingen. Dan zeg je gedag. Weemoedig, maar goed.`; }},
    {l:'Nog één keer afspreken, als afscheid', f(){ f.afspraken = (f.afspraken || 0) + 1; f.verhaal = {k:'afloop', stap:1, weken:1, lief:f.verhaal.lief}; mod('moraal', 3); modGevoel('partner', -2);
      return `Nog één keer. Een lange avond, veel gelachen, een beetje gehuild. Jullie weten allebei dat het de laatste is.`; }},
    {sim:true, l:'"Nee. Ik wil niet dat het stopt."', f(){
      if (f.gevoel >= 45 && rnd() < .5 + k.wilSerieus * .3){ gv(f, 10); f.verhaal = {k:'liefde', stap:0, weken:1, lief:S.sp.relatie ? S.sp.relatie.naam : null};
        return `Het blijft stil aan de andere kant. Dan, zacht: "Meen je dat?" Er is ineens weer iets.`; }
      stop(f, 'Het is beter zo. Echt. x'); mod('moraal', -4); return `"Het is beter zo." ${n} hangt op. Je blijft nog lang naar je scherm kijken.`; }}]};
}
// Echte liefde: de lange weg
function liefdeEvent(f, r){
  const n = f.naam;
  if (r && !r.uit){ const lief = r.naam;
    return {soort:'prive', tekst:`${n} pakt je hand. "Ik ben verliefd op je. Niet een beetje. Ik wil met je zijn, echt, in het openbaar. Maar niet zolang ${lief} er is."`, opts:[
      {l:`${lief} verlaten`, f(){ const t = verlaat(`Je vertelt ${lief} de waarheid. Over ${n}. Over alles. ${lief} zegt niks en loopt de kamer uit.`, f);
        startPad(f, true, lief); zeg(f, 'Ik ben trots op je. En bang. Laten we het goed doen ❤️');
        return `${t} ${n} wacht op je. "Nu begint het pas. Stap voor stap."`; }},
      {sim:true, l:'"Nog niet. Geef me tijd."', f(){ if (kar(f).geduld <= 2){ f.verhaal = {k:'ultimatum', stap:0, weken:3, lief}; zeg(f, `Tijd? Oké. Drie weken. Dan ${lief} of ik.`); return `${n} slikt. "Hoeveel tijd?" Je weet het niet. ${pa.Ze} wel.`; }
        eindVerhaal(f); f.vraag = 8; gv(f, -4); return `"Oké. Ik wacht. Maar niet eeuwig." ${n} glimlacht dapper.`; }},
      {l:'"Dit kan niet. We moeten stoppen."', f(){ stop(f, 'Ik wist het eigenlijk wel. 💔'); modGevoel('partner', 4); mod('moraal', -6);
        return `${n} knikt alleen maar. ${pa.Ze} laat je hand los. Het mooiste einde was het niet.`; }}]};
  }
  return {soort:'prive', tekst:`${n} pakt je hand. "Ik ben verliefd op je. Zullen we het gewoon proberen? Echt, met alles erop en eraan?"`, opts:[
    {l:'"Ja. Laten we het proberen."', f(){ startPad(f, false, null); return `${n} lacht en huilt tegelijk. "Maar rustig aan. Ik wil dat het deze keer klopt."`; }},
    {l:'"Laten we het luchtig houden."', f(){ f.verhaal = {k:'afloop', stap:0, weken:2, lief:null}; gv(f, -8); return `"Oké." ${n} laat je hand los. Er verandert iets, je voelt het meteen.`; }}]};
}

/* ---------- elke week: aan het eind van flirtWeek (alleen als !S.wachtEv) ---------- */
export function eindeWeek(l, r){
  const s = S && S.sp; if (!s || !l || !l.length) return;
  if (s.verhaalRust > 0) s.verhaalRust--;
  // lopende paden en verhaallijnen
  for (const f of [...l]){
    if (!actief(f)) continue;
    if (f.pad) padWeek(f, s.relatie); else if (f.verhaal) verhaalWeek(f, s.relatie);
  }
  if (S.wachtEv) return;
  r = s.relatie && !s.relatie.uit ? s.relatie : null;
  const nu = flirts().filter(f => !f.pad && !f.verhaal);
  if (!nu.length) return;
  // een nieuwe verhaallijn (hooguit één tegelijk, één per contact, na een paar weken afspreken/affaire)
  if (!(s.verhaalRust > 0) && !flirts().some(f => f.verhaal)){
    const kand = nu.filter(f => !f.verhaalGehad && f.fase !== 'appen' && f.weken >= 16 && !(f.vraag > 0) && f.stil === 0);
    if (kand.length && rnd() < .02 + kand.length * .01){ // (een affaire kan best een seizoen of langer duren voor het ergens op uitloopt)
      const f = kand.slice().sort((a, b) => b.weken - a.weken)[0];
      startVerhaal(f, r, kiesVerhaal(f, r)); return;
    }
  }
  if (paden().some(x => x.pad.stap === 'opbouw')) return;
  // single: "Wat zijn wij eigenlijk?" (een dubbelleven telt niet meer, en ook iets losses kan soms toch meer worden)
  if (!r){ const g = nu.filter(x => x.fase !== 'appen' && !(x.vraag > 0) && x.gevoel >= 45 && (!x.los || rnd() < .1)).sort((x, y) => y.gevoel - x.gevoel)[0];
    if (g && rnd() < .35 + (g.gevoel - 45) / 100){ g.vraag = 4; g.dubbel = false; S.wachtEv = samenEvent(g); }
    return; }
  // verliefd: het gevoel voor iemand is groter dan voor je partner
  const f = nu.filter(x => !x.los && !x.dubbel).sort((x, y) => y.gevoel - x.gevoel)[0];
  if (!f || f.vraag > 0) return;
  if (f.gevoel >= 40 && f.gevoel > partnerGevoel(r)){ f.vraag = 4; S.wachtEv = verliefdEvent(f); }
}

/* ---------- voor de UI ---------- */
export const paden = () => (S && S.sp ? flirts().filter(f => f.pad) : []);
const VERHAAL_TXT = {training:'Wil je per se zien', afloop:'Het loopt rustig af', liefde:'Wil meer dan stiekem'};
export function verhaalTekst(f){
  if (!f) return '';
  const p = f.pad, v = f.verhaal;
  if (p && p.stap === 'afstand') return p.afstand === 1 ? 'Wil even afstand: nog 1 week' : `Wil even afstand: nog ${p.afstand} weken`;
  if (p) return `Jullie bouwen iets op: week ${Math.min(p.w + 1, p.weken)} van ${p.weken}`;
  if (v && v.k === 'ultimatum') return v.weken > 1 ? `Ultimatum: nog ${v.weken} weken` : v.weken === 1 ? 'Ultimatum: nog 1 week' : 'Ultimatum: je moet kiezen';
  if (v && v.k === 'bericht') return `Dreigt het ${v.lief} te vertellen`;
  if (v) return VERHAAL_TXT[v.k] || '';
  if (f.los) return 'Los: niks serieus';
  return '';
}
