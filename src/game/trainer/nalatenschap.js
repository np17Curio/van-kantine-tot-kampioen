import { S, seizoenLabel } from '../../core/state.js';
import { CLUBS, DIVS } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { KRANTEN, metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { mijnSel } from './ploeg.js';

/* ===================== Trainer: jouw nalatenschap ===================== */
// S.trainerNala: {clubs:[{n, id, land, o23, van, tot, wed, w, sz, plekken:[], prijzen:[]}], spelers:{key:{n, club, k0, k, kMax, lft0, wk}},
//   tactiek:{aanval:n, …}, totWed, totW, hier, sleutel, seizoenen:[{s, club, plek, div, prijzen}], afscheid}
export function nala(){
  const N = S.trainerNala || (S.trainerNala = {clubs:[], spelers:{}, tactiek:{}, totWed:null, totW:null, hier:0, sleutel:null, seizoenen:[], afscheid:null});
  N.clubs = N.clubs || []; N.spelers = N.spelers || {}; N.tactiek = N.tactiek || {}; N.seizoenen = N.seizoenen || [];
  return N;
}
const GROOT = 5; // zoveel klasse erbij onder jou: dan heb je hem "groot gemaakt"
const MAX_SPELERS = 80;

// De periode bij je huidige club (een nieuwe periode als de club wisselt, of als je opnieuw bij dezelfde club begint)
function periode(N){
  const T0 = S.trainer, land = thuisLand(), sleutel = `${land}|${T0.club}|${T0.o23 ? 1 : 0}`;
  let P = N.clubs[N.clubs.length - 1];
  if (!P || N.sleutel !== sleutel || (T0.hier || 0) < (N.hier || 0)){
    if (P && !P.tot) P.tot = S.jaar;
    const c = CLUBS[T0.club];
    P = {n:c ? c.n : '?', id:T0.club, land, o23:!!T0.o23, van:S.jaar, tot:null, wed:0, w:0, sz:0, plekken:[], prijzen:[], oud:!!T0.oudeClub};
    N.clubs.push(P); N.sleutel = sleutel;
    if (N.totWed == null || N.totWed > (T0.totWed || 0)){ N.totWed = T0.totWed || 0; N.totW = T0.totW || 0; }
  }
  N.hier = T0.hier || 0;
  return P;
}
// Elke week (na de wedstrijd): wedstrijden bij deze club, de tactiek, en hoe je spelers groeien
export function nalaWeek(){
  const T0 = S.trainer; if (!T0 || T0.gestopt || T0.club == null || !CLUBS[T0.club]) return;
  const N = nala(), P = periode(N);
  if (N.totWed == null){ N.totWed = T0.totWed || 0; N.totW = T0.totW || 0; }
  const dw = Math.max(0, (T0.totWed || 0) - N.totWed), dW = Math.max(0, (T0.totW || 0) - N.totW);
  P.wed += dw; P.w += dW; N.totWed = T0.totWed || 0; N.totW = T0.totW || 0;
  if (T0.oudeClub) P.oud = true;
  if (dw) N.tactiek[T0.tactiek || 'balans'] = (N.tactiek[T0.tactiek || 'balans'] || 0) + dw;
  let sel = []; try { sel = mijnSel() || []; } catch (e){ sel = []; }
  for (const x of sel){
    if (!x || !x.n || x.k == null) continue;
    const key = `${x.n}|${P.n}`, e = N.spelers[key];
    if (!e) N.spelers[key] = {n:x.n, vn:metVoorletter(x), club:P.n, o23:!!T0.o23, k0:x.k, k:x.k, kMax:x.k, lft0:x.lft || 25, lft:x.lft || 25, wk:1};
    else { e.k = x.k; e.kMax = Math.max(e.kMax, x.k); e.lft = x.lft || e.lft; e.wk++; }
  }
}
// Spelers die je groot maakte: veel gegroeid onder jou (of als jong talent doorgebroken)
export function grootGemaakt(n = 12){
  return Object.values(nala().spelers).map(e => ({...e, groei:e.kMax - e.k0}))
    .filter(e => e.groei >= GROOT || (e.lft0 <= 21 && e.groei >= 3 && e.kMax >= 60))
    .sort((a, b) => b.groei - a.groei || b.kMax - a.kMax).slice(0, n);
}
// Opruimen: wie weinig groeide en er niet meer is, vergeten we
function ruimOp(N){
  const l = Object.entries(N.spelers);
  if (l.length <= MAX_SPELERS) return;
  l.sort((a, b) => (b[1].kMax - b[1].k0) - (a[1].kMax - a[1].k0) || b[1].wk - a[1].wk);
  N.spelers = Object.fromEntries(l.slice(0, MAX_SPELERS));
}
// Einde van een seizoen (na trainerSeizoenEinde / o23SeizoenEinde): plek en prijzen bij deze club
export function nalaSeizoen(){
  const T0 = S.trainer, E = S.trainerEind; if (!T0 || !E) return;
  nalaWeek();
  const N = nala(), P = periode(N), sl = seizoenLabel();
  if (N.seizoenen.some(s => s.s === sl && s.club === E.clubNaam)) return; // (al bijgehouden)
  P.sz++; P.plekken.push(E.plek); P.prijzen.push(...(E.prijzen || []));
  N.seizoenen.push({s:sl, club:E.clubNaam, plek:E.plek, div:E.o23 ? `O23 ${DIVS[E.t] || ''}` : DIVS[E.t] || '', prijzen:(E.prijzen || []).slice(), promo:!!(E.mijn && E.mijn.naar < E.mijn.van), degr:!!(E.mijn && E.mijn.naar > E.mijn.van)});
  ruimOp(N);
}

// De cijfers van je trainersloopbaan
export function nalaStats(){
  const T0 = S.trainer || {}, N = nala(), prijzen = T0.prijzen || [], hist = T0.hist || [];
  const titels = prijzen.filter(p => /^Kampioen/.test(p)).length, tvj = prijzen.filter(p => /Trainer van het Jaar/.test(p)).length;
  const bekers = prijzen.length - titels - tvj, promoties = hist.filter(h => /gepromoveerd/.test(h)).length;
  const wed = T0.totWed || 0, w = T0.totW || 0, pct = wed ? Math.round(100 * w / wed) : 0;
  const clubs = N.clubs.length ? N.clubs : [];
  const seizoenen = T0.seizoenen || N.seizoenen.length || 0, groot = grootGemaakt(50).length;
  const tk = Object.entries(N.tactiek).sort((a, b) => b[1] - a[1]), totTk = tk.reduce((t, x) => t + x[1], 0);
  const stijl = tk.length && totTk >= 10 && tk[0][1] / totTk >= .5 ? tk[0][0] : null;
  const perClub = {}; for (const P of clubs) perClub[P.n] = (perClub[P.n] || 0) + (P.sz || 0);
  const trouw = Object.entries(perClub).sort((a, b) => b[1] - a[1])[0] || null;
  return {wed, w, pct, titels, bekers, tvj, promoties, seizoenen, groot, stijl, trouw, ontslagen:T0.ontslagen || 0, clubs:new Set(clubs.map(P => P.n)).size, prijzen:prijzen.length, rep:Math.round(T0.rep ?? 0)};
}
// Je bijnaam bij de fans: hangt af van je prijzen, je speelstijl en je resultaten
export function bijnaam(st = nalaStats()){
  const v = !!(S.sp && S.sp.vrouw), mister = v ? 'Miss' : 'Mister';
  if (st.titels >= 5) return {n:'De Kampioenenmaker', d:`${st.titels} landstitels. Waar jij komt, hangt een schaal.`};
  if (st.bekers >= 3 && st.bekers > st.titels) return {n:'De Bekerkoning', d:`${st.bekers} bekers. In een knock-out ben je niet te kloppen.`};
  if (st.promoties >= 2 && st.promoties >= st.titels) return {n:`${mister} Promotie`, d:`${st.promoties} keer gepromoveerd. Clubs bellen jou als ze omhoog willen.`};
  if (st.titels >= 2) return {n:'De Kampioenenmaker', d:`${st.titels} landstitels. Waar jij komt, hangt een schaal.`};
  if (st.trouw && st.trouw[1] >= 8) return {n:`${mister} ${st.trouw[0]}`, d:`${st.trouw[1]} seizoenen bij dezelfde club. Je bent er bijna een meubelstuk.`};
  if (st.groot >= 5) return {n:'De Talentenfluisteraar', d:`${st.groot} spelers werden onder jou een stuk beter.`};
  if (st.stijl === 'verdedig' && st.pct >= 40) return {n:'De Generaal', d:'Orde, discipline en een dichte defensie. Tegen jouw ploeg scoor je niet makkelijk.'};
  if (st.stijl === 'aanval') return {n:'De Aanvalsprofessor', d:'Jouw ploegen spelen naar voren. Altijd spektakel.'};
  if (st.stijl === 'rotatie') return {n:'De Wisselmeester', d:'Bij jou krijgt iedereen zijn minuten. En niemand is ooit moe.'};
  if (st.ontslagen >= 3) return {n:'De Brandweerman', d:`${st.ontslagen} keer ontslagen, en toch steeds weer een nieuwe club. Jij blust overal brandjes.`};
  if (st.wed >= 30 && st.pct >= 58) return {n:'De Winnaar', d:`${st.pct}% van je wedstrijden gewonnen. Verliezen zit niet in je systeem.`};
  if (st.wed >= 30 && st.pct < 30) return {n:'De Eeuwige Optimist', d:'De uitslagen zaten niet altijd mee, maar je gaf nooit op.'};
  return {n:'De Vakman', d:'Geen grote woorden, wel hard werken. Spelers en bestuurders weten wat ze aan je hebben.'};
}
// Alle clubs die je trainde, samengevoegd per periode (voor het overzicht)
export function nalaClubs(){
  return nala().clubs.map(P => ({...P, pct:P.wed ? Math.round(100 * P.w / P.wed) : 0, beste:P.plekken.length ? Math.min(...P.plekken) : null}));
}

// Bij je afscheid als trainer (stopTrainer): een erehaag van oud-spelers, een afsluitende tekst en een krantenartikel.
// Het event komt vóór het eindscherm (S.priveTerug = 'einde').
export function trainerAfscheid(){
  const T0 = S.trainer; if (!T0) return;
  try { nalaWeek(); } catch (e){}
  const N = nala(); if (N.afscheid) return;
  const st = nalaStats(), bn = bijnaam(st), oud = grootGemaakt(6).map(e => e.vn || e.n);
  const c = CLUBS[T0.club], clubN = c ? c.n : '';
  N.afscheid = {jaar:S.jaar, bijnaam:bn.n, wed:st.wed, pct:st.pct, prijzen:st.prijzen};
  if (S.einde) S.einde.trainerBijnaam = bn.n;
  krantMelding(`Afscheid van "${bn.n}": ${S.sp.naam} stopt als trainer`, `Seizoenen: ${st.seizoenen}. Clubs: ${st.clubs}. Wedstrijden: ${st.wed}. Prijzen: ${st.prijzen}. ${bn.d}`, KRANTEN[0]);
  const haag = oud.length ? `Bij de uitgang van ${clubN || 'het stadion'} staat een erehaag van oud-spelers: ${oud.join(', ')}. Spelers die onder jou groot werden.` : `Bij de uitgang van ${clubN || 'het stadion'} staat een erehaag van je spelers en je staf.`;
  const tekst = `Je laatste dag als trainer. ${haag} Ze klappen als je langsloopt. Iemand roept "${bn.n}!" en de rest neemt het over. ${st.wed} wedstrijden, ${st.pct}% gewonnen, prijzen: ${st.prijzen}. Wat zeg je als laatste?`;
  const slot = t => { if (S.einde) S.einde.trainerSlot = t; return t; };
  const ev = {soort:'club', tekst, opts:[
    {l:'"Jullie hebben mij een betere trainer gemaakt."', sim:true, f(){ return slot(`Je schudt iedere oud-speler de hand. Sommigen hebben tranen in hun ogen. Zo eindigt de loopbaan van "${bn.n}".`); }},
    {l:'Een laatste peptalk, voor de vorm', f(){ return slot(`Je zet je nog één keer schrap: "Kin omhoog, borst vooruit!" Iedereen lacht. Zo kennen ze je.`); }},
    {l:'Stil zwaaien en naar huis', f(){ return slot('Je zegt niets. Je zwaait, stapt in de auto en rijdt weg. Thuis wacht de achtertuin.'); }}]};
  S.ev = ev; S.volgEv = null; S.priveTerug = 'einde'; S.fase = 'event'; // (het laatste woord: dit gaat voor alles)
}
