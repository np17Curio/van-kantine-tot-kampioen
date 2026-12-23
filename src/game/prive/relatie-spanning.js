import { S, mod } from '../../core/state.js';
import { clamp, pick, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { roddel } from '../media/roddel.js';
import { isProf } from './sponsors.js';
import { nieuweNaam } from './liefde.js';
import { flirt, flirts, startFlirt } from './flirt.js';
import { zetGeheim } from './vreemdgaan.js';
import { nachtGevolg } from './onenightstand.js';
import { modArgwaan } from './argwaan.js';
import { exGeblokt, exWrok } from './exen.js';
import { afstandWeek } from './afstand.js';
import { isSpeler } from './rol.js';
import { partnerVer, woontSamen } from './partner-huur.js';

/* ===================== Verleiding en spanning in je relatie, gewoon tijdens de week ===================== */
// Vreemdgaan kon eerst alleen als je ging feesten (verleidingen.js), en dan vooral als het thuis slecht ging.
// Nu kan het overal gebeuren: in het hotel na een uitwedstrijd, bij de fysio, via een DM, op een bruiloft, met een ex...
// En je relatie loopt niet vanzelf goed: je bent vaak weg, er is ruzie over geld, schoonfamilie, sleur. Sommige keuzes
// maken het goed, andere maken het erger, en soms is het meteen voorbij.
// Elke week (game/week.js): spanningWeek() kiest hooguit één event (S.wachtEv).

const band = n => { const r = S.sp.relatie; if (r) r.band = clamp((r.band ?? 50) + n, 0, 100); };
const geld = n => { S.sp.geld = Math.max(0, (S.sp.geld || 0) - n); };

/* ---------- verleiding ---------- */
// Waar het gebeurt. tekst(naam, lief) → de situatie. nummer: hoe heet 'nummers uitwisselen' hier. publiek: kan de pers het zien.
const PLEKKEN = [
  {id:'hotel', tekst:(n, l) => `Na de uitwedstrijd zit je nog even in de hotelbar. ${n} zit twee krukken verder en vraagt of je die ${isProf() ? 'voetballer van tv' : 'jongen van het voetbalteam'} bent. Jullie praten tot de bar dichtgaat. ${l} slaapt al lang.`, nummer:'Nummers uitwisselen', publiek:true},
  {id:'fysio', als:() => isSpeler(), tekst:(n) => `${n}, ${pa.ze === 'ze' ? 'de nieuwe fysiotherapeute' : 'de nieuwe fysiotherapeut'} van de club, masseert je kuit wat langer dan nodig. "Je bent zo gespannen. Zullen we na het werk eens wat drinken?"`, nummer:'Ja zeggen op dat drankje'},
  {id:'dm', als:() => isProf(), tekst:(n) => `Je krijgt een DM van ${n}, iemand met honderdduizenden volgers. Een foto, een knipoog en: "Als je ooit zin hebt in gezelschap... 😘"`, nummer:'Terugsturen', geenZoen:true},
  {id:'bruiloft', tekst:(n, l) => `Op de bruiloft van een ploeggenoot zit je naast ${n}. ${l} kon niet mee. Na de wijn wordt het dansen, en het dansen wordt steeds dichterbij.`, nummer:'Nummers uitwisselen', publiek:true},
  {id:'reunie', tekst:(n) => `Op een schoolreünie zie je ${n} terug, je eerste grote liefde. "Ik heb zo vaak aan je gedacht," zegt ${pa.ze}. Het voelt alsof er geen tijd voorbij is gegaan.`, nummer:'Nummers uitwisselen'},
  {id:'buren', tekst:(n, l) => `${l} is een week bij familie. ${n} van verderop komt een pakketje brengen en blijft hangen voor koffie. En nog een koffie. "Ik ben ook vaak alleen," zegt ${pa.ze}.`, nummer:'Zeggen dat ${pa.ze} vaker langs mag komen'},
  {id:'shoot', als:() => isProf(), tekst:(n) => `Bij een fotoshoot voor je sponsor sta je de hele dag samen met model ${n} voor de camera. Aan het eind: "Zin om nog wat te drinken? Alleen wij twee."`, nummer:'Ja zeggen op dat drankje', publiek:true},
  {id:'gym', tekst:(n) => `In de sportschool helpt ${n} je met een oefening. Daarna blijven jullie kletsen bij de bidons. "Hier, mijn nummer. Voor als je een trainingsmaatje zoekt 😉"`, nummer:'Het nummer opslaan'},
];

function verleidingPlekEvent(){
  const sp = S.sp, r = sp.relatie, lief = r.naam, naam = nieuweNaam(), bekend = isProf();
  const p = pick(PLEKKEN.filter(x => !x.als || x.als()));
  const roddelKans = p.publiek && bekend ? .3 : bekend ? .1 : 0;
  const opts = [
    {sim:true, l:`Netjes afhouden: je hebt een ${pa.vriend}`, f(){ band(2); mod('moraal', 1);
      return pick([`"Sorry, ik ben bezet." ${naam} glimlacht en laat het erbij. 's Avonds vertel je ${lief} er lachend over.`, `Je houdt het netjes. Thuis geef je ${lief} een extra lange knuffel.`]); }},
    {l:p.nummer.replace('${pa.ze}', pa.ze), f(){ zetGeheim(naam, 1); mod('moraal', 2); startFlirt(naam, 5);
      return `${naam} lacht. "Ik app je." Je stopt je telefoon snel weer weg. Het is maar een nummer, zeg je tegen jezelf.`; }}];
  if (!p.geenZoen) opts.push({l:`${naam} zoenen`, f(){ zetGeheim(naam, 1); mod('moraal', 3); mod('focus', -3); startFlirt(naam, 10);
    if (rnd() < roddelKans){ roddel(`${sp.naam} betrapt met onbekende`, `Een foto laat ${sp.naam} zien met iemand die duidelijk niet ${lief} is.`); r.geheim.foto = true; }
    return `Het gebeurt gewoon. Een zoen, en dan nog een. Je hart bonkt. Op weg naar huis kijk je steeds naar je telefoon: een appje van ${naam}.`; }});
  opts.push({l:p.id === 'dm' ? 'Afspreken in een hotel' : 'Verder gaan dan zoenen', f(){
    if (rnd() < .3){ mod('moraal', -2); startFlirt(naam, 0); return `${naam} houdt je tegen. "Niet zo snel. Eerst maar eens zien of je het meent." Je blijft achter met een rood hoofd.`; }
    zetGeheim(naam, 2); nachtGevolg(naam); startFlirt(naam, 15);
    if (rnd() < roddelKans){ roddel(`${sp.naam} verlaat hotel met mysterieuze ${pa.vriend}`, 'Fotografen zagen het tweetal om 2 uur \'s nachts samen naar binnen gaan.'); r.geheim.foto = true; }
    return pick([`Jullie belanden samen in bed. Na afloop staar je naar het plafond. ${lief} heeft je twee keer gebeld.`, `Het gebeurt. Een nacht die je niet had moeten hebben, en die je toch steeds weer terugziet in je hoofd.`]); }});
  return {soort:'prive', tekst:p.tekst(naam, lief), opts};
}

// Een ex die ineens appt (niet geblokkeerd, en niet te boos: exen.js)
function exApptEvent(ex){
  const r = S.sp.relatie, lief = r.naam;
  return {soort:'prive', beeld:'berichten', tekst:`Laat op de avond licht je telefoon op. ${ex}, je ex: "Ik moet steeds aan je denken. Mis jij mij ook nooit een beetje?" ${lief} ligt naast je te slapen.`, opts:[
    {sim:true, l:'Niet op reageren en het appje wissen', f(){ band(1); return `Je wist het bericht en legt je telefoon weg. Toch lig je nog een uur wakker.`; }},
    {l:'Terugappen', f(){ zetGeheim(ex, 1); startFlirt(ex, 15); mod('moraal', 2); return `"Soms wel," typ je. Binnen een minuut komt er een hartje terug. Je zet je telefoon op stil.`; }},
    {l:`Afspreken met ${ex}`, f(){ zetGeheim(ex, 1); startFlirt(ex, 25); mod('focus', -2); return `Jullie spreken af voor koffie "om bij te praten". Je weet allebei dat het daar niet om gaat.`; }},
    {l:`Het aan ${lief} vertellen`, f(){ band(rnd() < .6 ? 3 : -3); modArgwaan(rnd() < .5 ? 5 : -3);
      return `Je laat ${lief} het bericht zien. ${pa.Ze} leest het twee keer. "Fijn dat je het zegt. Maar blokkeer ${ex} wel even."`; }}]};
}

/* ---------- spanning in je relatie ---------- */
const SPANNING = [
  // je bent altijd weg
  {id:'weg', gewicht:() => isProf() ? 3 : 2, ev:(r, n) => ({tekst:!woontSamen() ? `${n} belt laat op de avond, na weer een uitwedstrijd. "Ik zie je bijna nooit. Heb jij eigenlijk wel tijd voor mij?"` : `${n} zit op de bank als je om elf uur thuiskomt van weer een uitwedstrijd. "Ik zie je nooit meer. Het voelt alsof ik hier alleen woon."`, opts:[
    {sim:true, l:woontSamen() ? 'Beloven dat je meer thuis zult zijn' : 'Beloven dat je meer tijd maakt', f(){ band(2); mod('focus', -2); return `"Ik ga het beter doen." ${n} knikt, maar ${pa.ze} heeft dat al eerder gehoord.`; }},
    {l:'Een weekend weg samen (€500)', als:() => S.sp.geld >= 500, f(){ geld(500); band(9); mod('fit', -3); mod('moraal', 3); return `Een weekend aan zee, zonder telefoon. ${n} lacht weer. "Dit had ik nodig."`; }},
    {l:'Zeggen dat dit nu eenmaal je werk is', f(){ band(-10); mod('moraal', -2); return `"Dit is mijn werk. Wist je toen je me leerde kennen." ${woontSamen() ? `${n} loopt zonder iets te zeggen naar boven.` : `${n} hangt zonder iets te zeggen op.`}`; }}]})},
  // geld
  {id:'geld', gewicht:() => woontSamen() ? 2 : 0, ev:(r, n) => ({tekst:`${n} heeft je bankafschriften gezien. "Wat is dit allemaal? Waar gaat al dat geld naartoe?"`, opts:[
    {sim:true, l:'Eerlijk uitleggen waar het aan opging', f(){ band(-2); return `Je legt alles uit. ${n} zucht. "Oké. Maar we beslissen dit soort dingen voortaan samen."`; }},
    {l:'Samen een budget maken', f(){ band(3); mod('moraal', -1); return `Jullie gaan met een spreadsheet aan de keukentafel zitten. Niet leuk, maar het voelt als een team.`; }},
    {l:'Zeggen dat het jouw geld is', f(){ band(-12); mod('moraal', -2); return `"Het is mijn geld." De ruzie duurt tot diep in de nacht. ${n} slaapt op de bank.`; }}]})},
  // jaloers op een fan
  {id:'fan', gewicht:() => isProf() ? 2 : 0, ev:(r, n) => ({tekst:`Een fan heeft een foto met jou online gezet, met een arm om je middel. ${n} laat hem zien. "Wie is dat? En waarom sta je zo dicht bij ${pa.hem}?"`, opts:[
    {sim:true, l:'Rustig uitleggen dat het een fan was', f(){ band(-1); modArgwaan(rnd() < .5 ? 3 : 0); return `"Een fan. Ik ken ${pa.hem} niet eens." ${n} gelooft je, denk je.`; }},
    {l:'Erom lachen', f(){ band(-6); modArgwaan(6); return `Je lacht het weg. ${n} lacht niet mee. "Ik vind het niet grappig."`; }},
    {l:'De foto laten verwijderen', f(){ band(2); mod('rep', -1); return `Je vraagt de fan om de foto weg te halen. Online krijg je wat kritiek, maar ${n} is gerustgesteld.`; }}]})},
  // een baan ergens anders
  {id:'baan', gewicht:() => partnerVer() ? 0 : (r => (r.weken || 0) > 20 ? 1 : 0)(S.sp.relatie), ev:(r, n) => ({tekst:`${n} heeft een droombaan aangeboden gekregen, maar in een andere stad. "Als ik het doe, zien we elkaar alleen nog in het weekend."`, opts:[
    {sim:true, l:`${n} steunen: doe het!`, f(){ band(6); mod('moraal', -3); return `"Doe het. Dit is jouw kans." ${n} vliegt je om de nek. Zonder ${pa.hem} is het wel ineens heel stil.`; }},
    {l:`Vragen of ${pa.ze} wil blijven`, f(){ if (rnd() < .5){ band(-6); return `${n} blijft. Maar soms zie je ${pa.hem} naar de vacature op ${pa.zijn} laptop kijken.`; } band(-12); return `"Altijd draait alles om jouw carrière." ${n} neemt de baan toch. Het voelt als een breuk.`; }},
    {l:'"Die baan of ik."', f(){ if (rnd() < .45) return eindRelatie(`"Die baan of ik." ${n} kijkt je lang aan. "Dan kies ik de baan." Een week later is ${pa.ze} verhuisd.`); band(-15); return `${n} kiest voor jou, maar ${pa.ze} vergeeft je dit niet snel.`; }}]})},
  // schoonfamilie
  {id:'schoon', gewicht:() => woontSamen() ? 2 : 0, ev:(r, n) => ({tekst:`De ouders van ${n} komen eten. ${pa.Zijn} moeder heeft weer kritiek: je bent nooit thuis, je denkt alleen aan voetbal en "vroeger had ${n} het veel leuker".`, opts:[
    {sim:true, l:'Glimlachen en het slikken', f(){ band(1); mod('moraal', -3); return `Je glimlacht de hele avond. Als ze weg zijn, ploffen jullie allebei op de bank. "Sorry," zegt ${n}.`; }},
    {l:'Er stevig tegenin gaan', f(){ band(-8); mod('moraal', 2); return `Je zegt waar het op staat. De schoonmoeder vertrekt voor het toetje. ${n} is woedend: "Het is wel mijn moeder!"`; }},
    {l:`Er later rustig met ${n} over praten`, f(){ band(3); mod('focus', -1); return `Jullie praten er 's avonds over. ${n} snapt je beter dan je dacht. "Ik praat wel met mijn moeder."`; }}]})},
  // je bent chagrijnig na een slechte week
  {id:'chagrijn', gewicht:() => S.sp.moraal < 50 ? 3 : 1, ev:(r, n) => ({tekst:`Na weer een slechte week ben je kortaf tegen ${n}. Je snauwt om niks. "Reageer het niet op mij af," zegt ${pa.ze} zacht.`, opts:[
    {sim:true, l:'Sorry zeggen', f(){ band(1); return `"Sorry. Het ligt niet aan jou." ${n} geeft je een knuffel. "Dat weet ik."`; }},
    {l:'Samen een lange wandeling maken', f(){ band(4); mod('focus', 2); mod('moraal', 2); return `Jullie lopen een uur door het park. Je vertelt alles. Het lucht op.`; }},
    {l:'"Laat me gewoon met rust."', f(){ band(-10); return `Je loopt weg en slaat de deur dicht. ${n} zit de hele avond alleen. Het blijft dagen stil.`; }}]})},
  // de sleur
  {id:'sleur', gewicht:() => woontSamen() && (S.sp.relatie.weken || 0) > 52 ? 3 : 0, ev:(r, n) => ({tekst:`Jullie zitten weer zwijgend op de bank, allebei op je telefoon. Dan zegt ${n}: "Wanneer hebben wij eigenlijk voor het laatst samen gelachen?"`, opts:[
    {sim:true, l:'Meteen een date plannen (€150)', f(){ geld(150); band(6); mod('moraal', 2); return `Je reserveert een tafel bij het restaurant van jullie eerste date. ${n} straalt.`; }},
    {l:'Relatietherapie voorstellen (€400)', als:() => S.sp.geld >= 400, f(){ geld(400); band(8); mod('focus', -1); return `De eerste sessie is ongemakkelijk. De tweede gaat beter. Jullie praten weer echt met elkaar.`; }},
    {l:'"Zo gaat dat nu eenmaal na een tijdje."', f(){ band(-9); return `${n} knikt langzaam en zegt verder niks. Dat is misschien nog wel erger.`; }}]})},
  // de crisis: het hangt aan een zijden draadje
  {id:'crisis', gewicht:() => (S.sp.relatie.band ?? 50) < 45 ? 4 : 0, ev:(r, n) => ({tekst:!woontSamen() ? `${n} wil praten. "Ik weet niet meer of ik dit nog wil. Ik heb tijd nodig om na te denken."` : `${n} zit met een tas in de gang. "Ik weet niet meer of ik dit nog wil. Ik ga een paar dagen naar mijn ouders. Om na te denken."`, opts:[
    {sim:true, l:'Vechten voor jullie relatie', f(){ if (rnd() < .3 + (r.band ?? 30) / 100){ band(12); mod('moraal', 2); return `Je praat de hele nacht. Je huilt, ${n} huilt. ${woontSamen() ? `Om vier uur zet ${pa.ze} de tas terug in de kast.` : `Om vier uur zegt ${pa.ze}: "Oké. We proberen het nog een keer."`}`; }
      return eindRelatie(`Je smeekt ${n} om te blijven. Maar ${pa.ze} heeft het besluit al genomen. "Het spijt me." ${woontSamen() ? 'De deur valt dicht.' : 'Dan is het voorbij.'}`); }},
    {l:'Een pauze voorstellen', f(){ band(-6); mod('moraal', -4); mod('focus', -3); return `Jullie nemen een paar weken afstand. Het is stil zonder ${pa.hem}. Je weet niet of ${n} terugkomt.`; }},
    {l:`${n} laten gaan`, f(){ return eindRelatie(`Je houdt ${n} niet tegen. "Misschien is het beter zo." ${woontSamen() ? `${pa.Ze} knikt, pakt de tas en is weg.` : `${pa.Ze} knikt en loopt weg.`}`); }}]})},
];

function spanningEvent(){
  const r = S.sp.relatie, n = r.naam;
  const l = SPANNING.map(s => [s, s.gewicht()]).filter(([, g]) => g > 0), tot = l.reduce((a, [, g]) => a + g, 0);
  let x = rnd() * tot, s = l[0][0];
  for (const [y, g] of l){ x -= g; if (x <= 0){ s = y; break; } }
  const ev = s.ev(r, n);
  return {soort:'prive', tekst:ev.tekst, opts:ev.opts.filter(o => !o.als || o.als()).map(({als, ...o}) => o)};
}

/* ---------- elke week ---------- */
export function spanningWeek(eerste){
  const sp = S.sp, r = sp.relatie;
  if (!eerste) try { afstandWeek(); } catch {}
  if (eerste || !r || r.uit || !r.naam || S.wachtEv || S.ev || (r.weken || 0) < 6) return;
  const b = r.band ?? 50, lang = (r.weken || 0) > 52;
  // de dagelijkse dingen: wie veel weg is of al lang samen is, moet er moeite voor blijven doen
  if (lang && rnd() < .2) band(-1);
  if (isProf() && rnd() < .15) band(-1);
  // een verleiding (ook als het thuis goed gaat, alleen minder vaak)
  if (sp.leeftijd >= 18){
    const k = clamp(.03 + (60 - b) / 2000 + (lang ? .01 : 0) + (isProf() ? .01 : 0) - flirts().length * .01, .015, .08);
    if (rnd() < k){
      const exen = (sp.exen || []).filter(e => e !== r.naam && !flirt(e) && !exGeblokt(e) && exWrok(e) < 40);
      S.wachtEv = exen.length && rnd() < .25 ? exApptEvent(pick(exen)) : verleidingPlekEvent();
      return;
    }
  }
  // spanning thuis
  const k = clamp(.04 + (lang ? .01 : 0) + (isProf() ? .01 : 0) + (b < 45 ? .02 : 0), .03, .09);
  if (rnd() < k) S.wachtEv = spanningEvent();
}
