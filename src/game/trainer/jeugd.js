import { S } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS, geldF } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { VOORL, landNaam, selectie } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { herschik } from '../transfers/markt.js';
import { BASIS_BUDGET, heeftStaf, spelerFoto, zwaksteBasis } from './loopbaan.js';
import { MAX_SEL, MIN_KEEPERS } from './transfers.js';
import { opst } from './ploeg.js';
import { team } from '../../core/geslacht.js';
import { registreerActie, stuurBericht } from '../telefoon.js';
import { visieReactie } from './visie.js';

/* ===================== Trainer: je eigen jeugdopleiding (O16 tot en met O23) ===================== */
// Als hoofdtrainer (niet bij een O23-baan) heeft je club een jeugdopleiding zoals bij een echte club: de O16, O17, O18, O19 en
// de O23. Het team volgt de leeftijd (15 → O16, 16 → O17, 17 → O18, 18 → O19, vanaf 19 de O23); wie je naar de O23 stuurt,
// blijft daar. Elk team speelt elke week een wedstrijd: per speler tellen wedstrijden, goals en assists (dit seizoen en in totaal).
// Elke week groeien ze een beetje (sneller met een betere academie, een jeugdtrainer, de training "Jeugd ontwikkelen", en als
// ze spelen). Naar het eerste kan vanaf 16 jaar, als een speler goed genoeg is (de zwakste basisspeler min 4); jonger dan 16
// kan alleen naar de O23. Spelers van het eerste tot en met 22 jaar stuur je terug naar de O23 (om speeltijd te maken).
// Elke zomer: iedereen een jaar ouder; wie 23 wordt en het niet haalde vertrekt, en de O16 krijgt een nieuwe lichting.
// T0.jeugd = {club, niveau (1-3), spelers:[{…, team?:'O23', wed, g, as, tot:{wed, g, as}}], teams:{O16:{w, gl, v, dv, dt}}, door, nieuws, lichting}

export const ACADEMIE = [
  {n:'Eenvoudige jeugdopleiding', d:'Een paar velden en vrijwillige trainers. Af en toe zit er een talent tussen.'},
  {n:'Goede jeugdopleiding', d:'Eigen jeugdtrainers en een scout in de regio. Elk jaar een paar echte talenten.'},
  {n:'Topacademie', d:'Een internaat, sportwetenschappers en scouts in het hele land. Hier komen toekomstige sterren vandaan.'},
];
export const TEAMS = ['O16', 'O17', 'O18', 'O19', 'O23'];
// Per team: hoeveel spelers op welke positie
const OPBOUW = {klein:{K:2, V:4, M:4, A:4}, O23:{K:2, V:6, M:5, A:5}};
const opbouw = t => t === 'O23' ? OPBOUW.O23 : OPBOUW.klein;
export const JEUGD_MARGE = 4, MIN_LFT_EERSTE = 16, MAX_LFT_O23 = 22, O23_MAX = 18;
export const actief = () => !!(S.trainer && !S.trainer.o23 && !S.trainer.gestopt && CLUBS[S.trainer.club]);
// In welk team speelt hij? Het team van zijn leeftijd, of hoger als hij is doorgeschoven (x.team)
export const leeftijdTeam = x => x.lft >= 19 ? 'O23' : `O${clamp(x.lft + 1, 16, 19)}`;
export const teamVan = x => { const l = leeftijdTeam(x); return x.team && TEAMS.indexOf(x.team) > TEAMS.indexOf(l) ? x.team : l; };
export const volgendTeam = t => TEAMS[TEAMS.indexOf(t) + 1] || null;
const leeftijdVoor = t => t === 'O23' ? randInt(19, 21) : +t.slice(1) - 1;

// De academie van je huidige club (bij een nieuwe club: een nieuwe academie). Oude opslag (één groep): aangevuld tot alle teams
export function jeugd(){
  const T0 = S.trainer; if (!actief()) return null;
  if (!T0.jeugd || T0.jeugd.club !== T0.club){
    const t = CLUBS[T0.club].t;
    T0.jeugd = {club:T0.club, niveau:t === 1 ? 2 : 1, spelers:[], door:0, nieuws:[], lichting:S.jaar};
  }
  const J = T0.jeugd;
  if (!J.teams){ J.teams = {}; for (const x of J.spelers){ x.wed = x.wed || 0; x.g = x.g || 0; x.as = x.as || 0; x.tot = x.tot || {wed:0, g:0, as:0}; } }
  for (const t of TEAMS){ J.teams[t] = J.teams[t] || {w:0, gl:0, v:0, dv:0, dt:0}; vulTeam(J, t); }
  if (!J.trainers){ J.trainers = {}; const gebruikt = new Set(); for (const t of TEAMS){ const n = landNaam(thuisLand(), [...gebruikt], true); gebruikt.add(n); J.trainers[t] = `${pick(TRAINER_VOORNAMEN)} ${n}`; } }
  return J;
}
function vulTeam(J, t){
  const O = opbouw(t);
  for (const [pos, n] of Object.entries(O)) for (let i = J.spelers.filter(x => teamVan(x) === t && x.pos === pos).length; i < n; i++){
    const x = nieuwTalent(pos, leeftijdVoor(t)); if (t === 'O23') x.team = 'O23'; J.spelers.push(x);
  }
}
const TRAINER_VOORNAMEN = ['Henk', 'Ruud', 'Marco', 'Erik', 'Dennis', 'Jaap', 'Sjoerd', 'Patrick', 'Kees', 'Arjen', 'Mehmet', 'Youssef', 'Ingrid', 'Marieke'];
// Een talent: hoe sterker de club en de academie, hoe beter (en hoe hoger zijn plafond)
function nieuwTalent(pos, lft){
  const T0 = S.trainer, J = T0.jeugd, s = CLUBS[T0.club].s, niv = J ? J.niveau : 1;
  const gebruikt = new Set([...selectie(T0.club).map(x => x.n), ...((J && J.spelers) || []).map(x => x.n)]);
  const n = landNaam(thuisLand(), [...gebruikt], true);
  const k = clamp(Math.round(s - 32 + (lft - 15) * 2.5) + randInt(-4, 4) + niv, 18, 85);
  const parel = rnd() < .04 + niv * .03; // (af en toe een uitzonderlijk talent)
  const pot = clamp(s - 10 + randInt(-6, 10) + niv * 3 + (parel ? randInt(8, 14) : 0), k + 2, 95);
  return {v:pick(VOORL), n, pos, k, kStart:k, pot, lft, sinds:S.jaar, parel, wed:0, g:0, as:0, tot:{wed:0, g:0, as:0}};
}
// Hoe snel ze groeien (kans per week op +1)
export const groeiKans = () => { const T0 = S.trainer, J = T0.jeugd; return .05 + (J ? J.niveau : 1) * .02 + (heeftStaf('jeugd') ? .03 : 0) + (T0.training === 'jeugd' ? .03 : 0); };
export const grens = () => zwaksteBasis(S.trainer.club) - JEUGD_MARGE;
// Wie eenmaal klaar is, blijft klaar: anders kan de grens (de zwakste basisspeler) verschuiven zodra je één talent doorstuurt,
// en is het volgende talent ineens niet meer klaar. Naar het eerste pas vanaf 16 jaar.
export const klaar = x => x.lft >= MIN_LFT_EERSTE && !!(x.klaar || (x.k >= grens() && (x.klaar = true)));
export const talentLabel = x => { const d = (x.pot || x.k) - x.k; return x.parel && d >= 6 ? ['uitzonderlijk talent', 'goedtxt'] : d >= 10 ? ['groot talent', 'goedtxt'] : d >= 4 ? ['kan nog groeien', ''] : ['bijna op zijn top', 'muted']; };
export const spelersVan = (J, t) => J.spelers.filter(x => teamVan(x) === t);

// ---------- de wedstrijden van de jeugdteams ----------
const doelpunten = l => { let n = 0; const p = Math.exp(-l); let q = 1; do { n++; q *= rnd(); } while (q > p && n < 9); return n - 1; };
function speelJeugd(J, t){
  const l = spelersVan(J, t); if (l.length < 11) return;
  // de elf: de beste keeper en de tien beste veldspelers (af en toe een wissel in de basis), plus drie invallers
  const kp = l.filter(x => x.pos === 'K').sort((a, b) => b.k - a.k), veld = l.filter(x => x.pos !== 'K').sort((a, b) => b.k - a.k + (rnd() - .5) * 6);
  const elf = [kp[0], ...veld.slice(0, 10)].filter(Boolean), inv = veld.slice(10, 13).filter(() => rnd() < .7), spelen = [...elf, ...inv];
  const wij = elf.reduce((a, x) => a + x.k, 0) / elf.length, zij = wij + randInt(-6, 6);
  const a = doelpunten(1.4 + (wij - zij) / 12), b = doelpunten(1.4 - (wij - zij) / 12);
  const T = J.teams[t]; T.dv += a; T.dt += b; if (a > b) T.w++; else if (a === b) T.gl++; else T.v++;
  for (const x of spelen){ x.wed++; x.tot.wed++; x.speelde = true; x._g = 0; x._a = 0; }
  const kies = (gew) => { const w = spelen.map(gew), tot = w.reduce((s, v) => s + v, 0); let r = rnd() * tot; for (let i = 0; i < w.length; i++){ r -= w[i]; if (r <= 0) return spelen[i]; } return spelen[0]; };
  const kGew = x => Math.max(1, x.k - 20);
  for (let i = 0; i < a; i++){
    const sc = kies(x => (x.pos === 'A' ? 6 : x.pos === 'M' ? 3 : x.pos === 'V' ? 1 : 0) * kGew(x)); sc.g++; sc.tot.g++; sc._g++;
    if (rnd() < .75){ const as = kies(x => x === sc ? 0 : (x.pos === 'M' ? 5 : x.pos === 'A' ? 3 : x.pos === 'V' ? 1.5 : .1) * kGew(x)); if (as !== sc){ as.as++; as.tot.as++; as._a++; } }
  }
  // het cijfer van elke speler: zijn niveau in dit team, de uitslag, zijn goals en assists, de nul voor keeper en verdediging
  for (const x of spelen){
    let c = 6.3 + (x.k - wij) / 6 + (a > b ? .4 : a < b ? -.4 : 0) + x._g * .8 + x._a * .5 + (rnd() - .5) * 1.2;
    if (x.pos === 'K' || x.pos === 'V') c += b === 0 ? .6 : -.15 * b;
    if (!elf.includes(x)) c = 6.3 + (c - 6.3) * .6; // (een invaller speelt korter: zijn cijfer zit dichter bij de 6)
    c = clamp(Math.round(c * 10) / 10, 3, 10); x.cs = (x.cs || 0) + c; x.cw = (x.cw || 0) + 1; x.tot.cs = (x.tot.cs || 0) + c; x.laatste = c;
  }
  return {a, b};
}

// Elke week (trainer.js trainerVolgende): de jeugdteams spelen, en de talenten groeien
export function jeugdWeek(){
  const J = jeugd(); if (!J) return;
  for (const x of J.spelers) x.speelde = false;
  for (const t of TEAMS) speelJeugd(J, t);
  const kans = groeiKans(), was = J.spelers.filter(klaar).map(x => x.n);
  for (const x of J.spelers) if (x.k < x.pot && rnd() < kans * (x.lft >= 17 ? 1.15 : 1) * (x.speelde ? 1.2 : .8)) x.k++;
  const nu = J.spelers.filter(x => klaar(x) && !was.includes(x.n));
  for (const x of nu) meld(J, `Je jeugdtrainer: "${metVoorletter(x)} (${x.lft}, ${teamVan(x)}) is er klaar voor. ${team.Hij} kan naar het eerste."`);
  jeugdTrainersWeek(J);
}
// Elke zomer (trainer.js trainerNieuwSeizoen)
export function jeugdSeizoen(){
  const J = jeugd(); if (!J || J.lichting === S.jaar) return;
  J.lichting = S.jaar;
  const weg = [];
  for (const x of J.spelers.slice()){ x.lft++; x.kStart = x.k; x.wed = 0; x.g = 0; x.as = 0; x.cs = 0; x.cw = 0; if (x.lft > MAX_LFT_O23){ J.spelers.splice(J.spelers.indexOf(x), 1); weg.push(x); } }
  // de O23 heeft plek voor 18: wie van de O19 doorschuift en niet bij de beste hoort, vertrekt (wie je zelf terugstuurde blijft)
  const o23 = J.spelers.filter(x => teamVan(x) === 'O23').sort((a, b) => (b.terug ? 1 : 0) - (a.terug ? 1 : 0) || b.k - a.k);
  for (const x of o23.slice(O23_MAX)){ J.spelers.splice(J.spelers.indexOf(x), 1); weg.push(x); }
  for (const t of TEAMS) J.teams[t] = {w:0, gl:0, v:0, dv:0, dt:0};
  if (weg.length) meld(J, `${weg.map(metVoorletter).join(', ')} ${weg.length === 1 ? 'haalde' : 'haalden'} het eerste niet en ${weg.length === 1 ? 'vertrekt' : 'vertrekken'} uit de jeugd.`);
  // de nieuwe lichting in de O16, en de andere teams aangevuld
  const voor = J.spelers.length;
  for (const t of TEAMS) vulTeam(J, t);
  const nieuw = J.spelers.slice(voor);
  if (nieuw.length){ const p = nieuw.find(x => x.parel); meld(J, `De nieuwe lichting is binnen: ${nieuw.length} talenten.${p ? ` Eén springt eruit: ${metVoorletter(p)} (${p.lft}).` : ''}`); }
}
function meld(J, t){ J.nieuws.unshift({jaar:S.jaar, ronde:S.ronde, t}); J.nieuws.length = Math.min(J.nieuws.length, 8); }

// ---------- naar het eerste ----------
export function doorsturen(naam, stil = false){
  const T0 = S.trainer, J = jeugd(); if (!J) return null;
  const x = J.spelers.find(y => y.n === naam); if (!x) return null;
  if (x.lft < MIN_LFT_EERSTE) return `${metVoorletter(x)} is pas ${x.lft}. Naar het eerste kan vanaf ${MIN_LFT_EERSTE} jaar; stuur ${team.hem} eerst naar de O23.`;
  if (!klaar(x)) return `${metVoorletter(x)} is nog niet klaar: ${team.hij} moet minstens klasse ${grens()} zijn.`;
  const sel = selectie(T0.club); if (sel.length >= MAX_SEL) return `Je selectie is vol (${MAX_SEL} spelers). Verkoop of verhuur eerst iemand.`;
  J.spelers.splice(J.spelers.indexOf(x), 1);
  sel.push({v:x.v, n:x.n, pos:x.pos, k:x.k, pot:x.pot, lft:x.lft, basis:false, g:0, a:0, jeugd:true, eigenJeugd:true, jeugdTot:x.tot, sindsWeek:S.weekNr || 0, parel:!!x.parel,
    ...(x.kind ? {kind:true, kindNaam:x.kindNaam, kindJaar:S.jaar, plafond:Math.max(x.pot || 0, x.k + 4)} : {})}); herschik(sel); // (je eigen kind: kind.js laat het daarna elk seizoen groeien)
  J.door++; T0.sz && (T0.sz.door = (T0.sz.door || 0) + 1); x.visie = visieReactie('door', x); // (een opleidingsclub is er blij mee)
  if (!stil) krantMelding(`${metVoorletter(x)} uit de eigen jeugd naar het eerste`, `De ${x.lft}-jarige ${x.pos === 'K' ? 'keeper' : 'speler'} van ${CLUBS[T0.club].n} maakt de stap. Trainer ${S.sp.naam}: "${team.Hij} heeft het verdiend."`, undefined, spelerFoto(x, T0.club));
  meld(J, `${metVoorletter(x)} is doorgestroomd naar het eerste.`);
  return `${metVoorletter(x)} gaat naar het eerste elftal! Uit je eigen jeugd.${x.visie || ''}`;
}
// Meerdere talenten tegelijk naar het eerste (zolang er plek is in de selectie); één krantenbericht voor de hele groep
export function doorsturenMeer(namen){
  const T0 = S.trainer, J = jeugd(); if (!J) return null;
  const klaarLijst = namen.map(n => J.spelers.find(y => y.n === n)).filter(x => x && klaar(x));
  if (!klaarLijst.length) return 'Er is niemand geselecteerd die klaar is voor het eerste.';
  if (klaarLijst.length === 1) return doorsturen(klaarLijst[0].n);
  const plek = MAX_SEL - selectie(T0.club).length, mee = klaarLijst.slice(0, Math.max(0, plek)), over = klaarLijst.slice(mee.length);
  if (!mee.length) return `Je selectie is vol (${MAX_SEL} spelers). Verkoop of verhuur eerst iemand.`;
  for (const x of mee) doorsturen(x.n, true);
  const namenTxt = mee.map(metVoorletter), lijst = namenTxt.length === 1 ? namenTxt[0] : namenTxt.slice(0, -1).join(', ') + ' en ' + namenTxt[namenTxt.length - 1];
  krantMelding(`${mee.length} talenten uit de eigen jeugd naar het eerste`, `${CLUBS[T0.club].n} haalt in één keer ${lijst} naar de selectie. Trainer ${S.sp.naam}: "Ze hebben het allemaal verdiend."`, undefined, spelerFoto(mee[0], T0.club));
  return `${lijst} gaan naar het eerste elftal!${over.length ? ` Voor ${over.map(metVoorletter).join(', ')} is geen plek meer: je selectie is vol (${MAX_SEL}).` : ''}`;
}
// ---------- naar de O23 ----------
// Een jeugdspeler (ook jonger dan 16) naar de O23: daar blijft hij, ook als hij nog niet 19 is
export function naarO23(naam){
  const J = jeugd(); if (!J) return null; const x = J.spelers.find(y => y.n === naam); if (!x) return null;
  if (teamVan(x) === 'O23') return `${metVoorletter(x)} speelt al in de O23.`;
  const van = teamVan(x); x.team = 'O23'; vulTeam(J, van); // (zijn oude team krijgt er een nieuwe jongen bij)
  meld(J, `${metVoorletter(x)} (${x.lft}) gaat van de ${van} naar de O23.`);
  return `${metVoorletter(x)} gaat van de ${van} naar de O23. Daar speelt ${team.hij} tegen oudere jongens.`;
}
// Een speler van het eerste (tot en met 22 jaar) terug naar de O23, om wedstrijden te maken
export const kanNaarO23 = x => (x.lft || 30) <= MAX_LFT_O23 && !x.kind && !x.vriend && !x.verhuurd;
export function terugNaarO23(naam){
  const T0 = S.trainer, J = jeugd(); if (!J) return null;
  const sel = selectie(T0.club), x = sel.find(y => y.n === naam); if (!x) return null;
  if (!kanNaarO23(x)) return `${metVoorletter(x)} is te oud voor de O23 (tot en met ${MAX_LFT_O23} jaar).`;
  if (x.pos === 'K' && sel.filter(y => y.pos === 'K' && y !== x).length < MIN_KEEPERS) return `Je hebt minimaal ${MIN_KEEPERS} keepers nodig in je selectie.`;
  if (sel.length <= 16) return 'Je selectie wordt dan te klein: je houdt minstens 16 spelers.';
  sel.splice(sel.indexOf(x), 1); herschik(sel);
  const o = opst(); if (o && o.ids) o.ids = o.ids.filter(n => n !== naam);
  J.spelers.push({v:x.v, n:x.n, pos:x.pos, k:x.k, kStart:x.k, pot:Math.max(x.pot || x.k, x.k), lft:x.lft, sinds:S.jaar, team:'O23', klaar:true, terug:true, wed:0, g:0, as:0, tot:x.jeugdTot || {wed:0, g:0, as:0}});
  meld(J, `${metVoorletter(x)} gaat van het eerste terug naar de O23.`);
  return `${metVoorletter(x)} gaat terug naar de O23 om wedstrijden te maken. Je kunt ${team.hem} altijd weer terughalen.`;
}
// Een talent laten gaan (in zijn team komt een nieuwe jongen)
export function laatGaanJeugd(naam){
  const J = jeugd(); if (!J) return null; const x = J.spelers.find(y => y.n === naam); if (!x) return null;
  const t = teamVan(x); J.spelers.splice(J.spelers.indexOf(x), 1); vulTeam(J, t);
  return `${metVoorletter(x)} vertrekt uit de ${t}. Er komt een nieuwe jongen voor in de plaats.`;
}
// Investeren in de academie (van je budget): betere talenten en snellere groei
export const academieKost = () => { const J = jeugd(); if (!J || J.niveau >= 3) return null; return Math.round(BASIS_BUDGET[CLUBS[S.trainer.club].t] * geldF() * (J.niveau === 1 ? .15 : .3) / 1000) * 1000; };
export function investeer(){
  const T0 = S.trainer, J = jeugd(), kost = academieKost(); if (!J || kost == null) return null;
  if ((T0.budget || 0) < kost) return 'Daar is geen budget voor.';
  T0.budget -= kost; J.niveau++;
  meld(J, `De club investeert in de jeugd: nu een ${ACADEMIE[J.niveau - 1].n.toLowerCase()}.`);
  return `Je investeert in de jeugd. ${CLUBS[T0.club].n} heeft nu een ${ACADEMIE[J.niveau - 1].n.toLowerCase()}.`;
}
// ---------- de jeugdtrainers: hun advies, en spelers een team omhoog of terug ----------
// Hoe sterk is een team? (het gemiddelde van de beste elf)
export function teamSterkte(J, t){ const l = spelersVan(J, t).map(x => x.k).sort((a, b) => b - a).slice(0, 11); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; }
// Het advies van de trainers: wie is te goed voor zijn team, wie kan naar het eerste, en wie heeft het te zwaar in een hoger team.
// Geeft [{soort:'omhoog'|'omlaag'|'eerste', x, van, naar, trainer, tekst}]
// Hoe presteert hij? Het gemiddelde cijfer, en goals en assists per wedstrijd (voor een aanvaller en middenvelder)
export const gemCijfer = x => x.cw ? x.cs / x.cw : null; // (x.cw: wedstrijden met een cijfer; oude opslag had nog geen cijfers)
export const cijferTxt = c => c == null ? '-' : c.toFixed(1).replace('.', ',');
const MIN_WED = 5;
export function prestatie(x){
  const gem = gemCijfer(x), bijdrage = x.wed ? (x.g + x.as) / x.wed : 0;
  if (!x.cw || x.cw < MIN_WED) return {soort:'weinig', gem, bijdrage};
  const sterk = gem >= 7.3 || (x.pos === 'A' && bijdrage >= .8) || (x.pos === 'M' && bijdrage >= .6);
  const goed = sterk || gem >= 6.8 || (x.pos === 'A' && bijdrage >= .5) || (x.pos === 'M' && bijdrage >= .4);
  return {soort:sterk ? 'sterk' : goed ? 'goed' : gem < 5.8 ? 'zwak' : 'matig', gem, bijdrage};
}
export function adviezen(J = jeugd()){
  if (!J) return [];
  const uit = [], sterk = {}; for (const t of TEAMS) sterk[t] = teamSterkte(J, t);
  for (const x of J.spelers){
    const t = teamVan(x), tr = J.trainers[t], nm = metVoorletter(x), P = prestatie(x), stats = x.wed ? ` (${x.wed} ${x.wed === 1 ? 'wedstrijd' : 'wedstrijden'}, ${x.g} ${x.g === 1 ? 'goal' : 'goals'}, ${x.as} ${x.as === 1 ? 'assist' : 'assists'}, gemiddeld een ${cijferTxt(P.gem)})` : '';
    const vt = volgendTeam(t), goedGenoeg = vt && x.k >= sterk[vt] - 2; // (de klasse: bijna zo goed als de basis van het team erboven)
    // naar het eerste: de klasse is goed genoeg én hij laat het zien op het veld
    if (klaar(x) && (P.soort === 'sterk' || P.soort === 'goed')) uit.push({soort:'eerste', x, van:t, naar:'1e', trainer:tr, tekst:`${nm} is klaar voor het eerste${stats}. Ik zou ${team.hem} doorsturen.`});
    else if (klaar(x)) uit.push({soort:'wacht', x, van:t, naar:'1e', trainer:tr, tekst:P.soort === 'weinig' ? `${nm} is goed genoeg voor het eerste, maar ik heb ${team.hem} nog te weinig zien spelen${stats}. Geef me nog een paar wedstrijden.` : `${nm} is goed genoeg voor het eerste, maar laat het nog niet zien${stats}. Ik zou nog even wachten.`});
    // een team omhoog: de klasse is (bijna) goed genoeg, en zijn cijfers of goals en assists zijn goed (bij een iets lagere klasse: sterk)
    else if (t !== 'O23' && vt && P.soort !== 'weinig' && x.omlaagJr !== S.jaar && ((x.k >= sterk[vt] && (P.soort === 'sterk' || P.soort === 'goed')) || (goedGenoeg && P.soort === 'sterk'))) uit.push({soort:'omhoog', x, van:t, naar:vt, trainer:tr, tekst:`${nm} is te goed voor de ${t}${stats}. Laat ${team.hem} in de ${vt} spelen.`});
    else if (x.team && x.team === t && t !== leeftijdTeam(x) && x.wed >= 6 && (P.soort === 'zwak' || (x.k < sterk[t] - 6 && P.soort !== 'sterk' && P.soort !== 'goed'))){ const terug = TEAMS[TEAMS.indexOf(t) - 1];
      uit.push({soort:'omlaag', x, van:t, naar:terug, trainer:tr, tekst:`${nm} heeft het zwaar in de ${t}${stats}. Misschien beter terug naar de ${terug}.`}); }
  }
  return uit.sort((a, b) => TEAMS.indexOf(a.van) - TEAMS.indexOf(b.van));
}
// Een team omhoog (O16 → O17 …; vanuit de O19 naar de O23)
export function omhoog(naam){
  const J = jeugd(); if (!J) return null; const x = J.spelers.find(y => y.n === naam); if (!x) return null;
  const van = teamVan(x), naar = volgendTeam(van); if (!naar) return `${metVoorletter(x)} speelt al in de O23.`;
  x.team = naar; x.adv = null; vulTeam(J, van);
  meld(J, `${metVoorletter(x)} (${x.lft}) gaat van de ${van} naar de ${naar}.`);
  return `${metVoorletter(x)} gaat van de ${van} naar de ${naar}.`;
}
// Een team terug (alleen wie hoger speelt dan zijn leeftijd)
export function omlaag(naam){
  const J = jeugd(); if (!J) return null; const x = J.spelers.find(y => y.n === naam); if (!x) return null;
  const van = teamVan(x), l = leeftijdTeam(x); if (van === l) return `${metVoorletter(x)} speelt al in het team van ${team.zijn} leeftijd.`;
  const naar = TEAMS[TEAMS.indexOf(van) - 1]; x.team = naar === l ? null : naar; x.adv = null; x.omlaagJr = S.jaar; // (dit seizoen zet een jeugdtrainer hem niet meteen weer omhoog)
  meld(J, `${metVoorletter(x)} gaat terug van de ${van} naar de ${naar}.`);
  return `${metVoorletter(x)} gaat terug van de ${van} naar de ${naar}. Daar krijgt ${team.hij} meer speeltijd.`;
}
export const kanOmlaag = x => teamVan(x) !== leeftijdTeam(x);
// Het advies opvolgen
export function volgAdvies(soort, naam){ return soort === 'eerste' ? doorsturen(naam) : soort === 'omhoog' ? omhoog(naam) : soort === 'omlaag' ? omlaag(naam) : null; }
// Een antwoord op het appje van een jeugdtrainer (telefoon.js): het advies opvolgen
registreerActie('jeugd', (b, a) => { try { if (a.doen){ const t = volgAdvies(a.soort, a.naam); if (t && S.week && S.week.tekst) S.week.tekst.push(t); } } catch (e){ console.error('jeugd-actie', e); } });
// Elke week: laten de jeugdtrainers iets van zich horen? Met "zelf laten beslissen" (J.auto) schuiven ze spelers zelf door.
function jeugdTrainersWeek(J){
  const A = adviezen(J);
  if (J.auto) for (const a of A.filter(a => a.soort === 'omhoog' || a.soort === 'omlaag')){ volgAdvies(a.soort, a.x.n); }
  // één appje per week (hooguit), en per speler één keer per seizoen per soort advies
  const nieuw = A.filter(a => a.soort !== 'wacht' && !(J.auto && a.soort !== 'eerste') && a.x.adv !== `${S.jaar}|${a.soort}`);
  if (!nieuw.length || rnd() >= .5) return;
  const a = nieuw[0]; a.x.adv = `${S.jaar}|${a.soort}`;
  const ja = a.soort === 'eerste' ? `Doen, haal ${team.hem} naar het eerste` : a.soort === 'omhoog' ? `Goed idee, zet ${team.hem} in de ${a.naar}` : `Akkoord, terug naar de ${a.naar}`;
  stuurBericht({van:`${a.trainer} (${a.van})`, soort:'club', icoon:'🧢', tekst:`Trainer, even iets over de ${a.van}: ${a.tekst}`,
    antw:[{l:ja, moraal:0, actie:'jeugd', doen:true, soort:a.soort, naam:a.x.n}, {l:'Nog even niet', moraal:0, actie:'jeugd', doen:false}]});
}
export function wisselAuto(){ const J = jeugd(); if (!J) return null; J.auto = !J.auto; return J.auto ? 'Je jeugdtrainers schuiven spelers nu zelf door naar een hoger team (of terug). Naar het eerste beslis jij.' : 'Je beslist weer zelf wie er doorschuift.'; }
// Is er iemand klaar? (voor het uitroepteken op de tab)
export const iemandKlaar = () => { const J = actief() && S.trainer.jeugd && S.trainer.jeugd.club === S.trainer.club ? S.trainer.jeugd : null; return !!J && J.spelers.some(klaar); };
