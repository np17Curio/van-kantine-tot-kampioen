import { linieTelling } from '../team/formatie.js';
import { competitieNieuws } from '../media/competitienieuws.js';
import { S, club } from '../../core/state.js';
import { clamp, pick, randInt, rnd, shuffle } from '../../core/utils.js';
import { CLUBS, DIVS, divClubs, rondeInWeek } from '../../data/gegevens.js';
import { rondeParen, simGoals, speelLijst, teamUitslag } from './competitie.js';
import { ck } from '../transfers/buitenland.js';
import { vormBonus } from './vorm.js';
import { EIGEN_DEEL, NAMEN_LAND } from '../../data/namen-land.js';

/* ===================== Spelers van alle clubs ===================== */
// Elke club heeft een vaste selectie (verzonnen namen). Spitsen scoren vaker, middenvelders geven vaker assists
export const VOORL = 'ABCDEFGHJKLMNOPRSTVWY';
export const ACHTERNAMEN = ['De Vries','Bakker','El Amrani','Jansen','Mulder','Bosman','Kaya','Visser','Smit','Mendes','Van Dijkhuizen','Okafor','Hendriks','Yilmaz',
  'Van Leeuwen','Hoekstra','Dekker','Brouwer','Peters','Willems','Koster','Postma','Lindqvist','Moreno','Rossi','Kowalski','Haddad','Fischer','Nkosi','Carvalho',
  'Van den Berg','Meijer','De Boer','Vos','Jacobs','Kramer','Schouten','De Graaf','Huisman','Boukhari','Özdemir','Achterberg','Wouters','Blom','Van Wijk',
  'Sanchez','Ferreira','Novak','Andersen','Dubois','Müller','Okoro','Santos','Bianchi','Nowak','Laurent','Ibrahim','Pereira','Jovanović','Hansen','Martins','Kuipers',
  'Van Rijn','Sneijders','Dijkman','Boateng','Mertens','Lambert','Silva','Costa','Ramos','Keller','Berger','Schmidt','Ouali','Aksoy','Tahiri','Verbeek','Groen'];
// Namen die bij het land passen: vooral eigen spelers, de rest buitenlanders (jeugd: bijna altijd uit eigen land)
export const landVanSel = key => typeof key === 'string' && key.includes('|') ? key.split('|')[0] : 'Nederland';
export function landNaam(land, bezet = [], jeugd = false){
  const eigen = NAMEN_LAND[land] || ACHTERNAMEN, deel = jeugd ? .9 : (EIGEN_DEEL[land] ?? .7);
  const andere = Object.keys(NAMEN_LAND).filter(l => l !== land);
  for (let i = 0; i < 40; i++){
    const pool = rnd() < deel ? eigen : rnd() < .5 ? ACHTERNAMEN : NAMEN_LAND[pick(andere)], n = pick(pool);
    if (!bezet.includes(n)) return n;
  }
  const n = pick(eigen); return bezet.includes(n) ? n + ' jr.' : n;
}
// Oude opslag: clubs in het buitenland hadden Nederlandse namen. Eén keer omzetten (ook in je opstelling en ander trainerwerk)
function namenNaarLand(key, lijst){
  const land = landVanSel(key), M = S.namenLand = S.namenLand || {}; if (M[key] || land === 'Nederland') return; M[key] = 1;
  const map = {}, bezet = lijst.map(x => x.n);
  for (const x of lijst){
    if (x.vriend || x.rivaal || x.kind || x.kamptalent || x.ik) continue;
    const n = landNaam(land, bezet, x.jeugd); map[x.n] = n; bezet.push(n); x.n = n; x.v = pick(VOORL);
  }
  if (!S.trainer || !Object.keys(map).length) return;
  const loop = (o, d) => { if (!o || typeof o !== 'object' || d > 6) return; for (const k of Object.keys(o)){ const w = o[k];
    if (typeof w === 'string' && map[w] && k !== 'club' && k !== 'naam_club') o[k] = map[w]; else if (typeof w === 'object' && !(Array.isArray(w) && w === lijst)) loop(w, d + 1); } };
  const T0 = S.trainer, o23 = T0.o23Sel; T0.o23Sel = null; loop(T0, 0); T0.o23Sel = o23;
}
// Een selectie van 21 teamgenoten (met jou erbij 22): per positie hoe vaak iemand scoort (g) en een assist geeft (a).
// De eersten per positie zijn vaste basisspelers, de rest zit meestal op de bank
export const OPBOUW = {
  K:{g:[0, 0], a:[0, 0], basis:1},
  V:{g:[1.1, .7, .45, .3, .25, .2, .15], a:[1.6, 1.1, .8, .5, .4, .3, .3], basis:4},
  M:{g:[2.6, 2, 1.6, .7, .5, .4, .3], a:[3, 2.6, 2.2, 1, .8, .6, .5], basis:3},
  A:{g:[5, 4, 1.2, .8, .5], a:[2, 2.4, .8, .6, .4], basis:2},
};
export const POS_NAAM = {K:'Keeper', V:'Verdediger', M:'Middenvelder', A:'Aanvaller'};
// Wie er echt op het veld staat (geen keeper, geen reserve): voor kansen en kaarten in het verslag
export const inVeld = P => P.filter(x => x.basis && x.pos !== 'K');
export function selectie(id){
  const sel = S.sel = S.sel || {}, club = id; id = ck(id);
  if (!sel[id]) sel[id] = [];
  const lijst = sel[id];
  // Oude opslag had 9 spelers zonder positie: die houden naam, nummer en band, en de groep wordt aangevuld
  if (lijst.length && !lijst[0].pos) lijst.forEach((x, i) => { x.pos = i < 2 ? 'A' : i < 6 ? 'M' : 'V'; x.basis = true; });
  // Aanvullen van een bestaande selectie (na een verkoop of als er spelers stoppen): dat zijn jongens uit de eigen jeugd
  if (!lijst.length) (S.namenLand = S.namenLand || {})[id] = 1; // (een nieuwe selectie krijgt meteen namen van het land)
  if (lijst.length && !lijst.landOk) namenNaarLand(id, lijst);
  if (lijst.length < 21) vulAan(lijst, lijst.length >= 15 ? club : null, landVanSel(id));
  lijst.landOk = 1; // (niet opgeslagen: alleen om de controle niet elke keer te doen)
  // Elke speler heeft een klasse en een leeftijd (oude opslag: nu uitdelen, rond de sterkte van de club)
  // Iemand zonder goal- of assistgewicht (een oude maat die hierheen ging, oude opslag): de linie opnieuw verdelen naar klasse
  if (lijst.some(x => !Number.isFinite(x.g) || !Number.isFinite(x.a))) for (const [pos, o] of Object.entries(OPBOUW)) lijst.filter(x => x.pos === pos).sort((a, b) => (b.k || 0) - (a.k || 0)).forEach((x, i) => { if (!Number.isFinite(x.g) || !Number.isFinite(x.a)){ x.g = o.g[Math.min(i, o.g.length - 1)]; x.a = o.a[Math.min(i, o.a.length - 1)]; } });
  if (lijst.some(x => x.k === undefined)){ const s = CLUBS[club] ? CLUBS[club].s : 50; lijst.forEach(x => { if (x.k === undefined) geefKlasse(x, s); }); }
  return lijst;
}
// Klasse (zelfde schaal als jouw klasse) en leeftijd: basisspelers rond de clubsterkte, de bank wat lager, de jeugd jong en nog laag
export function geefKlasse(x, s){
  if (x.jeugd){ x.k = s + randInt(-12, -5); x.lft = randInt(17, 19); }
  else if (x.basis){ x.k = s + randInt(-4, 4); x.lft = randInt(22, 31); }
  else { x.k = s + randInt(-10, -2); x.lft = randInt(19, 32); }
  x.k = clamp(x.k, 25, 95);
}
function vulAan(lijst, jeugdVan, land = 'Nederland'){
  for (const [pos, o] of Object.entries(OPBOUW)){
    for (let i = lijst.filter(x => x.pos === pos).length; i < o.g.length; i++){
      const basis = i < o.basis;
      const x = {v:pick(VOORL), n:landNaam(land, lijst.map(y => y.n), jeugdVan != null), g:o.g[i], a:o.a[i], pos, basis};
      if (jeugdVan != null){ x.jeugd = true; x.sindsWeek = S.weekNr || 0; (S.jeugdIn = S.jeugdIn || []).push({club:jeugdVan, v:x.v, n:x.n, pos, week:x.sindsWeek}); if (S.jeugdIn.length > 80) S.jeugdIn = S.jeugdIn.slice(-80); }
      lijst.push(x);
    }
  }
}
// De basiself van een club voor een wedstrijd: altijd precies 11 (met jou erbij als metJou), en de wissels.
// Je vriend en je rivaal gaan voor; speel jij mee, dan maakt de zwakste op jouw linie plaats; te weinig: de sterkste wissel vult aan
const MIJN_LINIE = {SPITS:'A', MID:'M', VERD:'V', KEEPER:'K'};
export function startElf(id, metJou, vulPos){
  // Hoeveel spelers per linie: de formatie van de club (game/team/formatie.js). Speel jij mee, dan is er op jouw linie één plek minder
  const sel = selectie(id).filter(x => !(x.bles > 0) && !x.inO23), ik = MIJN_LINIE[S.sp.pos], speciaal = x => x.vriend || x.rivaal;
  const doel = linieTelling(id); if (metJou) doel[ik]--;
  const basis = sel.filter(x => x.basis).sort((a, b) => (speciaal(b) ? 1 : 0) - (speciaal(a) ? 1 : 0) || b.k - a.k), bank = sel.filter(x => !x.basis).sort((a, b) => b.k - a.k);
  const valAf = filter => { const kand = basis.filter(x => !speciaal(x) && filter(x)).sort((a, b) => a.k - b.k)[0] || basis.filter(filter).sort((a, b) => a.k - b.k)[0]; if (kand){ basis.splice(basis.indexOf(kand), 1); bank.unshift(kand); return true; } return false; };
  // te veel op een linie: de zwakste naar de bank (je vriend en je rivaal blijven staan)
  for (const l of ['K', 'V', 'M', 'A']) while (basis.filter(x => x.pos === l).length > doel[l] && valAf(x => x.pos === l)) {}
  bank.sort((a, b) => b.k - a.k);
  // te weinig: de sterkste wissel van die linie (of anders de sterkste veldspeler) vult aan
  const elf = basis.slice();
  for (const l of ['K', 'V', 'M', 'A']){
    let n = elf.filter(x => x.pos === l).length;
    while (n < doel[l] && bank.length){ let i = bank.findIndex(x => x.pos === l); if (i < 0) i = l === 'K' ? -1 : bank.findIndex(x => x.pos !== 'K'); if (i < 0) break; elf.push(bank.splice(i, 1)[0]); n++; }
  }
  return {elf, bank};
}
// Een speler kiezen naar zijn gewicht (g = scoort vaak, a = geeft vaak assists).
// Je jeugdvriend en je rivalen zijn belangrijke spelers van hun ploeg: zij krijgen een vast deel van de goals (en assists) van hun club,
// iets meer als ze beter zijn dan hun ploeggenoten. Lopen ze achter op dat deel, dan halen ze het in (geen spits die maar op 0 blijft
// staan); lopen ze ver voor, dan gaat het wat minder. Een vriend op de bank krijgt een derde; een rivaal staat altijd in de basis.
export const STER_DEEL = {g:{A:.33, M:.17, V:.06, K:0}, a:{A:.15, M:.22, V:.1, K:.01}};
const isSter = x => !!(x.vriend || x.rivaal);
function sterDeel(x, k, gem){
  const sp = S.sp, R = x.vriend ? sp.vriend : [sp.rivaal, ...(sp.rivalen || [])].find(r => r && r.n === x.n && r.v === x.v), club = R ? R.club : null;
  // (in de basis: ook als de formatie hem erbij haalt, dus wie je echt in de opstelling ziet staan)
  const start = x.basis || x.rivaal || (club != null && startElf(club).elf.includes(x));
  const basis = (STER_DEEL[k][x.pos] || 0) * clamp(1 + ((x.k || gem) - gem) * .03, .8, 1.35) * (start ? 1 : 1 / 3);
  const tab = club != null && S.tab && S.tab[club], st = S.ss && S.ss.st; if (!tab || !basis) return basis;
  const eigen = club === sp.club ? S.ss.g || 0 : 0, had = ((st && st[club + '|' + x.n]) || {})[k] || 0; // (jouw eigen goals tellen niet mee voor zijn deel)
  const tekort = Math.max(0, tab.dv - eigen) * basis * (k === 'a' ? .7 : 1) - had;
  return Math.min(.6, basis * clamp(1 + tekort * .3, .6, 2));
}
export function gewogen(lijst, k){
  const fit = x => !(x.bles > 0) && !x.inO23, gewoon = x => fit(x) && Number.isFinite(x[k]) && x[k] > 0 ? x[k] : 0; // (geblesseerd = niet gespeeld; zonder gewicht telt als 0, anders loopt de loting vast)
  const sterren = k === 'g' || k === 'a' ? lijst.filter(x => isSter(x) && fit(x)) : [];
  let w = gewoon;
  if (sterren.length){
    const b = lijst.filter(x => x.basis && x.k !== undefined && !isSter(x)), gem = b.length ? b.reduce((a, x) => a + x.k, 0) / b.length : 60;
    const rest = lijst.reduce((a, x) => a + (sterren.includes(x) ? 0 : gewoon(x)), 0), deel = new Map(sterren.map(x => [x, sterDeel(x, k, gem)]));
    const som = [...deel.values()].reduce((a, d) => a + d, 0), f = som > .75 ? .75 / som : 1; // (samen nooit meer dan driekwart)
    if (rest > 0) w = x => deel.has(x) ? deel.get(x) * f / (1 - som * f) * rest : gewoon(x);
  }
  let tot = 0; for (const x of lijst) tot += w(x); if (!(tot > 0)) return pick(lijst);
  let r = rnd() * tot; for (const x of lijst){ const g = w(x); r -= g; if (g > 0 && r <= 0) return x; } return lijst[lijst.length - 1];
}
export const vindSpeler = (id, n) => selectie(id).find(x => x.n === n) || null;
// Statistieken van dit seizoen: per club en speler (jij staat erin als 'JIJ')
export function noteer(club, scorer, gever){
  const st = S.ss.st = S.ss.st || {};
  const rij = sp => { if (sp === 'JIJ'){ const k = 'JIJ|' + club; return st[k] = st[k] || {club, jij:true, v:'', n:S.sp.naam, g:0, a:0}; }
    const k = club + '|' + sp.n; return st[k] = st[k] || {club, v:sp.v, n:sp.n, g:0, a:0}; };
  if (scorer) rij(scorer).g++;
  if (gever) rij(gever).a++;
}
// Willekeurige maker en aangever (70% van de goals heeft een assist)
export function willekeurigDoel(club, zonderJij){
  const sel = selectie(club), s = gewogen(sel, 'g');
  return {s, a: rnd() < .7 ? gewogen(sel.filter(x => x !== s), 'a') : null};
}
// Week w: elke league speelt de ronde die in die week valt (een kortere league heeft soms een speelvrije week)
export function speelRonde(w, mijnVoor, mijnTegen, doelen){
  const res = S.ss.res = S.ss.res || {};
  for (let t = 1; t < DIVS.length; t++){
    const r = rondeInWeek(t, w), lijst = speelLijst(t); if (r == null || lijst.length < 2) continue;
    const ronde = (res[t] = res[t] || [])[r] = [];
    for (const [h, u] of rondeParen(t, r)){
      const H = lijst[h], U = lijst[u];
      let gh, gu;
      const ik = S.sp.clubloos ? null : S.sp.club, mijn = H === ik || U === ik; // zonder club speelt je vorige club gewoon
      if (H === ik){ gh = mijnVoor; gu = mijnTegen; }
      else if (U === ik){ gh = mijnTegen; gu = mijnVoor; }
      else [gh, gu] = simGoals(CLUBS[H].s + vormBonus(H), CLUBS[U].s + vormBonus(U), true); // teamvorm: winnen geeft vertrouwen
      teamUitslag(H, gh, gu); teamUitslag(U, gu, gh);
      ronde.push([H, U, gh, gu]);
      // Wie scoorde er? Bij jouw wedstrijd staat dat in het verslag, anders wordt het verdeeld
      if (mijn && doelen) doelen.forEach(d => noteer(d.club, d.s, d.a));
      else {
        for (let i = 0; i < gh; i++){ const d = willekeurigDoel(H); noteer(H, d.s, d.a); }
        for (let i = 0; i < gu; i++){ const d = willekeurigDoel(U); noteer(U, d.s, d.a); }
      }
    }
  }
  competitieNieuws(w); // nieuws over de rest van de competitie (competitienieuws.js)
}
// Doelpunten in een clubwedstrijd bijhouden (niet bij O23 en interlands)
export const telt = M => M && !M.o23 && !M.inter;
export function doelOns(M, s, a){ if (telt(M)) (M.doelen = M.doelen || []).push({club:S.sp.club, s, a}); }
export function doelHun(M, s, a){ if (telt(M)) (M.doelen = M.doelen || []).push({club:M.opp, s, a}); }
export const ploeg = M => telt(M) ? selectie(S.sp.club) : null;
export const tegenPloeg = M => telt(M) ? selectie(M.opp) : null;
export function stand(t){
  return divClubs(t).slice().sort((x, y) => {
    const a = S.tab[x], b = S.tab[y];
    return b.pt - a.pt || (b.dv - b.dt) - (a.dv - a.dt) || b.dv - a.dv;
  });
}
