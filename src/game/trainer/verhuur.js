import { S } from '../../core/state.js';
import { team } from '../../core/geslacht.js';
import { clamp, geldTxt, pick, poisson, randInt, rnd } from '../../core/utils.js';
import { CLUBS, LAAGSTE, divClubs } from '../../data/gegevens.js';
import { POS_NAAM, selectie } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { herschik, noteerDeal } from '../transfers/markt.js';
import { loon } from './eisen-spelers.js';
import { mijnSel, opst, pasToe, refKracht, vulAan } from './ploeg.js';
import { MIN_KEEPERS, herbereken, prijs, vensterOpen } from './transfers.js';

/* ===================== Trainer: spelers verhuren (de leenlijst) ===================== */
// Zet je een speler op de leenlijst, dan kloppen andere clubs aan zodra het transfervenster open is: vooral clubs van je
// eigen niveau of lager, en clubs uit een lagere league. Jonge talenten en spelers die bij jou weinig spelen zijn het
// meest gewild. Een huurbod: de club, de rol die ze hem beloven (basisspeler of rotatie), welk deel van zijn salaris ze
// betalen, hoe lang (een half jaar, een jaar of twee jaar) en soms een koopoptie.
// Neem je het aan, dan verdwijnt hij uit je selectie (S.trainer.verhuurd). Elke week speelt hij daar (of niet): minuten,
// goals, assists en een cijfer. Een jonge speler die veel speelt groeit, wie op de bank zit niet. Aan het einde van de
// huurperiode komt hij terug, of de club licht de koopoptie. In de winterstop kun je hem terughalen.

export const MIN_SELECTIE = 16; // zoveel spelers houd je minstens over (de leenlijst niet meegeteld)
// per linie houd je er genoeg over om elke formatie te kunnen spelen, ook met een blessure of schorsing
export const MIN_LINIE = {K:MIN_KEEPERS, V:6, M:6, A:4};
const LINIE_MV = {V:'verdedigers', M:'middenvelders', A:'aanvallers'};
const MAX_BOD_PER_SPELER = 3;
const T = () => S.trainer;
const nm = x => metVoorletter(x);
const meervoud = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const cijferTxt = c => (Math.round(c * 10) / 10).toFixed(1).replace('.', ',');
export const huurCijfer = L => L.stats.wed ? cijferTxt(L.stats.cijferSom / L.stats.wed) : '-';
export const ROL_NAAM = {basis:'Basisspeler', rotatie:'Rotatiespeler'};
export const TOT_NAAM = {winter:'tot de winterstop', einde:'tot het einde van het seizoen'};
// Hoe lang: een half jaar (tot het volgende venster), een jaar of twee jaar. In helften van een seizoen
export const DUUR = {half:1, jaar:2, twee:4};
export const DUUR_NAAM = {half:'een half jaar', jaar:'een jaar', twee:'twee jaar'};
const helften = L => L.duur ? DUUR[L.duur] : L.tot === 'winter' || (L.sinds && L.sinds.venster === 'winter') ? 1 : 2; // (oude opslag: alleen 'tot')
// Wanneer komt hij terug? {jaar, moment:'winter'|'einde'} (jaar = het seizoen waarin dat moment valt)
function terugMoment(jaar, venster, duur){
  const n = DUUR[duur] || 2, start = venster === 'winter' ? 1 : 0, eind = start + n; // in helften: 0 = zomer, 1 = winter van het startseizoen
  return {jaar:jaar + Math.floor((eind - 1) / 2), moment:eind % 2 ? 'winter' : 'einde'};
}
const terugVan = L => L.terug || {jaar:L.sinds.jaar, moment:L.tot === 'winter' ? 'winter' : 'einde'};
// De duur voor op het scherm: "een jaar (tot het einde van 2029/30)"
export function duurTekst(o){
  const t = o.terug || (o.duur ? terugMoment(S.jaar, T().venster || 'zomer', o.duur) : null);
  if (!o.duur || !t) return TOT_NAAM[o.tot] || '';
  const sz = `${t.jaar}/${String((t.jaar + 1) % 100).padStart(2, '0')}`;
  return `${DUUR_NAAM[o.duur]} (${t.moment === 'winter' ? `tot de winterstop van ${sz}` : `tot het einde van ${sz}`})`;
}

// Oude opslag: de lijsten bestaan nog niet
export const verhuurd = () => { const T0 = T(); if (!T0) return []; if (!T0.verhuurd) T0.verhuurd = []; return T0.verhuurd; };
export const huurBiedingen = () => { const T0 = T(); if (!T0) return []; if (!T0.huurBod) T0.huurBod = []; return T0.huurBod; };
export const leenlijst = () => (T() && !T().o23 ? mijnSel().filter(x => x.leenlijst) : []);
export const verhuurLog = () => (T() && T().verhuurLog) || [];
export const terugVanHuur = () => (T() && T().verhuurKlaar) || [];

function log(tekst, opWeek = true){
  const T0 = T(); if (!T0) return;
  T0.verhuurLog = [{t:tekst, w:Math.min(S.ronde + 1, 99), j:S.jaar}].concat(T0.verhuurLog || []).slice(0, 8);
  if (opWeek && S.week && S.week.tekst) S.week.tekst.push(tekst);
}

/* ---------- De leenlijst ---------- */
// Mag hij op de leenlijst? (null = mag, anders de reden)
export function magOpLeenlijst(x, sel = mijnSel()){
  const T0 = T(); if (!T0 || T0.o23) return 'Bij de O23 kun je geen spelers verhuren.';
  const op = sel.filter(y => y.leenlijst && y !== x);
  if (x.pos === 'K' && sel.filter(y => y.pos === 'K' && !y.leenlijst && y !== x).length < MIN_KEEPERS) return `Je hebt minimaal ${MIN_KEEPERS} keepers nodig.`;
  if (x.pos !== 'K' && sel.filter(y => y.pos === x.pos && !y.leenlijst && y !== x).length < MIN_LINIE[x.pos]) return `Dan heb je te weinig ${LINIE_MV[x.pos]} over. Je houdt er minstens ${MIN_LINIE[x.pos]}.`;
  if (sel.length - op.length - 1 < MIN_SELECTIE) return `Dan wordt je selectie te klein. Je houdt minstens ${MIN_SELECTIE} spelers over.`;
  return null;
}
// Op of van de leenlijst. Staat het venster open, dan komen er misschien meteen biedingen
export function wisselLeenlijst(naam){
  const T0 = T(), sel = mijnSel(), x = sel.find(y => y.n === naam); if (!T0 || !x) return null;
  if (x.leenlijst){
    x.leenlijst = false; T0.huurBod = huurBiedingen().filter(b => b.n !== naam);
    return `${nm(x)} staat niet meer op de leenlijst.`;
  }
  const nee = magOpLeenlijst(x, sel); if (nee) return nee;
  x.leenlijst = true;
  if (!vensterOpen()) return `${nm(x)} staat op de leenlijst. Zodra het transfervenster opengaat, kunnen clubs een huurbod doen.`;
  const nieuw = biedingenVoor(x, 1.25);
  return nieuw.length ? `${nm(x)} staat op de leenlijst. Er is meteen interesse: ${nieuw.map(b => CLUBS[b.club].n).join(', ')}.`
    : `${nm(x)} staat op de leenlijst. Nog geen club heeft zich gemeld.`;
}

/* ---------- Huurbiedingen ---------- */
// Hoe gewild is hij? Jong, talent, en wie bij jou weinig speelt (een bankzitter wil spelen, en clubs weten dat)
function vraag(x){
  const lft = x.lft || 25; let p = .35;
  if (lft <= 21) p += .3; else if (lft <= 23) p += .15; else if (lft >= 31) p -= .15;
  if (x.pot && x.pot - x.k >= 6) p += .1;
  if (!x.basis) p += .1;
  return clamp(p, .1, .9);
}
// Welke clubs passen? Zwakker of even sterk, ook uit een lagere league. Een groot talent mag ook een league hoger
function huurClubs(x){
  const T0 = T(), mijn = CLUBS[T0.club], t = mijn.t, jong = (x.lft || 25) <= 21;
  const tiers = [t - 1, t, t + 1].filter(y => y >= 1 && y <= LAAGSTE);
  return tiers.flatMap(y => divClubs(y)).filter(i => i !== T0.club && CLUBS[i]).map(i => {
    const c = CLUBS[i], verschil = x.k - c.s;
    if (c.t < t && !(jong && verschil >= -4)) return null; // hoger: alleen voor een talent dat er bijna bij kan
    if (c.t === t && c.s > mijn.s + 2) return null; // even sterk of zwakker
    const rol = verschil >= -1 ? 'basis' : verschil >= -6 || (jong && verschil >= -10) ? 'rotatie' : null;
    if (!rol) return null;
    return {i, rol, g:1 + Math.max(0, verschil + 6) / 3 + (c.t > t ? .5 : 0)};
  }).filter(Boolean);
}
function maakHuurBod(x, c){
  const T0 = T(), ct = CLUBS[c.i], zomer = T0.venster !== 'winter', lager = ct.t > CLUBS[T0.club].t;
  const pcts = c.rol === 'basis' ? [50, 75, 75, 100] : [0, 25, 25, 50, 50];
  let loonPct = pick(pcts); if (lager && loonPct > 0 && rnd() < .5) loonPct -= 25;
  // een jong talent willen ze vaker langer hebben; een ervaren speler vaker maar een half jaar
  const jong = (x.lft || 25) <= 21, r = rnd();
  const duur = r < (jong ? .15 : .3) ? 'half' : r < (jong ? .6 : .8) ? 'jaar' : 'twee';
  const tot = duur === 'half' && zomer ? 'winter' : 'einde';
  const koop = !x.kind && (x.lft || 25) >= 20 && x.k >= ct.s - 3 && rnd() < .3 ? Math.round(prijs(x) * (1 + rnd() * .35) / 1000) * 1000 : 0;
  T0.huurId = (T0.huurId || 0) + 1;
  return {id:T0.huurId, n:x.n, v:x.v, club:c.i, rol:c.rol, loonPct, tot, duur, koopoptie:koop};
}
// Biedingen voor één speler (f: extra kans, bv. vlak nadat je hem op de lijst zet)
function biedingenVoor(x, f = 1){
  const B = huurBiedingen(), al = B.filter(b => b.n === x.n);
  if (al.length >= MAX_BOD_PER_SPELER || rnd() >= vraag(x) * f) return [];
  const kand = huurClubs(x).filter(c => !al.some(b => b.club === c.i)), uit = [];
  const aantal = Math.min(MAX_BOD_PER_SPELER - al.length, rnd() < .35 ? 2 : 1) + ((x.lft || 25) <= 20 && rnd() < .25 ? 1 : 0);
  for (let k = 0; k < aantal && kand.length; k++){
    let tot = kand.reduce((a, c) => a + c.g, 0), r = rnd() * tot, j = 0;
    for (; j < kand.length - 1; j++){ r -= kand[j].g; if (r <= 0) break; }
    const b = maakHuurBod(x, kand.splice(j, 1)[0]); B.push(b); uit.push(b);
  }
  return uit;
}
// Haalbaar? (de speler is er nog, het venster is open, genoeg keepers en spelers)
const bodSpeler = b => mijnSel().find(y => y.n === b.n && y.leenlijst) || null;
// (het deel van zijn salaris dat zij betalen, voor de hele huurperiode, in één keer)
export const huurVergoeding = (b, x) => Math.round(loon(x) * b.loonPct / 100 * (b.duur ? DUUR[b.duur] / 2 : b.tot === 'winter' || T().venster === 'winter' ? .5 : 1) / 1000) * 1000;

export function accepteerHuur(id){
  const T0 = T(), B = huurBiedingen(), b = B.find(y => y.id === id); if (!b) return null;
  if (!vensterOpen()){ T0.huurBod = []; return 'Het transfervenster is dicht.'; }
  const sel = mijnSel(), x = bodSpeler(b);
  if (!x){ T0.huurBod = B.filter(y => y.n !== b.n); return 'Hij staat niet meer op de leenlijst.'; }
  x.leenlijst = false; const nee = magOpLeenlijst(x, sel); x.leenlijst = true;
  if (nee) return nee;
  const voor = refKracht(), verg = huurVergoeding(b, x);
  // uit je selectie, uit de opstelling, en de beloftes aan hem vervallen (zoals bij een verkoop)
  sel.splice(sel.indexOf(x), 1); selectie(T0.club);
  opst().ids = opst().ids.filter(n => n !== x.n);
  if (T0.wensen) T0.wensen.beloftes = (T0.wensen.beloftes || []).filter(p => p.n !== x.n);
  x.leenlijst = false; x.basis = false;
  // een speler die wilde spelen (of weg wilde om te spelen) is blij met zijn kans
  const wilde = x.eis === 'speeltijd' || x.ontevreden > 0 || x.wilWeg;
  x.ontevreden = 0; x.boos = b.rol === 'basis' ? 0 : Math.max(0, (x.boos || 0) - 3); x.wilWeg = false; x.wegMag = false; x.wegWeken = 0;
  verhuurd().push({speler:x, club:b.club, sinds:{jaar:S.jaar, ronde:S.ronde, venster:T0.venster}, tot:b.tot, duur:b.duur || null, terug:b.duur ? terugMoment(S.jaar, T0.venster, b.duur) : null, helftenGeweest:0, rol:b.rol, loonPct:b.loonPct, vergoeding:verg,
    koopoptie:b.koopoptie || 0, kStart:x.k, weken:0, bles:x.bles || 0, stats:{wed:0, min:0, g:0, a:0, cijferSom:0, motm:0}, maand:{min:0, g:0, a:0, cs:0, wed:0}});
  T0.budget += verg; if (T0.sz) T0.sz.saldo = (T0.sz.saldo || 0) + verg;
  T0.huurBod = B.filter(y => y.n !== b.n);
  herbereken(voor); vulAan(); pasToe();
  const club = CLUBS[b.club].n;
  krantMelding(`${club} huurt ${nm(x)} van ${CLUBS[T0.club].n}`, `De ${POS_NAAM[x.pos].toLowerCase()} (${x.lft}, klasse ${x.k}) speelt ${duurTekst(b)} bij ${club}. "Hier krijg ik de minuten die ik nodig heb."`);
  log(`${nm(x)} vertrekt op huurbasis naar ${club} (${ROL_NAAM[b.rol].toLowerCase()}).`, false);
  const kind = x.kind ? ` Je ${team.zoon} knuffelt je bij het afscheid: "${S.sp.vrouw ? 'Mam' : 'Pap'}, ik ga laten zien dat ik het kan. Als ik terugkom, ben ik beter."` : '';
  return `${nm(x)} gaat ${duurTekst(b)} naar ${club}.${verg ? ` Ze betalen ${b.loonPct}% van zijn salaris: ${geldTxt(verg)} erbij in je budget.` : ''}${x.kind ? kind : wilde ? ' Hij is blij dat hij kan spelen.' : ''}`;
}
export function wijsHuurAf(id){
  const T0 = T(), B = huurBiedingen(), b = B.find(y => y.id === id); if (!b) return null;
  T0.huurBod = B.filter(y => y.id !== id);
  return `Je wijst het huurbod van ${CLUBS[b.club].n} af.`;
}

/* ---------- Terug naar je selectie ---------- */
// Terughalen kan in de winterstop (niet in hetzelfde venster waarin hij vertrok)
export function magTerughalen(L){
  const T0 = T(); if (!T0 || !vensterOpen()) return false;
  return !(L.sinds.jaar === S.jaar && L.sinds.venster === T0.venster);
}
export function haalTerug(i){
  const T0 = T(), V = verhuurd(), L = V[i]; if (!L) return null;
  if (!magTerughalen(L)) return 'Terughalen kan alleen in een volgend transfervenster.';
  // je betaalt het deel van de vergoeding terug voor de tijd dat hij er niet meer is
  const n = helften(L), rest = Math.max(0, n - (L.helftenGeweest || 1));
  const terugbetalen = rest ? Math.round(L.vergoeding * rest / n / 1000) * 1000 : 0;
  if (terugbetalen){ T0.budget -= terugbetalen; if (T0.sz) T0.sz.saldo = (T0.sz.saldo || 0) - terugbetalen; }
  const x = L.speler;
  if (L.rol === 'basis' && L.stats.wed >= 5) x.boos = clamp((x.boos || 0) + 1, 0, 10); // hij speelde daar en moet nu weer knokken voor zijn plek
  keerTerug(L, 'terug');
  return `${nm(x)} is terug van ${CLUBS[L.club].n}.${terugbetalen ? ` Je betaalt ${geldTxt(terugbetalen)} van de huurvergoeding terug.` : ''}`;
}
// Hij komt terug (of de club licht de koopoptie): reden 'einde' (de huur is afgelopen) of 'terug' (teruggehaald)
function keerTerug(L, reden){
  const T0 = T(), V = verhuurd(), x = L.speler, club = CLUBS[L.club].n, gem = L.stats.wed ? L.stats.cijferSom / L.stats.wed : 0;
  V.splice(V.indexOf(L), 1);
  const samen = {n:x.n, v:x.v, club:L.club, wed:L.stats.wed, g:L.stats.g, a:L.stats.a, cijfer:huurCijfer(L), kVan:L.kStart, kNaar:x.k, jaar:S.jaar};
  // de koopoptie: speelde hij goed, dan willen ze hem houden
  if (reden === 'einde' && L.koopoptie && L.stats.wed >= 8 && rnd() < clamp(.2 + (gem - 6.6) * .5 + (L.rol === 'basis' ? .1 : 0), .05, .85)){
    const sk = selectie(L.club); sk.push({...x, basis:false, leenlijst:false, boos:0, ontevreden:0}); herschik(sk);
    T0.budget += L.koopoptie; if (T0.sz) T0.sz.saldo = (T0.sz.saldo || 0) + L.koopoptie;
    noteerDeal(T0.club, L.club, x, 'trainer', {som:L.koopoptie});
    krantMelding(`${club} licht de koopoptie op ${nm(x)}`, `Na een sterke huurperiode (${L.stats.wed} wedstrijden, gemiddeld een ${cijferTxt(gem)}) neemt ${club} de ${POS_NAAM[x.pos].toLowerCase()} definitief over voor ${geldTxt(L.koopoptie)}.`);
    log(`${club} licht de koopoptie: ${nm(x)} blijft daar. ${geldTxt(L.koopoptie)} erbij in je budget.`);
    T0.verhuurKlaar = [{...samen, verkocht:L.koopoptie}].concat(T0.verhuurKlaar || []).slice(0, 5);
    return;
  }
  const sel = mijnSel(), voor = refKracht();
  x.basis = false; x.leenlijst = false; x.bles = L.bles || 0; x.fit = x.fit ?? 100; x.bT = x.bT || 0;
  if (L.stats.min >= 600) x.ontevreden = 0;
  sel.push(x);
  herbereken(voor); pasToe();
  const groei = x.k - L.kStart;
  log(`${nm(x)} is terug van ${club}: ${meervoud(L.stats.wed, 'wedstrijd', 'wedstrijden')}, ${meervoud(L.stats.g, 'goal', 'goals')}, ${meervoud(L.stats.a, 'assist', 'assists')}, gemiddeld ${huurCijfer(L)}.${groei > 0 ? ` Hij groeide van klasse ${L.kStart} naar ${x.k}.` : ''}`);
  T0.verhuurKlaar = [samen].concat(T0.verhuurKlaar || []).slice(0, 5);
}

/* ---------- Haken (game/trainer.js en trainer/prive.js) ---------- */
// Een transfervenster gaat open: wie tot de winterstop gehuurd was komt terug, en clubs doen biedingen op de leenlijst
export function verhuurVensterOpen(){
  const T0 = T(); if (!T0 || T0.o23) return;
  const sleutel = `${S.jaar}|${T0.venster}`; if (T0.huurVenster === sleutel) return;
  T0.huurVenster = sleutel; T0.huurBod = [];
  for (const L of verhuurd().slice()){ // wie zijn huurperiode erop heeft zitten, komt terug; de rest blijft nog
    const t = terugVan(L);
    if (T0.venster === 'winter' && t.moment === 'winter' && t.jaar <= S.jaar) keerTerug(L, 'einde');
    else L.helftenGeweest = (L.helftenGeweest || 0) + 1;
  }
  for (const x of leenlijst()) biedingenVoor(x);
}
// Het seizoen is om (vóór het nieuwe seizoen begint, zodat hij met de rest van je selectie een jaar ouder wordt)
export function verhuurSeizoenEinde(){
  const T0 = T(); if (!T0 || T0.o23) return;
  // (S.jaar is hier al het nieuwe seizoen) wie tot nu gehuurd was komt terug; wie langer gehuurd is, wordt een jaar ouder en blijft
  for (const L of verhuurd().slice()){
    const t = terugVan(L);
    if (t.jaar < S.jaar) keerTerug(L, 'einde');
    else { const x = L.speler; x.lft = (x.lft || 25) + 1; L.seizoenen = (L.seizoenen || 0) + 1;
      log(`${nm(x)} blijft nog ${t.moment === 'winter' ? 'tot de winterstop' : 'een seizoen'} bij ${CLUBS[L.club] ? CLUBS[L.club].n : 'zijn huurclub'}.`); }
  }
  T0.huurBod = [];
}
// Je gaat naar een andere club: wie verhuurd is, gaat terug naar je oude club
export function verhuurBijVertrek(vorig){
  if (!vorig || !vorig.verhuurd || !vorig.verhuurd.length || vorig.club == null) return;
  const sk = selectie(vorig.club);
  for (const L of vorig.verhuurd) sk.push({...L.speler, basis:false, leenlijst:false});
  sk.forEach(x => { x.leenlijst = false; }); herschik(sk);
  vorig.verhuurd = []; vorig.huurBod = [];
}
// Elke week: de biedingen vervallen als het venster dicht is, en elke gehuurde speler speelt zijn wedstrijd
export function verhuurWeek(){
  const T0 = T(); if (!T0 || T0.o23 || T0.gestopt) return;
  if (!vensterOpen() && (T0.huurBod || []).length) T0.huurBod = [];
  for (const L of verhuurd()) speelHuurWeek(L);
}

/* ---------- Een week bij de huurclub ---------- */
const GOAL = {K:0, V:.05, M:.15, A:.36}, ASSIST = {K:.01, V:.07, M:.2, A:.18};
function speelHuurWeek(L){
  const x = L.speler, c = CLUBS[L.club], club = c ? c.n : 'zijn huurclub', s = c ? c.s : 50, M = L.maand, meld = [];
  L.weken++;
  if (L.bles > 0){ L.bles--; x.fit = clamp((x.fit ?? 100) + 10, 0, 100); }
  else {
    const verschil = clamp(x.k - s, -15, 15), pSpeel = clamp((L.rol === 'basis' ? .86 : .55) + verschil / 20, .1, .97);
    if (rnd() < pSpeel){
      const start = L.rol === 'basis' || rnd() < .45 + verschil / 25;
      const min = start ? (rnd() < .7 ? 90 : randInt(60, 88)) : randInt(10, 35), f = clamp(1 + verschil / 25, .3, 1.45) * min / 90;
      const g = poisson(GOAL[x.pos] * f), a = poisson(ASSIST[x.pos] * f);
      let cijfer = 6.3 + verschil / 14 + g * .7 + a * .35 + (rnd() * 1.8 - .9);
      if (min < 30) cijfer = 6 + (cijfer - 6) * .4;
      cijfer = clamp(Math.round(cijfer * 10) / 10, 4.5, 10);
      const eersteGoal = g > 0 && L.stats.g === 0;
      L.stats.wed++; L.stats.min += min; L.stats.g += g; L.stats.a += a; L.stats.cijferSom += cijfer;
      M.wed++; M.min += min; M.g += g; M.a += a; M.cs += cijfer;
      x.fit = clamp((x.fit ?? 100) - randInt(0, 3) + 2, 60, 100);
      if (eersteGoal) meld.push(`⚽ ${nm(x)} scoort zijn eerste goal voor ${club}!`);
      if (min >= 60 && cijfer >= 8.3){ L.stats.motm++; meld.push(`⭐ ${nm(x)} is man van de wedstrijd bij ${club} (cijfer ${cijferTxt(cijfer)}).`); }
      // groeien door te spelen: hoe jonger, hoe sneller (tot zijn potentie)
      if (min >= 60) groei(L, cijfer, meld);
      if (rnd() < .025 + (min >= 60 ? .01 : 0)){ L.bles = randInt(1, 5); meld.push(`🚑 ${nm(x)} raakt geblesseerd bij ${club}. Hij is ${L.bles === 1 ? 'een week' : `${L.bles} weken`} uit de roulatie.`); }
    }
  }
  for (const t of meld) log(t);
  // het leenrapport: elke 4 weken
  if (L.weken % 4 === 0){
    const r = !M.wed ? `📋 Leenrapport: ${nm(x)} kwam de laatste 4 weken niet in actie bij ${club}.${L.bles > 0 ? ' Hij is nog geblesseerd.' : ''}`
      : `📋 Leenrapport: ${nm(x)} speelde de laatste 4 weken ${M.min} minuten bij ${club}. Doelpunten: ${M.g}, assists: ${M.a}. Gemiddeld cijfer: ${cijferTxt(M.cs / M.wed)}.`;
    log(r);
    L.maand = {min:0, g:0, a:0, cs:0, wed:0};
  }
}
function groei(L, cijfer, meld){
  const x = L.speler, lft = x.lft || 25;
  const kans = lft <= 19 ? .075 : lft <= 21 ? .06 : lft <= 23 ? .04 : lft <= 26 ? .012 : 0;
  const plafond = Math.min(95, x.pot || (L.kStart + (lft <= 21 ? 7 : lft <= 23 ? 4 : 1)));
  if (x.k >= plafond || rnd() >= kans * (cijfer >= 7 ? 1.3 : 1)) return;
  x.k++;
  meld.push(`📈 ${nm(x)} groeit door zijn speeltijd bij ${CLUBS[L.club].n}: klasse ${x.k - 1} → ${x.k}.`);
}
