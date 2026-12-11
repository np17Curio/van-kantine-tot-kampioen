import { S, seizoenLabel } from '../../core/state.js';
import { clamp, pick, randInt, rnd, shuffle } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS, LAAGSTE, WINTER, divClubs, geldF } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { NAMEN_LAND } from '../../data/namen-land.js';
import { simGoals } from '../competitie/competitie.js';
import { VOORL, landNaam, selectie, speelRonde, stand } from '../competitie/spelers.js';
import { KRANTEN, metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { stuurBericht } from '../telefoon.js';
import { CONT_TOERNOOI, TW_PAREN, alleLanden, lidw, tLand, toernooiSoort } from '../interlands/toernooi.js';
import { kinderen } from '../prive/gezin.js';
import { kindProf, kindVoetbalWeek } from '../prive/kindvoetbal.js';
import { eigenaarPriveWeek, toonPriveEvent } from '../prive/prive-na-carriere.js';
import { bepaalPromotie, voerPromotieUit } from '../seizoen/kampioen.js';
import { nieuweTabellen } from '../speler/status.js';
import { matenSeizoen } from '../team/maten.js';
import { vreemdeClub } from '../transfers/buitenland.js';
import { coach } from './loopbaan.js';
import { verhuurBijVertrek } from './verhuur.js';
import { stopTrainer, trainerAndereClub, trainerRep } from '../trainer.js';
import { ik, team } from '../../core/geslacht.js';

/* ===================== Trainer: bondscoach worden ===================== */
// Na een paar sterke seizoenen als hoofdtrainer belt de bond van je land. Bondscoach is een fulltime baan: je club laat je achter.
// Een jaar als bondscoach: een selectie (met twijfelgevallen en misschien je eigen kind), drie interlands in het najaar en drie
// in het voorjaar (kwalificatie als er in de zomer een eindtoernooi is), en dan het toernooi: poule en knock-out, met per
// wedstrijd een peptalk, een tactiek en bij strafschoppen de vraag wie de vijfde neemt. Alles staat in S.bondscoach (B).

export const B0 = () => S.bondscoach;
export const isBondscoach = () => !!(S.bondscoach && S.bondscoach.actief);
const vrouwen = () => S.wereld === 'v';
const r1k = x => Math.round(x / 1000) * 1000;
const T0 = () => S.trainer;

// ---------- Het aanbod ----------
// Aan het einde van een seizoen als hoofdtrainer (trainer.js trainerSeizoenEinde): genoeg seizoenen, een grote naam en prijzen
export function bondsAanbodCheck(){
  const T = T0(); if (!T || T.o23 || T.ontslag || T.gestopt || isBondscoach()) return null;
  const rep = T.rep ?? trainerRep(), sz = coach().hoofdSz || 0, prijzen = (T.prijzen || []).length, N = S.bondsNee;
  if (sz < 3 || rep < 60 || !prijzen || S.sp.leeftijd > 66) return null;
  if (N && S.jaar < N.tot) return null;
  if (rep < 70 && prijzen < 3 && rnd() < .5) return null;
  const land = thuisLand();
  S.bondsAanbod = {land, jaar:S.jaar, salaris:bondsSalaris(rep), beslist:false};
  stuurBericht({van:`Bond ${land}`, tekst:`Goedemiddag, met de voorzitter van de bond van ${land}. We zoeken een nieuwe bondscoach en uw naam staat bovenaan ons lijstje. Kunnen we praten?`, soort:'overig', icoon:'📞'});
  return S.bondsAanbod;
}
export const bondsAanbodOpen = () => { const A = S.bondsAanbod; return !!(A && !A.beslist && A.jaar === S.jaar && !isBondscoach() && S.trainer && !S.trainer.ontslag); };
// Salaris per jaar: wat minder dan een topclub, maar wel veel eer
export const bondsSalaris = rep => r1k(900000 * geldF() * (.7 + (rep ?? 50) / 100));
// Nee (club blijven: de bond belt pas over drie jaar weer) of later (volgend jaar mag het opnieuw)
export function bondsAanbodAf(soort){
  const A = S.bondsAanbod; if (!bondsAanbodOpen()) return null;
  A.beslist = true; S.bondsNee = {jaar:S.jaar, tot:S.jaar + (soort === 'later' ? 1 : 3)};
  if (soort === 'later') return `Je vraagt de bond om bedenktijd. "Volgend jaar bellen we weer," zegt de voorzitter.`;
  krantMelding(`${S.sp.naam} zegt nee tegen de bond`, `De trainer kiest voor ${CLUBS[S.trainer.club].n}. "Ik ben hier nog niet klaar."`, KRANTEN[CLUBS[S.trainer.club].t] || KRANTEN[1]);
  return `Je blijft bij ${CLUBS[S.trainer.club].n}. De fans zijn opgelucht.`;
}
export function wordBondscoach(){
  const A = S.bondsAanbod, T = T0(); if (!bondsAanbodOpen()) return;
  A.beslist = true;
  const c = CLUBS[T.club], oud = S.bondscoach || {};
  verhuurBijVertrek(T); // (je verhuurde spelers gaan terug naar je oude club)
  T.hist.push(`${seizoenLabel()}: vertrekt bij ${c.n} en wordt bondscoach van ${A.land}`);
  T.bondscoach = A.land; T.bekerQ = []; T.live = null; T.venster = null;
  S.bondscoach = {actief:true, land:A.land, sinds:S.jaar + 1, salaris:A.salaris, vertrouwen:65, jaren:0, hist:oud.hist || [], prijzen:oud.prijzen || [], extra:oud.land === A.land ? oud.extra || [] : [], stap:'selectie', sel:null, wed:[], groep:null, tw:null, eind:null};
  krantMelding(`${S.sp.naam} nieuwe bondscoach van ${A.land}!`, `De trainer van ${c.n} stapt over naar de bond. "Het mooiste wat er is: je land vertegenwoordigen."`, KRANTEN[0]);
  nieuwJaar();
  S.fase = 'bondscoach';
}

// ---------- De spelers van je land ----------
// Alle spelers in het spel (de selecties van alle clubs) met een naam uit jouw land, plus wat aangevulde spelers als het er te weinig zijn
function clubVan(key){
  const s = String(key), i = s.indexOf('|'), id = Number(i >= 0 ? s.slice(i + 1) : s);
  if (i < 0) return CLUBS[id] ? CLUBS[id].n : '?';
  try { return vreemdeClub(s.slice(0, i), id).n; } catch { return '?'; }
}
export function landPool(land = B0().land){
  const B = B0(), namen = NAMEN_LAND[land] || [], uit = [];
  if (land === thuisLand()) for (let t = 1; t <= LAAGSTE; t++) for (const id of divClubs(t)) selectie(id); // (de selecties van je eigen land bestaan zeker)
  for (const key in (S.sel || {})){
    for (const x of S.sel[key] || []){
      if (!x || x.k === undefined || x.kind || x.ik || !namen.includes(x.n)) continue;
      uit.push({v:x.v, n:x.n, pos:x.pos || 'M', k:x.k, lft:x.lft || 26, club:clubVan(key)});
    }
  }
  // Te weinig (een klein land, of nog niet alle selecties geladen): spelers uit kleinere competities en het buitenland
  const s = tLand(land).s; B.extra = B.extra || [];
  while (uit.length + B.extra.length < 30){
    const pos = pick(['K', 'V', 'V', 'V', 'M', 'M', 'M', 'A', 'A']);
    B.extra.push({v:pick(VOORL), n:landNaam(land, uit.concat(B.extra).map(x => x.n)), pos, k:clamp(s - 6 + randInt(-6, 3), 40, 92), lft:randInt(19, 33), club:'het buitenland'});
  }
  return uit.concat(B.extra).sort((a, b) => b.k - a.k);
}
// Je kind als kandidaat: speelt het in een eerste elftal, is het van de juiste wereld en is het goed genoeg?
function kindKandidaat(grens){
  for (const k of kinderen()){
    if (k.jongen !== !vrouwen() || k.eigenWeg) continue;
    const P = kindProf(k); if (!P || !P.x || P.x.k === undefined) continue;
    if (P.x.k >= grens - 5) return {naam:k.naam, x:{v:P.x.v, n:P.x.n, pos:P.x.pos || 'M', k:P.x.k, lft:P.x.lft || 20, club:P.naam}, goed:P.x.k >= grens, jongen:k.jongen};
  }
  return null;
}

// ---------- De selectie ----------
// Een voorstel van 23 spelers: de beste 21, plus per twijfelgeval een ervaren ster in slechte vorm of een jong talent in topvorm
export function maakSelectie(doel){
  const B = B0(), pool = landPool(), top = pool.slice(0, 23), grens = top[22] ? top[22].k : 70;
  pool.forEach(x => { x.vorm = randInt(-2, 2); });
  const twijfel = [], bezet = new Set();
  const sterren = top.filter(x => x.lft >= 28 && x.pos !== 'K').slice(0, 6), talenten = pool.slice(18, 40).filter(x => x.lft <= 22 && x.pos !== 'K');
  for (let i = 0; i < 2 && sterren.length && talenten.length; i++){
    const st = sterren.splice(randInt(0, Math.min(2, sterren.length - 1)), 1)[0], ta = talenten.splice(0, 1)[0];
    if (bezet.has(st.n) || bezet.has(ta.n)) continue; bezet.add(st.n); bezet.add(ta.n);
    st.vorm = -3; ta.vorm = 3;
    twijfel.push({ster:st, talent:ta, keuze:null, uit:null});
  }
  const vast = pool.filter(x => !bezet.has(x.n)).slice(0, 23 - twijfel.length);
  const kind = kindKandidaat(grens);
  B.sel = {doel, vast, twijfel, kind:kind ? {...kind, keuze:null} : null, grens, klaar:false, bonus:0, gemeld:false};
  return B.sel;
}
export function bondsTwijfel(i, keuze){
  const D = B0().sel && B0().sel.twijfel[i]; if (!D || B0().sel.klaar || !['ster', 'talent'].includes(keuze)) return;
  D.keuze = keuze;
}
export function bondsKind(ja){ const K = B0().sel && B0().sel.kind; if (!K || B0().sel.klaar) return; K.keuze = ja ? 'ja' : 'nee'; }
export const selectieKlaarOm = () => { const L = B0().sel; return !!L && L.twijfel.every(d => d.keuze) && (!L.kind || L.kind.keuze); };
// Selectie bekendmaken: de pers reageert, en (verborgen) of je keuzes uitpakken
export function bevestigSelectie(){
  const B = B0(), L = B.sel; if (!L || L.klaar || !selectieKlaarOm()) return null;
  L.klaar = true; L.bonus = 0; const regels = [];
  for (const D of L.twijfel){
    const x = D[D.keuze], ander = D[D.keuze === 'ster' ? 'talent' : 'ster'];
    D.uit = rnd() < (D.keuze === 'ster' ? .45 : .5) ? 'top' : 'flop';
    L.bonus += D.uit === 'top' ? .8 : -.6;
    regels.push(D.keuze === 'ster' ? `Je kiest voor de ervaring van ${metVoorletter(x)}. ${metVoorletter(ander)} blijft thuis.` : `Je kiest voor het talent van ${metVoorletter(x)}. ${metVoorletter(ander)} valt buiten de selectie.`);
  }
  const K = L.kind;
  if (K && K.keuze === 'ja'){
    L.bonus += K.goed ? .3 : -.3; B.vertrouwen = clamp(B.vertrouwen - (K.goed ? 3 : 7), 0, 100);
    krantMelding(`Vriendjespolitiek? Bondscoach roept eigen ${K.jongen ? 'zoon' : 'dochter'} op`, `${S.sp.naam} neemt ${K.naam} op in de selectie van ${B.land}. ${K.goed ? 'Op papier verdiend, maar de vraag blijft: zou een ander ook geselecteerd zijn?' : 'Critici vinden dat er betere spelers thuisblijven.'}`, KRANTEN[0]);
    regels.push(`${K.naam} zit in de selectie. Thuis wordt er gejuicht, in de krant gemopperd.`);
  } else if (K){
    S.sp.moraal = clamp(S.sp.moraal - 4, 0, 100);
    regels.push(`${K.naam} zit niet in de selectie. Aan de keukentafel is het even stil.`);
  }
  const ster = L.twijfel.filter(d => d.keuze === 'ster').length, tal = L.twijfel.length - ster;
  if (L.twijfel.length) krantMelding(`Bondscoach ${S.sp.naam} maakt selectie bekend`, tal > ster ? `Opvallend: ${S.sp.naam} kiest voor jeugd. "Wie in vorm is, speelt."` : ster > tal ? `${S.sp.naam} vertrouwt op ervaring. "Op een groot podium wil je spelers die het al eens hebben meegemaakt."` : `Een selectie met ervaring én jeugd.`, KRANTEN[0]);
  L.regels = regels;
  B.stap = L.doel === 'toernooi' ? 'toernooi' : 'najaar';
  if (L.doel === 'toernooi') startToernooi();
  return regels;
}
// Wie zit er in je selectie (voor de verslagen)?
export function selSpelers(){
  const L = B0().sel; if (!L) return [];
  const l = L.vast.slice(); for (const D of L.twijfel) if (D.keuze) l.push(D[D.keuze]);
  if (L.kind && L.kind.keuze === 'ja') l.push({...L.kind.x, kind:true});
  return l;
}
// Doelpuntenmakers uit je selectie (spitsen vaker, je kind en een doorgebroken talent wat vaker)
function scorer(){
  const l = selSpelers().filter(x => x.pos !== 'K'); if (!l.length) return null;
  const w = l.map(x => (x.pos === 'A' ? 5 : x.pos === 'M' ? 2 : .6) * (1 + (x.k - 70) / 40) * (x.kind ? 1.3 : 1));
  let r = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++){ r -= w[i]; if (r <= 0) return l[i]; } return l[0];
}

// ---------- Een jaar als bondscoach ----------
export const isToernooiJaar = () => !!toernooiSoort();
export const toernooiTitel = () => { const s = toernooiSoort(); if (!s) return null; const naam = s === 'WK' ? 'WK' : CONT_TOERNOOI[tLand(B0().land).c] || 'EK'; return {naam, titel:`${naam} ${S.jaar + 1}`}; };
// Een nieuw seizoen: de wereld draait door (nieuwe tabellen), jij een jaar ouder, en een nieuwe selectie
function nieuwJaar(){
  const B = B0();
  S.jaar++; S.sp.leeftijd++; S.ronde = 0; S.tab = nieuweTabellen(); S.ss = {wed:0, g:0, a:0, c:[], bods:0};
  B.jaren++; B.wed = []; B.eind = null; B.tw = null;
  const mijn = tLand(B.land), cont = alleLanden().filter(l => l.n !== B.land && l.c === mijn.c).sort((a, b) => b.s - a.s);
  // De kwalificatiegroep: drie tegenstanders uit je continent (een sterke, een middelmatige, een zwakke); anders oefenduels
  const d = Math.max(1, Math.ceil(cont.length / 3));
  B.groep = isToernooiJaar() && cont.length >= 3 ? [pick(cont.slice(0, d)), pick(cont.slice(d, 2 * d)), pick(cont.slice(2 * d))].map(l => l.n) : null;
  B.stap = 'selectie'; maakSelectie('jaar');
}
export function bondsNieuwJaar(){
  const B = B0(); if (!isBondscoach() || B.stap !== 'zomer' || B.ontslagen) return;
  if (S.sp.leeftijd + 1 >= 70){ B.actief = false; S.trainer.bondscoach = null; return stopTrainer(`Na ${B.jaren} jaar als bondscoach van ${B.land} ga je met pensioen. Het hele land bedankt je.`); }
  nieuwJaar();
}
// Het schema van de interlands: kwalificatie (thuis en uit tegen je groep) of oefen- en Nations League-duels
function schema(periode){
  const B = B0();
  if (B.groep){ const [a, b, c] = B.groep; return periode === 0 ? [[a, true], [b, false], [c, true]] : [[a, false], [b, true], [c, false]]; }
  const s = tLand(B.land).s, l = alleLanden().filter(x => x.n !== B.land && Math.abs(x.s - s) <= 10);
  return shuffle(l).slice(0, 3).map(x => [x.n, rnd() < .5]);
}
const sterkte = () => tLand(B0().land).s + (B0().sel ? B0().sel.bonus : 0) + (B0().vertrouwen - 60) / 25;
// Een interland simuleren met een kort verslag
function interland(tegen, thuis, soort){
  const B = B0(), T = sterkte() + (thuis ? 2 : 0), O = tLand(tegen).s + (thuis ? 0 : 2);
  const [a, b] = simGoals(T, O, false), wie = [];
  for (let i = 0; i < a; i++){ const x = scorer(); if (x) wie.push(x); }
  const w = {tegen, thuis, a, b, soort, wie:wie.map(x => metVoorletter(x)), kind:wie.some(x => x.kind)};
  B.vertrouwen = clamp(B.vertrouwen + (a > b ? 3 : a === b ? (O > T + 2 ? 1 : -1) : -4), 0, 100);
  B.wed.push(w);
  return w;
}
export const wedTekst = w => `${w.thuis ? `${B0().land} - ${w.tegen}` : `${w.tegen} - ${B0().land}`} ${w.thuis ? `${w.a}-${w.b}` : `${w.b}-${w.a}`}${w.wie.length ? ` (${w.wie.join(', ')})` : ''}`;
// Een half seizoen: de clubcompetities spelen door (met je privéleven), en jij speelt drie interlands
export function speelPeriode(){
  const B = B0(); if (!isBondscoach() || !['najaar', 'voorjaar'].includes(B.stap)) return;
  const periode = B.stap === 'najaar' ? 0 : 1, van = periode ? WINTER : 0, tot = periode ? AANTAL_RONDES : WINTER;
  const sp = S.sp, los = sp.clubloos, wedden = schema(periode), momenten = [Math.round(van + (tot - van) * .2), Math.round(van + (tot - van) * .5), Math.round(van + (tot - van) * .8)];
  const regels = [];
  for (let r = van; r < tot; r++){
    S.ronde = r; sp.clubloos = {tijdelijk:true}; // (je oude club speelt gewoon door zonder jou)
    try { speelRonde(r, 0, 0, null); } finally { sp.clubloos = los; }
    sp.geld += B.salaris / AANTAL_RONDES;
    try { eigenaarPriveWeek(); kindVoetbalWeek(); } catch (e){ console.error('bondscoach prive', e); }
    const i = momenten.indexOf(r);
    if (i >= 0 && wedden[i]){ const w = interland(wedden[i][0], wedden[i][1], B.groep ? 'Kwalificatie' : rnd() < .5 ? 'Nations League' : 'Oefeninterland'); regels.push(`${w.soort}: ${wedTekst(w)}.`); }
  }
  S.ronde = tot;
  // Het eerste verslag vertelt hoe je selectiekeuzes uitpakken
  const L = B.sel;
  if (L && !L.gemeld){ L.gemeld = true;
    for (const D of L.twijfel){ const x = D[D.keuze];
      regels.push(D.keuze === 'ster' ? (D.uit === 'top' ? `${metVoorletter(x)} is weer de oude: de ervaren ${team.speler} herleeft in het shirt van ${B.land}.` : `${metVoorletter(x)} komt er niet aan te pas. De kritiek op je keuze zwelt aan.`)
        : (D.uit === 'top' ? `${metVoorletter(x)} breekt door! Het talent speelt alsof ${team.hij} nooit anders heeft gedaan.` : `${metVoorletter(x)} blijkt nog te groen voor dit niveau.`)); }
  }
  B.laatste = {periode, regels};
  if (periode === 0) B.stap = 'voorjaar';
  else seizoenKlaar();
  toonPriveEvent('bondscoach');
  if (S.fase === 'event' && !S.priveTerug) S.priveTerug = 'bondscoach';
}
// Het clubseizoen is voorbij: promotie en degradatie in de competities, en dan: naar het toernooi, of de zomer
function seizoenKlaar(){
  const B = B0();
  try { matenSeizoen(); } catch (e){}
  try { const wissels = bepaalPromotie(); S.vorig = {}; for (let t = 1; t <= LAAGSTE; t++) stand(t).forEach((id, i) => { S.vorig[id] = {t, plek:i + 1}; }); voerPromotieUit(wissels); } catch (e){ console.error('bondscoach promotie', e); }
  if (!B.groep){ B.stap = 'zomer'; B.eind = oordeelJaar(null); return; }
  const pt = B.wed.filter(w => w.soort === 'Kwalificatie').reduce((s, w) => s + (w.a > w.b ? 3 : w.a === w.b ? 1 : 0), 0);
  const playoff = pt >= 9 && pt < 12, door = pt >= 12 || (playoff && rnd() < clamp(.5 + (tLand(B.land).s - 75) / 40, .3, .85));
  const t = toernooiTitel();
  B.kwal = {pt, playoff, door};
  if (door){
    krantMelding(`${B.land} naar ${lidw(t.naam)} ${t.titel}!`, playoff ? `Via de play-offs, met de hakken over de sloot. Bondscoach ${S.sp.naam}: "Nu begint het pas."` : `Met ${pt} punten uit zes duels. Bondscoach ${S.sp.naam} kan zich opmaken voor de zomer.`, KRANTEN[0]);
    B.stap = 'selectie'; maakSelectie('toernooi');
  } else {
    B.vertrouwen = clamp(B.vertrouwen - 35, 0, 100); S.trainer.rep = clamp((S.trainer.rep ?? 50) - 8, 0, 100);
    krantMelding(`Drama: ${B.land} niet naar ${lidw(t.naam)} ${t.titel}`, `${pt} punten is niet genoeg. De vraag is of ${S.sp.naam} kan aanblijven.`, KRANTEN[0]);
    B.stap = 'zomer'; B.eind = oordeelJaar('kwal');
  }
}

// ---------- Het eindtoernooi ----------
export const PEPTALK_B = {
  motiveer:{n:'Motiveren', d:'"Het hele land kijkt naar jullie!" Altijd een beetje beter.'},
  rustig:{n:'Druk eraf', d:'"Geniet ervan." Het beste als jullie favoriet zijn.'},
  fel:{n:'Op tafel slaan', d:'Tegen een sterkere ploeg een flinke boost, als favoriet averechts.'},
};
export const TACTIEK_B = {
  balans:{n:'Balans', d:'Geen risico, geen verrassingen.'},
  aanval:{n:'Aanvallend', d:'Meer goals, voor en tegen. Sterk als jullie beter zijn.'},
  verdedig:{n:'Verdedigend', d:'Minder goals. Slim tegen een sterkere ploeg.'},
};
function startToernooi(){
  const B = B0(), t = toernooiTitel(), mijn = tLand(B.land);
  const pool = alleLanden().filter(l => l.n !== mijn.n && (t.naam === 'WK' || l.c === mijn.c)).sort((a, b) => b.s - a.s);
  const d = Math.max(1, Math.ceil(pool.length / 3)), groep = [pick(pool.slice(0, d)), pick(pool.slice(d, 2 * d)), pick(pool.slice(2 * d))].map(l => l.n);
  const tab = {}; [mijn.n, ...groep].forEach(n => tab[n] = {g:0, w:0, gl:0, v:0, dv:0, dt:0, pt:0});
  B.tw = {titel:t.titel, naam:t.naam, groep:[mijn.n, ...groep], tab, speeldag:0, fase:'groep', rondes:t.naam === 'WK' ? ['Achtste finale', 'Kwartfinale', 'Halve finale', 'Finale'] : ['Kwartfinale', 'Halve finale', 'Finale'],
    koIdx:0, koTegen:null, gehad:[...groep], gespeeld:[], keuze:{peptalk:'motiveer', tactiek:'balans'}, verslag:null, pens:null, klaar:false, res:null};
}
export const twStandB = () => { const tw = B0().tw; return Object.keys(tw.tab).sort((a, b) => { const x = tw.tab[a], y = tw.tab[b]; return y.pt - x.pt || (y.dv - y.dt) - (x.dv - x.dt) || y.dv - x.dv || (a === B0().land ? -1 : b === B0().land ? 1 : 0); }); };
export const twRondeB = () => { const tw = B0().tw; return tw.fase === 'groep' ? `Poulewedstrijd ${tw.speeldag + 1}` : tw.rondes[tw.koIdx]; };
export const twTegenB = () => { const tw = B0().tw; return tw.fase === 'groep' ? tw.groep[TW_PAREN[tw.speeldag][0][1]] : tw.koTegen; };
function uitslag(tab, a, b, ga, gb){ for (const [x, v, t] of [[a, ga, gb], [b, gb, ga]]){ const e = tab[x]; e.g++; e.dv += v; e.dt += t; if (v > t){ e.w++; e.pt += 3; } else if (v === t){ e.gl++; e.pt++; } else e.v++; } }
function koTegen(){
  const B = B0(), tw = B.tw, mijn = tLand(B.land), van = tw.rondes.length - 1 - tw.koIdx;
  let pool = alleLanden().filter(l => l.n !== B.land && !tw.gehad.includes(l.n) && (tw.naam === 'WK' || l.c === mijn.c)).sort((a, b) => b.s - a.s);
  if (!pool.length) pool = alleLanden().filter(l => l.n !== B.land && (tw.naam === 'WK' || l.c === mijn.c));
  const n = Math.max(2, Math.round(pool.length * [.15, .25, .4, .6][Math.min(van, 3)]));
  const t = pick(pool.slice(0, n)).n; tw.gehad.push(t); return t;
}
export function bondsKeuze(soort, k){ const tw = B0() && B0().tw; if (!tw || tw.klaar || tw.pens) return; if (soort === 'peptalk' && PEPTALK_B[k]) tw.keuze.peptalk = k; if (soort === 'tactiek' && TACTIEK_B[k]) tw.keuze.tactiek = k; }
// Een toernooiwedstrijd: de krachtverhouding met jouw keuzes, de goals, een kort verslag
export function speelToernooiWedstrijd(){
  const B = B0(), tw = B.tw; if (!tw || tw.klaar || tw.pens || B.stap !== 'toernooi') return;
  const tegen = twTegenB(), ronde = twRondeB(), O0 = tLand(tegen).s, ko = tw.fase === 'ko';
  let T = sterkte() + (ko ? .4 * B.sel.twijfel.filter(d => d.keuze === 'ster').length : 0), O = O0; // (ervaring telt in de knock-out)
  const {peptalk, tactiek} = tw.keuze, fav = T >= O, v = [];
  if (peptalk === 'motiveer') T += .8; else if (peptalk === 'rustig') T += fav ? 1 : 0; else T += fav ? -.5 : 2;
  if (tactiek === 'aanval'){ T += fav ? 1.5 : .5; O += .8; } else if (tactiek === 'verdedig'){ O -= 1.2; T += fav ? -.5 : 1; }
  let [a, b] = simGoals(T, O, false);
  v.push(`${tw.titel}, ${ronde.toLowerCase()} tegen ${tegen}. ${PEPTALK_B[peptalk].n} in de kleedkamer, ${TACTIEK_B[tactiek].n.toLowerCase()} op het veld.`);
  const min = [...Array(a + b)].map(() => randInt(3, 90)).sort((x, y) => x - y), wij = shuffle([...Array(a).fill(true), ...Array(b).fill(false)]);
  let sa = 0, sb = 0;
  wij.forEach((w, i) => { if (w){ sa++; const x = scorer(); v.push(`${min[i]}' GOAL! ${x ? metVoorletter(x) : 'Een speler van jou'}${x && x.kind ? ` (je eigen ${vrouwen() ? 'dochter' : 'zoon'}!)` : ''} maakt ${sa}-${sb}.`); if (x && x.kind) (tw.kindGoals = (tw.kindGoals || 0) + 1); }
    else { sb++; v.push(`${min[i]}' Tegengoal van ${tegen}: ${sa}-${sb}.`); } });
  if (ko && a === b){ // verlenging
    const [x, y] = simGoals(T, O, false), ea = rnd() < .3 ? Math.min(1, x) : 0, eb = !ea && rnd() < .3 ? Math.min(1, y) : 0;
    a += ea; b += eb; v.push(ea ? `Verlenging: ${B.land} scoort in de 112e minuut!` : eb ? `Verlenging: ${tegen} scoort in de 108e minuut. Pijnlijk.` : 'Verlenging levert niks op.');
  }
  tw.verslag = {tegen, ronde, a, b, regels:v, pens:null};
  if (ko && a === b){ tw.pens = {tegen, T, O, opties:penNemers()}; return; }
  naWedstrijd(a > b);
}
// Wie neemt de vijfde strafschop? Drie kandidaten uit je selectie (en je kind, als het meedoet)
function penNemers(){
  const l = selSpelers().filter(x => x.pos !== 'K'), uit = [];
  const ster = l.slice().sort((a, b) => b.k - a.k)[0], jong = l.filter(x => x.lft <= 22).sort((a, b) => b.k - a.k)[0], oud = l.filter(x => x.lft >= 30 && x !== ster).sort((a, b) => b.k - a.k)[0], kind = l.find(x => x.kind);
  for (const [x, rol] of [[ster, 'je beste speler'], [oud, 'de routinier'], [jong, 'het jonge talent'], [kind, 'je eigen kind']]) if (x && !uit.some(u => u.n === x.n)) uit.push({n:x.n, naam:metVoorletter(x), rol, kans:clamp(.74 + (x.k - 80) / 100 + (x.lft >= 30 ? .04 : x.lft <= 21 ? -.05 : 0) + (x.kind ? -.03 : 0), .55, .9)});
  return uit.slice(0, 4);
}
export function kiesPenaltyNemer(i){
  const tw = B0().tw, P = tw && tw.pens; if (!P) return;
  const o = P.opties[i] || P.opties[0], kZij = clamp(.75 + (P.O - P.T) / 100, .6, .9);
  let wij = 0, zij = 0, jij = null;
  for (let r = 0; r < 5; r++){ if (r === 4){ jij = rnd() < o.kans; if (jij) wij++; } else if (rnd() < .75) wij++; if (rnd() < kZij) zij++; }
  for (let n = 0; n < 20 && wij === zij; n++){ const x = rnd() < .72, y = rnd() < kZij; if (x) wij++; if (y) zij++; }
  const win = wij > zij;
  tw.verslag.pens = `${wij}-${zij}`;
  tw.verslag.regels.push(`Strafschoppen! ${o.naam} (${o.rol}) neemt de vijfde: ${jij ? 'raak!' : 'gemist...'} ${win ? `${B0().land} wint de strafschoppenserie (${wij}-${zij})!` : `${P.tegen} wint de strafschoppenserie (${zij}-${wij}).`}`);
  if (!jij) krantMelding(`${o.naam} mist beslissende strafschop`, `${S.sp.naam} koos ${o.naam} als vijfde nemer. Was dat de juiste keus?`, KRANTEN[0]);
  tw.pens = null;
  naWedstrijd(win);
}
function naWedstrijd(won){
  const B = B0(), tw = B.tw, V = tw.verslag, ronde = V.ronde;
  tw.gespeeld.push({ronde, tegen:V.tegen, us:V.a, them:V.b, pens:V.pens});
  B.vertrouwen = clamp(B.vertrouwen + (won ? 3 : V.a === V.b ? 0 : -3), 0, 100);
  if (tw.fase === 'groep'){
    const [x, y] = TW_PAREN[tw.speeldag][1], X = tw.groep[x], Y = tw.groep[y];
    uitslag(tw.tab, B.land, V.tegen, V.a, V.b);
    const [a, b] = simGoals(tLand(X).s, tLand(Y).s, false); uitslag(tw.tab, X, Y, a, b);
    tw.speeldag++;
    if (tw.speeldag < 3) V.regels.push(`In de andere poulewedstrijd: ${X} ${a}-${b} ${Y}.`);
    else { const plek = twStandB().indexOf(B.land) + 1;
      if (plek <= 2){ tw.fase = 'ko'; tw.koIdx = 0; tw.koTegen = koTegen(); V.regels.push(`${B.land} eindigt als ${plek}e in de poule en gaat door! In de ${tw.rondes[0].toLowerCase()} wacht ${tw.koTegen}.`); }
      else { tw.klaar = true; tw.res = 'poule'; V.regels.push(`${B.land} eindigt als ${plek}e in de poule. Uitgeschakeld...`); } }
  } else if (won){
    tw.koIdx++;
    if (tw.koIdx >= tw.rondes.length){ tw.klaar = true; tw.res = 'winst'; V.regels.push(`${B.land} wint ${lidw(tw.naam)} ${tw.titel}!`); }
    else { tw.koTegen = koTegen(); V.regels.push(`Door naar de ${tw.rondes[tw.koIdx].toLowerCase()}! Daar wacht ${tw.koTegen}.`); }
  } else { tw.klaar = true; tw.res = tw.rondes[tw.koIdx]; V.regels.push(`Uitgeschakeld in de ${tw.rondes[tw.koIdx].toLowerCase()}.`); }
  if (tw.klaar) eindeToernooi();
}
// Wat verwacht het land? Hoe sterker je land, hoe verder je moet komen (index in de rondes; -1 = de poule overleven is genoeg)
function verwachting(){
  const tw = B0().tw, s = tLand(B0().land).s, n = tw.rondes.length;
  const doel = s >= 87 ? n - 2 : s >= 84 ? n - 3 : s >= 80 ? 0 : -1; // (WK: halve finale / kwartfinale / achtste finale; EK: finale / halve / kwart)
  return Math.max(-1, Math.min(n - 1, doel));
}
function eindeToernooi(){
  const B = B0(), tw = B.tw, T = S.trainer, lw = lidw(tw.naam);
  const ver = tw.res === 'winst' ? tw.rondes.length : tw.res === 'poule' ? -1 : tw.rondes.indexOf(tw.res), doel = verwachting();
  const resTekst = tw.res === 'winst' ? 'gewonnen' : tw.res === 'poule' ? 'uitgeschakeld in de poule' : tw.res === 'Finale' ? 'finale verloren' : `uitgeschakeld in de ${tw.res.toLowerCase()}`;
  B.hist.push(`${tw.titel}: ${resTekst} met ${B.land}`); T.hist.push(`${tw.titel}: ${resTekst} als bondscoach van ${B.land}`);
  if (tw.res === 'winst'){
    const p = `${tw.titel} als bondscoach van ${B.land}`; B.prijzen.push(p); T.prijzen.push(p);
    S.huldiging = {soort:'toernooi', prijs:tw.titel, lidw:lw, land:B.land, trainer:true}; // de huldiging (render/huldigingscene.js, via core/ui.js)
    T.rep = clamp((T.rep ?? 50) + 15, 0, 100); B.vertrouwen = clamp(B.vertrouwen + 30, 0, 100); S.sp.moraal = clamp(S.sp.moraal + 15, 0, 100);
    tw.kop = {kop:`${B.land} wint ${lw} ${tw.titel}!`, tekst:`Bondscoach ${S.sp.naam} schrijft geschiedenis. Het hele land staat op zijn kop.${tw.kindGoals ? ` En ${ik.zijn} eigen kind scoorde ook nog!` : ''}`};
    krantMelding(`Heldenonthaal voor ${S.sp.naam}`, `Duizenden mensen langs de grachten en pleinen. "Dit is voor iedereen die ooit in een kantine stond."`, KRANTEN[0]);
  } else if (ver >= doel){
    T.rep = clamp((T.rep ?? 50) + (tw.res === 'Finale' ? 6 : 3), 0, 100); B.vertrouwen = clamp(B.vertrouwen + (tw.res === 'Finale' ? 15 : 5), 0, 100);
    tw.kop = tw.res === 'Finale' ? {kop:`Finale verloren: ${B.land} net niet`, tekst:`Zo dichtbij. Toch is het land trots op de ploeg van ${S.sp.naam}.`} : {kop:`${B.land} strandt, maar met opgeheven hoofd`, tekst:`Het toernooi was in lijn met de verwachting. ${S.sp.naam} mag door.`};
  } else {
    const diep = doel - ver;
    B.vertrouwen = clamp(B.vertrouwen - (diep >= 2 ? 35 : 18), 0, 100); T.rep = clamp((T.rep ?? 50) - (diep >= 2 ? 6 : 3), 0, 100);
    tw.kop = tw.res === 'poule' ? {kop:`Drama: ${B.land} al na de poule naar huis`, tekst:`Een grote teleurstelling. Bondscoach ${S.sp.naam} ligt zwaar onder vuur.`} : {kop:`${B.land} strandt in de ${tw.res.toLowerCase()}`, tekst:`Te vroeg, vindt het land. "Met deze spelers moet je verder komen," schrijven de kranten over ${S.sp.naam}.`};
  }
  krantMelding(tw.kop.kop, tw.kop.tekst, KRANTEN[0]);
  B.stap = 'zomer'; B.eind = oordeelJaar(tw.res === 'winst' ? 'winst' : ver >= doel ? 'goed' : 'slecht');
}
// Aan het eind van het jaar: mag je blijven? Laag vertrouwen is ontslag; na een slecht toernooi is er ook kans op ontslag
function oordeelJaar(soort){
  const B = B0(), v = B.vertrouwen;
  let weg = v < 25;
  if (!weg && (soort === 'slecht' || soort === 'kwal') && rnd() < (v < 45 ? .5 : .2)) weg = true;
  if (weg){
    B.ontslagen = true; S.trainer.rep = clamp((S.trainer.rep ?? 50) - 5, 0, 100);
    B.hist.push(`${seizoenLabel()}: ontslagen als bondscoach van ${B.land}`); S.trainer.hist.push(`${seizoenLabel()}: ontslagen als bondscoach van ${B.land}`);
    krantMelding(`Bond ontslaat ${S.sp.naam}`, `Na ${B.jaren} jaar is het voorbij. "We kiezen voor een nieuwe start."`, KRANTEN[0]);
  } else if (!soort) B.hist.push(`${seizoenLabel()}: een jaar zonder eindtoernooi, ${B.wed.filter(w => w.a > w.b).length} van de ${B.wed.length} interlands gewonnen`);
  return {soort, ontslagen:weg, vertrouwen:v};
}
// Stoppen als bondscoach (of ontslagen): terug naar het clubvoetbal, met de aanbiedingen van clubs
export function stopBondscoach(){
  const B = B0(); if (!B || !B.actief) return;
  if (!B.ontslagen){ B.hist.push(`${seizoenLabel()}: stopt als bondscoach van ${B.land}`); S.trainer.hist.push(`${seizoenLabel()}: stopt als bondscoach van ${B.land}`);
    krantMelding(`${S.sp.naam} stopt als bondscoach`, `"Ik mis het dagelijkse werk op het trainingsveld." De bond bedankt ${ik.hem} voor ${B.jaren} jaar.`, KRANTEN[0]); }
  B.actief = false; B.stap = null; B.tw = null; B.sel = null; S.trainer.bondscoach = null; S.bondsNee = {jaar:S.jaar, tot:S.jaar + 4};
  trainerAndereClub(); // (een jaar verder, de clubs bellen: trainer.js)
}

// ---------- Simuleren: de keuze van een "gewone" bondscoach ----------
export function bondsAuto(){
  const B = B0(); if (!isBondscoach()) return false;
  if (B.stap === 'selectie'){ const L = B.sel; L.twijfel.forEach((d, i) => { if (!d.keuze) bondsTwijfel(i, 'ster'); }); if (L.kind && !L.kind.keuze) bondsKind(L.kind.goed); bevestigSelectie(); return true; }
  if (B.stap === 'najaar' || B.stap === 'voorjaar'){ speelPeriode(); return true; }
  if (B.stap === 'toernooi'){ if (B.tw.pens) kiesPenaltyNemer(0); else speelToernooiWedstrijd(); return true; }
  if (B.stap === 'zomer'){ if (B.ontslagen) stopBondscoach(); else bondsNieuwJaar(); return true; }
  return false;
}
