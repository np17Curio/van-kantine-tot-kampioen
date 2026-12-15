import { S, mod } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS, NL_CLUBS, clubNaam } from '../../data/gegevens.js';
import { kinderen, kindLeeftijd } from './gezin.js';
import { LAND_DATA, thuisLand } from '../../data/landen.js';
import { ck, vreemdeClub } from '../transfers/buitenland.js';
import { kanTijdSamen, kindInfo as kindWoon } from './kinderen.js';

/* ===================== Je kinderen in de jeugd: team, positie, goals en de stand ===================== */
// Vanaf 6 jaar voetballen je kinderen (in het jeugdvoetbal heet een team naar de leeftijdsgrens: wie 14 is, speelt in de JO15).
// Elk seizoen: een team, een club (een amateurclub, of de jeugdopleiding van een profclub als ze goed genoeg zijn), een positie,
// en elke week een wedstrijd met goals, assists en een stand. Bijzondere momenten (hattrick, kampioen, gescout) hoor je direct.
export const KIND_MIN = 6, KIND_MAX = 18;
const AMATEUR = ['VV De Zwaluwen', 'SV Oranje Boys', 'VV Voorwaarts', 'SC Buitenveld', 'RKVV De Meeuwen', 'VV Sparta \'28', 'SV Het Dorp', 'VV Rood-Wit'];
// Je kind speelt in het land waar het woont (bij jou, of bij de andere ouder: kinderen.js), niet altijd in Nederland
const AMATEUR_LAND = {Nederland:AMATEUR,
  'België':['KFC Eendracht', 'VK Sint-Jozef', 'SK Rapid Dorp', 'KVV Zwarte Leeuw', 'FC Heidebloem', 'KSV Ardennen', 'Racing Polder', 'KSK Wildert'],
  Engeland:['Riverside Juniors', 'Oakfield Colts', 'St. Mary\'s Youth', 'Kingsway Rangers JFC', 'Hollow Lane FC', 'Meadowbank Juniors', 'Ashgrove Youth', 'Millfield Colts'],
  Duitsland:['SV Blau-Weiß', 'TSV Eintracht', 'FC Germania', 'SpVgg Waldheim', 'SC Rot-Weiß', 'VfR Neustadt'],
  Frankrijk:['US Saint-Martin', 'AS Les Tilleuls', 'FC Bel-Air', 'ES du Lac', 'JS Montclair'],
  Spanje:['CD San Roque', 'UD Los Pinos', 'CF La Ribera', 'Atlético Barrio Alto', 'CD El Olivar'],
  'Italië':['ASD San Giorgio', 'US Virtus', 'Polisportiva Aurora', 'ASD Borgo Nuovo', 'US Fortitudo'],
  Portugal:['GD Os Pinhais', 'CF Estrela do Norte', 'SC Vila Nova', 'GD Ribeirinha']};
const kindLand = k => { try { return kindWoon(k).land || thuisLand(); } catch { return thuisLand(); } };
const clubsVan = land => land === 'Nederland' ? NL_CLUBS : LAND_DATA[land] && LAND_DATA[land].clubs;
function amateurIn(land){ const l = AMATEUR_LAND[land]; if (l) return pick(l); const c = clubsVan(land); return c ? `Jeugd ${clubNaam(pick(c.slice(-10)))}` : pick(AMATEUR); }
// De jeugdopleiding van een profclub: jouw club als je kind in jouw land woont, anders een club uit het land van je kind
function profJeugdIn(land){ const pc = profClub(); if (pc && land === thuisLand()) return pc.n; const c = clubsVan(land); return c ? clubNaam(pick(c.slice(0, 10))) : 'de jeugdopleiding van de club in de buurt'; }
export const POS_KIND = {K:'keeper', V:'verdediger', M:'middenvelder', A:'aanvaller'};
const KANS = {K:[0, .01], V:[.05, .07], M:[.14, .2], A:[.3, .15]}; // per goal van zijn team: de kans dat jouw kind scoort of de assist geeft
export const teamNaam = k => `${k.jongen ? 'JO' : 'MO'}${Math.min(19, kindLeeftijd(k) + 1)}`;
const hij = k => k.jongen ? 'hij' : 'zij', Hij = k => k.jongen ? 'Hij' : 'Zij', zoon = k => k.jongen ? 'zoon' : 'dochter';
// Jouw club (als speler of trainer): de jeugdopleiding waar je kind kan spelen
const profClub = () => { const id = S.trainer && !S.trainer.gestopt ? S.trainer.club : S.sp && S.sp.club; return id != null && CLUBS[id] ? CLUBS[id] : null; };

// Speelt je kind al in een eerste elftal (in jouw selectie als trainer, of bij een club waar je eerder trainde, ook in een ander
// land, of verhuurd)? Dan geen jeugdvoetbal meer. Geeft {x (de speler), key, id, land, naam (club), bijJou, buiten, huur} of null
export function kindProf(k){
  if (!S || !k) return null;
  const T0 = S.trainer && !S.trainer.gestopt ? S.trainer : null, mijnKey = T0 ? String(ck(T0.club)) : null;
  for (const key in (S.sel || {})){
    const x = (S.sel[key] || []).find(y => y && y.kind && y.kindNaam === k.naam); if (!x) continue;
    const i = key.indexOf('|'), id = Number(i >= 0 ? key.slice(i + 1) : key);
    const land = i >= 0 ? key.slice(0, i) : id < 8 ? thuisLand() : 'Nederland'; // (zonder land ervoor: Nederland, of de Europese Elite)
    const thuis = land === thuisLand(), c = thuis ? CLUBS[id] : vreemdeClub(land, id);
    return {x, key, id, land, naam:c ? c.n : '?', bijJou:key === mijnKey, buiten:!thuis, huur:false};
  }
  const L = T0 && (T0.verhuurd || []).find(L => L.speler && L.speler.kind && L.speler.kindNaam === k.naam);
  if (L) return {x:L.speler, key:null, id:L.club, land:thuisLand(), naam:CLUBS[L.club] ? CLUBS[L.club].n : '?', bijJou:false, buiten:false, huur:true, L};
  return null;
}
// Speelt je kind in jouw jeugdopleiding (trainer/zoon-jeugd.js)? Dan speelt het daar zijn wedstrijden
export const inJeugdVanJou = k => { const T0 = S.trainer, J = T0 && !T0.gestopt && T0.jeugd; return !!(J && J.club === T0.club && J.spelers.some(x => x.kind && x.kindNaam === k.naam)); };
// Het voetbal van één kind: talent (vast, met wat van jouw talent), positie en het huidige seizoen
export function kindVoetbal(k){
  if (kindLeeftijd(k) < KIND_MIN || k.geenVoetbal) return null;
  if (!k.vb){
    const jij = ((S.car && S.car.maxOvr) || 65) - 65;
    const land = kindLand(k);
    k.vb = {talent:clamp(Math.round(48 + jij * .6 + randInt(-14, 18)), 20, 95), pos:pick(['K', 'V', 'V', 'M', 'M', 'M', 'A', 'A']), club:amateurIn(land), land, prof:false, hist:[], sz:null};
  }
  const V = k.vb;
  // verhuisd (of een oude save waarin alles in Nederland speelde): een club in het land waar je kind nu woont
  const land = kindLand(k);
  if (V.land !== land){ V.land = land; V.club = V.prof ? profJeugdIn(land) : amateurIn(land); if (V.sz) V.sz.club = V.club; }
  if (!V.sz || V.sz.jaar !== S.jaar) nieuwSeizoen(k);
  return V;
}
// Een nieuw seizoen: het vorige in de geschiedenis, een jaar ouder (een nieuw team), wat beter, misschien een andere club
function nieuwSeizoen(k){
  const V = k.vb, oud = V.sz, lft = kindLeeftijd(k), pc = profClub();
  if (oud && oud.wed) V.hist.push({jaar:oud.jaar, team:oud.team, club:oud.club, pos:oud.pos, wed:oud.wed, g:oud.g, a:oud.a, rang:rangVan(oud), kamp:oud.kamp});
  if (V.hist.length > 14) V.hist.shift();
  if (oud) V.talent = clamp(V.talent + randInt(-1, 3), 20, 95);
  if (oud && rnd() < .12 && V.pos !== 'K'){ V.pos = pick(['V', 'M', 'A'].filter(p => p !== V.pos)); V.wissel = true; } else V.wissel = false;
  // Goed genoeg (en vanaf 9 jaar): de jeugdopleiding van een profclub. Een laatbloeier wordt later gescout
  const prof = lft >= 9 && V.talent >= 66;
  const land = V.land || kindLand(k);
  if (prof && !V.prof){ V.prof = true; V.gescout = S.jaar; V.club = profJeugdIn(land); }
  else if (prof && pc && land === thuisLand() && rnd() < .5) V.club = pc.n; // (alleen bij jouw club als je kind in jouw land woont)
  // Teamsterkte en een stand van 12 ploegen
  V.sz = {jaar:S.jaar, team:teamNaam(k), club:V.club, pos:V.pos, wed:0, g:0, a:0, w:0, gl:0, v:0, pnt:0, dv:0, dt:0, sterk:clamp(50 + randInt(-12, 14) + (V.prof ? 4 : 0), 30, 75), laatste:null, kamp:false};
}
// De plek op de ranglijst (12 ploegen): uit het aantal punten per wedstrijd
export function rangVan(sz){
  if (!sz || !sz.wed) return null;
  const ppw = sz.pnt / sz.wed; // 3 = alles gewonnen, 0 = alles verloren
  return clamp(Math.round(12 - (ppw / 3) * 11 + (sz.dv - sz.dt) / Math.max(4, sz.wed) * -.8), 1, 12);
}
// Elke week (game/week.js en trainer/prive.js): een jeugdwedstrijd voor elk kind dat voetbalt
export function kindVoetbalWeek(){
  for (const k of kinderen()){
    const lft = kindLeeftijd(k); if (lft > KIND_MAX || kindProf(k) || inJeugdVanJou(k)) continue; // (al in een eerste elftal, of in jouw jeugdopleiding: daar speelt het)
    const V = kindVoetbal(k); if (!V) continue;
    const sz = V.sz; if (sz.wed >= 22 || rnd() > .7) continue; // (een jeugdseizoen: zo'n 22 wedstrijden, met vrije weken)
    // Nieuw seizoen, eerste wedstrijd: vertel waar je kind dit jaar speelt
    if (!sz.wed) S.week.tekst.push(`Het jeugdseizoen begint: ${k.naam} speelt dit jaar in de ${sz.team} van ${sz.club}, als ${POS_KIND[sz.pos]}.${V.wissel ? ` De trainer heeft ${k.jongen ? 'hem' : 'haar'} naar een nieuwe positie gezet.` : ''}${V.gescout === S.jaar ? ` ${Hij(k)} is gescout en mag naar de jeugdopleiding!` : ''}`);
    speelJeugd(k, V, sz);
  }
}
function speelJeugd(k, V, sz){
  const tegen = 50 + randInt(-12, 12), ver = (sz.sterk - tegen) / 12 + (V.kijk ? .3 : 0);
  const voor = Math.max(0, Math.round(1.6 + ver + (rnd() - .5) * 3)), tegenG = Math.max(0, Math.round(1.4 - ver + (rnd() - .5) * 3));
  // Wat doet jouw kind? Talent maakt de kansen groter (en wie gekeken wordt door papa/mama doet net wat extra)
  const [kg, ka] = KANS[V.pos], f = .6 + V.talent / 100 + (V.kijk ? .15 : 0);
  let g = 0, a = 0; for (let i = 0; i < voor; i++){ const r = rnd(); if (r < kg * f) g++; else if (r < (kg + ka) * f) a++; }
  const nul = V.pos === 'K' && tegenG === 0;
  sz.wed++; sz.g += g; sz.a += a; sz.dv += voor; sz.dt += tegenG;
  if (voor > tegenG){ sz.w++; sz.pnt += 3; } else if (voor === tegenG){ sz.gl++; sz.pnt++; } else sz.v++;
  sz.laatste = {voor, tegen:tegenG, g, a, nul}; V.kijk = false;
  const uit = voor > tegenG ? 'winst' : voor === tegenG ? 'gelijk' : 'verlies';
  // Wat hoor je? Bijzondere dingen altijd, een gewone wedstrijd soms
  if (g >= 3) S.week.tekst.push(`Hattrick! ${k.naam} scoort ${g} keer voor de ${sz.team} (${voor}-${tegenG}). ${Hij(k)} belt je meteen na de wedstrijd.`);
  else if (nul && rnd() < .5) S.week.tekst.push(`${k.naam} houdt de nul bij de ${sz.team}: ${voor}-0. "Ze kwamen er niet langs!"`);
  else if (g || a) { if (rnd() < .55) S.week.tekst.push(`${k.naam} (${kindLeeftijd(k)}) ${g ? `scoort ${g === 1 ? 'een keer' : g + ' keer'}` : ''}${g && a ? ' en ' : ''}${a ? `geeft ${a === 1 ? 'een assist' : a + ' assists'}` : ''} bij de ${sz.team} (${voor}-${tegenG} ${uit}).`); }
  else if (rnd() < .15) S.week.tekst.push(`De ${sz.team} van ${k.naam} speelt ${voor}-${tegenG} (${uit}).`);
  // Het einde van het seizoen: kampioen of topscorer?
  if (sz.wed === 22){
    const r = rangVan(sz); sz.kamp = r === 1;
    if (r === 1){ S.week.tekst.push(`${k.naam} is kampioen met de ${sz.team} van ${sz.club}! ${Hij(k)} komt thuis met een medaille en een natte haardos.`); mod('moraal', 4); }
    else S.week.tekst.push(`Het jeugdseizoen zit erop: de ${sz.team} van ${k.naam} wordt ${r}e. ${Hij(k)} maakte ${sz.g} goals en gaf ${sz.a} assists in ${sz.wed} wedstrijden.`);
    if (sz.g >= 18) S.week.tekst.push(`${k.naam} is met ${sz.g} goals de topscorer van de competitie.`);
    // Een uitnodiging voor de jeugdselectie van de bond (vanaf de O15)
    if (kindLeeftijd(k) >= 14 && V.talent >= 80 && !V.bond){ V.bond = S.jaar; S.week.tekst.push(`Grote eer: ${k.naam} wordt opgeroepen voor het nationale jeugdteam ${sz.team.replace(/^[JM]O/, 'onder-')}!`); mod('moraal', 5); }
  }
}
// Kijken bij de wedstrijd van je kind (1 per week): moraal voor jou, en je kind speelt net wat beter
export function kijkBijKind(naam){
  const w = S.week, k = kinderen().find(x => x.naam === naam), V = k && kindVoetbal(k); if (!V || !w || w.kindKijk || !kanTijdSamen(k)) return; // (alleen als je in hetzelfde land woont)
  w.kindKijk = true; V.kijk = true; mod('moraal', 4);
  (w.tekst = w.tekst || []).push(`Je staat zaterdag langs de lijn bij de ${V.sz.team} van ${k.naam}. ${Hij(k)} zwaait als ${hij(k)} je ziet staan. Een paar ouders willen met je op de foto.`);
}
export const kindInfo = k => ({hij:hij(k), Hij:Hij(k), zoon:zoon(k)});
