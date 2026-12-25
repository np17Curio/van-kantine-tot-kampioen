import { matenSeizoen } from './team/maten.js';
import { S, seizoenLabel } from '../core/state.js';
import { legAanvoerdersVast } from './trainer/aanvoerder.js';
import { clamp, pick, randInt, rnd, shuffle } from '../core/utils.js';
import { AANTAL_RONDES, CLUBS, DIVS, LAAGSTE, divClubs, WINTER } from '../data/gegevens.js';
import { fixture, simGoals } from './competitie/competitie.js';
import { speelRonde, stand, willekeurigDoel } from './competitie/spelers.js';
import { vormBonus } from './competitie/vorm.js';
import { KRANTEN, metVoorletter } from './media/nieuws.js';
import { krantMelding } from './media/roddel.js';
import { bepaalPromotie, voerPromotieUit } from './seizoen/kampioen.js';
import { nieuweTabellen } from './speler/status.js';
import { clubTransfers } from './transfers/markt.js';
import { rivaal } from './wedstrijd/fans-pers.js';
import { bijwerkenVertrouwen, krantOordeel, maakEisen, nieuwSeizoenTeller, oordeel } from './trainer/bestuur.js';
import { eff, elfKracht, fit, jeugdSpeler, kan, mijnSel, naWedstrijd, opst, pasToe, refKracht, vulAan } from './trainer/ploeg.js';
import { BEKERS, bekerNu, bekerRondeKlaar, bekerRondeNaam, bekerSchema, nieuweBekers, speelBekerRonde } from './competitie/beker.js';
import { dramaAuto, dramaNaWedstrijd, fans, maakDrama } from './trainer/drama.js';
import { fansNaWedstrijd, fansWeek, maakPersVoor } from './trainer/pers.js';
import { trainerPriveWeek, trainerSalaris } from './trainer/prive.js';
import { verhuurBijVertrek, verhuurSeizoenEinde, verhuurVensterOpen } from './trainer/verhuur.js';
import { BUDGET, deadlineDay, maakMarkt, marktWeek, vensterTot } from './trainer/transfers.js';
import { assistentKost, coach, heeftDiploma, pasAdviesToe, heeftStaf, magLeague, maakO23Sel, nieuweO23Tab, o23Groei, o23NieuwSeizoen, o23Ronde, o23Stand, stafKosten, trainerNiveau } from './trainer/loopbaan.js';
import { gewogen } from './competitie/spelers.js';
import { animPush, reeksStrafschoppen } from '../render/pitch.js';
import { geldF } from '../data/gegevens.js';
import { ik } from '../core/geslacht.js';
import { aanvoerderBonus } from './trainer/aanvoerder.js';
import { ingespeeldBonus, startVoorbereiding } from './trainer/voorbereiding.js';
import { contractenSeizoenEinde } from './trainer/contracten.js';
import { jeugd, jeugdSeizoen, jeugdWeek } from './trainer/jeugd.js';
import { zoonJeugdWeek } from './trainer/zoon-jeugd.js';
import { visieWeek } from './trainer/visie.js';
import { open as openVacature, vacatureWeek, vacatures, vacaturesZomer } from './trainer/vacatures.js';
import { vriendDuelNa, vriendTrainerSeizoen, vriendTrainerWeek } from './trainer/vriend-trainer.js';
import { metOudeClub, oudeClubAfscheid, oudeClubNaWedstrijd, oudeClubStart, oudeClubWeg } from './trainer/oude-club.js';
import { nalaSeizoen, nalaWeek, trainerAfscheid } from './trainer/nalatenschap.js';
import { bondsAanbodCheck } from './trainer/bondscoach.js';
import { groteUitslagKrant } from './media/grote-uitslag.js';
import { SPEEL_LANDEN, thuisLand } from '../data/landen.js';
import { GAST_START, clubsLand } from '../data/gegevens.js';
import { vreemdeClub, wisselLand } from './transfers/buitenland.js';
import { ROEP, inVeld, kiesMoment, maakSchema, nuFit, reactie, sfeer, tik } from './trainer/live.js';
import { bordMod, meldBord, nieuwBord } from './trainer/tactiekbord.js';

/* ===================== Trainer worden ===================== */
export const TACTIEK = {
  aanval:   {n:'Aanvallend',   d:'Meer goals, voor en tegen. Sterk tegen zwakkere ploegen.'},
  balans:   {n:'Balans',       d:'Geen risico, geen verrassingen.'},
  verdedig: {n:'Verdedigend',  d:'Minder goals. Slim tegen sterkere ploegen.'},
  rotatie:  {n:'Rouleren',     d:'Je basisspelers worden minder moe, maar de ploeg is iets zwakker.'}
};
// Wat je deze week op de training doet
export const TRAINING = {
  conditie:{n:'Conditietraining', d:'Iedereen +8 fitheid, maar iets meer kans op een blessure.'},
  tactiek: {n:'Tactiektraining',  d:'De ploeg weet precies wat je wilt: deze wedstrijd +1 teamkracht.'},
  jeugd:   {n:'Jeugd ontwikkelen', d:'Extra aandacht voor de spelers van 21 of jonger: kans dat er een beter wordt.'},
  rust:    {n:'Rust',             d:'Iedereen +12 fitheid, maar de ploeg is iets minder scherp.'},
};
// De teambespreking vlak voor de wedstrijd
export const BESPREKING = {
  motiveren:{n:'Motiveren', d:'Een vurige speech: +1 teamkracht, maar een nederlaag komt harder aan.'},
  rustig:   {n:'Druk eraf', d:'"Speel je eigen spel." Een nederlaag kost minder moraal.'},
};
// Trainersreputatie: begint bij je naam als speler, groeit met titels en promoties, zakt bij ontslag
export function trainerRep(){
  if (S.trainer && S.trainer.rep !== undefined) return S.trainer.rep;
  const C = S.car; return clamp(Math.round(C.maxOvr - 45 + C.prijzen.length * 1.5 + (C.prijzen.some(x => /Gouden Bal/.test(x)) ? 10 : 0)), 5, 75);
}
// Nog nooit hoofdtrainer geweest: eerst een O23. Na een goed O23-seizoen (en met je A-diploma) bellen de eerste elftallen.
// Als hoofdtrainer: alleen clubs in een league waarvoor je diploma geldt (A: de tweede league, Pro: alles)
export function trainerAanbiedingen(){
  const C = S.car, r = trainerRep(), ex = S.trainer && S.trainer.ontslag ? 1 : 0, c0 = coach(), E = S.trainerEind;
  const goedeO23 = E && E.o23 && E.bestuur && E.bestuur.uit === 'tevreden' && !(S.trainer && S.trainer.ontslag);
  S.trainerAanbodO23 = !c0.hoofdSz && !c0.wasHoofd && !(goedeO23 && heeftDiploma('A'));
  const legende = C.prijzen.find(x => /^Clublegende van /.test(x)), lid = legende ? CLUBS.findIndex(c => 'Clublegende van ' + c.n === legende) : -1;
  if (S.trainerAanbodO23){
    const hoog = r >= 55 ? 1 : 2, l = shuffle(divClubs(hoog)).slice(0, 2).concat(shuffle(divClubs(hoog === 1 ? 2 : 1)).slice(0, 1));
    if (lid >= 0 && CLUBS[lid].t >= 1 && !l.includes(lid) && !ex) l.unshift(lid);
    return metOudeClub([...new Set(l)].filter(id => !(S.trainer && S.trainer.o23 && S.trainer.ontslag && id === S.trainer.club)).slice(0, 4));
  }
  const top = clamp((r >= 68 ? 1 : 2) + ex, magLeague(1) ? 1 : 2, LAAGSTE);
  const lijst = shuffle(divClubs(top)).slice(0, 2).concat(shuffle(divClubs(Math.min(top + 1, LAAGSTE))).slice(0, 1));
  if (lid >= 0 && CLUBS[lid].t >= 1 && magLeague(CLUBS[lid].t) && !lijst.includes(lid) && !ex) lijst.unshift(lid);
  return metOudeClub([...new Set(lijst)].filter(id => magLeague(CLUBS[id].t)).slice(0, 4).concat(buitenlandAanbod(r, ex)));
}
// Clubs uit het buitenland die een trainer zoeken: 1 tot 3, als 'Land|id'. Met een grotere naam bellen ook de sterkere clubs.
// Na een ontslag: wat minder (en zwakkere) clubs.
function buitenlandAanbod(r, ex){
  const landen = shuffle(SPEEL_LANDEN.filter(l => l !== thuisLand())), uit = [];
  const aantal = clamp(1 + (r >= 40 ? 1 : 0) + (r >= 60 ? 1 : 0) - ex, 1, 3), maxS = 58 + r * .4 - ex * 4;
  for (const land of landen){
    if (uit.length >= aantal) break;
    const kand = [];
    for (let id = 8; id < clubsLand(land); id++){ const c = vreemdeClub(land, id); if (c.t >= 1 && c.t <= 2 && magLeague(c.t) && c.s <= maxS) kand.push([id, c.s]); }
    if (!kand.length) continue;
    kand.sort((a, b) => b[1] - a[1]); // de sterkste clubs die bij je naam passen
    uit.push(land + '|' + pick(kand.slice(0, 6))[0]);
  }
  return uit;
}
// Een aanbod uit trainerAanbiedingen: een club-id (in je eigen land) of 'Land|id' (buitenland)
export function aanbodInfo(a){
  if (typeof a === 'number') return {id:a, land:null, c:CLUBS[a], div:DIVS[CLUBS[a].t]};
  const [land, n] = a.split('|'), id = +n, c = vreemdeClub(land, id);
  return {id, land, c, div:c.div};
}
// Midden in het seizoen naar een ander land: de rondes tot nu toe worden in één keer gespeeld (met je nieuwe club erbij),
// en de nationale beker van het nieuwe land wordt opnieuw geloot en ingehaald
function inhalenTot(r){
  const sp = S.sp, los = sp.clubloos;
  S.ss.res = {}; S.ss.st = {}; S.ss.uitslagen = []; S.tab = nieuweTabellen();
  sp.clubloos = {tijdelijk:true};
  for (let w = 0; w < r; w++) speelRonde(w, 0, 0, null);
  sp.clubloos = los; S.ronde = r;
  const B = S.ss.bekers || {};
  if (B.nat){ B.nat = nieuweBekers().nat; for (const w of bekerSchema('nat').filter(w => w < r)){ if (B.nat.winnaar !== null || B.nat.levend.length < 2) break; S.ronde = w; speelBekerRonde('nat', false); } S.ronde = r; }
  for (const k of ['cl', 'eur']) if (B[k]) B[k].levend = (B[k].levend || []).filter(id => id < 8 || id >= GAST_START);
}
// Trainer worden: zonder diploma eerst de cursus (UEFA B)
export function startTrainer(){
  if (!heeftDiploma('B')){ S.fase = 'trainerCursus'; S.cursusTerug = 'aanbod'; return; }
  S.fase = 'trainerAanbod'; S.trainerAanbod = trainerAanbiedingen();
}
// Een transfervenster openen: de markt voor jou, en de andere clubs kopen en verkopen ook
function openVenster(soort){
  const T0 = S.trainer; T0.venster = soort; T0.vensterTot = vensterTot(soort, WINTER); T0.marktNieuws = []; T0.marktWeek = `${S.jaar}|${S.ronde}`; T0.bod = null;
  if (soort === 'winter') T0.vensterRonde = `${S.jaar}|winter`; T0.gekochtVenster = 0; T0.versterkingGevraagd = false; T0.vensterBudget = T0.budget;
  clubTransfers(soort, {zonderMijn:true});
  maakMarkt();
  verhuurVensterOpen(); // (verhuur.js: huurlingen tot de winterstop komen terug, clubs bieden op je leenlijst)
}
// Elke week: is het venster voorbij, dan gaat het dicht (met een bericht); anders komen er spelers bij of gaan er weg
function vensterWeek(){
  const T0 = S.trainer; if (!T0.venster) return;
  if (T0.vensterTot == null || S.ronde >= T0.vensterTot){
    const n = T0.gekochtVenster || 0;
    T0.venster = null; T0.markt = null; T0.bod = null; T0.bodQ = []; T0.marktNieuws = null;
    krantMelding('Het transfervenster is dicht', n ? `${CLUBS[T0.club].n} haalde deze transferperiode ${n === 1 ? 'één nieuwe speler' : `${n} nieuwe spelers`}. Met deze selectie moet het nu gebeuren.` : `${CLUBS[T0.club].n} deed deze transferperiode geen aankopen. Met deze selectie moet het nu gebeuren.`, KRANTEN[CLUBS[T0.club].t]);
    return;
  }
  const nieuws = marktWeek(); T0.marktNieuws = nieuws;
  if (deadlineDay()) krantMelding('Deadline day!', `De laatste week van de transferperiode. Clubs zoeken nog snel versterking en bieden spelers met korting aan. Slaat ${CLUBS[T0.club].n} nog toe?`, KRANTEN[CLUBS[T0.club].t]);
}
// Begin van een seizoen bij een club (of halverwege, na een ontslag elders): budget, eisen, opstelling en transfervenster
export function seizoenStart(){
  const T0 = S.trainer, c = CLUBS[T0.club], halverwege = S.ronde > 0;
  T0.sz = nieuwSeizoenTeller();
  T0.salaris = trainerSalaris(); T0.fans = T0.fans ?? 50; T0.bekerQ = T0.bekerQ || [];
  if (!halverwege){ T0.bekerWinst = 0; T0.bekerQ = []; if (!(S.ss && S.ss.bekers)) S.ss.bekers = nieuweBekers(); } // de bekers van dit seizoen (ook Europa, als je club zich plaatste)
  if (T0.o23){ // de O23: geen transferbudget, wel talenten die naar het eerste kunnen
    T0.budget = 0; if (!T0.o23Tab) nieuweO23Tab();
    for (const x of mijnSel()){ x.bT = 0; if (x.fit === undefined) x.fit = 100; x.kStart = x.k; }
    T0.opstelling = null; opst(); vulAan(); maakEisen(halverwege); T0.venster = null; maakPersVoor(volgendeWedstrijd()); return;
  }
  const N = trainerNiveau(), basis = BUDGET[c.t] * geldF() * (T0.bonus ? 1.25 : 1) * (halverwege ? .5 : 1) * N.budget;
  T0.budget = Math.round(Math.max(0, basis + Math.max(0, T0.budget || 0) * .5 - stafKosten() * (T0.staf || []).length - (T0.assistent ? assistentKost(T0.assistent.q) : 0)) / 1000) * 1000; T0.bonus = false;
  for (const x of mijnSel()){ x.bT = 0; if (x.fit === undefined) x.fit = 100; }
  T0.opstelling = null; opst(); vulAan();
  maakEisen(halverwege);
  // (ook wie halverwege begint, kan nog kopen als het venster nog open is)
  if (S.ronde < vensterTot('zomer')) openVenster('zomer'); else if (S.ronde >= WINTER && S.ronde < vensterTot('winter', WINTER)) openVenster('winter'); else T0.venster = null;
  maakPersVoor(volgendeWedstrijd());
}
// Oude opslag: wat er nog niet is, aanvullen
export function zorgVoorTrainer(){
  const T0 = S.trainer; if (!T0) return;
  if (!S.coach) S.coach = {diplomas:['B', 'A', 'Pro'], cursus:null, gezakt:{}, o23Sz:0, hoofdSz:Math.max(1, T0.seizoenen || 0)}; // oude opslag: al trainer, dus al gediplomeerd
  if (!T0.staf) T0.staf = [];
  if (!T0.sz) T0.sz = nieuwSeizoenTeller();
  if (T0.budget === undefined) T0.budget = Math.round(BUDGET[CLUBS[T0.club].t] * geldF() * .5 / 1000) * 1000;
  opst();
  if (!T0.eisen || T0.eisen.jaar !== S.jaar) maakEisen(S.ronde > 0);
  if (T0.hier === undefined) T0.hier = 1; // oude opslag: niet meer je eerste wedstrijd bij deze club
}
export function kiesTrainerClub(keuze){
  const {id, land} = aanbodInfo(keuze), halverwege = S.ronde > 0 && S.ronde < AANTAL_RONDES;
  if (land && land !== thuisLand()){ wisselLand(land); if (halverwege) inhalenTot(S.ronde); }
  const vorig = S.trainer, o23 = !!S.trainerAanbodO23;
  verhuurBijVertrek(vorig); // (verhuur.js: je verhuurde spelers gaan terug naar je oude club) // (je assistent gaat met je mee naar je nieuwe club)
  S.trainer = {club:id, o23, staf:[], fans:50, hier:0, duels:vorig ? vorig.duels || {} : {}, assistent:vorig ? vorig.assistent || null : null, rep:trainerRep(), wed:0, w:0, g:0, v:0, prijzen:vorig ? vorig.prijzen : [], hist:vorig ? vorig.hist : [], ontslagen:vorig ? vorig.ontslagen || 0 : 0, bestuur:60, moraal:60, tactiek:'balans', training:'tactiek', bespreking:null, seizoenen:vorig ? vorig.seizoenen : 0, laatste:null, totW:vorig ? vorig.totW : 0, totWed:vorig ? vorig.totWed : 0};
  S.sp.club = id; S.krantWacht = []; // oud nieuws uit je vorige baan hoort hier niet meer
  // Begin van een nieuw seizoen (na je spelerscarrière of na de zomer); na een ontslag midden in het seizoen ga je gewoon verder
  if (S.ronde >= AANTAL_RONDES || !vorig){ S.jaar++; S.ronde = 0; S.tab = nieuweTabellen(); S.ss = {wed:0, g:0, a:0, c:[], bods:0}; }
  if (o23){ S.trainer.o23Sel = maakO23Sel(id); nieuweO23Tab(); } else coach().wasHoofd = true;
  S.trainer.hist.push(land ? `${seizoenLabel()}: trainer van ${CLUBS[id].n} (${DIVS[CLUBS[id].t]}, ${land})` : `${seizoenLabel()}: ${o23 ? 'trainer van de O23 van' : 'trainer van'} ${CLUBS[id].n} (${DIVS[CLUBS[id].t]})`);
  if (o23) krantMelding(`${S.sp.naam} gaat de O23 van ${CLUBS[id].n} trainen`, 'De oud-' + ik.speler + ' begint ' + ik.zijn + ' trainersloopbaan bij de jeugd. "Hier leer ik het vak."', KRANTEN[CLUBS[id].t]);
  else if (land) krantMelding(`${S.sp.naam} nieuwe trainer van ${CLUBS[id].n}`, `De trainer waagt de stap naar ${land}. "Een nieuw land, een nieuwe competitie. Daar heb ik zin in."`, KRANTEN[CLUBS[id].t]);
  else krantMelding(`${S.sp.naam} nieuwe trainer van ${CLUBS[id].n}`, coach().hoofdSz ? 'Een nieuwe uitdaging voor de trainer.' : 'De oud-speler staat voor het eerst langs de lijn als hoofdtrainer.', KRANTEN[CLUBS[id].t]);
  seizoenStart();
  S.fase = 'trainer';
  oudeClubStart(keuze); // (oude-club.js: terug bij je oude club? Een welkom; daarna de voorbereiding)
  startVoorbereiding(); // (voorbereiding.js: trainingskamp en oefenwedstrijden; niet halverwege een seizoen)
}
// De training van deze week (vlak voor de wedstrijd)
function doeTraining(T0){
  const sel = mijnSel(), tr = T0.training;
  if (tr === 'conditie') sel.forEach(x => { if (!(x.bles > 0)) x.fit = clamp((x.fit ?? 100) + 8, 0, 100); });
  if (tr === 'rust') sel.forEach(x => { x.fit = clamp((x.fit ?? 100) + 12, 0, 100); });
  if (tr === 'jeugd' && !T0.o23 && rnd() < (heeftStaf('jeugd') ? .5 : .3)){ const l = sel.filter(jeugdSpeler); if (l.length){ const x = pick(l); x.k = clamp(x.k + 1, 25, 95); return `Op de training groeit ${metVoorletter(x)} (${x.lft}): klasse ${x.k - 1} → ${x.k}.`; } }
  return null;
}
// De hoogtepunten voor het veld: de goals van dit stuk van de wedstrijd en een paar grote kansen, op volgorde van de minuut.
// Jij staat als trainer bij de dug-out (bank) en juicht daar mee.
function trainerHoogtepunten(M, a, b, wijNamen, zijNamen, T, O, van = 1, tot = 90, maxKans = 3){
  const mom = [];
  for (let i = 0; i < a; i++) mom.push({wij:true, goal:true, naam:wijNamen[i]});
  for (let i = 0; i < b; i++) mom.push({wij:false, goal:true, naam:zijNamen[i]});
  const kansen = Math.max(0, Math.min(10 - mom.length, randInt(maxKans > 1 ? 1 : 0, maxKans))), pWij = clamp(.5 + (T - O) / 20, .25, .75);
  for (let i = 0; i < kansen; i++) mom.push({wij:rnd() < pWij, goal:false});
  const minuten = mom.map(() => randInt(van + 1, tot)).sort((x, y) => x - y);
  shuffle(mom).forEach((x, i) => { x.min = minuten[i]; });
  mom.sort((x, y) => x.min - y.min);
  for (const x of mom){
    M.min = x.min;
    const variant = x.goal && x.wij && rnd() < .08 ? 'pen' : pick(['combi', 'combi', 'kop', 'afstand']), wie = x.naam || (x.wij ? 'een speler van jou' : 'de tegenstander');
    let soort, einde = null, t;
    if (x.goal){ if (x.wij) M.us++; else M.them++; soort = x.wij ? 'teamGoal' : 'tegenGoal';
      t = `${x.wij ? 'GOAL!' : 'Tegengoal.'} ${wie} ${variant === 'kop' ? 'kopt raak' : variant === 'afstand' ? 'schiet raak van afstand' : variant === 'pen' ? 'benut de strafschop' : 'rondt af'}. ${M.thuis ? `${M.us}-${M.them}` : `${M.them}-${M.us}`}`; }
    else { soort = x.wij ? 'teamKans' : 'tegenKans'; einde = pick(x.wij ? ['paal', 'redding', 'lijn', 'over'] : ['paal', 'redding', 'lijn']);
      t = `${x.wij ? 'Grote kans' : 'Gevaar'}: ${einde === 'paal' ? 'op de paal' : einde === 'lijn' ? 'van de lijn gehaald' : einde === 'over' ? 'net over' : 'de keeper redt'}!`; }
    x.t = t; // (voor de ticker langs de lijn bij live coachen)
    // coach: jij staat in pak in je vak langs de lijn; na de actie zoomt het beeld op jou en hoe je reageert (pitch.js)
    animPush(M, {soort, type:soort, variant:variant === 'pen' && !x.wij ? 'combi' : variant, einde, onder:`${x.min}' · ${t}`, anderen:true, bank:true, coach:true, lijn:reactie(soort)});
  }
  M.min = tot;
  return mom;
}
// De volgende wedstrijd: een bekerwedstrijd die klaarstaat, of de competitie
export function volgendeWedstrijd(){
  const T0 = S.trainer; if (!T0) return null;
  const q = (T0.bekerQ || [])[0];
  if (q){ const B = S.ss.bekers[q.k]; return {opp:q.h === T0.club ? q.u : q.h, thuis:q.h === T0.club, beker:{k:q.k, naam:BEKERS[q.k].naam, ronde:bekerRondeNaam(q.k, B.rondes.length - 1)}}; }
  const fx = fixture(S.ronde); return fx ? {opp:fx.opp, thuis:fx.thuis, beker:null} : null;
}
// Voor de aftrap: drama en pers afgehandeld, training, opstelling (of de assistent), en de krachtverhouding
function bereid(){
  S.krantWacht = []; S.M = null;
  zorgVoorTrainer(); dramaAuto();
  const T0 = S.trainer, c = CLUBS[T0.club], W = volgendeWedstrijd(), opp = CLUBS[W.opp], tk = T0.tactiek, tr = T0.training, bs = T0.bespreking, E = T0.persEffect;
  T0.bod = null; // (een bod waar je niet op reageerde, vervalt; het transfervenster blijft een paar weken open)
  const advies = T0.assistent && T0.assistent.auto ? pasAdviesToe() : null; // de assistent zet de opstelling klaar
  legAanvoerdersVast(); // (de aanvoerders van dit seizoen liggen vanaf nu vast)
  const trainingTekst = doeTraining(T0), vervangen = vulAan(), finale = W.beker && W.beker.ronde === 'Finale';
  // de O23: de beste fitte elf (met groei en doorstromers) als basis, net als bij het eerste elftal telt vermoeidheid als verschil
  const basisT = T0.o23 ? refKracht() + 1.5 + (elfKracht() - refKracht()) * .9 : c.s + (elfKracht() - refKracht()) * .9 + vormBonus(T0.club);
  let T = basisT + (T0.moraal - 60) / (T0.o23 ? 12 : 8) + // (jonge spelers: het moraal telt iets minder zwaar)
    Math.min(4, T0.totWed / 60) + (W.thuis && !finale ? 2 : 0)
    + (tr === 'tactiek' ? 1 : 0) + (tr === 'rust' ? -.5 : 0) + (bs === 'motiveren' ? 1 : 0) + (heeftStaf('aanval') ? .7 : 0) + (E ? E.dT : 0) + aanvoerderBonus() + ingespeeldBonus();
  let O = (T0.o23 ? opp.s - 9 + randInt(-2, 2) : opp.s + vormBonus(W.opp)) + (W.thuis || finale ? 0 : 2) - (heeftStaf('keeper') ? .7 : 0) + (E ? E.dO : 0);
  if (heeftStaf('video') && O > T) T += 1;
  let fact = 1;
  if (tk === 'aanval'){ fact = 1.3; if (T > O) T += 1.5; }
  if (tk === 'verdedig'){ fact = .7; if (O > T) T += 1.5; }
  if (tk === 'rotatie'){ T -= 1.5; }
  const L = {opp:W.opp, thuis:W.thuis, beker:W.beker, T, O, fact, a:0, b:0, doelen:[], scorers:[], zijNamen:[], keuzes:[], wissels:[], fase:null, tk, tr, bs,
    regelsVoor:[vervangen.length ? `Niet beschikbaar: ${vervangen.join(', ')}. Hun vervangers stonden in de basis.` : null, advies ? `Je assistent ${T0.assistent.naam} zette de opstelling klaar (${advies.f}${advies.tactiek ? `, ${TACTIEK[advies.tactiek].n.toLowerCase()}` : ''}).` : null, trainingTekst].filter(Boolean)};
  // het veld: de wedstrijd als animatie (zoals bij je eigen wedstrijden als speler)
  S.M = {trainer:true, o23:!!T0.o23, opp:W.opp, thuis:W.thuis, bekerduel:!!W.beker, wij:T0.o23 ? `${c.n} O23` : c.n, zij:T0.o23 ? `${opp.n} O23` : opp.n, us:0, them:0, min:0, animQ:[]};
  return L;
}
// Een stuk van de wedstrijd (van-tot in minuten): goals naar de krachtverhouding, met de namen van wie er nu staat
function speelStuk(L, van, tot){
  if (tot < van) return;
  const T0 = S.trainer, live = !!L.tik;
  if (live) liveVoor(L, van, tot);
  const md = bordMod(L), nuT = L.T + md.dT, nuO = L.O + md.dO; // (live: het tactiekbord telt mee)
  const p = Math.min(1, (tot - van + 1) / 90 * L.fact * md.f);
  const [ga, gb] = simGoals(nuT, nuO, false); let a = 0, b = 0;
  for (let i = 0; i < ga; i++) if (rnd() < p) a++;
  for (let i = 0; i < gb; i++) if (rnd() < p) b++;
  const wij = [], zij = [];
  for (let i = 0; i < a; i++){
    if (T0.o23){ const s = gewogen(T0.o23Sel.filter(x => x.basis), 'g'); wij.push(s ? metVoorletter(s) : null); }
    else { const d = willekeurigDoel(T0.club); L.doelen.push({club:T0.club, s:d.s, a:d.a}); wij.push(d.s ? metVoorletter(d.s) : null); } }
  for (let i = 0; i < b; i++){ if (T0.o23){ zij.push(null); continue; } const d = willekeurigDoel(L.opp); L.doelen.push({club:L.opp, s:d.s, a:d.a}); zij.push(d.s ? metVoorletter(d.s) : null); }
  L.scorers.push(...wij.filter(Boolean)); L.a += a; L.b += b;
  const mom = trainerHoogtepunten(S.M, a, b, wij, zij, nuT, nuO, van, tot, tot - van > 40 ? 2 : 1);
  if (live) liveNa(L, van, tot, mom);
}
// Snel spelen: de hele wedstrijd in één keer (de assistent of jouw keuzes van voor de wedstrijd)
export function trainerWedstrijd(){ const L = bereid(); speelStuk(L, 1, 90); rondAf(L); }
// Live coachen: jij staat langs de lijn. De wedstrijd ligt een paar keer even stil (live.js: een kaart, een blessure, de
// tegenstander verandert iets, of je roept iets naar het veld), dan de rust (peptalk, wissels, tactiek) en rond de 70e het slot
export function startLive(){
  const L = bereid(); S.trainer.live = L; S.fase = 'trainerLive';
  L.startIds = opst().ids.slice(); L.eruit = []; L.erin = []; L.kies = null; // (wie eruit ging, mag niet meer terug)
  L.weg = []; L.tik = []; L.schot = [0, 0]; L.bal = 50; L.min = 0; L.schema = maakSchema(); L.geroepen = {};
  L.bord = nieuwBord(L.tk); L.bordWas = {...L.bord, instr:{}}; // (het tactiekbord: bij elke stilstand aan te passen)
  // de fitheid van wie in het veld staat zakt per minuut (wie al moe begon het hardst). Dat zit al in de krachtverhouding;
  // een frisse invaller voor een moe geworden speler levert wel iets extra op
  const sel = mijnSel(); L.moe = {}; L.moeT = {};
  for (const n of opst().ids){ const x = sel.find(y => y.n === n); if (x){ L.moe[n] = fit(x); L.moeT[n] = randInt(12, 20) + (fit(x) < 70 ? 6 : 0); } }
  tik(L, 1, 'Aftrap. Je staat in je vak langs de lijn, je assistent naast je.');
  verder(L);
}
// Verder spelen tot het volgende moment (of tot het eind)
function verder(L){
  meldWissels(L); meldBord(L); L.moment = null; L.kies = null;
  while (L.schema.length){
    const s = L.schema.shift();
    speelStuk(L, L.min + 1, s.min); L.min = s.min;
    if (s.soort === 'rust'){ L.fase = 'rust'; S.M.lijn = null; tik(L, 45, `De vierde official steekt het bord omhoog: ${randInt(1, 3)} minuten extra. Dan is het rust: ${L.a}-${L.b}.`, 'bord'); return; }
    if (s.soort === 'slot'){ L.fase = 'slot'; S.M.lijn = 'wijs'; return; } // (de 70e minuut: altijd even stil, voor het slot en het tactiekbord)
    const m = kiesMoment(L, s.alleenEvent, {over:MAX_WISSELS - L.wissels.length, bank:x => besteBank(x, L)});
    if (m){ L.moment = m; L.fase = 'moment'; S.M.lijn = m.soort === 'blessure' ? 'sorry' : m.soort === 'geel' ? 'protest' : m.soort === 'moe' ? 'praat' : 'roep'; return; }
  }
  speelStuk(L, L.min + 1, 90); L.min = 90; eindeLive(L);
}
// Vóór een stuk: liet je een speler met geel staan, dan kan hij nu alsnog rood krijgen
function liveVoor(L, van, tot){
  const r = L.risico; if (!r) return; L.risico = null;
  const x = mijnSel().find(y => y.n === r.n); if (!x || rnd() >= r.kans || !opst().ids.includes(x.n) || L.weg.includes(x.n)) return;
  const m = randInt(van, tot); L.T -= 2.5; L.weg.push(x.n); x.schors = Math.max(x.schors || 0, 2); // (hij mist de volgende wedstrijd)
  tik(L, m, `Tweede geel, rood voor ${metVoorletter(x)}! Je ploeg staat met tien.`, 'kaart');
  L.keuzes.push(`${m}e minuut: ${metVoorletter(x)} krijgt alsnog rood. Je had hem eruit kunnen halen.`);
}
// Na een stuk: de ticker, de schoten en het balbezit, en wie er moe wordt
function liveNa(L, van, tot, mom){
  for (const x of mom) tik(L, x.min, x.t, x.goal ? (x.wij ? 'goal' : 'tegen') : 'kans');
  const md = bordMod(L), nuT = L.T + md.dT, nuO = L.O + md.dO;
  const duur = (tot - van + 1) / 90, aandeel = clamp(.5 + (nuT - nuO) / 20, .25, .75);
  L.schot[0] += mom.filter(x => x.wij).length + Math.round(rnd() * 12 * duur * aandeel * L.fact * md.f);
  L.schot[1] += mom.filter(x => !x.wij).length + Math.round(rnd() * 12 * duur * (1 - aandeel) * L.fact * md.f);
  L.bal = Math.round(clamp(50 + (nuT - nuO) * .9 + md.bal + (L.geroepen.opbouw ? 5 : 0) + (L.geroepen.druk ? 2 : 0) + (L.tk === 'verdedig' ? -4 : 0) + randInt(-2, 2), 25, 75));
  for (const x of inVeld(L)){
    const voor = nuFit(L, x), t = L.moeT[x.n] ?? (L.moeT[x.n] = randInt(12, 20));
    L.moe[x.n] = Math.max(15, voor - t * (tot - van + 1) / 45 * (x.pos === 'K' ? .4 : (L.druk ? 1.3 : 1) * md.moe));
    if (x.pos !== 'K' && voor >= 55 && L.moe[x.n] < 55) tik(L, tot, `Je assistent: "${metVoorletter(x)} wordt moe. Hij komt niet meer op tijd terug."`);
  }
  sfeer(L, tot, L.thuis);
}
// De wissels die nog niet in het verslag staan
function meldWissels(L){ for (const w of L.wissels) if (!w.gemeld){ w.gemeld = true; L.keuzes.push(`Wissel (${w.min}'): ${w.in} voor ${w.uit}.`); } }
const moeStraf = lf => Math.max(0, (70 - lf) / 3);
// Hoe goed speelt hij nu? Klasse min de vermoeidheid van de minuten die hij al speelde
export const liveEff = (x, L) => eff(x) + (fit(x) < 60 ? (60 - fit(x)) / 4 : 0) - moeStraf(L.moe && L.moe[x.n] != null ? L.moe[x.n] : fit(x));
export const PEPTALK = {
  rustig:{n:'Rustig blijven', d:'"Blijf bij het plan." Bij een voorsprong het beste.'},
  motiveer:{n:'Motiveren', d:'"Jullie kunnen dit!" Altijd een beetje beter.'},
  fel:{n:'Op tafel slaan', d:'Bij een achterstand een flinke boost, bij een voorsprong averechts.'},
};
// Wissels: vijf per wedstrijd (zoals in het echte voetbal). Wie eruit gaat, mag niet meer terug het veld in
export const MAX_WISSELS = 5;
// Stap 1 van een wissel: wie gaat eruit? (nog eens klikken = annuleren)
export function liveKies(n){ const L = S.trainer.live; if (!L || (L.weg || []).includes(n)) return; L.kies = L.kies === n ? null : n; }
// De bank: wie mag er nu in voor deze speler (dezelfde linie, fit, niet geschorst of geblesseerd en nog niet gewisseld)
export function liveBank(x, L = S.trainer.live){
  const o = opst(); return mijnSel().filter(z => z.pos === x.pos && kan(z) && !o.ids.includes(z.n) && !(L.eruit || []).includes(z.n));
}
const besteBank = (x, L) => liveBank(x, L).sort((a, b) => liveEff(b, {moe:{}}) - liveEff(a, {moe:{}}));
// Stap 2: een wissel (op elk moment dat de wedstrijd stilligt): de opstelling verandert, de kracht ook
export function liveWissel(uit, erin){
  const T0 = S.trainer, L = T0.live, o = opst(), sel = mijnSel(); if (!L || L.wissels.length >= MAX_WISSELS) return null;
  L.eruit = L.eruit || []; L.erin = L.erin || [];
  const x = sel.find(y => y.n === uit), y = sel.find(z => z.n === erin); if (!x || !y || !o.ids.includes(uit) || o.ids.includes(erin) || !kan(y) || L.eruit.includes(erin) || (L.weg || []).includes(uit)) return null;
  L.eruit.push(uit); L.erin.push(erin); L.kies = null;
  o.ids = o.ids.map(n => n === uit ? erin : n); pasToe();
  // de invaller is fris; de speler die eruit gaat was moe
  const winst = (liveEff(y, {moe:{}}) - liveEff(x, L)) / 11 * .9; L.T += winst; L.moe[erin] = fit(y); if (L.moeT) L.moeT[erin] = randInt(12, 20);
  const w = {uit:metVoorletter(x), in:metVoorletter(y), winst, pos:x.pos, min:L.min ?? 45}; L.wissels.push(w);
  if (L.tik) tik(L, w.min, `De vierde official steekt het bord omhoog: ▲ ${w.in} ▼ ${w.uit}.`, 'bord');
  return w;
}
export function liveTactiek(k){ const L = S.trainer.live; if (!L) return; const oud = L.tk; if (oud === k) return; S.trainer.tactiek = k;
  if (oud === 'aanval') L.fact /= 1.3; if (oud === 'verdedig') L.fact /= .7; if (k === 'aanval') L.fact *= 1.3; if (k === 'verdedig') L.fact *= .7; L.tk = k; L.keuzes.push(`Na rust ${TACTIEK[k].n.toLowerCase()}.`); }
export function tweedeHelft(peptalk){
  const T0 = S.trainer, L = T0.live; if (!L || L.fase !== 'rust') return;
  const d = L.a - L.b; let dT = 0;
  if (peptalk === 'rustig') dT = d > 0 ? 1 : 0;
  else if (peptalk === 'motiveer') dT = .8;
  else if (peptalk === 'fel') dT = d < 0 ? 2 : d > 0 ? -1 : .5;
  L.T += dT; L.keuzes.push(`Rust (${L.a}-${L.b}): ${PEPTALK[peptalk].n.toLowerCase()}${dT > .5 ? ', en het werkt' : dT < 0 ? ', maar dat pakt verkeerd uit' : ''}.`);
  tik(L, 46, 'De tweede helft begint. Je loopt terug naar je vak.');
  verder(L);
}
export const SLOT = {
  aanval:{n:'Alles naar voren', d:'Meer goals, voor én tegen. Je ploeg drukt door.'},
  bus:{n:'De bus parkeren', d:'Minder goals. De tegenstander komt er moeilijk door.'},
  niets:{n:'Niets veranderen', d:'Zo doorgaan.'},
};
export function slotKeuze(k){
  const L = S.trainer.live; if (!L || L.fase !== 'slot') return;
  if (k === 'aanval'){ L.bord.ment = 'alles'; L.bord.tempo = 'hoog'; L.bordWas = {...L.bord, instr:{...L.bord.instr}}; }
  else if (k === 'bus'){ L.bord.ment = 'zeerVerd'; L.bord.druk = 'laag'; L.bord.instr.tijd = L.a > L.b || undefined; L.bordWas = {...L.bord, instr:{...L.bord.instr}}; }
  L.keuzes.push(`70e minuut (${L.a}-${L.b}): ${SLOT[k].n.toLowerCase()}.`);
  if (k !== 'niets') tik(L, 70, k === 'aanval' ? 'Je zwaait je armen naar voren: alles naar voren!' : 'Je gebaart naar achteren: iedereen achter de bal.', 'jij');
  verder(L);
}
// Een moment langs de lijn (live.js): jouw keuze, het effect op de krachtverhouding en een regel in het verslag
export function liveMoment(k){
  const L = S.trainer.live; if (!L || L.fase !== 'moment' || !L.moment) return;
  const m = L.moment, min = m.min, x = m.wie ? mijnSel().find(y => y.n === m.wie) : null, naam = x ? metVoorletter(x) : '';
  const [soort, arg] = String(k).split(':'), opt = m.opts.find(o => o.k === k);
  const wissel = n => { const w = liveWissel(x.n, n); if (w) w.gemeld = true; return w; };
  let regel = null;
  if (m.soort === 'roep'){
    const R = ROEP[k]; if (!R) return;
    if (k !== 'niets'){ tik(L, min, R.t, 'jij'); regel = R.r(min);
      if (!L.geroepen[k]){ L.geroepen[k] = true; // (twee keer hetzelfde roepen helpt niet nog eens)
        if (k === 'druk'){ L.T += .7; L.fact *= 1.12; L.druk = true; }
        else if (k === 'opbouw'){ L.fact *= .88; L.T += L.T >= L.O ? .5 : .1; }
        else if (k === 'compact'){ L.O -= .7; L.fact *= .92; } } }
  } else if (m.soort === 'geel'){
    tik(L, min, `Geel voor ${naam}.`, 'kaart');
    if (soort === 'wissel'){ const w = wissel(arg); regel = w ? `${min}e minuut: geel voor ${naam}. Je haalt hem eruit, ${w.in} komt erin.` : null; }
    else { L.risico = {n:x.n, kans:k === 'praat' ? .12 : .25}; regel = k === 'praat' ? `${min}e minuut: geel voor ${naam}. Je roept hem bij de lijn en laat hem staan.` : `${min}e minuut: geel voor ${naam}. Je laat hem staan.`; }
  } else if (m.soort === 'blessure'){
    x.bles = Math.max(x.bles || 0, randInt(2, 4)); // (naWedstrijd telt er na de wedstrijd één af: hij mist er dus 1 tot 3)
    if (soort === 'in'){ const w = wissel(arg); regel = w ? `${min}e minuut: ${naam} raakt geblesseerd. ${w.in} komt erin.` : null; }
    if (k === 'tien' || (soort === 'in' && !regel)){ L.weg.push(x.n); L.T -= 2; tik(L, min, `${naam} strompelt naar de kant. Je ploeg staat met tien.`, 'kaart'); regel = `${min}e minuut: ${naam} raakt geblesseerd. Je speelt met tien verder.`; }
    if (k === 'door'){ L.T -= .8; x.bles += 1; L.moe[x.n] = Math.min(nuFit(L, x), 35); tik(L, min, `${naam} bijt door, maar hij hinkt.`); regel = `${min}e minuut: ${naam} raakt geblesseerd en bijt door. Zijn blessure wordt erger.`; }
  } else if (m.soort === 'tegen'){
    L.bordTegen = m.variant;
    if (m.variant === 'aanval'){ L.fact *= 1.12; L.O += .6; if (k === 'inzakken'){ L.O -= 1.2; L.fact *= .9; } else if (k === 'counter'){ L.T += 1; L.fact *= 1.06; } }
    else if (m.variant === 'bus'){ L.fact *= .85; if (k === 'flanken') L.T += .8; else if (k === 'afstand'){ L.T += .4; L.fact *= 1.12; } }
    else { L.T -= .5; if (k === 'lang') L.T += .7; else if (k === 'durf') L.T += L.T > L.O ? 1.1 : .2; }
    if (opt && opt.r) regel = opt.r(min);
    if (opt && k !== 'niets') tik(L, min, opt.t, 'jij');
  } else if (m.soort === 'vrijetrap'){
    const s = mijnSel().find(y => y.n === m.schutter), kans = {direct:m.kans, kort:m.kans * .6, kop:m.kans * .9}[k] || 0;
    if (k === 'kop' && rnd() < .12){ extraGoal(L, false, min); regel = `${min}e minuut: ${m.wat}. Alle lange mensen mee naar voren, maar de tegenstander counterde en scoorde.`; }
    else if (rnd() < kans){ extraGoal(L, true, min, k === 'kort' ? null : s, k === 'direct' ? 'afstand' : k === 'kop' ? 'kop' : 'combi'); regel = `${min}e minuut: ${m.wat}, en die zit! ${opt ? opt.n : ''}.`; }
    else { tik(L, min, k === 'direct' ? `${s ? metVoorletter(s) : 'Je specialist'} schiet. Net naast!` : k === 'kop' ? 'De bal komt voor het doel. De keeper plukt hem uit de lucht.' : 'Kort genomen. De bal blijft in de ploeg, maar er komt niets van.', 'kans'); L.schot[0]++; regel = `${min}e minuut: ${m.wat}. ${opt ? opt.n : ''}, maar het levert niets op.`; }
  } else if (m.soort === 'scheids'){
    if (k === 'protest'){ if (rnd() < .35){ L.T -= .4; tik(L, min, 'De scheidsrechter komt naar je toe en geeft jou geel. Je ploeg kijkt naar je.', 'kaart'); regel = `${min}e minuut: ${m.wat}. Je protesteert fel en krijgt geel.`; }
      else { L.T += .6; tik(L, min, 'Je gaat tekeer langs de lijn. Het publiek gaat achter je staan.', 'jij'); regel = `${min}e minuut: ${m.wat}. Je protesteert fel; je ploeg wordt er wakker van.`; } }
    else if (k === 'vierde'){ L.O -= .2; tik(L, min, 'Je loopt naar de vierde official en zegt rustig wat je ervan vindt.', 'jij'); regel = `${min}e minuut: ${m.wat}. Je praat rustig met de vierde official.`; }
    else { L.O -= .3; tik(L, min, 'Je klapt in je handen: "Doorgaan! Niet over zeuren!"', 'jij'); regel = `${min}e minuut: ${m.wat}. Je houdt je ploeg rustig.`; }
  } else if (m.soort === 'moe'){
    if (soort === 'wissel'){ const w = wissel(arg); regel = w ? `${min}e minuut: je assistent ziet dat ${naam} op is. ${w.in} komt erin.` : null; }
    else { L.T -= .3; regel = `${min}e minuut: ${naam} is op, maar je laat hem staan.`; }
  }
  if (regel) L.keuzes.push(regel);
  verder(L);
}
// Een goal buiten het gewone verloop (een vrije trap of een counter tijdens een moment): de stand, de scorer en het veld
function extraGoal(L, wij, min, schutter = null, variant = 'combi'){
  const T0 = S.trainer; let naam = null;
  if (wij){ if (T0.o23) naam = schutter ? metVoorletter(schutter) : null;
    else { const d = schutter ? {s:schutter, a:null} : willekeurigDoel(T0.club); L.doelen.push({club:T0.club, s:d.s, a:d.a}); naam = d.s ? metVoorletter(d.s) : null; }
    if (naam) L.scorers.push(naam); L.a++; if (S.M) S.M.us++; }
  else { if (!T0.o23){ const d = willekeurigDoel(L.opp); L.doelen.push({club:L.opp, s:d.s, a:d.a}); naam = d.s ? metVoorletter(d.s) : null; } L.b++; if (S.M) S.M.them++; }
  const stand = S.M && S.M.thuis ? `${L.a}-${L.b}` : `${L.b}-${L.a}`, t = wij ? `GOAL! ${naam || 'Een speler van jou'} ${variant === 'afstand' ? 'krult de vrije trap erin' : variant === 'kop' ? 'kopt raak uit de vrije trap' : 'rondt de ingestudeerde variant af'}. ${stand}` : `Tegengoal uit de counter. ${naam || 'De tegenstander'} rondt af. ${stand}`;
  tik(L, min, t, wij ? 'goal' : 'tegen');
  if (S.M){ S.M.min = min; animPush(S.M, {soort:wij ? 'teamGoal' : 'tegenGoal', type:wij ? 'teamGoal' : 'tegenGoal', variant:wij ? variant : 'combi', onder:`${min}' · ${t}`, anderen:true, bank:true, coach:true, lijn:reactie(wij ? 'teamGoal' : 'tegenGoal')}); }
}
function eindeLive(L){
  if (S.M) S.M.lijn = null;
  S.trainer.live = null; rondAf(L);
  // de wissels gelden alleen voor deze wedstrijd: volgende week begint weer je eigen basiself
  if (L.startIds && S.trainer.opstelling){ S.trainer.opstelling.ids = L.startIds; pasToe(); }
}
// Na het laatste fluitsignaal: de stand, het bestuur, de eisen, de fans, de pers en het drama (competitie) of het schema (beker)
function rondAf(L){
  const T0 = S.trainer, c = CLUBS[T0.club], opp = CLUBS[L.opp];
  let {a, b} = L; const regels = [];
  if (L.beker) return rondAfBeker(L);
  if (T0.o23){ // de O23: de uitslag in de O23-stand, het eerste elftal speelt (gesimuleerd) gewoon zijn competitie
    o23Ronde(L.opp, a, b);
    const [fa, fb] = simGoals(c.s + vormBonus(T0.club), opp.s + vormBonus(L.opp), L.thuis); speelRonde(S.ronde, fa, fb, null);
    T0.eerste = {a:fa, b:fb, opp:opp.n, thuis:L.thuis};
  } else speelRonde(S.ronde, a, b, L.doelen);
  const won = a > b, gel = a === b, verwacht = c.s - opp.s, bs = L.bs; // (bij de O23 net zo: de O23 van een sterke club is sterker)
  // tellers voor de eisen van het bestuur
  const z = T0.sz; if (L.thuis){ z.thuisGes++; if (won) z.thuisW++; } if (L.opp === rivaal(T0.club)){ z.rivaalGes++; if (won) z.rivaalW++; z.rivaalPt = (z.rivaalPt || 0) + (won ? 3 : a === b ? 1 : 0); }
  T0.wed++; T0.totWed++; T0.hier = (T0.hier || 0) + 1; if (won){ T0.w++; T0.totW++; } else if (gel) T0.g++; else T0.v++;
  T0.moraal = clamp(T0.moraal + (won ? (bs === 'motiveren' ? 7 : 6) : gel ? 0 : bs === 'motiveren' ? -9 : bs === 'rustig' ? -3 : -6), 20, 100);
  dramaNaWedstrijd(regels);
  const blessures = naWedstrijd({rotatie:L.tk === 'rotatie', conditie:L.tr === 'conditie', gewisseld:L.eruit || []});
  T0.bestuur = clamp(T0.bestuur + (won ? 3 : gel ? (verwacht > 3 ? -2 : 1) : (verwacht < -3 ? -1 : T0.o23 ? -3 : -5)), 0, 100); // bij de O23 telt de uitslag minder zwaar
  bijwerkenVertrouwen();
  const pl = (T0.o23 ? o23Stand() : stand(c.t)).indexOf(T0.club) + 1, groei = T0.o23 ? o23Groei() : null;
  if (heeftStaf('conditie')) mijnSel().forEach(x => { if (!(x.bles > 0)) x.fit = clamp((x.fit ?? 100) + 3, 0, 100); });
  regels.unshift(...L.keuzes);
  if (!L.keuzes.length) regels.unshift(won ? pick(['Je spelers volgen je plan perfect.', 'Je ploeg is vanaf de eerste minuut de baas.', 'Een zege van het hele team.']) : gel ? pick(['Een taaie wedstrijd zonder winnaar.', 'Jullie komen niet door de verdediging heen.']) : pick(['Je plan werkt vandaag niet.', 'Een individuele fout kost de wedstrijd.', 'De tegenstander is gewoon beter.']));
  if (L.scorers.length) regels.push(`Doelpunten: ${L.scorers.join(', ')}.`);
  regels.push(...L.regelsVoor);
  if (groei) regels.push(groei);
  if (T0.o23 && T0.eerste) regels.push(`Het eerste elftal van ${c.n}: ${T0.eerste.thuis ? `${T0.eerste.a}-${T0.eerste.b} tegen ${T0.eerste.opp}` : `${T0.eerste.b}-${T0.eerste.a} bij ${T0.eerste.opp}`}.`);
  for (const x of blessures) regels.push(`${metVoorletter(x)} raakt geblesseerd en is ${x.bles} ${x.bles === 1 ? 'week' : 'weken'} uit de roulatie.`);
  fansNaWedstrijd(L, a, b, regels);
  oudeClubNaWedstrijd(a, b, regels); // (oude-club.js: extra druk bij je oude club)
  try { vriendDuelNa(L.opp, a, b, regels); } catch (e){ console.error('vriend-duel', e); } // (vriend-trainer.js)
  T0.laatste = {opp:opp.n, oppId:L.opp, thuis:L.thuis, a, b, regels, plek:pl, tk:L.tk};
  groteUitslagKrant({wij:T0.o23 ? `${c.n} O23` : c.n, zij:T0.o23 ? `${opp.n} O23` : opp.n, a, b, trainer:S.sp.naam, bron:KRANTEN[c.t]}); // (een hele grote uitslag haalt de krant)
  T0.bespreking = null; T0.drama = T0.drama && T0.drama.klaar ? null : T0.drama; T0.pers = null;
  S.ronde++;
  if (T0.bestuur < 15 && !T0.o23){ ontslaan(c, 'De resultaten vielen tegen. Het bestuur grijpt in.'); }
  S.fase = 'trainerUitslag';
}
// Een bekerwedstrijd: gelijk is strafschoppen; de uitslag gaat in het schema. Telt niet voor de stand of de eisen
function rondAfBeker(L){
  const T0 = S.trainer, c = CLUBS[T0.club], opp = CLUBS[L.opp], k = L.beker.k, B = S.ss.bekers[k], regels = [...L.keuzes];
  let {a, b} = L, pens = null, winst = a > b;
  if (a === b){ const ks = reeksStrafschoppen(null, S.M); winst = ks.wij > ks.zij; pens = `${ks.wij}-${ks.zij}`;
    animPush(S.M, {soort:'shootout', type:'shootout', kicks:ks.lijst, winst});
    regels.push(`Strafschoppen! ${winst ? `${c.n} wint (${ks.wij}-${ks.zij}).` : `${opp.n} wint (${ks.zij}-${ks.wij}).`}`); }
  const r = B.rondes[B.rondes.length - 1], m = r.find(x => x.wacht && (x.h === T0.club || x.u === T0.club));
  if (m){ Object.assign(m, {gh:L.thuis ? a : b, gu:L.thuis ? b : a, pen:pens ? (winst === L.thuis ? 'h' : 'u') : null, w:winst ? T0.club : L.opp}); delete m.wacht; }
  bekerRondeKlaar(k); T0.bekerQ.shift();
  T0.totWed++; T0.hier = (T0.hier || 0) + 1; if (winst) T0.totW++;
  T0.moraal = clamp(T0.moraal + (winst ? 5 : -5), 20, 100);
  if (L.scorers.length) regels.push(`Doelpunten: ${L.scorers.join(', ')}.`);
  regels.push(...L.regelsVoor);
  const blessures = naWedstrijd({rotatie:L.tk === 'rotatie', conditie:L.tr === 'conditie', gewisseld:L.eruit || []});
  for (const x of blessures) regels.push(`${metVoorletter(x)} raakt geblesseerd en is ${x.bles} ${x.bles === 1 ? 'week' : 'weken'} uit de roulatie.`);
  if (winst && B.winnaar === T0.club){
    const prijs = `${BEKERS[k].naam} ${seizoenLabel()}`; T0.prijzen.push(prijs); T0.hist.push(`${seizoenLabel()}: ${BEKERS[k].naam} gewonnen met ${c.n}`);
    T0.bekerWinst = (T0.bekerWinst || 0) + (k === 'cl' ? 2 : 1); T0.rep = clamp(T0.rep + (k === 'cl' ? 10 : k === 'eur' ? 6 : 4), 0, 100); T0.bestuur = clamp(T0.bestuur + 15, 0, 100); fans(15);
    regels.unshift(`🏆 ${c.n} wint de ${BEKERS[k].naam}! Je spelers gooien je in de lucht.`);
    S.huldiging = {soort:'beker', prijs:BEKERS[k].naam, clubId:T0.club, trainer:true}; // de huldiging, net als als speler (render/huldigingscene.js, via core/ui.js)
    krantMelding(`${c.n} wint de ${BEKERS[k].naam}!`, `Trainer ${S.sp.naam} pakt de beker${pens ? ' na strafschoppen' : ''}. "Dit is voor de fans."`, KRANTEN[0]);
  } else if (winst){ fans(3); T0.bestuur = clamp(T0.bestuur + 2, 0, 100); regels.unshift(`Door naar de ${bekerRondeNaam(k, B.rondes.length).toLowerCase()} van de ${BEKERS[k].naam}!`); }
  else { fans(-3); regels.unshift(`Uitgeschakeld in de ${L.beker.ronde.toLowerCase()} van de ${BEKERS[k].naam}.`); }
  fansNaWedstrijd(L, a, b, regels);
  try { vriendDuelNa(L.opp, a, b, regels); } catch (e){ console.error('vriend-duel', e); }
  T0.laatste = {opp:opp.n, oppId:L.opp, thuis:L.thuis, a, b, regels, plek:stand(c.t).indexOf(T0.club) + 1, tk:L.tk, beker:L.beker, pens};
  groteUitslagKrant({wij:c.n, zij:opp.n, a, b, trainer:S.sp.naam, bron:KRANTEN[c.t]});
  T0.bespreking = null; T0.drama = T0.drama && T0.drama.klaar ? null : T0.drama; T0.pers = null;
  S.fase = 'trainerUitslag';
}
function ontslaan(c, reden){
  const T0 = S.trainer;
  T0.ontslagen = (T0.ontslagen || 0) + 1; T0.rep = clamp(T0.rep - 8, 0, 100); T0.hist.push(`${seizoenLabel()}: ontslagen bij ${c.n}`);
  krantMelding(`${c.n} ontslaat trainer ${S.sp.naam}`, reden, KRANTEN[c.t]); T0.ontslag = true; oudeClubWeg('ontslag');
}
// Bekerrondes van deze week: de andere wedstrijden gesimuleerd, die van jouw club in de wachtrij
function trainerBekerWeek(){
  const T0 = S.trainer, B = S.ss.bekers; T0.bekerQ = T0.bekerQ || [];
  for (const k in B){
    if (!bekerSchema(k).includes(S.ronde) || B[k].winnaar !== null || B[k].levend.length < 2) continue;
    const m = speelBekerRonde(k, !T0.o23 && B[k].levend.includes(T0.club));
    if (m) T0.bekerQ.push({k, h:m.h, u:m.u});
  }
}
export function trainerVerder(){
  const T0 = S.trainer; S.M = null;
  if (T0.ontslag){ S.fase = 'trainerAanbod'; S.trainerAanbod = trainerAanbiedingen(); T0.ontslag = false; oudeClubAfscheid(); return; }
  if ((T0.bekerQ || []).length){ S.fase = 'trainer'; return; } // nog een bekerwedstrijd deze week
  trainerVolgende();
}
// Naar de volgende wedstrijd: bekerrondes, speelvrije weken, de winterstop, het einde van het seizoen. Daarna: privé, drama en pers
function trainerVolgende(){
  const T0 = S.trainer;
  for (let n = 0; n < 200; n++){
    if (S.ss && S.ss.bekers && T0.bekerRonde !== `${S.jaar}|${S.ronde}` && bekerNu()){ T0.bekerRonde = `${S.jaar}|${S.ronde}`; trainerBekerWeek(); if (T0.bekerQ.length) break; }
    if (S.ronde >= AANTAL_RONDES) return trainerSeizoenEinde();
    if (S.ronde === WINTER || fixture(S.ronde)) break;
    speelRonde(S.ronde, 0, 0, null); S.ronde++; // speelvrij voor jouw league (de andere league speelt wel)
  }
  vensterWeek(); // het transfervenster: dicht na een paar weken, en zolang het open is leeft de markt
  if (S.ronde >= WINTER && S.ronde < vensterTot('winter', WINTER) && T0.vensterRonde !== `${S.jaar}|winter` && !T0.venster && !(T0.bekerQ || []).length){ T0.vensterRonde = `${S.jaar}|winter`; openVenster('winter'); } // de winterstop
  S.fase = 'trainer';
  fansWeek(); maakDrama(); maakPersVoor(volgendeWedstrijd());
  try { jeugdWeek(); const J = jeugd(); if (J) zoonJeugdWeek(J); } catch (e){ console.error('jeugd', e); }
  try { vacatureWeek(); } catch (e){ console.error('vacatures', e); } // (vacatures.js: clubs die een trainer zoeken)
  try { visieWeek(); } catch (e){ console.error('visie', e); } // (visie.js: het bestuur wil dat een groot talent meer speelt) // (trainer/jeugd.js: je talenten groeien)
  try { vriendTrainerWeek(volgendeWedstrijd()); } catch (e){ console.error('vriend-trainer', e); } // (trainer/vriend-trainer.js)
  nalaWeek(); // (nalatenschap.js)
  trainerPriveWeek(); // je privéleven (kan een gebeurtenis openen; daarna terug naar de trainer)
}
export function trainerSeizoenEinde(){
  try { matenSeizoen(); } catch (e){} // (je oude maten worden ook in je trainersjaren ouder: team/maten.js)
  const T0 = S.trainer, c = CLUBS[T0.club], t = c.t, plek = (T0.o23 ? o23Stand() : stand(t)).indexOf(T0.club) + 1, prijzen = [];
  zorgVoorTrainer();
  if (T0.o23) return o23SeizoenEinde(T0, c, t, plek);
  if (plek === 1){ prijzen.push(`Kampioen als trainer: ${DIVS[t]} ${seizoenLabel()}`); T0.bestuur = clamp(T0.bestuur + 25, 0, 100); if (!S.huldiging) S.huldiging = {trainer:true, soort:'titel', prijs:DIVS[t], clubId:T0.club}; }
  const o = oordeel();
  const wissels = bepaalPromotie(), mijn = wissels.find(x => x.id === T0.club);
  T0.prijzen.push(...prijzen); T0.seizoenen++;
  // Reputatie en clubsterkte: succes trekt betere spelers en betere clubs aan
  T0.rep = clamp(T0.rep + (plek === 1 ? 12 : plek <= 3 ? 5 : plek >= 7 ? -4 : 0) + (mijn && mijn.naar < mijn.van ? 5 : 0) + (t <= 1 && plek <= 4 ? 3 : 0) + (o.uit === 'tevreden' ? 4 : 0), 0, 100);
  if (plek <= 3) c.s = clamp(c.s + (plek === 1 ? 2 : 1), 30, 95);
  T0.hist.push(`${seizoenLabel()}: ${plek}e met ${c.n} in de ${DIVS[t]}${mijn ? (mijn.naar < mijn.van ? ' · gepromoveerd!' : ' · gedegradeerd') : ''} · bestuur ${o.score}/4`);
  krantMelding(`${krantOordeel(o)}: ${c.n}`, o.tekst, KRANTEN[t]);
  if (o.uit === 'ontslag') ontslaan(c, o.tekst);
  else if (o.uit === 'tevreden') T0.bonus = true;
  else T0.bestuur = Math.min(T0.bestuur, 40);
  // Trainer van het Jaar: beter dan verwacht, een titel, een beker, promotie
  const tvj = (T0.eisen.rang - plek) + (plek === 1 ? 3 : 0) + (T0.bekerWinst || 0) * 3 + (mijn && mijn.naar < mijn.van ? 2 : 0) + (t === 1 ? 1 : 0);
  if (tvj >= 6 || (plek === 1 && t === 1)){ const p = `Trainer van het Jaar ${seizoenLabel()}`; prijzen.push(p); T0.prijzen.push(p); T0.rep = clamp(T0.rep + 6, 0, 100); krantMelding(`${S.sp.naam} is de Trainer van het Jaar`, `Met ${c.n} ${plek === 1 ? 'kampioen' : `${plek}e`}${T0.bekerWinst ? ' en een beker' : ''}. Zijn collega's kozen hem unaniem.`, KRANTEN[0]); }
  S.trainerEind = {plek, t, prijzen, mijn, clubNaam:c.n, bestuur:o, tvj:prijzen.some(p => /^Trainer van het Jaar/.test(p))};
  nalaSeizoen();
  bewaarVorig();
  coach().hoofdSz++;
  voerPromotieUit(wissels);
  bondsAanbodCheck(); // (trainer/bondscoach.js: belt de bond?)
  S.fase = 'trainerSeizoen';
}
// Einde van een seizoen bij de O23: het oordeel van de technisch directeur, en je naam als trainer groeit
function o23SeizoenEinde(T0, c, t, plek){
  const prijzen = []; if (plek === 1){ prijzen.push(`Kampioen met de O23 van ${c.n} ${seizoenLabel()}`); if (!S.huldiging) S.huldiging = {trainer:true, soort:'titel', prijs:`O23 ${DIVS[t]}`, clubId:T0.club}; }
  const o = oordeel(), wissels = bepaalPromotie();
  T0.prijzen.push(...prijzen); T0.seizoenen++; coach().o23Sz++;
  T0.rep = clamp(T0.rep + (o.uit === 'tevreden' ? 8 : o.uit === 'waarschuwing' ? 2 : -4) + (plek === 1 ? 6 : plek <= 3 ? 2 : 0) + (T0.sz.door || 0) * 2, 0, 100);
  T0.hist.push(`${seizoenLabel()}: ${plek}e met de O23 van ${c.n} · ${T0.sz.door || 0} ${T0.sz.door === 1 ? 'talent' : 'talenten'} naar het eerste · oordeel ${o.score}/4`);
  krantMelding(`${krantOordeel(o)}: de O23 van ${c.n}`, o.tekst, KRANTEN[t]);
  if (o.uit === 'ontslag') ontslaan(c, o.tekst);
  if (plek <= 2 && (T0.sz.door || 0) >= 2){ const p = `Jeugdtrainer van het Jaar ${seizoenLabel()}`; prijzen.push(p); T0.prijzen.push(p); T0.rep = clamp(T0.rep + 4, 0, 100); }
  S.trainerEind = {o23:true, plek, t, prijzen, mijn:null, clubNaam:`${c.n} O23`, bestuur:o, door:T0.sz.door || 0};
  nalaSeizoen();
  bewaarVorig();
  voerPromotieUit(wissels);
  S.fase = 'trainerSeizoen';
}
// De eindstand van dit seizoen: voor de Europese plekken van volgend seizoen
function bewaarVorig(){ S.vorig = {}; for (let t = 1; t <= LAAGSTE; t++) stand(t).forEach((id, i) => { S.vorig[id] = {t, plek:i + 1}; }); }
// Een speelvrije week (zoals de winterstop zonder wedstrijd): de week overslaan
export function trainerVrij(){ speelRonde(S.ronde, 0, 0, null); S.ronde++; trainerVerder(); }
export function trainerNieuwSeizoen(){
  const T0 = S.trainer;
  S.jaar++; S.sp.leeftijd++; S.ronde = 0; S.tab = nieuweTabellen(); S.ss = {wed:0, g:0, a:0, c:[], bods:0};
  T0.wed = 0; T0.w = 0; T0.g = 0; T0.v = 0; T0.moraal = 60; T0.bestuur = Math.max(T0.bestuur, 45);
  if (S.sp.leeftijd >= 70) return stopTrainer('Na een lang leven in het voetbal ga je met pensioen. De kantine is naar je vernoemd.');
  if (T0.o23) o23NieuwSeizoen(); // wie 22 wordt vertrekt, nieuwe jeugd komt erbij
  verhuurSeizoenEinde(); // (verhuur.js: gehuurde spelers komen terug, of de club licht de koopoptie)
  contractenSeizoenEinde(); // (contracten.js: wie niet verlengde, vertrekt transfervrij)
  try { jeugdSeizoen(); } catch (e){ console.error('jeugd', e); } // (trainer/jeugd.js: een jaar ouder, een nieuwe lichting)
  try { vriendTrainerSeizoen(); } catch (e){ console.error('vriend-trainer', e); }
  try { vacaturesZomer(); } catch (e){ console.error('vacatures', e); }
  seizoenStart();
  S.fase = 'trainer';
  startVoorbereiding();
}
// Ontslagen aan het einde van het seizoen, of zelf een andere club zoeken
export function trainerAndereClub(){
  S.jaar++; S.sp.leeftijd++; S.ronde = 0; S.tab = nieuweTabellen(); S.ss = {wed:0, g:0, a:0, c:[], bods:0};
  S.fase = 'trainerAanbod'; S.trainerAanbod = trainerAanbiedingen(); if (S.trainer) S.trainer.ontslag = false;
  try { vacaturesZomer(); } catch (e){ console.error('vacatures', e); }
  oudeClubAfscheid();
}
export function stopTrainer(reden){ S.trainer.gestopt = true; S.einde = {reden: reden || 'Je stopt als trainer. Tijd voor de achtertuin en de kleinkinderen.'}; S.fase = 'einde'; trainerAfscheid(); }
// Overstappen naar een club van de vacaturelijst die je wil hebben (vacatures.js). Ben je nog ergens trainer, dan vertrek je daar
// (en zoekt je oude club op zijn beurt een nieuwe trainer)
export function overstapNaar(id){
  const T0 = S.trainer, v = vacatures().find(x => x.id === id); if (!v || !v.aanbod) return null;
  let oud = null;
  if (T0 && !T0.gestopt && !T0.vertrek && S.fase !== 'trainerAanbod'){ oud = T0.club; const c = CLUBS[T0.club], naam = `${c.n}${T0.o23 ? ' O23' : ''}`;
    T0.hist.push(`${seizoenLabel()}: vertrokken bij ${naam} voor ${CLUBS[id].n}`);
    krantMelding(`${S.sp.naam} ruilt ${naam} in voor ${CLUBS[id].n}`, `De trainer kiest voor een nieuwe uitdaging. "Bij ${CLUBS[id].n} kon ik geen nee zeggen."`, KRANTEN[c.t]);
    T0.live = null; T0.bekerQ = []; oudeClubAfscheid('vertrek'); }
  S.vacatures = vacatures().filter(x => x.id !== id);
  S.trainerAanbodO23 = false;
  kiesTrainerClub(id);
  if (oud != null) openVacature(oud, 'De trainer is vertrokken naar een andere club', randInt(3, 6));
  return true;
}
// Zelf vertrekken bij je club (midden in het seizoen of erna): je bent dan nog gewoon trainer, alleen zonder club.
// Je krijgt aanbiedingen van andere clubs (niet je oude club). Pas met stopTrainer stop je echt.
export function trainerVertrek(){
  const T0 = S.trainer; if (!T0) return;
  const c = CLUBS[T0.club], naam = `${c.n}${T0.o23 ? ' O23' : ''}`;
  T0.rep = clamp((T0.rep ?? trainerRep()) - 2, 0, 100);
  T0.hist.push(`${seizoenLabel()}: zelf vertrokken bij ${naam}`);
  krantMelding(`${S.sp.naam} vertrekt bij ${naam}`, `De trainer stapt zelf op. "Tijd voor iets nieuws."`, KRANTEN[c.t]);
  T0.vertrek = true; T0.ontslag = false; T0.live = null; T0.bekerQ = [];
  S.trainerAanbod = trainerAanbiedingen().filter(a => a !== T0.club);
  S.fase = 'trainerAanbod';
  oudeClubAfscheid('vertrek');
}
