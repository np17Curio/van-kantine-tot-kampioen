import { S } from '../../core/state.js';
import { CLUBS } from '../../data/gegevens.js';
import { NAMEN_LAND } from '../../data/namen-land.js';
import { ACHTERNAMEN, VOORL, landVanSel } from '../competitie/spelers.js';
import { ck } from '../transfers/buitenland.js';
import { jijBij } from './historie.js';

/* ===================== Hall of fame per club ===================== */
// Elke club heeft zijn legendes: de tien grootsten uit de clubgeschiedenis. Die zijn verzonnen, maar altijd dezelfde voor dezelfde
// club (een vaste dobbelsteen op de clubnaam), en ze passen bij het niveau: een amateurclub heeft lokale helden met een paar
// honderd wedstrijden en een kampioenschap in de derde klasse, een topclub sterren met honderden goals en een kast vol prijzen.
// Jij telt mee met je echte cijfers bij die club (historie.js jijBij: wedstrijden, goals, assists) plus je prijzen daar.
// Er wordt niks extra's bewaard behalve je vorige plek per club (S.hof[sleutel] = {rang}), voor de melding als je stijgt.

export const HOF_MAX = 10;
// De legendescore: wedstrijden, goals en assists, prijzen het meest (en een clublegende krijgt een bonus). Een keeper of verdediger
// scoort weinig: voor hen tellen de wedstrijden zwaarder, zodat ook een trouwe keeper bovenaan kan staan
export const SCORE = {wed:.5, g:3, a:2, prijs:25, legende:40};
export const WED_WEGING = {SPITS:.5, MID:.9, VERD:1.6, KEEPER:2};
export const wedWeging = pos => WED_WEGING[pos] ?? .9;
const score = x => Math.round((x.wed || 0) * wedWeging(x.pos) + (x.g || 0) * SCORE.g + (x.a || 0) * SCORE.a + (x.prijzen || 0) * SCORE.prijs + (x.legende ? SCORE.legende : 0));

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// een eigen dobbelsteen (niet de spel-rnd: dan zou het bekijken van de hall of fame het spel veranderen)
function dobbel(zaad){ let h = zaad || 1; return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }

// Topclubs krijgen sterren met een voornaam (zoals in de echte grote clubs), de rest voorletter + achternaam
const STERREN = ['Marco', 'Andrés', 'Luís', 'Rafael', 'Thierry', 'Zlatan', 'Diego', 'Kenji', 'Sergio', 'Paolo', 'Ruud', 'Hristo', 'Didier', 'Fabio', 'Jari', 'Karim', 'Mateo', 'Emil', 'Tomás', 'Youssef', 'Viktor', 'Joaquín', 'Nikola', 'Dennis'];
const STERREN_V = ['Marta', 'Ada', 'Lieke', 'Sam', 'Vivianne', 'Alexia', 'Megan', 'Pernille', 'Wendie', 'Fridolina', 'Daniëlle', 'Ji-so', 'Amandine', 'Lucy', 'Asisat', 'Caroline'];
const POS = ['SPITS', 'SPITS', 'MID', 'MID', 'VERD', 'KEEPER', 'MID', 'SPITS', 'VERD', 'VERD'];
export const POS_KORT = {SPITS:'SPI', MID:'MID', VERD:'VER', KEEPER:'KEE'};

const clubSleutel = id => String(ck(id));
const landVan = id => landVanSel(clubSleutel(id));
const vrouwen = () => { const c = S && S.sp; return !!(c && c.vrouw); };

// De verzonnen legendes van een club (vast per club)
export function hofLegendes(id){
  const c = CLUBS[id]; if (!c) return [];
  const r = dobbel(hash('hof|' + c.n + '|' + landVan(id))), kies = l => l[Math.floor(r() * l.length)];
  const kracht = Math.max(.15, Math.min(1, ((c.s ?? 50) - 25) / 70)); // (0,15 voor de kantineclub, 1 voor de wereldtop)
  const top = (c.s ?? 50) >= 78 || c.t === -1, land = landVan(id), namen = NAMEN_LAND[land] || ACHTERNAMEN, bezet = new Set(), uit = [];
  const tot = (S && S.jaar ? S.jaar : 2026) - 3; // (hun loopbaan is voorbij: tot een paar jaar voor nu)
  for (let i = 0; i < 12; i++){
    let n; for (let k = 0; k < 20; k++){ const a = r() < .8 ? kies(namen) : kies(ACHTERNAMEN); n = top && r() < .7 ? `${kies(vrouwen() ? STERREN_V : STERREN)} ${a}` : `${kies(VOORL)}. ${a}`; if (!bezet.has(n)) break; }
    bezet.add(n);
    const pos = POS[i % POS.length], jaren = 7 + Math.floor(r() * 9), j0 = Math.min(tot - jaren, 1950 + Math.floor(r() * (tot - 1950 - jaren))); // (verspreid over de clubgeschiedenis)
    const wed = Math.round((150 + r() * 330) * (.75 + kracht * .45) * (jaren / 11));
    const tempoG = pos === 'SPITS' ? .38 + r() * .3 : pos === 'MID' ? .1 + r() * .16 : pos === 'VERD' ? .02 + r() * .06 : 0;
    const tempoA = pos === 'MID' ? .16 + r() * .18 : pos === 'SPITS' ? .08 + r() * .12 : pos === 'VERD' ? .04 + r() * .07 : 0;
    const prijzen = Math.round(r() * (1.5 + kracht * 7) * (jaren / 11)), legende = r() < .5;
    const x = {n, pos, j0, j1:j0 + jaren, wed, g:Math.round(wed * tempoG * (.8 + kracht * .4)), a:Math.round(wed * tempoA), prijzen, legende, sleutel:'hof|' + c.n + '|' + i, leeftijd:Math.max(40, tot + 3 - j0 + 18)};
    x.score = score(x); uit.push(x);
  }
  // (de top gaat in de loop van de jaren omhoog: ouder = vaak meer gespeeld, maar we sorteren gewoon op de score)
  return uit.sort((a, b) => b.score - a.score).slice(0, HOF_MAX);
}

// Jij bij deze club, als legende-kandidaat (null als je er nooit speelde)
export function hofJij(id){
  const c = CLUBS[id]; if (!c || !S || !S.sp || !S.car) return null;
  let b; try { b = jijBij(id); } catch (e){ b = {g:0, a:0, w:0, legende:false}; }
  const sz = (S.car.seizoenen || []).filter(x => x && x.club === c.n);
  const nu = id === S.sp.club && !S.sp.clubloos;
  if (!b.w && !sz.length && !nu) return null;
  const prijzen = sz.filter(x => x.plek === 1 || /gewonnen/.test(String(x.beker || ''))).length;
  const jaren = sz.map(x => parseInt(String(x.s), 10)).filter(isFinite), j0 = jaren.length ? Math.min(...jaren) : S.jaar, j1 = nu ? null : (jaren.length ? Math.max(...jaren) + 1 : S.jaar);
  const legende = (S.car.prijzen || []).includes(`Clublegende van ${c.n}`) || (nu && !!S.sp.legendeHier);
  const x = {n:S.sp.naam, pos:S.sp.pos === 'KEEPER' ? 'KEEPER' : S.sp.pos, j0, j1, wed:b.w || sz.reduce((t, s) => t + (s.wed || 0), 0), g:b.g || 0, a:b.a || 0, prijzen, legende, jij:true};
  x.score = score(x); return x;
}

// De ranglijst (de legendes plus jij, als je er gespeeld hebt) en jouw plek (null = je speelde er nooit, rang > 10 = net erbuiten)
export function hofLijst(id){
  const leg = hofLegendes(id), jij = hofJij(id);
  if (!jij) return {lijst:leg, jij:null, rang:null};
  const alle = [...leg, jij].sort((a, b) => b.score - a.score || (a.jij ? -1 : 1)), rang = alle.indexOf(jij) + 1;
  return {lijst:alle.slice(0, HOF_MAX), jij, rang, alle};
}

// Wat moet je nog doen om een plek te stijgen? "nog 23 goals tot #6 (J. de Vries)" (in goals, want die tellen het zwaarst)
export function hofVolgende(id){
  const h = hofLijst(id); if (!h.jij) return null;
  if (h.rang === 1) return {rang:1, tekst:'Je bent de grootste legende in de geschiedenis van de club.'};
  const boven = h.alle[h.rang - 2], verschil = boven.score - h.jij.score, goals = Math.max(1, Math.ceil((verschil + 1) / SCORE.g)), wed = Math.max(1, Math.ceil((verschil + 1) / wedWeging(h.jij.pos)));
  const doel = h.rang > HOF_MAX ? `de hall of fame (#${h.rang - 1}, ${boven.n})` : `#${h.rang - 1} (${boven.n})`;
  const wat = h.jij.pos === 'KEEPER' || h.jij.pos === 'VERD' ? `${wed} wedstrijden` : `${goals} goals`;
  return {rang:h.rang, binnen:h.rang <= HOF_MAX, boven, tekst:`Je staat #${h.rang} · nog ${wat} tot ${doel}`};
}

// Aan het eind van een seizoen of bij je afscheid van een club: ben je de hall of fame binnengekomen, of gestegen?
// Geeft een zin terug (of null) en onthoudt je plek. id = de club (standaard je huidige club)
export function hofSeizoenEinde(id = S && S.sp && S.sp.club){
  if (!S || !S.sp || id == null || !CLUBS[id]) return null;
  const h = hofLijst(id); if (!h.jij) return null;
  const M = S.hof || (S.hof = {}), k = clubSleutel(id), oud = M[k] && M[k].rang, c = CLUBS[id];
  M[k] = {rang:h.rang, n:c.n};
  if (h.rang > HOF_MAX) return null;
  if (!oud || oud > HOF_MAX) return h.rang === 1 ? `Je staat bovenaan de hall of fame van ${c.n}: de grootste legende ooit!` : `Je staat nu in de hall of fame van ${c.n}: #${h.rang} aller tijden.`;
  if (h.rang < oud) return h.rang === 1 ? `Je bent de grootste legende van ${c.n} ooit: #1 in de hall of fame!` : `Je stijgt in de hall of fame van ${c.n}: van #${oud} naar #${h.rang}.`;
  return null;
}

// De clubs waar je ooit speelde (voor de keuze in het scherm): je huidige club eerst
export function hofClubs(){
  if (!S || !S.sp) return [];
  const namen = new Set(((S.car && S.car.seizoenen) || []).map(x => x && x.club).filter(Boolean)), ids = [];
  if (!S.sp.clubloos && S.sp.club != null && CLUBS[S.sp.club]) ids.push(S.sp.club);
  CLUBS.forEach((c, i) => { if (c && namen.has(c.n) && !ids.includes(i)) ids.push(i); });
  return ids;
}
