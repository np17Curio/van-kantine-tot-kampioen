import { spelerFoto } from './loopbaan.js';
import { S, tmp } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS, LAAGSTE, divClubs } from '../../data/gegevens.js';
import { POS_NAAM, selectie } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { visieReactie } from './visie.js';
import { krantMelding } from '../media/roddel.js';
import { herschik, noteerDeal } from '../transfers/markt.js';
import { mijnSel, opst, pasToe, refKracht } from './ploeg.js';
import { trainerNiveau } from './loopbaan.js';
import { geldF, NL_CLUBS, clubNaam, niveauVan } from '../../data/gegevens.js';
import { LAND_DATA, SPEEL_LANDEN, thuisLand } from '../../data/landen.js';

/* ===================== Trainer: kopen en verkopen ===================== */
export const BUDGET = [40e6, 6e6, 1.2e6, 250e3, 25e3, 5e3]; // per seizoen, per niveau
export const MAX_SEL = 25, MIN_KEEPERS = 2;
// Wat is een speler waard? Klasse en leeftijd
export function prijs(x){
  const lft = x.lft || 25, f = lft < 23 ? 1.3 : lft < 28 ? 1 : lft < 31 ? .7 : .4;
  return Math.max(1000, Math.round(Math.pow(1.16, x.k - 50) * 50000 * f * geldF() / 1000) * 1000);
}
export const vensterOpen = () => !!(S.trainer && S.trainer.venster);
// De clubsterkte schuift mee met de beste elf die je kunt opstellen
export function herbereken(voor){ const c = CLUBS[S.trainer.club]; c.s = clamp(Math.round(c.s + (refKracht() - voor) * .8), 30, 95); }

// De markt van dit venster: 10 spelers van clubs rond jouw niveau, vooral op plekken waar je basis zwak is
export function maakMarkt(){
  const T0 = S.trainer, mijn = T0.club, t = CLUBS[mijn].t, sel = mijnSel(), ref = refKracht();
  const uit = marktKandidaten(10);
  // altijd keepers op de markt: minstens één, twee als jouw eerste keeper niet sterk is
  const kp = sel.filter(x => x.pos === 'K').map(x => x.k), wilK = (kp.length ? Math.max(...kp) : 0) < ref ? 2 : 1, heeftK = uit.filter(m => m.pos === 'K').length;
  if (heeftK < wilK) uit.push(...marktKandidaten(wilK - heeftK, uit, 'K'));
  // Een toptrainer trekt een ster aan: de beste speler (boven jouw niveau) van een club een league hoger, of van een andere topclub
  if (trainerNiveau().ster){
    const hoger = (t > 1 ? divClubs(t - 1) : divClubs(t).filter(i => i !== mijn));
    const st = hoger.flatMap(i => selectie(i).filter(x => x.basis && x.k >= ref + 3 && !sel.some(y => y.n === x.n)).map(x => ({x, van:i}))).sort((a, b) => b.x.k - a.x.k)[0];
    if (st && !uit.some(m => m.n === st.x.n)){ const {x, van} = st; uit.push({n:x.n, v:x.v, pos:x.pos, k:x.k, lft:x.lft, van, basis:true, ster:true, prijs:Math.round(prijs(x) * 1.3 / 1000) * 1000}); }
  }
  T0.markt = uit.sort((a, b) => b.k - a.k);
  T0.onderh = null; T0.termijnBetaald = null; betaalTermijnen(); // (een nieuw venster: geen open onderhandeling meer, wel de termijnen van vorige keer)
  ongevraagdeBiedingen(); // (andere clubs kloppen uit zichzelf aan voor jouw spelers)
}
// Spelers voor de markt: van clubs rond jouw niveau, vooral op plekken waar je basis zwak is (zonder wie al op de markt staat)
function marktKandidaten(aantal, al = [], pos = null){
  const T0 = S.trainer, mijn = T0.club, t = CLUBS[mijn].t, sel = mijnSel(), ref = refKracht();
  const zwak = pos => { const b = sel.filter(x => x.pos === pos && x.basis).map(x => x.k); return b.length ? Math.min(...b) : 0; };
  const clubs = [t - 1, t, t + 1].filter(x => x >= 1 && x <= LAAGSTE).flatMap(x => divClubs(x)).filter(i => i !== mijn);
  const kand = clubs.flatMap(i => selectie(i).filter(x => !pos || x.pos === pos).map(x => ({x, van:i})))
    .filter(({x}) => x.k >= ref - 8 && x.k <= ref + 9 && !sel.some(y => y.n === x.n) && !al.some(m => m.n === x.n && m.v === x.v));
  const uit = [], gewicht = ({x}) => 1 + Math.max(0, x.k - zwak(x.pos)) / 3;
  for (let i = 0; i < aantal && kand.length; i++){
    let tot = kand.reduce((a, k) => a + gewicht(k), 0), r = rnd() * tot, j = 0;
    for (; j < kand.length - 1; j++){ r -= gewicht(kand[j]); if (r <= 0) break; }
    const {x, van} = kand.splice(j, 1)[0];
    uit.push({n:x.n, v:x.v, pos:x.pos, k:x.k, lft:x.lft, van, basis:!!x.basis, prijs:Math.round(prijs(x) * (x.basis ? 1.15 : 1) / 1000) * 1000});
  }
  return uit;
}
// Hoe lang het transfervenster openstaat: in de zomer de eerste 5 weken van het seizoen, in de winter 4 weken vanaf de winterstop
export const VENSTER_WEKEN = {zomer:5, winter:4};
export const vensterTot = (soort, winter) => soort === 'winter' ? winter + VENSTER_WEKEN.winter : VENSTER_WEKEN.zomer;
export const nogWeken = () => { const T0 = S.trainer; return T0 && T0.venster && T0.vensterTot != null ? Math.max(1, T0.vensterTot - S.ronde) : 1; };
export const deadlineDay = () => vensterOpen() && nogWeken() === 1;
// Elke week dat het venster open is: de markt leeft. Andere clubs kapen spelers weg, er komen nieuwe bij, en op deadline day
// bieden clubs in paniek nog een paar spelers aan met korting. Geeft het nieuws terug (voor de krant)
export function marktWeek(){
  const T0 = S.trainer; if (!vensterOpen() || !T0.markt) return [];
  const sleutel = `${S.jaar}|${S.ronde}`; if (T0.marktWeek === sleutel) return []; T0.marktWeek = sleutel;
  const O = T0.onderh, nieuws = [];
  // weg naar een andere club (niet wie jij in onderhandeling hebt)
  const vrij = T0.markt.filter(m => !(O && O.n === m.n && O.v === m.v) && !m.weg);
  for (const m of vrij) if (rnd() < .18 && T0.markt.length > 4){ T0.markt.splice(T0.markt.indexOf(m), 1); nieuws.push(`${metVoorletter(m)} is van de markt: een andere club was je voor.`); }
  const dl = deadlineDay(), erbij = marktKandidaten(dl ? 3 : randInt(1, 3), T0.markt);
  for (const m of erbij){ if (dl){ m.deadline = true; m.prijs = Math.round(m.prijs * .82 / 1000) * 1000; } T0.markt.push(m); }
  if (erbij.length) nieuws.push(dl ? `Deadline day! ${erbij.length} clubs bieden op het laatste moment spelers aan, met korting.` : `Nieuw op de markt: ${erbij.map(m => metVoorletter(m)).join(', ')}.`);
  T0.markt.sort((a, b) => b.k - a.k);
  while (T0.markt.length > 14){ const j = T0.markt.findLastIndex(m => !(O && O.n === m.n && O.v === m.v)); if (j < 0) break; T0.markt.splice(j, 1); } // (niet eindeloos groeien)
  // ook voor jouw spelers kan er nog een bod komen (op deadline day vaker)
  if (!T0.o23 && rnd() < (dl ? .45 : .2)){
    const sel = mijnSel(), keepers = sel.filter(x => x.pos === 'K').length, wijzer = sel.filter(x => !x.kind && !x.vriend && x.gekochtSz !== S.jaar && !(x.pos === 'K' && keepers <= MIN_KEEPERS) && !(T0.bodQ || []).some(b => b.naam === x.n) && !(T0.bod && T0.bod.naam === x.n));
    const x = wijzer.find(x => x.wilWeg) || pick(wijzer.sort((a, b) => b.k - a.k).slice(0, 10));
    const b = x && maakBod(x); if (b){ (T0.bodQ = T0.bodQ || []).push(b); nieuws.push(`Er is een nieuw bod binnengekomen op ${metVoorletter(x)}.`); }
  }
  if (!T0.bod && (T0.bodQ || []).length) T0.bod = T0.bodQ.shift();
  return nieuws;
}
// Wat mag je op jouw trainersniveau? (null = mag)
export function magKopen(som){
  const T0 = S.trainer, N = trainerNiveau();
  if (N.k === 'beginnend') return 'Als beginnende trainer doet de technisch directeur de transfers. Je kunt hem wel om een versterking vragen.';
  if (N.maxKoop && (T0.gekochtVenster || 0) >= N.maxKoop) return `Als ervaren trainer mag je ${N.maxKoop} spelers per transferperiode kopen. Meer zeggenschap krijg je vanaf reputatie 60.`;
  if (N.maxDeel && som != null && som > (T0.vensterBudget ?? T0.budget) * N.maxDeel) return `Als ervaren trainer mag een aankoop hooguit de helft van je budget kosten. Die beslissing ligt bij het bestuur.`;
  return null;
}
// Kopen gaat via een onderhandeling (trainer/onderhandeling.js); hier de aankoop zelf.
// Een sleutel per transfervenster (zelfde jaar en soort = hetzelfde venster)
export const vensterSleutel = () => S.trainer && S.trainer.venster ? `${S.jaar}-${S.trainer.venster}` : null;
// Betalen en de afspraken uit de onderhandeling vastleggen (zonder deal: de hele som, zoals de technisch directeur doet)
export function betaalAankoop(x, som, deal, vanNaam){
  const T0 = S.trainer, nu = deal ? deal.nu + deal.extra : som;
  T0.budget -= nu; T0.sz.saldo -= nu; T0.sz.gekocht.push(x.k); (T0.sz.gekochtLft = T0.sz.gekochtLft || []).push(x.lft || 25);
  if (!deal) return;
  Object.assign(x, {loon:deal.loon, contract:deal.jaren, contractTot:S.jaar + deal.jaren, rol:deal.rol});
  if (deal.doorverkoop) x.doorverkoop = {pct:10, club:vanNaam};
  if (deal.termijn) (T0.termijnen = T0.termijnen || []).push({n:x.n, club:T0.club, aan:vanNaam, bedrag:deal.termijn, venster:deal.venster});
}
// Bij een nieuw venster: de tweede termijn van eerdere aankopen gaat van je budget af (bij een andere club betaalt die club het)
function betaalTermijnen(){
  const T0 = S.trainer, key = vensterSleutel(), l = T0.termijnen || []; if (!l.length) return;
  const nu = l.filter(t => t.venster !== key), mijn = nu.filter(t => t.club === T0.club), som = mijn.reduce((a, t) => a + t.bedrag, 0);
  T0.termijnen = l.filter(t => t.venster === key);
  if (!som) return;
  T0.budget -= som; T0.sz.saldo -= som; if (T0.vensterBudget != null) T0.vensterBudget -= som;
  T0.termijnBetaald = {som, venster:key, aan:[...new Set(mijn.map(t => t.aan))].join(', ')};
}
export function voerKoopUit(i, som, deal = null){
  const T0 = S.trainer, m = T0.markt[i], sel = mijnSel();
  const selV = selectie(m.van), x = selV.find(y => y.n === m.n);
  if (!x){ T0.markt.splice(i, 1); return `${metVoorletter(m)} is al naar een andere club.`; }
  T0.gekochtVenster = (T0.gekochtVenster || 0) + 1;
  const voor = refKracht();
  selV.splice(selV.indexOf(x), 1); selectie(m.van); herschik(selectie(m.van));
  if (m.basis) CLUBS[m.van].s = clamp(CLUBS[m.van].s - 1, 30, 95);
  const nx = {...x, basis:false, fit:100, bles:0, bT:0, nieuwWeek:S.weekNr || 0, gekochtSz:S.jaar};
  sel.push(nx); betaalAankoop(nx, som, deal, CLUBS[m.van].n);
  herbereken(voor); pasToe();
  noteerDeal(m.van, T0.club, x, 'trainer', {som});
  T0.markt.splice(i, 1);
  krantMelding(`${CLUBS[T0.club].n} haalt ${metVoorletter(x)} bij ${CLUBS[m.van].n}`, `De ${POS_NAAM[x.pos].toLowerCase()} (${x.lft}, klasse ${x.k}) komt over voor ${geldTxt(som)}. Trainer ${S.sp.naam}: "Precies wat we zochten."`, undefined, spelerFoto(x, T0.club)); // (een foto van de nieuwe speler)
  tmp.presentatie = {n:x.n, som, van:CLUBS[m.van].n}; // (de presentatie in het stadion: core/ui.js)
  return `Gelukt! ${metVoorletter(x)} komt voor ${geldTxt(som)}. Zet hem in de opstelling als je hem wilt laten spelen.${visieReactie('koop', nx, {versterking:nx.k >= voor + 2})}`;
}
// Een beginnende trainer vraagt de technisch directeur om een versterking: hij kiest zelf wie (de beste betaalbare op je zwakste plek)
export function vraagVersterking(){
  const T0 = S.trainer, sel = mijnSel();
  if (!vensterOpen()) return 'Het transfervenster is dicht.';
  if (T0.versterkingGevraagd) return 'Je hebt deze transferperiode al om een versterking gevraagd.';
  if (sel.length >= MAX_SEL) return `Je selectie is vol (${MAX_SEL} spelers).`;
  T0.versterkingGevraagd = true;
  if (rnd() >= clamp(.4 + (T0.bestuur - 50) / 100, .15, .85)) return 'De technisch directeur ziet geen noodzaak: "We hebben genoeg spelers. Laat eerst maar zien wat je met deze groep kunt."';
  const zwak = pos => { const b = sel.filter(x => x.pos === pos && x.basis).map(x => x.k); return b.length ? Math.min(...b) : 0; };
  const kand = (T0.markt || []).map((m, i) => ({m, i, winst:m.k - zwak(m.pos)})).filter(o => o.m.prijs <= T0.budget && o.winst > 0).sort((a, b) => b.winst - a.winst);
  if (!kand.length) return 'De technisch directeur vindt niemand die beter is en binnen het budget past.';
  return 'De technisch directeur regelt het. ' + voerKoopUit(kand[0].i, kand[0].m.prijs);
}
// Verkopen: een andere club doet een bod, dat jij aanneemt of weigert
export function biedAan(naam){
  const T0 = S.trainer, sel = mijnSel(), x = sel.find(y => y.n === naam);
  if (!x || !vensterOpen()) return 'Het transfervenster is dicht.';
  if (x.pos === 'K' && sel.filter(y => y.pos === 'K').length <= MIN_KEEPERS) return `Je hebt minimaal ${MIN_KEEPERS} keepers nodig.`;
  if (trainerNiveau().k === 'beginnend') return 'Verkopen gaat via de technisch directeur. Als ervaren trainer (reputatie 45) mag je zelf spelers aanbieden.';
  if (T0.bod && T0.bod.ongevraagd) return 'Er ligt nog een bod van een andere club op tafel. Beslis eerst daarover.';
  const t = CLUBS[T0.club].t, kopers = [t - 1, t].filter(y => y >= 0).flatMap(y => divClubs(y)).filter(i => i !== T0.club);
  const koper = pick(kopers), som = Math.round(prijs(x) * (.8 + rnd() * .3) / 1000) * 1000;
  T0.bod = {naam, koper, som};
  return `${CLUBS[koper].n} biedt ${geldTxt(som)} voor ${metVoorletter(x)}.`;
}
export function accepteerBod(){
  const T0 = S.trainer, b = T0.bod; T0.bod = null; if (!b || !vensterOpen()) return null;
  const x = mijnSel().find(y => y.n === b.naam); if (!x){ volgendBod(); return null; }
  const I = interesse(b, x); // (wie er weinig zin in heeft, kan zelf nee zeggen)
  if (I.v < 40 && rnd() < (40 - I.v) / 40 * .8){ volgendBod(); x.boos = Math.min(10, (x.boos || 0) + (x.wilWeg ? 0 : 1));
    return T0.bodUit = `${metVoorletter(x)} wil niet naar ${koperNaam(b)}. Hij weigert de persoonlijke voorwaarden en blijft. ${x.wilWeg ? '' : 'Dat je hem wilde verkopen, valt slecht bij hem.'}`; }
  const uit = verkoopSpeler(x, b); volgendBod(); return T0.bodUit = uit;
}
// Weigeren. Bij een ongevraagd bod: wie weg wilde (of droomde van die grote club), baalt
export function weigerBod(){
  const T0 = S.trainer, b = T0.bod; T0.bod = null; if (!b) return null;
  const uit = b.ongevraagd ? weigerReactie(b) : 'Je houdt hem.'; volgendBod(); return T0.bodUit = uit;
}
// Meer vragen (één keer): betalen ze, of haken ze af?
export function vraagMeer(){
  const T0 = S.trainer, b = T0.bod; if (!b || b.tegen) return null;
  const x = mijnSel().find(y => y.n === b.naam); if (!x){ T0.bod = null; volgendBod(); return null; }
  const uit = tegenbod(b, x);
  if (b.weg){ T0.bod = null; volgendBod(); }
  return T0.bodUit = uit;
}
const volgendBod = () => { const T0 = S.trainer; T0.bod = vensterOpen() && (T0.bodQ || []).length ? T0.bodQ.shift() : null; };

/* ---------- Ongevraagde biedingen: andere clubs willen jouw spelers ---------- */
// Wie biedt er? Een ster trekt grotere clubs (of het buitenland), een speler die weg wil vooral clubs van zijn eigen niveau
const rond = v => v >= 1e6 ? Math.round(v / 5e4) * 5e4 : v >= 1e5 ? Math.round(v / 5e3) * 5e3 : Math.max(1000, Math.round(v / 1e3) * 1e3);
export const koperNaam = b => b.koper != null ? CLUBS[b.koper].n : `${b.koperNaam} (${b.land})`;
export const isSter = (x, sel = mijnSel()) => sel.slice().sort((a, c) => c.k - a.k).indexOf(x) < 3;
function buitenlandseClub(groot){
  const hier = thuisLand(), top = niveauVan(hier).t1[0];
  const landen = SPEEL_LANDEN.filter(l => l !== hier && (groot ? niveauVan(l).t1[0] > top : niveauVan(l).t1[0] <= top + 2));
  const land = pick(landen.length ? landen : SPEEL_LANDEN.filter(l => l !== hier)); if (!land) return null;
  const lijst = land === 'Nederland' ? NL_CLUBS : (LAND_DATA[land] || {}).clubs || []; if (!lijst.length) return null;
  return {land, koperNaam:clubNaam(pick(lijst.slice(0, groot ? 5 : 12)))};
}
export function maakBod(x, {buiten = false, uitzonderlijk = false} = {}){
  const T0 = S.trainer, c = CLUBS[T0.club], ster = isSter(x), wil = !!x.wilWeg;
  const groot = ster || x.k >= c.s + 2 || ((x.lft || 25) <= 22 && x.k >= c.s - 3);
  let koper = null, vreemd = null;
  if (!buiten && !(groot && rnd() < .3)){
    const l = [1, 2].flatMap(t => divClubs(t)).filter(i => i !== T0.club && CLUBS[i].t >= 1 &&
      (groot ? CLUBS[i].s >= c.s + 3 : Math.abs(CLUBS[i].s - x.k) <= 6 && CLUBS[i].s >= c.s - 8));
    if (l.length) koper = pick(l);
  }
  if (koper == null){ vreemd = buitenlandseClub(groot || uitzonderlijk); if (!vreemd) return null; }
  const rijk = vreemd ? (groot ? 1.35 : 1) : (CLUBS[koper].s - c.s) / 40;
  const f = uitzonderlijk ? 1.45 + rnd() * .35 : groot ? 1 + rijk * .3 + rnd() * .3 : wil ? .75 + rnd() * .25 : .9 + rnd() * .3;
  return {naam:x.n, koper, ...(vreemd || {}), som:rond(prijs(x) * f), ongevraagd:true, groot:groot && (vreemd != null || CLUBS[koper].s >= c.s + 3), ster, buiten};
}
// Bij het openen van een venster: 0 tot 3 biedingen (in de zomer meer dan in de winter), de belangrijkste eerst
export function ongevraagdeBiedingen(){
  const T0 = S.trainer; T0.bodQ = []; T0.bodUit = null; if (T0.o23) return;
  const sel = mijnSel(), zomer = T0.venster === 'zomer', rang = sel.slice().sort((a, b) => b.k - a.k), keepers = sel.filter(x => x.pos === 'K').length;
  const kand = [];
  for (const x of rang){
    if (x.kind || x.vriend || x.gekochtSz === S.jaar || (x.pos === 'K' && keepers <= MIN_KEEPERS)) continue;
    const r = rang.indexOf(x); let p = 0;
    if (x.wilWeg) p += x.wegMag ? .8 : .6;
    if (r < 3) p += zomer ? .2 : .08; else if (r < 8) p += zomer ? .06 : .025;
    if ((x.lft || 25) <= 22 && x.k >= CLUBS[T0.club].s - 3) p += zomer ? .1 : .04;
    if ((x.lft || 25) >= 31) p *= .5;
    if (rnd() < p) kand.push(x);
  }
  for (const x of kand.slice(0, 3)){ const b = maakBod(x); if (b) T0.bodQ.push(b); }
  T0.bod = T0.bodQ.shift() || null;
}
// Een speler verkopen (ook buiten het venster, bij een uitzonderlijk bod): het geld, de fans, de groep en de krant
export function verkoopSpeler(x, b){
  const T0 = S.trainer, sel = mijnSel(), voor = refKracht(), ster = isSter(x, sel), wil = !!x.wilWeg, naar = koperNaam(b);
  sel.splice(sel.indexOf(x), 1); selectie(T0.club); // de jeugd vult aan
  opst().ids = opst().ids.filter(n => n !== x.n);
  if (b.koper != null){ const sk = selectie(b.koper); sk.push({...x, basis:false, wilWeg:false, boos:0, ontevreden:0}); herschik(sk); }
  T0.budget += b.som; T0.sz.saldo += b.som;
  // Een doorverkooppercentage (afgesproken bij zijn aankoop): een deel gaat naar zijn oude club
  const dv = x.doorverkoop ? Math.round(b.som * x.doorverkoop.pct / 100 / 1000) * 1000 : 0;
  if (dv){ T0.budget -= dv; T0.sz.saldo -= dv; }
  herbereken(voor); pasToe();
  noteerDeal(T0.club, b.koper ?? null, x, 'trainer', {som:b.som, ...(b.koper == null ? {buitenland:true, land:b.land, naarNaam:b.koperNaam} : {})});
  if (T0.wensen) T0.wensen.beloftes = (T0.wensen.beloftes || []).filter(p => p.n !== x.n);
  const gevolg = [];
  if (ster && x.basis !== false){ T0.fans = clamp((T0.fans ?? 50) - (wil ? 2 : 5), 0, 100); gevolg.push(wil ? 'de fans balen (fans -2)' : 'de fans zijn boos dat je je ster verkoopt (fans -5)'); }
  if (wil){ T0.moraal = clamp(T0.moraal + 2, 20, 100); gevolg.push('de onrust in de kleedkamer is weg (moraal +2)'); }
  else if (ster){ T0.moraal = clamp(T0.moraal - 2, 20, 100); gevolg.push('de groep mist een van de besten (moraal -2)'); }
  if (b.som >= prijs(x) * 1.2){ T0.bestuur = clamp(T0.bestuur + 2, 0, 100); gevolg.push('het bestuur is blij met de opbrengst'); }
  krantMelding(`${CLUBS[T0.club].n} verkoopt ${metVoorletter(x)} aan ${naar}`, `De ${POS_NAAM[x.pos].toLowerCase()} (${x.lft}, klasse ${x.k}) vertrekt voor ${geldTxt(b.som)}.${wil ? ' Hij wilde zelf graag weg.' : ''}`);
  return `${metVoorletter(x)} is verkocht aan ${naar} voor ${geldTxt(b.som)}.${gevolg.length ? ' Gevolg: ' + gevolg.join(', ') + '.' : ''}${visieReactie('verkoop', x, {ster, winst:b.som >= prijs(x) * 1.15 || (x.gekochtSz != null && b.som >= prijs(x))})}${dv ? ` Doorverkooppercentage: ${geldTxt(dv)} gaat naar ${x.doorverkoop.club}.` : ''}`;
}
function weigerReactie(b){
  const x = mijnSel().find(y => y.n === b.naam); if (!x) return 'Hij is al weg.';
  if (x.wilWeg){ x.boos = Math.min(10, (x.boos || 0) + 2); x.ontevreden = Math.max(x.ontevreden || 0, 5);
    return `Je weigert het bod van ${koperNaam(b)}. ${metVoorletter(x)} is woedend: "Je wist dat ik weg wilde!" Hij is erg ontevreden.`; }
  if (b.groot && ego(x) >= 55){ x.boos = Math.min(10, (x.boos || 0) + 2); x.ontevreden = Math.max(x.ontevreden || 0, 3);
    return `Je weigert het bod van ${koperNaam(b)}. ${metVoorletter(x)} hoort het en baalt: "Dit was mijn kans." Hij is ontevreden.`; }
  if (b.interesse && b.interesse.v >= 75){ x.boos = Math.min(10, (x.boos || 0) + 1); x.ontevreden = Math.max(x.ontevreden || 0, 2);
    return `Je weigert het bod van ${koperNaam(b)}. ${metVoorletter(x)} wilde daar graag heen en is teleurgesteld. Hij is ontevreden.`; }
  if (b.ster){ S.trainer.fans = clamp((S.trainer.fans ?? 50) + 1, 0, 100); return `Je weigert het bod van ${koperNaam(b)}. ${metVoorletter(x)} is niet te koop, en de fans horen het graag.`; }
  return `Je weigert het bod van ${koperNaam(b)}. ${metVoorletter(x)} blijft.`;
}
// Meer vragen: hoe groter de koper en hoe beter de speler, hoe eerder ze betalen. Weten ze dat hij weg wil, dan niet
export function tegenbod(b, x){
  b.tegen = true;
  const kans = clamp(.5 + (b.ster ? .12 : 0) + (b.koper == null ? .1 : 0) - (x.wilWeg ? .25 : 0) + (b.groot ? .05 : 0), .15, .8), meer = rond(b.som * 1.25);
  if (rnd() < kans){ b.som = meer; return `${koperNaam(b)} gaat akkoord en biedt nu ${geldTxt(meer)} voor ${metVoorletter(x)}.`; }
  if (rnd() < .5){ b.weg = true; if (x.wilWeg){ x.boos = Math.min(10, (x.boos || 0) + 1); x.ontevreden = Math.max(x.ontevreden || 0, 3); }
    return `${koperNaam(b)} vindt ${geldTxt(meer)} te veel en trekt zich terug.${x.wilWeg ? ` ${metVoorletter(x)} baalt flink.` : ''}`; }
  return `${koperNaam(b)} blijft bij ${geldTxt(b.som)}. Meer zit er niet in.`;
}
// Hoe graag wil de speler zelf naar de club die biedt? (0-100, vast per bod) met de redenen erbij: [{t, d}] (d = + of -)
// De club (groter of kleiner dan de jouwe), zijn speeltijd, of hij weg wil of ontevreden is, zijn ego, zijn leeftijd,
// eigen jeugd (trouw aan de club) en het buitenland (een avontuur, of heimwee).
export function interesse(b, x = mijnSel().find(y => y.n === b.naam)){
  if (!x) return {v:50, redenen:[]};
  if (b.interesse && b.interesse.n === x.n) return b.interesse;
  const c = CLUBS[S.trainer.club], R = [], plus = (d, t) => { if (Math.round(d)) R.push({t, d:Math.round(d)}); return d; };
  const koperS = b.koper != null ? CLUBS[b.koper].s : b.groot ? c.s + 8 : c.s - 2, verschil = koperS - c.s;
  let v = 45 + randInt(-6, 6);
  v += plus(clamp(verschil * 3, -30, 30), verschil > 2 ? `${koperNaam(b)} is een grotere club` : verschil < -2 ? `${koperNaam(b)} is een kleinere club` : '');
  if (x.wilWeg) v += plus(30, 'Hij wil zelf weg');
  else if ((x.ontevreden || 0) > 0 || (x.boos || 0) > 0) v += plus(8 + (x.boos || 0) * 2, 'Hij is ontevreden bij jou');
  v += plus(x.basis ? -10 : 14, x.basis ? 'Hij speelt in de basis' : 'Hij zit vaak op de bank');
  if (verschil > 2) v += plus((ego(x) - 50) / 4, ego(x) >= 60 ? 'Hij is ambitieus' : ego(x) <= 35 ? 'Hij is niet zo ambitieus' : '');
  const lft = x.lft || 25;
  if (lft >= 31 && verschil > 0) v += plus(6, 'Nog één mooi contract aan het eind van zijn loopbaan');
  else if (lft >= 31) v += plus(-6, 'Op zijn leeftijd verhuist hij niet graag meer');
  if (lft <= 22 && verschil > 2) v += plus(6, 'Een jonge speler die de stap wil maken');
  if (x.eigenJeugd) v += plus(-14, 'Hij komt uit je eigen jeugd');
  if (b.koper == null) v += plus(b.groot ? 6 : -8, b.groot ? `Een avontuur in ${b.land}` : `Hij moet naar ${b.land} verhuizen`);
  const A = S.trainer.aanv; if (A && (A.ids || []).includes(x.n)) v += plus(-6, 'Hij is aanvoerder');
  b.interesse = {n:x.n, v:clamp(Math.round(v), 0, 100), redenen:R.filter(r => r.t)};
  return b.interesse;
}
export const interesseWoord = v => v >= 80 ? 'Wil heel graag' : v >= 60 ? 'Wil graag' : v >= 40 ? 'Twijfelt' : v >= 20 ? 'Weinig zin' : 'Wil niet';
// Karaktertrek: hoe groot is zijn ego? (vast per speler, uit zijn naam, zoals leiderschap)
export function ego(x){
  if (x.ego == null){ let h = 13; for (const c of (x.n || '') + '#' + (x.v || '')) h = (h * 37 + c.charCodeAt(0)) % 1000003; x.ego = 10 + h % 86; }
  return x.ego;
}
