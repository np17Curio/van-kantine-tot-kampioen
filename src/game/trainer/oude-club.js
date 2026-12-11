import { S, seizoenLabel } from '../../core/state.js';
import { clamp, pick, rnd } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { KRANTEN } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { ik } from '../../core/geslacht.js';
import { hofJij } from '../seizoen/halloffame.js';
import { magLeague } from './loopbaan.js';

/* ===================== Trainer: terug naar je oude club ===================== */
// Een club waar je als speler lang speelde (of legende was) belt je soms om trainer te worden.
// S.oudeClub: {aanbod:{id, jaar}|null, hist:{[clubnaam]:{keer, ontslagen, boos}}}
// S.trainer.oudeClub: je huidige periode bij een oude club {id, legende, wed, sz, belofte, reeks, kopJaar, weg, afscheid}
const OC = () => S.oudeClub || (S.oudeClub = {aanbod:null, hist:{}});
const legendeVan = n => ((S.car && S.car.prijzen) || []).includes(`Clublegende van ${n}`);
const naamClub = id => CLUBS[id] ? CLUBS[id].n : 'je oude club';

// Al je oude clubs in het land waar je nu bent: wedstrijden, seizoenen en legendestatus
export function oudeClubs(){
  const C = S.car; if (!C || !C.clubs) return [];
  const land = thuisLand(), uit = [], gezien = new Set();
  for (const x of C.clubs){
    if (!x || x.huur || (x.land || land) !== land || !CLUBS[x.club] || gezien.has(x.club)) continue;
    gezien.add(x.club);
    const c = CLUBS[x.club];
    let wed = 0; try { const h = hofJij(x.club); wed = h ? h.wed || 0 : 0; } catch (e){ wed = 0; }
    const sz = ((C.seizoenen || []).filter(s => s && s.club === c.n)).length;
    if (!wed) wed = ((C.seizoenen || []).filter(s => s && s.club === c.n)).reduce((t, s) => t + (s.wed || 0), 0);
    uit.push({id:x.club, n:c.n, wed, sz, legende:legendeVan(c.n)});
  }
  return uit;
}
// Is dit een van je oude clubs? (null als niet)
export function oudeClubInfo(id){ return typeof id === 'number' ? oudeClubs().find(x => x.id === id) || null : null; }

// De kans dat een oude club belt: vaker als je er legende was of veel speelde; minder na een ontslag of ruzie daar
function kans(o){
  const H = OC().hist[o.n] || {};
  let k = .06 + Math.min(o.wed, 300) / 600 + o.sz * .03 + (o.legende ? .35 : 0);
  if (H.ontslagen) k *= .35; if (H.boos) k *= .3;
  return clamp(k, 0, .75);
}
// Belt er dit keer een oude club? Geeft het club-id of null (en onthoudt het aanbod in S.oudeClub.aanbod)
export function oudeClubAanbod(){
  const T0 = S.trainer, O = OC(), o23 = !!S.trainerAanbodO23;
  O.aanbod = null;
  const kand = oudeClubs().filter(o => (o.legende || o.wed >= 40 || o.sz >= 2) && CLUBS[o.id].t >= 1 && (o23 || magLeague(CLUBS[o.id].t))
    && !(T0 && T0.club === o.id)) // (niet de club waar je nu trainer bent, of die je net ontsloeg of verliet)
    .sort((a, b) => kans(b) - kans(a));
  for (const o of kand){
    if (rnd() < kans(o)){ O.aanbod = {id:o.id, jaar:S.jaar, legende:o.legende}; return o.id; }
  }
  return null;
}
// Voor trainerAanbiedingen(): de oude club (als die belt) vooraan in de lijst. Stond hij er al in (als legende-club), dan wordt hij het speciale aanbod.
export function metOudeClub(lijst){
  try {
    const id = oudeClubAanbod();
    if (id == null){ const al = lijst.find(a => a !== (S.trainer && S.trainer.club) && oudeClubInfo(a) && oudeClubInfo(a).legende); if (al != null) OC().aanbod = {id:al, jaar:S.jaar, legende:true}; return lijst; }
    return [id, ...lijst.filter(a => a !== id)];
  } catch (e){ return lijst; }
}
// Is dit aanbod het speciale aanbod van je oude club?
export function isOudeClubAanbod(a){ const A = S.oudeClub && S.oudeClub.aanbod; return !!A && typeof a === 'number' && A.id === a; }
// De tekst bij het speciale aanbod (voor het aanbodscherm)
export function oudeClubAanbodTekst(a){
  const o = oudeClubInfo(a); if (!o) return '';
  return o.legende ? `Je oude club belt. Hier ben je een legende: de fans willen je terug, nu langs de lijn.` : `Je oude club belt. Je speelde hier ${o.wed} wedstrijden. "Jij kent deze club als geen ander."`;
}

// Na kiesTrainerClub: ben je trainer geworden bij een oude club? Dan een warm welkom (betere start), een krantenartikel en een welkomstevent
export function oudeClubStart(keuze){
  const T0 = S.trainer; if (!T0 || typeof keuze !== 'number') return;
  const o = oudeClubInfo(keuze); if (!o) return;
  const H = OC().hist[o.n] = OC().hist[o.n] || {keer:0, ontslagen:0, boos:false}; H.keer++;
  T0.oudeClub = {id:o.id, legende:o.legende, wed:o.wed, sz:o.sz, belofte:false, reeks:0, winReeks:0, kopJaar:null, weg:null, afscheid:false, terug:H.keer > 1};
  // De fans scanderen je naam: een betere start bij fans en bestuur
  T0.fans = clamp((T0.fans ?? 50) + (o.legende ? 28 : 16), 0, 100);
  T0.bestuur = clamp((T0.bestuur ?? 60) + (o.legende ? 12 : 7), 0, 100);
  T0.moraal = clamp((T0.moraal ?? 60) + 4, 20, 100);
  T0.hist.push(`${seizoenLabel()}: terug bij ${o.n}${o.legende ? ', waar je een legende bent' : ''}`);
  const kop = o.legende ? `De legende keert terug: ${S.sp.naam} trainer van ${o.n}` : `${S.sp.naam} komt thuis bij ${o.n}`;
  const tekst = o.legende ? `Ooit droeg ${ik.hij} hier het shirt in ${o.wed} wedstrijden. Nu staat ${ik.hij} langs de lijn. "Deze club zit in mijn hart. Ik kom niet om te verliezen."` : `De oud-${ik.speler} (${o.wed} wedstrijden voor de club) wordt de nieuwe trainer. Op de tribune hangt al een spandoek: "Welkom thuis!"`;
  krantMelding(kop, tekst, KRANTEN[CLUBS[o.id].t]);
  if (!S.ev){ S.ev = welkomEvent(o); S.priveTerug = S.fase || 'trainer'; S.fase = 'event'; }
}
// Het welkom bij je oude club (S.trainer.oudeClub)
function welkomEvent(o){
  const OCl = () => S.trainer && S.trainer.oudeClub, T = () => S.trainer;
  const tekst = o.legende ? `Je eerste dag als trainer van ${o.n}. Bij de ingang staan honderden fans met sjaals en jouw oude shirt. Ze zingen het lied dat ze vroeger voor jou zongen. De voorzitter geeft je een hand: "Welkom thuis. Iedereen verwacht veel van je." Wat zeg je tegen de fans?`
    : `Je eerste dag als trainer van ${o.n}. Een paar oude bekenden van de club staan je op te wachten bij de kantine. "Je bent weer thuis," zegt de terreinknecht. Hoe begin je?`;
  return {soort:'club', tekst, opts:[
    {l:'Een speech voor de fans: "Samen maken we deze club weer groot."', sim:true, f(){ const t = T(); t.fans = clamp(t.fans + 6, 0, 100); t.bestuur = clamp(t.bestuur + 2, 0, 100); return 'De fans gaan uit hun dak. Iemand heeft je naam al op een nieuw spandoek geschilderd (fans +6, bestuur +2).'; }},
    {l:'"Ik breng de titel terug naar deze club."', f(){ const t = T(); t.fans = clamp(t.fans + 10, 0, 100); if (OCl()) OCl().belofte = true; krantMelding(`${S.sp.naam}: "Ik breng de titel terug"`, `Grote woorden van de nieuwe trainer van ${o.n}. De fans geloven het meteen. Het bestuur iets minder.`); return 'Het stadion ontploft. Maar een belofte is een belofte: slechte resultaten komen nu nog harder aan (fans +10).'; }},
    {l:'Meteen aan het werk: eerst de kleedkamer in', f(){ const t = T(); t.moraal = clamp(t.moraal + 5, 20, 100); t.bestuur = clamp(t.bestuur + 1, 0, 100); return 'Je zwaait kort en loopt naar binnen. De spelers merken meteen dat je hier niet bent voor de foto (moraal +5).'; }}]};
}

// Na elke competitiewedstrijd bij je oude club: winst wordt gevierd, verlies doet extra pijn
export function oudeClubNaWedstrijd(a, b, regels = []){
  const T0 = S.trainer, O = T0 && T0.oudeClub; if (!O || O.weg) return;
  const c = CLUBS[T0.club], won = a > b, verl = a < b, zwaar = (O.legende ? 1.5 : 1) * (O.belofte ? 1.5 : 1);
  if (won){
    O.reeks = 0; O.winReeks = (O.winReeks || 0) + 1;
    T0.fans = clamp(T0.fans + 1, 0, 100);
    if (rnd() < (O.legende ? .35 : .2)) regels.push(pick([`De tribunes scanderen je naam, net als vroeger.`, `Een oud spandoek komt weer tevoorschijn: "${S.sp.naam}, voor altijd één van ons!"`, `Na afloop zingt het hele stadion jouw oude clublied.`]));
    if (O.winReeks === 5 && O.kopJaar !== S.jaar){ O.kopJaar = S.jaar; krantMelding(`${S.sp.naam} laat ${c.n} weer dromen`, `Vijf zeges op rij. "Wat hij als ${ik.speler} deed, doet ${ik.hij} nu als trainer," zegt een supporter.`, KRANTEN[c.t]); }
    return;
  }
  O.winReeks = 0;
  if (!verl) return;
  O.reeks = (O.reeks || 0) + 1;
  // Verlies bij je oude club: het bestuur en de fans zakken sneller
  T0.bestuur = clamp(T0.bestuur - Math.round(2 * zwaar), 0, 100);
  T0.fans = clamp(T0.fans - Math.round(2 * zwaar), 0, 100);
  if (O.reeks === 3 || (O.reeks > 3 && O.reeks % 3 === 0)){
    krantMelding(O.legende ? 'Legende onttroond?' : `Thuiskomst van ${S.sp.naam} loopt uit op een kater`, O.legende ? `${O.reeks} nederlagen op rij voor ${c.n}. De fans die ooit ${ik.zijn} naam zongen, kijken nu zwijgend toe. "Een legende als ${ik.speler} is nog geen legende als trainer."` : `${O.reeks} nederlagen op rij. Bij ${c.n} vraagt men zich af of de terugkeer wel zo'n goed idee was.`, KRANTEN[c.t]);
    regels.push(O.legende ? 'Op de tribune hangt een spandoek: "Een legende verlies je niet... toch?"' : 'Het blijft stil op de tribune. Dit had niemand verwacht van een oud-speler van de club.');
  } else if (rnd() < .3) regels.push(O.legende ? 'Het doet extra pijn: dit is jouw club. De fans kijken je teleurgesteld aan.' : 'Het voelt dubbel: verliezen bij de club waar je zelf speelde.');
}

// Bij een ontslag bij je oude club (uit ontslaan()): extra hard nieuws, en de club onthoudt het
export function oudeClubWeg(soort){
  const T0 = S.trainer, O = T0 && T0.oudeClub; if (!O || O.weg) return;
  O.weg = soort === 'ontslag' ? 'ontslag' : 'vertrek';
  const n = naamClub(O.id), H = OC().hist[n] = OC().hist[n] || {keer:1, ontslagen:0, boos:false};
  if (O.weg === 'ontslag'){
    H.ontslagen++;
    krantMelding(O.legende ? `De legende is onttroond: ${n} ontslaat ${S.sp.naam}` : `Pijnlijk afscheid: ${n} ontslaat oud-speler ${S.sp.naam}`, O.legende ? `Een zwarte dag bij ${n}. De ${ik.speler} die ooit alles gaf voor de club, moet nu als trainer vertrekken. "Dit doet iedereen pijn."` : `De terugkeer van ${S.sp.naam} eindigt in een ontslag. "Soms moet je je oude liefde niet opzoeken."`, KRANTEN[CLUBS[O.id] ? CLUBS[O.id].t : 0]);
  }
}
// Het afscheidsevent bij je oude club: na een ontslag of als je zelf vertrekt. Na de keuze terug naar het huidige scherm.
export function oudeClubAfscheid(soort){
  const T0 = S.trainer, O = T0 && T0.oudeClub; if (!O || O.afscheid) return;
  if (!O.weg) oudeClubWeg(soort || 'vertrek');
  O.afscheid = true;
  if (S.ev) return;
  S.ev = afscheidEvent(O); S.priveTerug = S.fase || 'trainerAanbod'; S.fase = 'event';
}
function afscheidEvent(O){
  const n = naamClub(O.id), H = () => OC().hist[n] = OC().hist[n] || {keer:1, ontslagen:0, boos:false}, rep = d => { const T = S.trainer; if (T) T.rep = clamp((T.rep ?? 30) + d, 0, 100); };
  if (O.weg === 'ontslag') return {soort:'club', tekst:`Het is voorbij bij ${n}. De club waar je ${O.legende ? 'een legende bent' : `${O.wed} wedstrijden speelde`}, zet je als trainer op straat. Bij het hek staat een handvol supporters. Sommigen applaudisseren, anderen kijken weg. Wat doe je?`, opts:[
    {l:'Een waardig afscheid: "Deze club blijft altijd mijn club."', sim:true, f(){ rep(1); H().boos = false; krantMelding(`${S.sp.naam} neemt waardig afscheid van ${n}`, '"Ik ben ontslagen als trainer, niet als supporter. Ik kom hier nog vaak."'); return 'Je woorden worden overal gedeeld. De deur bij de club blijft open.'; }},
    {l:'Haal uit naar het bestuur', f(){ rep(-2); H().boos = true; krantMelding(`${S.sp.naam} woedend op bestuur van ${n}`, '"Ze hebben geen idee wat deze club betekent. Ik wel."'); return 'De fans geven je deels gelijk, maar het bestuur vergeet dit niet. Terugkomen wordt lastig.'; }},
    {l:'Zonder iets te zeggen vertrekken', f(){ return 'Je stapt in de auto en rijdt langs het stadion. Nog één keer kijk je achterom.'; }}]};
  return {soort:'club', tekst:`Je vertrekt bij ${n}. Op je laatste dag lopen spelers, kantinepersoneel en een paar oude ploeggenoten de kantine binnen. Iemand heeft een taart laten maken in de clubkleuren. Hoe neem je afscheid?`, opts:[
    {l:'Een toespraak in de kantine', sim:true, f(){ rep(1); H().boos = false; return 'Je praat over vroeger en over nu. Er wordt gelachen en gehuild. "Je bent hier altijd welkom."'; }},
    {l:'Een rondje over het veld, alleen', f(){ return 'Je loopt nog één keer over het gras waar je als speler en als trainer stond. Het voelt als afscheid van een oude vriend.'; }},
    {l:'Een cadeau voor de jeugdopleiding', f(){ const sp = S.sp, k = Math.min(Math.round((sp.geld || 0) * .01 / 1000) * 1000, 50000); rep(1);
      if (k <= 0) return 'Je geeft de jeugd van de club nog één middag training. De kinderen praten er nog weken over.';
      sp.geld -= k; krantMelding(`${S.sp.naam} laat cadeau achter bij ${n}`, `De vertrekkende trainer schenkt ${Math.round(k / 1000)}k euro aan de jeugdopleiding. "Daar begint alles."`); return `Je schenkt ${Math.round(k / 1000)}k euro aan de jeugd. De club is je dankbaar.`; }}]};
}
