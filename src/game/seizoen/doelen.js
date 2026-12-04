import { S, club, gemCijfer, mod, ovr, rondSom, seizoenLabel, waarde } from '../../core/state.js';
import { clamp, geldTxt, rnd, shuffle } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS } from '../../data/gegevens.js';
import { fixture } from '../competitie/competitie.js';
import { stand } from '../competitie/spelers.js';
import { interDrempel, interScore, landenVoor, magInterland } from '../interlands/interlands.js';
import { opstellingScore } from '../team/opstelling.js';
import { talentGroei } from '../speler/talent.js';

/* ===================== Seizoensdoelen ===================== */
// Aan het begin van elk seizoen kies je 3 persoonlijke doelen uit een aanbod van 6 (makkelijk, normaal of moeilijk),
// elk met een beloning. De doelen hangen af van je positie, je rol in het team en je vorige seizoen.
// Opslag: S.ss.doelen = {jaar, aanbod:[doel], gekozen:[doel] | null, auto}. Een oude opslag zonder doelen midden in een seizoen: niets.
// Gekozen tot en met week KIES_TOT; daarna kiest het spel 3 normale doelen voor je (ook bij het simuleren van het seizoen).
export const KIES_TOT = 3;
export const AANTAL_KIES = 3;
export const MOEITE = {makkelijk:{n:'Makkelijk', f:.7}, normaal:{n:'Normaal', f:1}, moeilijk:{n:'Moeilijk', f:1.35}};

const totaalCaps = () => Object.values(S.car.int || {}).reduce((n, x) => n + ((x && x.caps) || 0), 0);
const geelNu = () => (S.ss.geel || 0), roodNu = () => (S.ss.rood || 0);
const goalsNu = () => (S.ss.g || 0) + (S.ss.bg || 0), assistsNu = () => (S.ss.a || 0) + (S.ss.ba || 0);
const tegenNu = () => { const r = S.tab && S.tab[S.sp.club]; return r ? r.dt : 0; };
const plekNu = () => { const l = stand(club().t); return l.indexOf(S.sp.club) + 1; };
const komma = x => x.toFixed(1).replace('.', ',');

// Mag je dit seizoen doelen kiezen? Niet zonder club, niet bij de O23 en niet als trainer of clubeigenaar
export const magDoelen = () => { const sp = S.sp; return !!(sp && S.ss && !sp.clubloos && !sp.o23 && !S.trainer && !S.eigenaar); };
export const doelenVan = () => (S.ss && S.ss.doelen) || null;

// Wat kun je dit seizoen verwachten? Speelrondes, je kans op een basisplaats en vorig seizoen
function verwachting(){
  const sp = S.sp, c = club(), pos = sp.pos;
  let G = 0; for (let r = 0; r < AANTAL_RONDES; r++) if (fixture(r)) G++;
  G = G || AANTAL_RONDES;
  const sc = opstellingScore();
  let basis = sc >= 56 ? .85 : sc >= 44 ? .6 : sc >= 12 ? .25 : .1, speel = Math.min(.95, basis + (basis >= .85 ? .07 : .3));
  const vorig = [...(S.car.seizoenen || [])].reverse().find(x => !x.deel && x.wed > 0);
  if (vorig){ const v = clamp(vorig.wed / (G + 2), 0, 1); speel = (speel + v) / 2; basis = Math.min(basis, speel); }
  const wed = G * speel, eff = G * basis + (wed - G * basis) * .4; // (als invaller speel je maar een deel van de wedstrijd)
  const niveau = clamp(1 + (ovr(sp) - c.s) * .03, .6, 1.6);
  const BG = {SPITS:.45, MID:.18, VERD:.06, KEEPER:0}, BA = {SPITS:.18, MID:.25, VERD:.08, KEEPER:.01};
  let gR = BG[pos] * niveau, aR = BA[pos] * niveau;
  if (vorig && vorig.wed >= 8){ gR = (gR + vorig.g / vorig.wed) / 2; aR = (aR + vorig.a / vorig.wed) / 2; }
  // Waar eindigt je club naar verwachting? Op sterkte binnen de competitie
  const lijst = stand(c.t), rang = lijst.slice().sort((x, y) => (CLUBS[y].s || 0) - (CLUBS[x].s || 0)).indexOf(sp.club) + 1 || Math.ceil(lijst.length / 2);
  const rangF = lijst.length > 1 ? (rang - 1) / (lijst.length - 1) : .5;
  return {G, wed, basis:G * basis, goals:gR * eff, assists:aR * eff, nul:G * basis * (.2 + .25 * (1 - rangF)), tegen:G * (.8 + rangF), rang, clubs:lijst.length, gem:S.vorigGem ?? 6.6};
}

// De beloning: hoe moeilijker, hoe meer. Talent alleen bij een moeilijk doel en zolang je nog kunt groeien
function maakBeloning(moeite){
  const sp = S.sp, i = moeite === 'makkelijk' ? 0 : moeite === 'normaal' ? 1 : 2;
  const soorten = ['geld', 'moraal', 'rep', 'vert'].concat(i === 2 && sp.leeftijd <= 27 ? ['talent', 'talent'] : []);
  const soort = soorten[Math.floor(rnd() * soorten.length)];
  if (soort === 'geld') return {soort, n:rondSom(Math.max([500, 1500, 4000][i], (sp.salaris || 0) * [.04, .08, .15][i]))};
  if (soort === 'talent') return {soort, n:sp.leeftijd <= 21 ? 2 : 1};
  return {soort, n:{moraal:[5, 8, 12], rep:[2, 4, 7], vert:[5, 8, 12]}[soort][i]};
}
export function beloningTekst(b){
  if (!b) return '';
  if (b.soort === 'geld') return `${geldTxt(b.n)} bonus`;
  return `${{moraal:'Moraal', rep:'Reputatie', vert:'Vertrouwen trainer', talent:'Talent'}[b.soort]} +${b.n}`;
}

// De tekst van een doel
export function doelTekst(d){
  switch (d.soort){
    case 'goals': return `${d.n} ${d.n === 1 ? 'goal' : 'goals'} maken`;
    case 'assists': return `${d.n} ${d.n === 1 ? 'assist' : 'assists'} geven`;
    case 'basis': return `Basisspeler: ${d.n} wedstrijden in de basis`;
    case 'wed': return `${d.n} competitiewedstrijden spelen`;
    case 'cijfer': return `Gemiddeld cijfer ${komma(d.n)} of hoger (min. ${d.min} wedstrijden)`;
    case 'geenRood': return 'Geen rode kaart';
    case 'maxGeel': return d.n === 0 ? 'Geen gele kaart' : `Hooguit ${d.n} gele ${d.n === 1 ? 'kaart' : 'kaarten'}`;
    case 'plek': return d.n === 1 ? 'Kampioen worden met je club' : `Top ${d.n} met je club`;
    case 'nul': return `${d.n} keer de nul houden`;
    case 'tegen': return `Hooguit ${d.n} tegengoals voor je club`;
    case 'waarde': return `Marktwaarde boven ${geldTxt(d.n)}`;
    case 'debuut': return 'Debuut in het nationale team';
    case 'interlands': return `${d.n} interlands spelen`;
  }
  return '';
}

// Eén doel maken van een soort en een moeilijkheid (null als het niet past)
function maakDoel(soort, moeite, V){
  const f = MOEITE[moeite].f, sp = S.sp, r = x => Math.max(1, Math.round(x));
  const d = {soort, moeite};
  if (soort === 'goals') d.n = r(V.goals * f);
  else if (soort === 'assists') d.n = r(V.assists * f);
  else if (soort === 'basis'){ d.n = r(V.basis * f); if (d.n > V.G - 1) d.n = V.G - 1; if (d.n < 3) return null; }
  else if (soort === 'wed'){ d.n = Math.min(V.G - 1, r(V.wed * f)); if (d.n < 3) return null; }
  else if (soort === 'cijfer'){ d.n = Math.round(clamp(V.gem + {makkelijk:-.2, normaal:.1, moeilijk:.35}[moeite], 6, 8) * 10) / 10; d.min = Math.max(4, Math.round(V.G * .3)); }
  else if (soort === 'geenRood'){ if (moeite !== 'makkelijk') return null; }
  else if (soort === 'maxGeel') d.n = {makkelijk:6, normaal:3, moeilijk:1}[moeite];
  else if (soort === 'plek'){ const off = {makkelijk:2, normaal:0, moeilijk:-3}[moeite]; d.n = clamp(V.rang + off, 1, Math.max(1, V.clubs - 1)); if (moeite !== 'moeilijk' && d.n === 1 && V.rang > 1) d.n = 2; }
  else if (soort === 'nul') d.n = r(V.nul * f);
  else if (soort === 'tegen') d.n = r(V.tegen / f);
  else if (soort === 'waarde'){ d.n = rondSom(waarde(sp) * {makkelijk:1.1, normaal:1.25, moeilijk:1.5}[moeite]); if (!d.n) return null; }
  else if (soort === 'debuut') d.caps0 = totaalCaps();
  else if (soort === 'interlands'){ d.n = moeite === 'moeilijk' ? 3 : 2; d.caps0 = totaalCaps(); }
  d.beloning = maakBeloning(moeite);
  return d;
}

// Welke doelen passen bij jou? De belangrijkste voor je positie eerst
function soortenVoor(){
  const sp = S.sp, pos = sp.pos, l = [];
  if (pos === 'SPITS') l.push('goals', 'assists'); else if (pos === 'MID') l.push('assists', 'goals'); else if (pos === 'VERD') l.push('nul', 'tegen'); else l.push('nul', 'tegen');
  const rest = ['basis', 'cijfer', 'plek', 'maxGeel', 'geenRood'];
  if (sp.leeftijd < 30) rest.push('waarde');
  if (pos === 'VERD') rest.push('assists');
  // speel je weinig, dan eerst gewoon spelen
  if (opstellingScore() < 44) rest.push('wed');
  // het nationale team: een debuut als je in beeld bent, of meer interlands als je er al bij hoort
  if (magInterland()){
    const caps = totaalCaps(), d = Math.max(-99, ...landenVoor().map(l2 => interScore(l2) - interDrempel(l2)));
    if (!caps && d >= -6) rest.push('debuut'); else if (caps && d >= 0) rest.push('interlands');
  }
  return {vast:l, rest:shuffle(rest)};
}
const MOEITES_VOOR = {geenRood:['makkelijk'], debuut:['moeilijk', 'normaal'], interlands:['normaal', 'moeilijk']};

// Het aanbod: 6 doelen, 2 makkelijk, 2 normaal en 2 moeilijk (zo goed als het past)
export function maakAanbod(){
  const V = verwachting(), {vast, rest} = soortenVoor(), soorten = [...vast, ...rest].filter((x, i, a) => a.indexOf(x) === i);
  let moeites = shuffle(['makkelijk', 'makkelijk', 'normaal', 'normaal', 'moeilijk', 'moeilijk']);
  const uit = [];
  for (const s of soorten){
    if (uit.length >= 6) break;
    const mag = MOEITES_VOOR[s] || ['makkelijk', 'normaal', 'moeilijk'];
    let m = moeites.find(x => mag.includes(x)); if (!m) m = mag[0];
    const d = maakDoel(s, m, V); if (!d) continue;
    const i = moeites.indexOf(m); if (i >= 0) moeites.splice(i, 1);
    uit.push(d);
  }
  const volg = {makkelijk:0, normaal:1, moeilijk:2};
  return uit.sort((a, b) => volg[a.moeite] - volg[b.moeite]);
}

// Hoe staat een doel ervoor? {pct (0-100), tekst, gehaald, mislukt}. "Eind": pas aan het einde van het seizoen te beoordelen
export function voortgang(d, einde = false){
  const tel = (nu, n) => ({pct:n ? clamp(nu / n * 100, 0, 100) : 100, tekst:`${nu}/${n}`, gehaald:nu >= n, mislukt:false});
  const max = (nu, n) => ({pct:clamp((1 - nu / (n + 1)) * 100, 0, 100), tekst:`${nu}/${n}`, gehaald:einde && nu <= n, mislukt:nu > n});
  switch (d.soort){
    case 'goals': return tel(goalsNu(), d.n);
    case 'assists': return tel(assistsNu(), d.n);
    case 'basis': return tel(S.ss.basis || 0, d.n);
    case 'wed': return tel(S.ss.wed || 0, d.n);
    case 'nul': return tel(S.ss.cs || 0, d.n);
    case 'geenRood': return {...max(roodNu(), 0), tekst:roodNu() ? '✗' : '0'};
    case 'maxGeel': return max(geelNu(), d.n);
    case 'tegen': return max(tegenNu(), d.n);
    case 'cijfer': { const g = gemCijfer(), w = S.ss.wed || 0;
      return {pct:g === null ? 0 : clamp((g - 5.5) / (d.n - 5.5) * 100, 0, 100) * Math.min(1, w / d.min), tekst:g === null ? '–' : `${komma(g)} · ${w}/${d.min}`, gehaald:einde && g !== null && w >= d.min && g >= d.n - 1e-9, mislukt:false}; }
    case 'plek': { const p = plekNu(), n = stand(club().t).length;
      return {pct:p ? clamp((n - p + 1) / (n - d.n + 1) * 100, 0, 100) : 0, tekst:S.ronde > 0 && p ? `nu ${p}e` : '–', gehaald:einde && p > 0 && p <= d.n, mislukt:false}; }
    case 'waarde': { const w = waarde(S.sp); return {pct:clamp(w / d.n * 100, 0, 100), tekst:geldTxt(w), gehaald:w >= d.n, mislukt:false}; }
    case 'debuut': { const c = totaalCaps() - (d.caps0 || 0); return {pct:c > 0 ? 100 : 0, tekst:c > 0 ? '✓' : '–', gehaald:c > 0, mislukt:false}; }
    case 'interlands': return tel(Math.max(0, totaalCaps() - (d.caps0 || 0)), d.n);
  }
  return {pct:0, tekst:'', gehaald:false, mislukt:false};
}

// Kiezen: 3 doelen uit het aanbod (indices)
export function kiesDoelen(idx){
  const D = doelenVan(); if (!D || D.gekozen) return false;
  const l = [...new Set(idx)].filter(i => D.aanbod[i]).slice(0, AANTAL_KIES);
  if (l.length !== AANTAL_KIES) return false;
  D.gekozen = l.map(i => ({...D.aanbod[i], gehaald:false, mislukt:false}));
  return true;
}
// Automatisch kiezen: de normale doelen eerst, dan makkelijk, dan moeilijk
export function autoKies(){
  const D = doelenVan(); if (!D || D.gekozen) return false;
  const volg = {normaal:0, makkelijk:1, moeilijk:2}, idx = D.aanbod.map((d, i) => i).sort((a, b) => volg[D.aanbod[a].moeite] - volg[D.aanbod[b].moeite]);
  D.auto = true;
  return kiesDoelen(idx.slice(0, AANTAL_KIES));
}

// Elke week (game/week.js nieuweWeek): het aanbod aan het begin van het seizoen, automatisch kiezen na week KIES_TOT,
// en een melding als een doel gehaald is (of niet meer kan)
export function doelenWeek(){
  if (!S.ss || !S.sp) return;
  const D = doelenVan();
  if (!D){ if (S.ronde === 0 && magDoelen()) S.ss.doelen = {jaar:S.jaar, aanbod:maakAanbod(), gekozen:null}; return; }
  if (!D.gekozen){
    if (S.ronde >= KIES_TOT && autoKies() && S.week) S.week.tekst.push(`Je hebt geen seizoensdoelen gekozen. De trainer kiest er ${AANTAL_KIES} voor je: ${D.gekozen.map(doelTekst).join(', ')}.`);
    return;
  }
  for (const d of D.gekozen){
    if (d.gehaald || d.mislukt) continue;
    const v = voortgang(d);
    if (v.gehaald){ d.gehaald = true; if (S.week) S.week.tekst.push(`✓ Seizoensdoel gehaald: ${doelTekst(d)}. Je beloning (${beloningTekst(d.beloning)}) krijg je aan het einde van het seizoen.`); }
    else if (v.mislukt){ d.mislukt = true; if (S.week) S.week.tekst.push(`✗ Seizoensdoel niet meer haalbaar: ${doelTekst(d)}.`); }
  }
}

// Een beloning geven. Geeft een tekst terug
function geef(b){
  const sp = S.sp;
  if (b.soort === 'geld'){ sp.geld += b.n; return `${geldTxt(b.n)} bonus`; }
  if (b.soort === 'talent'){ const t = talentGroei(b.n, ''); return t ? t.trim() : 'Talent: je zit al aan je maximum voor dit seizoen'; }
  mod(b.soort, b.n); return beloningTekst(b);
}
// Einde seizoen (seizoen.js seizoenEinde): de doelen afrekenen. Geeft {gehaald, totaal, regels:[{tekst, moeite, gehaald, beloning}]} of null
export function doelenAfrekenen(){
  const D = doelenVan(); if (!D || D.klaar) return null;
  if (!D.gekozen && !autoKies()) return null;
  D.klaar = true;
  const regels = D.gekozen.map(d => {
    const v = voortgang(d, true), ok = !d.mislukt && (d.gehaald || v.gehaald);
    d.gehaald = ok; d.mislukt = !ok;
    return {tekst:doelTekst(d), moeite:d.moeite, gehaald:ok, stand:v.tekst, beloning:ok ? geef(d.beloning) : null};
  });
  const n = regels.filter(x => x.gehaald).length;
  S.car.hist.push(`${seizoenLabel()}: seizoensdoelen, ${n} van ${regels.length} gehaald`);
  if (n === regels.length) mod('moraal', 3); // (alles gehaald: een extra goed gevoel)
  return {gehaald:n, totaal:regels.length, regels};
}
