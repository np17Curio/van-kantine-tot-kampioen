import { cupNaam, thuisLand } from '../../data/landen.js';
import { landFactor, landenRanking } from '../competitie/landsterkte.js';
import { S, club, gemCijfer, ovr } from '../../core/state.js';
import { pick, randInt, rnd } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS, DIVS, rondesVan, divClubs, GAST_START, GASTEN } from '../../data/gegevens.js';
import { ACHTERNAMEN, stand } from '../competitie/spelers.js';
import { KRANTEN, metVoornaam, ranglijst } from '../media/nieuws.js';
import { minWedSeizoen } from './verkiezing.js';
import { vrouwenWereld } from '../../core/geslacht.js';
import { krantMelding } from '../media/roddel.js';

/* ===================== Gouden Bal ===================== */
// De beste speler van de wereld. Je strijdt tegen verzonnen wereldsterren die ook ouder worden
// (in het vrouwenvoetbal: speelsters)
export const STER_VOOR_V = ['Aitana', 'Lauren', 'Alexia', 'Sam', 'Lina', 'Vivianne', 'Caroline', 'Ada', 'Giulia', 'Salma', 'Khadija', 'Marie-Antoinette', 'Esther', 'Patri', 'Mapi', 'Lea'];
export const STER_VOOR = ['Mateo', 'Lucas', 'Kai', 'Rafael', 'Theo', 'Jamal', 'Enzo', 'Viktor', 'Yusuf', 'Leon', 'Andrés', 'Ousmane', 'Marco', 'Dani', 'Ilyas', 'Nico'];
// Topclubs: de 14 sterkste van de Champions League-gasten van dit seizoen en de top 6 van jouw land (een club uit een klein land valt dus af)
export const topClubs = () => { const l = divClubs(1).sort((a, b) => CLUBS[b].s - CLUBS[a].s).slice(0, 6); for (let i = GAST_START; i < GAST_START + GASTEN; i++) if (CLUBS[i].gast) l.push(i); return l.sort((a, b) => CLUBS[b].s - CLUBS[a].s).slice(0, 14); };
const isTopClub = id => topClubs().includes(id);
export function nieuweSter(jong){ return {v:pick(vrouwenWereld() ? STER_VOOR_V : STER_VOOR), n:pick(ACHTERNAMEN), club:pick(topClubs()), basis:jong ? randInt(58, 70) : randInt(62, 80), lft:jong ? randInt(19, 21) : randInt(20, 31)}; }
export const wereldSterren = () => S.sterren || (S.sterren = Array.from({length:12}, () => nieuweSter(false)));
// De klasse van een wereldster volgt uit zijn basis (groeit en daalt dus vanzelf mee met de leeftijd)
export const sterKlasse = x => Math.max(70, Math.min(95, Math.round(62 + x.basis * .35)));
// Hoeveel je seizoen telt: de hoogste competitie helemaal, de tweede half, en dat keer de sterkte van de competitie van je land
// (competitie/landsterkte.js): goals in een klein land tellen minder dan goals in Engeland of Spanje. Europese bekers en het WK of EK tellen altijd helemaal
export const GB_NIVEAU = {1:1, 2:.5};
const gbFactor = t => Math.round((GB_NIVEAU[t] ?? 0) * landFactor() * 100) / 100;
// Waar de jury op let: vooral wat je zelf liet zien (cijfer, goals, assists, de nul, persoonlijke prijzen) en de grote prijzen die je won.
// Je klasse telt nog maar een klein beetje: een topseizoen wint het van een grote naam.
const GB_CIJFER = 20, GB_GOAL = 1.3, GB_ASSIST = .8, GB_KLASSE = .2, GB_NUL = {KEEPER:2, VERD:1.4};
export const GB_PRIJS = {cl:20, kamp:15, eur:10, beker:8, svs:8, ts:7, as:4};
const GB_WK = 15; // (een ander die het WK of EK won; jouw toernooi telt via sp.tGB, met hooguit 35 punten)
// Welke bekers won je club dit seizoen? (S.ss.bekerWinst onthoudt alleen de laatste)
function mijnBekers(){
  const B = S.ss.bekers || {}, won = k => !S.sp.clubloos && !!B[k] && B[k].winnaar === S.sp.club;
  return {cl:!!S.ss.clWinst || won('cl'), eur:won('eur') || S.ss.bekerWinst === 'Europa Cup', beker:won('nat') || S.ss.bekerWinst === 'Nationale Beker'};
}
// De opbouw van je punten: per onderdeel de echte bijdrage (al met de factor van je niveau), ook de minpunten.
// Dezelfde formule aan het einde van het seizoen en in de race tijdens het seizoen (prognose)
const c1 = x => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
export function goudenBalOnderdelen({gem, g, a, nul = 0, pos = '', kamp, beker, cl, eur, svs, ts, as, o, t, tb = 0, eerder = 0, prognose = false}){
  const f = gbFactor(t), dr = prognose ? ' (doorgerekend naar een heel seizoen)' : '', P = GB_PRIJS;
  const rij = [
    {k:'cijfer', l:`Gemiddeld cijfer ${c1(gem)} (een 6,0 telt als 0, lager kost punten)`, v:(gem - 6) * GB_CIJFER * f},
    {k:'goals', l:`Goals: ${g}${dr}`, v:g * GB_GOAL * f},
    {k:'assists', l:`Assists: ${a}${dr}`, v:a * GB_ASSIST * f},
  ];
  if (GB_NUL[pos]) rij.push({k:'nul', l:`Wedstrijden zonder tegengoal: ${nul}${dr}`, v:nul * GB_NUL[pos] * f});
  if (svs) rij.push({k:'svs', l:'Speler van het Seizoen', v:P.svs * f});
  if (ts) rij.push({k:'ts', l:prognose ? 'Topscorer (je staat nu bovenaan)' : 'Topscorer van de competitie', v:P.ts * f});
  if (as) rij.push({k:'as', l:prognose ? 'Meeste assists (je staat nu bovenaan)' : 'Meeste assists van de competitie', v:P.as * f});
  rij.push({k:'kamp', l:kamp ? (prognose ? 'Kampioen (je staat nu bovenaan)' : 'Kampioen geworden') : prognose ? 'Niet bovenaan: geen kampioensbonus' : 'Geen kampioen geworden', v:kamp ? P.kamp * f : 0});
  if (cl) rij.push({k:'cl', l:`${cupNaam('cl')} gewonnen`, v:f ? P.cl : 0});
  if (eur) rij.push({k:'eur', l:`${cupNaam('eur')} gewonnen`, v:f ? P.eur : 0});
  if (beker) rij.push({k:'beker', l:'Beker gewonnen', v:P.beker * f});
  if (tb) rij.push({k:'tb', l:'Bonus van het WK of EK van afgelopen zomer', v:tb});
  rij.push({k:'klasse', l:`Klasse ${o} (telt een klein beetje mee, alles boven de 70)`, v:Math.max(0, o - 70) * GB_KLASSE * f});
  if (eerder) rij.push({k:'eerder', l:`${eerder} eerder gewonnen Gouden ${eerder === 1 ? 'Bal' : 'Ballen'} (de jury wil ook wel eens een ander)`, v:-Math.min(12, eerder * 3)});
  return {rij, f, totaal:Math.round(rij.filter(r => r.k !== 'eerder').reduce((s, r) => s + r.v, 0)) + (eerder ? -Math.min(12, eerder * 3) : 0)};
}
export const goudenBalScore = x => goudenBalOnderdelen({...x, eerder:0}).totaal;
const GB_NAAM = {cijfer:'Gemiddeld cijfer', goals:'Goals', assists:'Assists', kamp:'Kampioensbonus', nul:'De nul houden', svs:'Speler van het Seizoen', ts:'Topscorer', as:'Meeste assists', klasse:'Klasse', beker:'Beker', cl:'Champions League', eur:'Europa Cup', tb:'WK/EK-bonus', eerder:'Eerdere Gouden Ballen'};
export const fmtPunt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + c1(Math.abs(v));
const eerdereGB = () => S.car.prijzen.filter(p => /^Gouden Bal/.test(p)).length;
// De kandidaten: een positie bepaalt hoeveel goals en assists bij een topseizoen horen
// (b: de jury houdt van aanvallers, een verdediger of keeper moet extra goed zijn)
const GB_POS = [{n:'Spits', g:1, a:.35, w:3, b:4}, {n:'Vleugelspeler', g:.6, a:.55, w:2, b:3}, {n:'Middenvelder', g:.3, a:.6, w:3, b:1}, {n:'Verdediger', g:.08, a:.2, w:2, b:-5}, {n:'Keeper', g:0, a:0, w:1, b:-7}];
const kiesPos = () => { let r = rnd() * 11; for (let i = 0; i < GB_POS.length; i++){ r -= GB_POS[i].w; if (r <= 0) return i; } return 0; };
const GB_JURY = 100, GB_PUNT = [15, 12, 10, 8, 7, 5, 4, 3, 2, 1], GB_NOM = 30; // 100 journalisten kiezen elk hun top 10 (zoals de echte Ballon d'Or vroeger)
// Een verzonnen kandidaat met een seizoen dat past bij zijn score: goals/assists (of keer de nul), zijn club en zijn prijzen
function kandidaat({v, n, club:id, basis, pos}, extra, clw, tw){
  const kamp = stand(1)[0] === id || !!(CLUBS[id].gast && CLUBS[id].gast.rang === 1), cl = clw === id, P = GB_POS[pos] || GB_POS[0];
  let score = basis + rnd() * 18 + P.b + (kamp ? GB_PRIJS.kamp : 0) + (cl ? GB_PRIJS.cl : 0) + extra;
  const prijs = []; if (kamp) prijs.push('Landstitel'); if (cl) prijs.push(cupNaam('cl'));
  if (tw && rnd() < .12){ score += GB_WK; prijs.push(`${tw} gewonnen`); }
  const m = Math.max(0, score - 55), x = {naam:metVoornaam(v, n), an:n, club:CLUBS[id].n, k:sterKlasse({basis}), pos:P.n, score:Math.round(score), prijs};
  if (pos === 4) x.nul = randInt(10, 16) + Math.round(m * .15); else { x.g = Math.round(P.g * (10 + m * .5 + rnd() * 8)); x.a = Math.round(P.a * (8 + m * .3 + rnd() * 6)); }
  return x;
}
// prijs = {svs, ts, as}: de persoonlijke prijzen van dit seizoen (seizoen.js)
export function goudenBal(gem, {svs = false, ts = false, as = false} = {}){
  const sp = S.sp, t = club().t, st = stand(t), kamp = !sp.clubloos && st[0] === sp.club;
  const g = S.ss.g + (S.ss.bg || 0), a = S.ss.a + (S.ss.ba || 0);
  const tb = sp.tGB || 0; sp.tGB = 0; // bonus van het WK/EK van afgelopen zomer
  const o = ovr(sp), speelde = S.ss.wed >= minWedSeizoen() && gem !== null;
  const mb = mijnBekers(), basis = {gem, g, a, nul:S.ss.cs || 0, pos:sp.pos, kamp, ...mb, svs, ts, as, o, t, tb};
  // (minstens de helft van het seizoen gespeeld: wie lang geblesseerd was, wint de Gouden Bal niet)
  const mijn = speelde ? goudenBalScore(basis) : 0;
  wereldSterren().forEach(x => { if (!isTopClub(x.club)) x.club = pick(topClubs()); if (x.pos == null) x.pos = kiesPos(); });
  // De prijzen van dit seizoen: de winnaar van de Champions League en (in een toernooizomer) een WK of EK
  const B = S.ss.bekers, clw = B && B.cl ? B.cl.winnaar : null, tw = sp.tWinst ? null : S.jaar % 4 === 2 ? 'WK' : S.jaar % 4 === 0 ? 'EK' : null;
  const twIk = sp.tWinst; sp.tWinst = null;
  // De kandidaten: de wereldsterren en elk seizoen een nieuwe lichting andere toppers (van de topclubs en de beste clubs van de hoogste competitie)
  const pool = enkel(wereldSterren().map(x => kandidaat(x, 0, clw, tw))), namen = new Set(pool.map(x => x.naam));
  for (const k of gbKandidaten()){ const x = kandidaat(k, 0, clw, tw); if (!namen.has(x.naam)){ namen.add(x.naam); pool.push(x); } }
  // Jij: alleen als je genoeg speelde en je seizoen punten oplevert. De jury wil ook wel eens een ander: elke eerder gewonnen Gouden Bal telt licht tegen je mee
  const eerder = eerdereGB(), jouwScore = mijn > 0 ? mijn - Math.min(12, eerder * 3) : 0;
  const prijs = []; if (kamp) prijs.push('Landstitel'); if (mb.cl) prijs.push(cupNaam('cl')); if (mb.eur) prijs.push(cupNaam('eur')); if (mb.beker) prijs.push('Nationale Beker'); if (svs) prijs.push('Speler van het Seizoen'); if (ts) prijs.push('Topscorer'); if (twIk) prijs.push(`${twIk} gewonnen`); else if (tb >= 6) prijs.push('Sterk toernooi');
  const ik0 = {naam:sp.naam, an:String(sp.naam).split(' ').slice(-1)[0], club:sp.clubloos ? 'zonder club' : club().n, k:o, pos:'', score:jouwScore, g, a, prijs, jij:true};
  if (jouwScore > 0) pool.push(ik0);
  pool.sort((x, y) => y.score - x.score || (x.jij ? -1 : 1));
  // De 30 genomineerden: de besten, maar hooguit 4 van dezelfde club (jij telt altijd)
  const nom = nomineer(pool), grens = nom[nom.length - 1].score, genom = nom.includes(ik0);
  // Het gala: elke journalist rangschikt de 30 (met zijn eigen smaak) en geeft zijn top 10 punten
  nom.forEach(x => { x.pnt = 0; });
  for (let j = 0; j < GB_JURY; j++) nom.map(x => [x, x.score + (rnd() + rnd() + rnd() - 1.5) * 10]).sort((p, q) => q[1] - p[1]).slice(0, GB_PUNT.length).forEach(([x], i) => { x.pnt += GB_PUNT[i]; });
  nom.sort((x, y) => y.pnt - x.pnt || y.score - x.score);
  const plek = genom ? nom.indexOf(ik0) + 1 : 0;
  const reden = genom ? '' : !speelde ? 'Je speelde te weinig wedstrijden om mee te doen.' : !(GB_NIVEAU[t] > 0) ? 'Op jouw niveau kijkt de jury niet naar je: alleen spelers uit de hoogste competities maken kans.'
    : jouwScore >= grens - 15 ? `Net niet: jij had ${Math.max(0, jouwScore)} Gouden Bal-punten, de nummer 30 had er ${grens}.` : `Je seizoen was niet goed genoeg voor een nominatie: ${Math.max(0, jouwScore)} Gouden Bal-punten, de nummer 30 had er ${grens}.`;
  if (genom) krantMelding(`${sp.naam} bij de 30 genomineerden voor de Gouden Bal`, `Na een seizoen met ${g} goals en ${a} assists staat ${sp.naam} op de lijst van de 30 beste ${vrouwenWereld() ? 'speelsters' : 'spelers'} van de wereld. De uitslag volgt op het gala in Parijs.`, KRANTEN[0]);
  // Sterren worden ouder: beter tot 26, daarna langzaam minder, rond 34 stoppen ze
  S.sterren = wereldSterren().map(x => { x.lft++; if (!isTopClub(x.club)) x.club = pick(topClubs()); x.basis += x.lft < 26 ? randInt(0, 3) : x.lft < 30 ? randInt(-1, 1) : -randInt(2, 4); return x.lft >= 34 || x.basis < 55 ? nieuweSter(true) : x; });
  const onderdelen = mijn ? goudenBalOnderdelen({...basis, eerder}) : null;
  return {lijst:nom, nom, plek, telt:genom, genom, reden, grens, jury:GB_JURY, onderdelen, onthuld:false};
}

// De andere toppers van dit seizoen (naast de wereldsterren): één keer per seizoen gekozen, zodat de race en het gala over dezelfde spelers gaan
function gbKandidaten(){
  const beste = divClubs(1).sort((x, y) => CLUBS[y].s - CLUBS[x].s).slice(0, 8), top = topClubs(), sterren = wereldSterren();
  const namen = new Set(sterren.map(x => metVoornaam(x.v, x.n))), L = S.ss.gbKand = S.ss.gbKand || [];
  for (let i = 0; i < 200 && L.length < 26; i++){
    const x = {v:pick(vrouwenWereld() ? STER_VOOR_V : STER_VOOR), n:pick(ACHTERNAMEN), club:rnd() < .6 || landFactor() < .75 ? pick(top) : pick(beste), basis:randInt(42, 66), pos:kiesPos()}, nm = metVoornaam(x.v, x.n);
    if (!namen.has(nm) && !L.some(y => metVoornaam(y.v, y.n) === nm)) L.push(x);
  }
  for (const x of L) if (!CLUBS[x.club] || !(top.includes(x.club) || CLUBS[x.club].t === 1 && landFactor() >= .75)) x.club = pick(top); // (jij verhuisde naar een ander land: de clubs veranderen mee)
  return L;
}
// Twee sterren met dezelfde naam: alleen de eerste telt mee (anders staat er twee keer dezelfde naam op de lijst)
const enkel = (l, gezien = new Set()) => l.filter(x => !gezien.has(x.naam) && gezien.add(x.naam));
// De 30 genomineerden uit een gesorteerde lijst: de besten, maar hooguit 4 van dezelfde club (jij telt altijd)
const nomineer = lijst => { const per = {}; return lijst.filter(x => x.jij || (per[x.club] = (per[x.club] || 0) + 1) <= 4).slice(0, GB_NOM); };

// De race tijdens het seizoen: jouw verwachte punten (goals en assists doorgerekend naar een heel seizoen) tegen die van de sterren
export function goudenBalStand(){
  const sp = S.sp, t = club().t, wed = S.ss.wed || 0, gem = gemCijfer(), los = !!sp.clubloos;
  // Doorrekenen naar het hele seizoen: de weken die nog komen, min de weken dat je geblesseerd bent of geschorst
  const per = (rondesVan(t) || AANTAL_RONDES) / AANTAL_RONDES; // (een kortere league speelt niet elke week)
  const nog = Math.max(0, Math.round((AANTAL_RONDES - (S.ronde || 0) - Math.max(0, sp.blessure || 0)) * per) - Math.max(0, sp.geschorst || 0)), verwacht = wed + nog, MIN = minWedSeizoen(t);
  const kamp = !los && stand(t)[0] === sp.club, schaal = wed >= 3 ? Math.max(1, verwacht / wed) : 1;
  const g = S.ss.g + (S.ss.bg || 0), a = S.ss.a + (S.ss.ba || 0), gP = Math.round(g * schaal), aP = Math.round(a * schaal);
  const o = ovr(sp), mb = mijnBekers(), eerste = k => { const x = ranglijst(t, k)[0]; return !los && !!x && !!x.jij && x[k] > 0; };
  const basis = {gem:gem ?? 6, g:gP, a:aP, nul:Math.round((S.ss.cs || 0) * schaal), pos:sp.pos, kamp, ...mb, ts:eerste('g'), as:eerste('a'), o, t, tb:sp.tGB || 0};
  const onderdelen = goudenBalOnderdelen({...basis, eerder:eerdereGB(), prognose:wed >= 3});
  const mijn = los || gem === null || verwacht < MIN ? 0 : onderdelen.totaal; // (haal je het minimum niet meer, dan tel je niet mee)
  wereldSterren().forEach(x => { if (!isTopClub(x.club)) x.club = pick(topClubs()); });
  const clw = S.ss.bekers && S.ss.bekers.cl ? S.ss.bekers.cl.winnaar : null;
  const alle = enkel([...wereldSterren(), ...gbKandidaten()].map(x => ({naam:metVoornaam(x.v, x.n), club:CLUBS[x.club].n, k:sterKlasse(x), score:Math.round(x.basis + 9 + (stand(1)[0] === x.club || (CLUBS[x.club].gast && CLUBS[x.club].gast.rang === 1) ? GB_PRIJS.kamp : 0) + (clw === x.club ? GB_PRIJS.cl : 0))})));
  alle.push({naam:sp.naam, club:los ? 'zonder club' : club().n, k:o, score:mijn, jij:true});
  alle.sort((x, y) => y.score - x.score || (x.jij ? -1 : 1));
  // (de 30 genomineerden zoals het er nu voor staat; sta jij er niet bij, dan is plek 0)
  const lijst = nomineer(alle).filter(x => !x.jij || mijn > 0), plek = lijst.findIndex(x => x.jij) + 1, grens = lijst[lijst.length - 1].score, nogNom = plek ? 0 : Math.max(1, grens - mijn + 1), top = lijst[0].jij ? lijst[1] : lijst[0], gat = Math.max(0, top.score - mijn + 1);
  // Wat levert wat op (met jouw niveau erbij)
  const f = gbFactor(t), lf = landFactor(), r1 = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const tips = [];
  if (verwacht < MIN) tips.push(sp.blessure > 0 ? `Door je blessure haal je de ${MIN} wedstrijden niet meer die je minstens moet spelen (nu ${wed}). Dit seizoen tel je niet mee.` : `Je haalt de ${MIN} wedstrijden niet meer die je minstens moet spelen (nu ${wed}). Dit seizoen tel je niet mee.`);
  else if (wed < MIN) tips.push(`Speel minstens ${MIN} wedstrijden: nu ${wed}. Anders tel je niet mee.`);
  if (sp.blessure > 0 && verwacht >= MIN) tips.push(`Je bent nog ${sp.blessure} ${sp.blessure === 1 ? 'week' : 'weken'} geblesseerd: die wedstrijden tellen niet mee in je verwachting.`);
  if (t > 1) tips.push(`In de ${DIVS[t]} telt je seizoen maar voor ${Math.round((GB_NIVEAU[t] ?? 0) * 100)}%. Speel in de hoogste competitie (${DIVS[1]}) om echt mee te doen.`);
  if (lf < 1){ const R = landenRanking().find(x => x.land === thuisLand()); tips.push(`De competitie van ${thuisLand()} is ${R ? `de ${R.plek}e van Europa` : 'niet een van de sterkste'}: daar telt je seizoen voor ${Math.round(lf * 100)}%. In de drie sterkste competities telt het helemaal.`); }
  if (f > 0){
    tips.push(`Elke 0,1 hoger gemiddeld cijfer: +${r1(GB_CIJFER / 10 * f)} punten${gem !== null ? ` (nu ${c1(gem)})` : ''}.`);
    tips.push(`Elke goal +${r1(GB_GOAL * f)}, elke assist +${r1(GB_ASSIST * f)}.`);
    if (GB_NUL[sp.pos]) tips.push(`Elke wedstrijd zonder tegengoal: +${r1(GB_NUL[sp.pos] * f)}.`);
    tips.push(`Speler van het Seizoen worden: +${r1(GB_PRIJS.svs * f)}. Topscorer: +${r1(GB_PRIJS.ts * f)}. Meeste assists: +${r1(GB_PRIJS.as * f)}.`);
    if (!kamp) tips.push(`Kampioen worden: +${r1(GB_PRIJS.kamp * f)}.`);
    if (!mb.cl) tips.push(`De ${cupNaam('cl')} winnen: +${r1(GB_PRIJS.cl)}. De ${cupNaam('eur')}: +${r1(GB_PRIJS.eur)}. De beker: +${r1(GB_PRIJS.beker * f)}.`);
    tips.push('Een sterk WK of EK in de zomer levert tot 35 punten op voor het seizoen erna.');
    tips.push('Je klasse telt maar een klein beetje: de jury kijkt vooral naar je seizoen en je prijzen.');
  }
  // Wat veranderde er sinds vorige week (ten opzichte van de momentopname van een week eerder)
  const V = S.ss.gbVorig, verschil = [];
  if (V && gem !== null){
    for (const r of onderdelen.rij){ const oud = (V.rij.find(x => x.k === r.k) || {v:0}).v, d = r.v - oud; if (Math.abs(d) < 1) continue;
      const waarom = r.k === 'cijfer' ? `je gemiddelde ging van ${c1(V.gem)} naar ${c1(gem)}` : r.k === 'goals' ? (d < 0 ? 'je scoorde minder dan je gemiddelde, dus je doorgerekende goals dalen' : 'je scoorde, dus je doorgerekende goals stijgen')
        : r.k === 'assists' ? (d < 0 ? 'minder assists dan je gemiddelde' : 'je gaf assists') : r.k === 'kamp' ? (d < 0 ? 'je staat niet meer bovenaan' : 'je staat nu bovenaan') : r.k === 'klasse' ? 'je klasse veranderde' : r.k === 'ts' ? 'je staat nu bovenaan bij de topscorers' : r.k === 'as' ? 'je hebt nu de meeste assists' : '';
      verschil.push({l:GB_NAAM[r.k] || r.k, d, waarom}); }
    for (const x of V.rij) if (!onderdelen.rij.some(r => r.k === x.k) && Math.abs(x.v) >= 1) verschil.push({l:GB_NAAM[x.k] || x.k, d:-x.v, waarom:''});
  }
  return {lijst, plek, nogNom, ik:{naam:sp.naam, club:los ? 'zonder club' : club().n, k:o, score:mijn, jij:true}, mijn, gat, top, tips, prognose:{g:gP, a:aP}, telt:wed >= MIN, onderdelen, verschil, delta:V && gem !== null ? mijn - V.mijn : null};
}
// Elke week een momentopname, zodat je ziet wat er veranderde
export function gbMoment(){
  const sp = S.sp; if (!sp || S.trainer || sp.clubloos || sp.o23 || !S.ss || !S.ss.c) return;
  const gem = gemCijfer(); if (gem === null){ S.ss.gbNu = null; return; }
  const R = goudenBalStand(); S.ss.gbVorig = S.ss.gbNu || null; S.ss.gbNu = {mijn:R.mijn, gem, rij:R.onderdelen.rij.map(r => ({k:r.k, v:r.v}))};
}
