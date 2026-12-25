import { huurIndrukBijTerugkeer } from '../wedstrijd/huurduel.js';
import { hoogtepunt } from './hoogtepunten.js';
import { S, club, mod, ovr, seizoenLabel, tmp } from '../../core/state.js';
import { sterrenNa } from '../wedstrijd/opdrachten.js';
import { seizoenDeel } from '../seizoen/seizoen.js';
import { clamp, pick, randInt, rnd, shuffle } from '../../core/utils.js';
import { CLUBS, LAAGSTE, POS, clubsLand, divClubs, weekFactor } from '../../data/gegevens.js';
import { SPEEL_LANDEN, thuisLand } from '../../data/landen.js';
import { isBuitenland, vreemdeClub, winterInhalen, wisselLand } from '../transfers/buitenland.js';
import { startBuitenland, thuis as thuisStart } from '../prive/buitenland-leven.js';
import { fixture, simGoals } from '../competitie/competitie.js';
import { selectie, speelRonde } from '../competitie/spelers.js';
import { o23CompRonde } from './o23-competitie.js';
import { KRANTEN, reeks } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { topBonus } from '../prive/sponsors.js';
import { startStatus, statusNiveau } from './status.js';
import { sluitVenster } from '../transfers/transfers.js';
import { agentReset } from '../transfers/zaakwaarnemer.js';
import { focusNaWedstrijd } from '../wedstrijd/focus.js';
import { onderwijsCoach, planWedstrijd, verderSpelen } from '../wedstrijd/wedstrijd.js';
import { leeftijdGroei, verhoog } from '../week.js';
import { staminaNaWedstrijd } from '../wedstrijd/stamina.js';
import { talentNaWedstrijd } from './talent.js';
import { teamKracht } from '../team/kleedkamer.js';
import { ik } from '../../core/geslacht.js';
import { vriendInSelectie } from './journey.js';
import { nieuwBijClub } from '../transfers/vertrek.js';
import { zetPartnerVraag } from '../prive/partner-huur.js';

/* ===================== O23 en verhuur ===================== */
export const gemiddelde = l => l.reduce((a, b) => a + b, 0) / l.length;
export const fmt1 = v => v.toFixed(1).replace('.', ',');
// Na elke wedstrijd met het eerste elftal: houdt een slechte reeks bij. Eerst een waarschuwing, daarna de O23
// Niet eindeloos heen en weer: haalde de trainer je terug uit de O23, dan blijf je dit seizoen en het volgende bij het eerste elftal
// van die club. Gaat het weer mis, dan zak je naar de bank (en mag je in de volgende transferperiode op huurbasis weg: huurNodig).
// sp.o23Terug = {club (naam), jaar, bank (het seizoen waarin je op de bank belandde)}
export function o23Voorbij(){
  const sp = S.sp, c = club().n; let T = sp.o23Terug;
  // (oude opslag: dit seizoen al eens teruggehaald, dat staat in je loopbaan)
  if (!T && (S.car.hist || []).includes(`${seizoenLabel()}: teruggehaald bij de selectie van ${c}`)) T = sp.o23Terug = {club:c, jaar:S.jaar};
  return T && T.club === c && S.jaar <= T.jaar + 1 ? T : null;
}
export function checkO23(){
  const sp = S.sp, M = S.M;
  if (sp.huur) return null; // niet tijdens een huurperiode
  const r = sp.recent = (sp.recent || []).concat(M.cijfer).slice(-5);
  const slecht = r.filter(c => c < 6).length, g5 = gemiddelde(r);
  if (slecht <= 1 || g5 >= 6.5) sp.gewaarschuwd = false;
  if (statusNiveau() > 2) return null; // fanfavorieten en aanvoerders zakken eerst in status
  // Een jonge speler (onder de 21): de club is geduldig. Net doorgestroomd uit de O23 word je de eerste 12 wedstrijden niet teruggezet,
  // daarna alleen bij een echt slechte reeks (4 van de 5 onder de 6, gemiddeld onder de 5,8), en niet zolang je klasse in de buurt
  // blijft van wat de club van je verwacht (o23Drempel): dan is het een dipje, en zak je alleen in status. Een talent mag fouten maken
  const jong = (sp.leeftijd || 0) < 21; if (jong && sp.doorWed != null) sp.doorWed++;
  if (jong && (sp.doorWed ?? 99) <= 12) return null;
  if (jong){ const D = o23Drempel(); if (D.nodig != null && D.o >= D.nodig - 2) return null; }
  // Echt een slechte reeks: minstens 3 van de laatste 5 onder de 6 én gemiddeld onder de 6.
  // Altijd eerst een waarschuwing; pas bij de volgende slechte wedstrijd ga je naar de O23
  const reeks = jong ? slecht >= 4 && g5 < 5.8 : slecht >= 3 && g5 < 6;
  const T = o23Voorbij();
  if (T){
    if (!reeks || M.cijfer >= 6 || T.bank === S.jaar) return null;
    T.bank = S.jaar; sp.status = Math.min(sp.status, 20); sp.vert = Math.min(sp.vert, 40); sp.recent = []; sp.gewaarschuwd = false; sp.statusNiveau = statusNiveau(); mod('moraal', -4);
    return 'Het loopt weer niet. De trainer zet je op de bank, maar je gaat niet terug naar de O23. Speel je goed als je invalt, dan verdien je je plek terug.' + (nieuwBijClub() || (sp.leeftijd || 0) < 18 ? '' : ' Je mag in de volgende transferperiode ook op huurbasis weg.');
  }
  if (sp.gewaarschuwd && M.cijfer < 6 && reeks) return naarO23();
  if (reeks && !sp.gewaarschuwd){
    sp.gewaarschuwd = true;
    return `Waarschuwing van de trainer: dit was je ${slecht}e slechte wedstrijd van de laatste ${r.length}. Nog zo'n wedstrijd en je gaat terug naar de O23.`;
  }
  return null;
}
export function naarO23(){
  const sp = S.sp;
  sp.o23 = {cijfers:[], g:0, a:0, gezakt:true}; // (gezakt: je speelde al in het eerste, en moet je bij de O23 opnieuw bewijzen)
  sp.status = Math.min(sp.status, 10); sp.vert = Math.min(sp.vert, 35); sp.recent = []; sp.gewaarschuwd = false;
  sp.statusNiveau = statusNiveau();
  mod('moraal', -10);
  S.car.hist.push(`${seizoenLabel()}: teruggezet naar de O23 van ${club().n}`);
  krantMelding(`${sp.naam} teruggezet naar de O23`, `De trainer van ${club().n} is niet tevreden over ${ik.zijn} vorm. Bij de O23 moet ${ik.hij} zich opnieuw bewijzen.`);
  return `De trainer is klaar met je slechte wedstrijden: je gaat terug naar de O23 van ${club().n}. Laat je daar zien, dan haalt hij je terug.`;
}
export const O23_EIS = 'Speel bij de O23 een paar weken goed (gemiddeld een 7,0) en zorg dat je klasse in de buurt komt van de basisspelers van het eerste elftal. Dan krijg je je kans in de selectie, ook als je nog geen 18 bent.';
// Je zaakwaarnemer laten zoeken naar een club waar je wél in het eerste elftal past (in de volgende transferperiode)
export function o23Zoeken(){
  const sp = S.sp; if (!sp.o23 || sp.o23.zoek) return;
  sp.o23.zoek = true; mod('vert', -3);
  S.week.tekst.push('Je belt je zaakwaarnemer: je wilt echte wedstrijden spelen. Hij gaat op zoek naar een club waar je meteen bij het eerste elftal hoort. In de volgende transferperiode hoor je wat hij gevonden heeft. Je trainer is er niet blij mee (vertrouwen −3).');
}
// Hoe ver ben je nog van het eerste elftal? (weekscherm: het O23-blok)
export function o23Afstand(){
  const D = o23Drempel(), O = S.sp.o23, c = (O && O.cijfers) || [], n = O && O.gezakt && D.lft >= 21 ? 3 : 5, gem = c.length ? gemiddelde(c.slice(-n)) : null;
  return {...D, tekort:Math.max(0, D.nodig - D.o), gem, n, vormOk:c.length >= n && gem >= 7};
}
// Ben je goed genoeg voor het eerste elftal? Niet je cijfers bij de O23 (daar speel je tegen leeftijdsgenoten van je eigen niveau),
// maar je klasse tegen die van de basisspelers op jouw linie: je moet in de buurt komen van de zwakste van hen. En de club is geduldig
// met een jonkie: nooit voor je 16e, op je 16e alleen als je al beter bent dan die basisspeler (een uitzonderlijk talent), vanaf je 17e tot 1 punt eronder (vanaf je 21e 4)
const LINIE = {SPITS:'A', MID:'M', VERD:'V', KEEPER:'K'};
export function o23Drempel(){
  const sp = S.sp; let sel = []; try { sel = (selectie(sp.club) || []).filter(x => !x.jij && x.n !== sp.naam && !(x.bles > 0)); } catch (e){}
  const basis = sel.filter(x => x.basis && x.k != null), lijn = basis.filter(x => x.pos === LINIE[sp.pos]), l = (lijn.length ? lijn : basis).map(x => x.k).sort((a, b) => a - b);
  // (een opgevuld jeugdspelertje in de basis telt niet als maatstaf: nooit lager dan de clubsterkte min 6)
  const ref = Math.max(l.length ? l[0] : club().s - 4, club().s - 6), lft = sp.leeftijd || 0;
  // (onder de 18 kan het ook, maar alleen als je echt goed genoeg bent: minstens zo goed als de zwakste basisspeler op jouw plek)
  return {ref, nodig: lft < 17 ? ref : lft < 18 ? ref - 1 : lft < 21 ? ref - 3 : ref - 5, lft, o:ovr(sp)};
}
// Klaar voor het eerste? (een teruggezette prof van 21+: na 3 wedstrijden met een 7,0 of 2 met een 7,6; een jonge speler: na 5 met een 7,0)
export function o23Klaar(){
  const sp = S.sp, O = sp.o23, c = O.cijfers, D = o23Drempel();
  const vorm = O.gezakt && (sp.leeftijd || 0) >= 21 ? (c.length >= 3 && gemiddelde(c.slice(-3)) >= 7) || (c.length >= 2 && gemiddelde(c.slice(-2)) >= 7.6) : c.length >= 5 && gemiddelde(c.slice(-5)) >= 7;
  return {vorm, klasse: D.nodig != null && D.o >= D.nodig, D};
}
export function terugUitO23(){
  const sp = S.sp, gezakt = !!(sp.o23 && sp.o23.gezakt);
  sp.o23 = null; sp.status = Math.max(sp.status, gezakt ? 20 : 14); sp.vert = Math.max(sp.vert, 48); sp.recent = []; sp.gewaarschuwd = false;
  sp.doorWed = (sp.leeftijd || 0) < 21 ? 0 : null; // (de wedstrijden sinds je terugkeer in de selectie: checkO23)
  sp.statusNiveau = statusNiveau();
  mod('moraal', 8);
  if (!gezakt){
    S.car.hist.push(`${seizoenLabel()}: doorgestroomd van de O23 naar het eerste elftal van ${club().n}`);
    krantMelding(`${sp.naam} stroomt door naar het eerste van ${club().n}`, `Na een leerzame periode bij de O23 is ${ik.hij} volgens de trainer klaar voor de stap naar het eerste elftal.`);
    return `Je bent klaar voor de volgende stap! De trainer haalt je van de O23 naar de selectie van het eerste elftal van ${club().n}. Je begint als bankspeler.`;
  }
  S.car.hist.push(`${seizoenLabel()}: teruggehaald bij de selectie van ${club().n}`);
  sp.o23Terug = {club:club().n, jaar:S.jaar};
  return `Je hebt je bewezen bij de O23! De trainer haalt je terug bij de selectie van ${club().n}. Je begint als bankspeler, en je hoeft dit seizoen en volgend seizoen niet terug naar de O23.`;
}
// Een O23-wedstrijd: jij speelt bij de O23, het eerste elftal speelt tegelijk zonder jou
export function startO23(){
  const sp = S.sp, c = club(), fx = fixture(S.ronde), opp = CLUBS[fx.opp];
  const [a, b] = simGoals(c.s, opp.s, fx.thuis);
  // O23-teams bestaan uit jonge spelers van ongeveer jouw niveau (de O23 van een sterkere club is iets beter).
  // Ben je zelf al goed (een teruggezette prof), dan zijn ze hooguit zo sterk als het eerste elftal min 8
  const o = ovr(sp), o23 = (s, d) => Math.round(Math.min(s - 8, o + d + (s - 66) * .25));
  const wijS = o23(c.s, -3), oppS = o23(opp.s, -8 + randInt(-1, 1)), thuis = !!fx.thuis; // (zelfde thuis/uit als in het programma)
  const T = teamKracht(wijS, {speelt:true, thuis, bonus:false}), O = oppS + (thuis ? 0 : 2);
  const M = {o23:true, eerste:{us:a, them:b, opp:fx.opp, thuis:fx.thuis}, oppS, wij:`${c.n} O23`, zij:`${opp.n} O23`, thuis, rol:'basis', us:0, them:0, min:0, ev:[], idx:0, log:[], cijfer:sp.pos === 'VERD' || sp.pos === 'KEEPER' ? 6.3 : 6.0, goals:0, assists:0, geel:false, rood:false, pending:null, klaar:false};
  S.M = M;
  { const r = onderwijsCoach(); if (r) M.log.push(r); }
  planWedstrijd(M, T, O);
  M.log.push({m:"1'", t:'Aftrap bij de O23, op een bijveld met een handjevol toeschouwers. Hier moet je het laten zien.', k:''});
  S.fase = 'match';
  verderSpelen();
}
export function eindeO23(){
  const sp = S.sp, M = S.M, E = M.eerste, O = sp.o23;
  M.klaar = true;
  if (M.us > M.them) M.cijfer += .3; else if (M.us < M.them) M.cijfer -= .3;
  if ((sp.pos === 'VERD' || sp.pos === 'KEEPER') && M.them === 0) M.cijfer += sp.pos === 'KEEPER' ? .7 : .5; // (de nul gehouden)
  M.cijfer = Math.round(clamp(M.cijfer, 3, 10) * 10) / 10;
  sp.vorm = clamp(sp.vorm * .5 + (M.cijfer - 6.5) * .7, -3, 3);
  staminaNaWedstrijd(M);
  mod('vert', (M.cijfer - 6.5) * 3);
  O.cijfers.push(M.cijfer); O.g += M.goals; O.a += M.assists;
  // (de O23-cijfers van dit seizoen apart: S.ss telt alleen het eerste elftal, de zijbalk en het weekscherm tonen allebei)
  const Z = S.ss.o23 = S.ss.o23 || {wed:0, g:0, a:0, c:[]}; Z.wed++; Z.g += M.goals || 0; Z.a += M.assists || 0; Z.c.push(M.cijfer);
  try { o23CompRonde(E.opp, M.us, M.them, M.thuis); } catch (e){ console.error('o23-competitie', e); } // (de O23-stand: o23-competitie.js)
  focusNaWedstrijd(M);
  M.bonus = topBonus(M); sterrenNa(M); // (de wedstrijddoelen: opdrachten.js)
  M.groei = null;
  if (M.cijfer >= 7 && rnd() < .25 * weekFactor() * leeftijdGroei()){
    const w = POS[sp.pos].w, keys = Object.keys(w); let r = rnd(), k = keys[0];
    for (const kk of keys){ r -= w[kk]; if (r <= 0){ k = kk; break; } }
    if (ovr(sp) < sp.pot + 3){ verhoog(k, 1); M.groei = k; }
  }
  M.talent = rnd() < weekFactor() ? talentNaWedstrijd(M.cijfer) : null;
  // Het eerste elftal speelde ook
  speelRonde(S.ronde, E.us, E.them);
  const eUit = E.us > E.them ? 'W' : E.us < E.them ? 'V' : 'G', eStand = E.thuis ? `${E.us}-${E.them}` : `${E.them}-${E.us}`;
  (S.ss.uitslagen = S.ss.uitslagen || [])[S.ronde] = {r:eUit, s:`${eStand} tegen ${CLUBS[E.opp].n}`, mee:false, opp:E.opp, thuis:E.thuis};
  M.eersteTekst = `Het eerste elftal van ${club().n} speelde ondertussen ${eStand} tegen ${CLUBS[E.opp].n} (${eUit === 'W' ? 'gewonnen' : eUit === 'V' ? 'verloren' : 'gelijk'}).`;
  // Naar het eerste elftal? Goede cijfers alleen zijn niet genoeg: je klasse moet ook in de buurt komen van de basisspelers
  const c = O.cijfers, K = o23Klaar(), D = K.D, n = O.gezakt && (sp.leeftijd || 0) >= 21 ? 3 : 5;
  if (K.vorm && K.klasse) M.o23Tekst = terugUitO23();
  else if (K.vorm && D.lft < 18) M.o23Tekst = `De trainer is tevreden over je vorm. Onder de 18 haalt hij je alleen naar het eerste elftal als je minstens zo goed bent als de zwakste basisspeler op jouw plek: klasse ${D.nodig} (je hebt ${D.o}).`;
  else if (K.vorm) M.o23Tekst = `De trainer is tevreden over je vorm, maar vindt je nog niet klaar voor het eerste elftal: je klasse (${D.o}) moet dichter bij die van de basisspelers op jouw plek komen. Je hebt minstens ${D.nodig} nodig.`;
  else if (c.length < n) M.o23Tekst = `Je cijfers bij de O23: ${c.map(fmt1).join(' · ')}. ${O23_EIS}`;
  else if (D.nodig != null && D.o < D.nodig) M.o23Tekst = `Gemiddeld over je laatste ${n} O23-wedstrijden: ${fmt1(gemiddelde(c.slice(-n)))}. Je hebt een 7,0 nodig, en je klasse (${D.o}) moet naar minstens ${D.nodig}.`;
  else M.o23Tekst = `Gemiddeld over je laatste ${n} O23-wedstrijden: ${fmt1(gemiddelde(c.slice(-n)))}. Je hebt een 7,0 nodig.`;
  const o = ovr(sp); if (o > S.car.maxOvr) S.car.maxOvr = o;
  S.fase = 'matchEnd';
}
// Huur: alleen voor profs vanaf 18 jaar die bij de O23 zitten of het hele seizoen slecht spelen
export function huurNodig(){
  const sp = S.sp;
  if (sp.huur || nieuwBijClub() || (sp.leeftijd || 0) < 18) return false; // (je eerste jaar bij een nieuwe club verhuurt die je niet, en een speler onder de 18 ook niet)
  if (sp.o23) return true;
  { const T = o23Voorbij(); if (T && T.bank === S.jaar && statusNiveau() < 2) return true; } // (op de bank beland na je terugkeer uit de O23)
  if (!(S.ss.c.length >= 5 && gemiddelde(S.ss.c) < 6.2)) return false;
  // Een slechte periode, maar je bent een van de dragende spelers: dan verhuurt je club je niet. Een aanvoerder, fanfavoriet of
  // clublegende (net als bij de O23: die zakken eerst in status), of een van de drie beste spelers van de selectie
  if (statusNiveau() > 2) return false;
  const beter = (selectie(sp.club) || []).filter(x => (x.k || 0) > ovr(sp)).length;
  return beter >= 3;
}
// Huuropties: {club, land?}. Twee clubs uit je eigen land, en vanaf je 18e meestal ook een club uit het buitenland
export function huurClubs(){
  const eigen = club();
  let kand = (eigen.t < LAAGSTE ? divClubs(eigen.t + 1) : []).concat(divClubs(eigen.t).filter(i => i !== S.sp.club && CLUBS[i].s <= eigen.s - 6));
  // (in de laagste league, bij een van de zwakkere clubs: dan elke club die iets zwakker is)
  if (!kand.length) kand = divClubs(eigen.t).filter(i => i !== S.sp.club && CLUBS[i].s < eigen.s);
  const uit = shuffle(kand).slice(0, 2).map(id => ({club:id}));
  // (zelf gevraagd, of er is geen club in eigen land: altijd een buitenlandse optie)
  const bl = S.sp.leeftijd >= 18 && (!uit.length || rnd() < (S.sp.huurWens ? 1 : .6)) ? buitenlandseHuur() : null; if (bl) uit.push(bl);
  return uit;
}
// Een club in een ander land: zwakker dan je eigen club, maar van jouw niveau (daar speel je)
function buitenlandseHuur(){
  const o = ovr(S.sp), eigen = club(), land = pick(SPEEL_LANDEN.filter(l => l !== thuisLand())), kand = [];
  for (let id = 8; id < clubsLand(land); id++){ const c = vreemdeClub(land, id); if (c.t >= 1 && c.s <= eigen.s - 4 && c.s >= o - 6) kand.push([id, Math.abs(c.s - (o + 2))]); }
  if (!kand.length) return null;
  return {club:pick(kand.sort((a, b) => a[1] - b[1]).slice(0, 3))[0], land};
}
// Je eigen club tijdens een huurperiode (in het buitenland staat die niet in CLUBS: daar hoort het nummer bij een andere club)
export function huurOuder(){
  const h = S.sp.huur; if (!h) return club();
  return h.ouderLand && h.ouderLand !== thuisLand() ? {n:h.ouderNaam, t:h.ouderT, s:h.ouderS} : CLUBS[h.ouder];
}
export function gaHuren(x){
  const o = typeof x === 'number' ? {club:x} : x, sp = S.sp, V = S.venster, oc = club(), ouder = {n:oc.n, t:oc.t, s:oc.s}, bl = isBuitenland(o), krant = KRANTEN[ouder.t];
  if (V.agentBod != null) agentReset('Je koos voor een huurperiode. Zeg het maar als je daarna een nieuw doel hebt.');
  seizoenDeel(); // (een huurperiode vanaf de winter)
  sp.huur = {ouder:sp.club, ouderLand:thuisLand(), ouderNaam:ouder.n, ouderT:ouder.t, ouderS:ouder.s, clubWed:sp.clubWed, clubSz:sp.clubSz, status:sp.status, legende:sp.legendeHier, cijfers:[],
    ...(bl ? {bl:sp.buitenland || null, heimwee:sp.heimwee || 0} : {})}; // (na de huur weer zoals het was)
  zetPartnerVraag(false, o.club); // (gaat je partner mee? partner-huur.js)
  if (bl) wisselLand(o.land); // (daarna hoort het clubnummer bij een club in dat land: ouder is een kopie)
  const naam = CLUBS[o.club].n, waar = bl ? ` in ${o.land}` : '';
  sp.o23 = null; sp.recent = []; sp.gewaarschuwd = false;
  sp.club = o.club; sp.clubWed = 0; sp.clubSz = 0; sp.legendeHier = false; sp.status = 38; sp.vert = 55; sp.sindsTransfer = 0;
  tmp.ondertekening = {clubId:o.club, huur:true}; // de animatie (contract tekenen), als huurling
  sp.statusNiveau = statusNiveau();
  mod('moraal', 5);
  S.car.clubs.push({club:o.club, van:S.jaar, huur:true, land:thuisLand(), n:naam});
  S.car.hist.push(`${seizoenLabel()}: verhuurd door ${ouder.n} aan ${naam}${bl ? ` (${o.land})` : ''}`);
  krantMelding(`${ouder.n} verhuurt ${sp.naam} aan ${naam}${bl ? ` uit ${o.land}` : ''}`, `Bij ${naam} moet ${ik.hij} speeltijd krijgen. In de zomer keert ${ik.hij} terug.`, krant);
  let tekst = `Je bent verhuurd aan ${naam}${waar} tot het einde van het seizoen. Hier krijg je speeltijd. Laat zien wat je kan!`;
  if (bl){ const t = startBuitenland(o.land); if (t) tekst += ' ' + t; if (V.soort === 'winter') tekst += ' ' + winterInhalen(); }
  S.verhuisTekst = tekst;
  hoogtepunt('transfer', {club:naam, oud:ouder.n, huur:true, buitenland:bl}, true); // (hoogtepunten.js)
  sluitVenster();
}
// Einde huurperiode (zomer): terug naar je eigen club, met een plek die past bij hoe je het deed
export function terugVanHuur(){
  const sp = S.sp, h = sp.huur, huurId = sp.club, huurNaam = club().n, huurLand = thuisLand(), weg = !!h.ouderLand && h.ouderLand !== huurLand;
  // Hoe het was bij de huurclub: koopt die je (de koopoptie), dan blijf je daar en hoef je niet opnieuw te beginnen
  // (je status, je wedstrijden, en in het buitenland je leven daar: transfers.js wissel)
  sp.huurStaat = {club:huurId, status:sp.status, clubWed:sp.clubWed, clubSz:sp.clubSz, ...(weg ? {land:huurLand, bl:sp.buitenland || null, heimwee:sp.heimwee || 0} : {})};
  const praten = zetPartnerVraag(true, h.ouder); // (leerde je je partner hier kennen: gaat die mee terug? partner-huur.js)
  // Een huurperiode in het buitenland: terug naar je eigen land (taal en heimwee weer zoals vóór de huur)
  if (weg){ wisselLand(h.ouderLand); sp.buitenland = h.bl || null; sp.heimwee = h.heimwee || 0; }
  const ouder = CLUBS[h.ouder], c = h.cijfers, g = c.length ? gemiddelde(c) : null;
  sp.club = h.ouder; sp.huur = null; sp.o23 = null; sp.recent = []; sp.gewaarschuwd = false;
  sp.clubWed = h.clubWed; sp.clubSz = h.clubSz; sp.legendeHier = h.legende; sp.sindsTransfer = 10; sp.huurTerug = true; // (geen 'eerste seizoen' meer bij je eigen club)
  vriendInSelectie(); // je jeugdvriend(in) bij je eigen club: weer in de selectie (journey.js)
  let tekst;
  // Een goede huurperiode maakt je nog geen basisspeler bij je eigen club: je komt terug als bankspeler die dicht tegen een
  // basisplaats aan zit (een jonkie stond eerst nog onderaan). Alleen als je klasse echt goed genoeg is voor de club (die je
  // dan ook bij een gewone overstap als vaste waarde zou zien), begin je meteen in de basis
  const kanBasis = startStatus(h.ouder) >= 35, D = o23Drempel();
  // Een jonge speler die nog lang niet goed genoeg is voor het eerste elftal (o23Drempel): die gaat niet op de bank zitten om daarna
  // weer teruggezet te worden, maar sluit weer aan bij de O23 (en kan van daaruit opnieuw verhuurd worden)
  if (sp.leeftijd < 23 && (D.nodig == null || D.o < D.nodig)){ sp.o23 = {cijfers:[], g:0, a:0}; sp.status = Math.min(h.status, 10); sp.vert = g !== null && g >= 6.4 ? 50 : 40;
    tekst = g !== null ? `Je speelde bij ${huurNaam} gemiddeld een ${fmt1(g)}. Voor het eerste elftal van ${ouder.n} ben je nog niet goed genoeg (je klasse is ${D.o}, de trainer wil minstens ${D.nodig ?? D.ref}): je sluit weer aan bij de O23.`
      : `Voor het eerste elftal van ${ouder.n} ben je nog niet goed genoeg (je klasse is ${D.o}, de trainer wil minstens ${D.nodig ?? D.ref}): je sluit weer aan bij de O23.`; }
  else if (g !== null && g >= 7){ sp.status = kanBasis ? Math.max(h.status, 38) : Math.max(h.status, Math.min(34, Math.max(h.status + 14, 26))); sp.vert = 55;
    tekst = kanBasis ? `Je huurperiode bij ${huurNaam} was een succes (gemiddeld ${fmt1(g)}). ${ouder.n} haalt je terug en rekent op je.` : `Je huurperiode bij ${huurNaam} was een succes (gemiddeld ${fmt1(g)}). Terug bij ${ouder.n} zit je dicht tegen een basisplaats aan, maar die moet je hier nog verdienen.`; }
  else if (g !== null && g >= 6.4){ sp.status = Math.max(h.status, Math.min(24, h.status + 6)); sp.vert = 45; tekst = `Je speelde redelijk bij ${huurNaam} (gemiddeld ${fmt1(g)}). Terug bij ${ouder.n} moet je knokken voor een basisplaats.`; }
  else { sp.status = Math.min(h.status, 12); sp.vert = 30; tekst = `Je huurperiode bij ${huurNaam} liep niet goed${g !== null ? ` (gemiddeld ${fmt1(g)})` : ''}. ${ouder.n} is nog niet overtuigd.`; }
  sp.statusNiveau = statusNiveau();
  tekst += huurIndrukBijTerugkeer(h); sp.statusNiveau = statusNiveau(); // (hoe je het deed tegen je eigen club: huurduel.js)
  S.car.hist.push(`${seizoenLabel()}: terug van huur bij ${huurNaam} naar ${ouder.n}`);
  if (weg) tekst = `${h.ouderLand === thuisStart() ? 'Terug thuis' : `Terug in ${h.ouderLand}`} na een seizoen in ${huurLand}. ` + tekst;
  if (praten) tekst += ` ${sp.relatie.naam} woont nog in de buurt van ${huurNaam}. Als je daar weggaat, moeten jullie praten.`;
  // Wat wil je eigen club? Ging het goed of redelijk: terug in de selectie. Zo niet: opnieuw verhuren (nog een lang contract)
  // of verkopen (je contract loopt bijna af). En ging het heel goed, dan wil de huurclub je kopen (een koopoptie)
  const oordeel = g === null || g >= 6.4 ? 'terug' : (sp.contract ?? 0) >= 2 ? 'verhuur' : 'verkoop';
  if (oordeel === 'verhuur') tekst += ` Er is nu geen plek voor je in de selectie. Je contract loopt nog ${sp.contract} jaar, dus ${ouder.n} verhuurt je opnieuw.`;
  if (oordeel === 'verkoop') tekst += ` ${ouder.n} wil verder zonder jou en zet je op de transferlijst.`;
  // (zei je in de pers dat je wilt blijven, dan wil de huurclub je al bij een iets lager gemiddelde kopen)
  const koopVanaf = h.blijfWens ? 6.6 : 7;
  if (h.blijfWens && g !== null && g >= koopVanaf && g < 7 && c.length >= 5) tekst += ` ${huurNaam} weet dat je wilt blijven, en wil je graag kopen.`;
  return {tekst, oordeel, koop: g !== null && g >= koopVanaf && c.length >= 5 ? {club:huurId, ...(weg ? {land:huurLand} : {})} : null};
}
