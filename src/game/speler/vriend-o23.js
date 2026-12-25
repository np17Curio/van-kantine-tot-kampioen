import { S, seizoenLabel } from '../../core/state.js';
import { pick, rnd } from '../../core/utils.js';
import { LAAGSTE, LINIE_VAN, WINTER, clubsLand, divClubs } from '../../data/gegevens.js';
import { andereWereldIds, vreemdeClub } from '../transfers/buitenland.js';
import { OPBOUW, selectie } from '../competitie/spelers.js';
import { herschik } from '../transfers/markt.js';
import { krantMelding } from '../media/roddel.js';
import { bijJou, plaatsVriend, vriendActief, vriendApart, vriendClubInfo, vriendHier, vriendLand, vriendPos, vriendSpeler, vriendVerboden } from './journey.js';
import { vr } from '../../core/geslacht.js';

/* ===================== Je beste vriend: niet goed genoeg voor het eerste ===================== */
// Voor hem gelden dezelfde regels als voor jou (o23.js): is hij duidelijk minder dan de zwakste basisspeler op zijn plek, dan gaat hij
// naar de O23 (tot en met 22 jaar) of in een transferperiode op huurbasis naar een kleinere club (vanaf 18). Lukt het na twee
// huurperiodes nog niet, of is hij 26 of ouder, dan wordt hij verkocht (vriendTransfer in journey.js).
// v.o23 = hij speelt bij de O23 · v.huur = {ouder, bij, land, jaar} · v.o23Terug = het jaar waarin hij werd teruggehaald
// v.gehaald = het jaar waarin jij hem naar jouw club haalde (dat seizoen krijgt hij zijn kans)
export const O23_MAX = 22;

// Zit hij nu echt op huurbasis? (na een overstap klopt de huurclub niet meer: dan is de huur voorbij)
export const vriendHuur = () => { const v = S.sp && S.sp.vriend, h = v && v.huur; return h && !v.weg && !v.gestopt && v.club === h.bij && vriendLand() === h.land ? h : null; };
export const vriendOuderNaam = () => { const h = vriendHuur(), c = h && vriendClubInfo(h.ouder); return c ? c.n : null; };

// De zwakste basisspeler op zijn plek bij een club (zonder hem zelf). In een ander land: geschat uit de sterkte van de club
function basisGrens(id){
  const c = vriendClubInfo(id), l = LINIE_VAN[vriendPos()] || 'M'; if (!c) return null;
  if (!vriendHier()) return c.s - 2;
  const rij = selectie(id).filter(x => x.pos === l && !x.vriend && !(x.bles > 0) && Number.isFinite(x.k)).map(x => x.k).sort((a, b) => b - a);
  return Math.max(rij[Math.min(rij.length, OPBOUW[l].basis) - 1] ?? c.s - 4, c.s - 6);
}
export function vriendDrempel(){
  const v = S.sp.vriend, ref = basisGrens(v.club), lft = v.lft || 0; if (ref == null) return null;
  return {ref, nodig:lft < 17 ? ref : lft < 18 ? ref - 1 : lft < 21 ? ref - 3 : ref - 5};
}
const keerVerhuurd = () => { const v = S.sp.vriend; return v.huurKeer && v.huurKeer.club === v.club && v.huurKeer.land === vriendLand() ? v.huurKeer : {n:0}; };
// Moet hij definitief weg? (te oud om nog te wachten, al twee keer verhuurd, of geen club wilde hem huren)
export function vriendMoetWeg(){
  const v = S.sp && S.sp.vriend; if (!v || !vriendActief() || vriendHuur() || v.lft < 18 || v.gehaald === S.jaar) return false;
  const D = vriendDrempel(), h = keerVerhuurd(); if (!D || v.k >= D.nodig) return false;
  return v.lft >= 26 || h.n >= 2 || (v.lft > O23_MAX && !!h.geen);
}

const inHist = t => S.car.hist.push(`${seizoenLabel()}: ${t}`);
const zeg = t => { if (S.week) S.week.tekst.push(t); };
// Hem in de selectie op de goede plek zetten: bij de O23 speelt hij niet mee in het eerste elftal
export function zetVriendO23(aan){
  const v = S.sp.vriend; v.o23 = !!aan; const x = vriendSpeler(); if (!x) return;
  if (aan) x.inO23 = true; else delete x.inO23;
  herschik(selectie(v.club));
}
function naarClub(id){
  const v = S.sp.vriend; v.o23 = false;
  if (!vriendHier()){ v.club = id; return; }
  const sel = selectie(v.club), x = sel.find(y => y.vriend); if (x){ sel.splice(sel.indexOf(x), 1); selectie(v.club); herschik(sel); }
  plaatsVriend(id, false); const y = vriendSpeler(); if (y){ y.k = v.k; y.lft = v.lft; } herschik(selectie(id));
}
function alleClubs(){
  const land = vriendLand();
  if (vriendApart()) return [1, 2].flatMap(t => andereWereldIds(land, t));
  if (!vriendHier()) return Array.from({length:clubsLand(land) - 8}, (_, i) => 8 + i).filter(i => vreemdeClub(land, i).t >= 1);
  return [1, LAAGSTE].flatMap(t => divClubs(t));
}
// Clubs die hem willen huren: kleiner dan zijn eigen club, en hij speelt er in de basis
function huurclubs(){
  const v = S.sp.vriend, cur = vriendClubInfo(v.club), nee = vriendVerboden(); if (!cur) return [];
  return alleClubs().filter(i => { const c = vriendClubInfo(i); return i !== v.club && !nee.has(i) && !(vriendHier() && i === S.sp.club) && c && c.t >= 1 && c.s < cur.s && c.s >= v.k - 8 && v.k >= basisGrens(i); });
}
function verhuur(){
  const sp = S.sp, v = sp.vriend, vn = v.voornaam, oud = vriendClubInfo(v.club), K = keerVerhuurd(), l = huurclubs(), samen = bijJou();
  const keer = v.huurKeer = {club:v.club, land:vriendLand(), n:K.n};
  if (!l.length){ keer.geen = true; return false; }
  const naar = pick(l), nieuw = vriendClubInfo(naar), ouder = v.club; keer.n++;
  naarClub(naar); v.huur = {ouder, bij:naar, land:vriendLand(), jaar:S.jaar};
  zeg(`${vn} is nog niet goed genoeg voor het eerste elftal van ${oud.n} en gaat op huurbasis naar ${nieuw.n}. Daar gaat ${vr.hij} wel spelen.${samen ? ' Tot de zomer zijn jullie geen ploeggenoten.' : ''}`);
  inHist(`jeugd${vr.vriend} ${vn} ${v.n} op huurbasis van ${oud.n} naar ${nieuw.n}`);
  krantMelding(`${nieuw.n} haalt ${vn} ${v.n} op huurbasis binnen`, `De ${vr.jeugdvriend} van ${sp.naam} komt tot het einde van het seizoen over van ${oud.n} om speelminuten te maken.`);
  return true;
}
// In de zomer: terug naar zijn eigen club. Geeft een regel voor je seizoensoverzicht, of null
export function vriendHuurTerug(){
  const v = S.sp && S.sp.vriend, h = vriendHuur(); if (!h){ if (v && v.huur) v.huur = null; return null; }
  const van = vriendClubInfo(v.club), c = vriendClubInfo(h.ouder); v.huur = null; if (!c) return null;
  naarClub(h.ouder);
  return `${v.voornaam} is terug van ${vr.zijn} huurperiode bij ${van ? van.n : 'een andere club'} en speelt weer bij ${c.n}.`;
}

// Elke week (vriendWeek): naar de O23, terug naar het eerste, of op huurbasis weg
export function vriendPlek(){
  const sp = S.sp, v = sp.vriend; if (!vriendActief() || S.trainer) return;
  if (v.huur && !vriendHuur()) v.huur = null;
  const x = vriendSpeler(); if (x && !!x.inO23 !== !!v.o23) zetVriendO23(v.o23);
  if (v.o23){ const T = v.o23St && v.o23St.jaar === S.jaar ? v.o23St : v.o23St = {jaar:S.jaar, wk:0, g:0, a:0}; T.wk++; // (zijn cijfers bij de O23, los van die van het eerste)
    if (!(v.blessure > 0)){ const l = LINIE_VAN[vriendPos()]; if (rnd() < ({A:.5, M:.2, V:.06}[l] || 0)) T.g++; if (rnd() < ({A:.22, M:.3, V:.1}[l] || 0)) T.a++; } }
  if (vriendHuur() || v.komt || v.aanbod) return;
  const D = vriendDrempel(), c = vriendClubInfo(v.club), vn = v.voornaam; if (!D || !c) return;
  // Transferperiode: vanaf zijn 18e op huurbasis (hooguit één poging per periode)
  const venster = S.ronde <= 3 ? 'zomer' : S.ronde === WINTER ? 'winter' : null, P = S.jaar + '-' + venster;
  const teKort = v.k < D.nodig || (v.lft <= 24 && v.k < D.ref - 2); // (een jonge speler die er net niet aan te pas komt, gaat ook spelen)
  if (venster && v.huurCheck !== P && v.gehaald !== S.jaar && !(v.blessure > 0) && v.lft >= 18 && v.lft < 28 && teKort && keerVerhuurd().n < 2){
    v.huurCheck = P; if (rnd() < (v.lft > O23_MAX ? .9 : .65) && verhuur()) return; }
  if (v.o23){
    // Te oud voor de O23, of goed genoeg: terug naar het eerste elftal
    if (v.lft > O23_MAX || (v.lft >= 16 && v.k >= D.nodig + 1)){
      const goed = v.k >= D.nodig; zetVriendO23(false); v.o23Terug = S.jaar;
      zeg(goed ? `${vn} is goed genoeg: de trainer haalt ${vr.hem} van de O23 naar het eerste elftal van ${c.n}!` : `${vn} is te oud voor de O23 en hoort weer bij de selectie van ${c.n}. ${vr.Hij} begint op de bank.`);
      if (goed) inHist(`jeugd${vr.vriend} ${vn} ${v.n} stroomt door naar het eerste van ${c.n}`);
    }
    return;
  }
  // Duidelijk te weinig voor het eerste. Net teruggehaald? Dan dit en volgend seizoen niet opnieuw (geen heen en weer, net als bij jou)
  if (v.lft > O23_MAX || v.k >= D.nodig || v.gehaald === S.jaar || (v.o23Terug != null && S.jaar - v.o23Terug < 2)) return;
  zetVriendO23(true);
  zeg(`${vn} is nog niet goed genoeg voor het eerste elftal van ${c.n} (klasse ${v.k}). ${vr.Hij} speelt voorlopig bij de O23.`);
  inHist(`jeugd${vr.vriend} ${vn} ${v.n} naar de O23 van ${c.n}`);
}
// Zijn status in woorden, voor de vergelijking en de Jeugdvriend-tab
export const vriendO23St = () => { const v = S.sp && S.sp.vriend, T = v && v.o23St; return T && T.jaar === S.jaar && T.wk > 0 ? T : null; };
