import { S, tmp } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS, WINTER, divClubs, geldF } from '../../data/gegevens.js';
import { selectie, POS_NAAM } from '../competitie/spelers.js';
import { KRANTEN, metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { noteerDeal } from '../transfers/markt.js';
import { loon } from './eisen-spelers.js';
import { h01 } from './onderhandeling.js';
import { mijnSel, opst, pasToe, refKracht } from './ploeg.js';
import { biedAan, ego, herbereken, isSter, prijs, vensterOpen } from './transfers.js';

/* ===================== Trainer: de contracten van je spelers ===================== */
// Elke speler heeft een contract tot de zomer van x.contractTot (een jaartal; x.contract = de jaren die nog over zijn).
// Het loopt af aan het eind van het seizoen S.jaar als contractTot <= S.jaar + 1. In de winter en een paar weken voor het
// einde krijg je een overzicht. Per speler: verlengen (hij stelt een eis: salaris en jaren; je accepteert of biedt lager),
// laten gaan (hij vertrekt transfervrij) of nu nog verkopen (alleen als het transfervenster open is).
// Velden per speler: contractTot, contract, cEis {jaar, loon, oud, jaren, groot, nee, geduld, top}, cWeg (jaar: laten gaan),
// cWeigert (jaar: hij wil niet verlengen), cVerlengd (jaar), cAzen (jaar: andere clubs azen), cAfscheid (jaar), cSz (seizoenen bij je club).
// Op S.trainer.contr: {winter, eind} (het jaar waarin het overzicht al is getoond).

const T = () => S.trainer;
const vind = n => mijnSel().find(x => x.n === n) || null;
const nm = x => metVoorletter(x);
const lft = x => x.lft || 25;
const rondL = v => Math.max(1000, Math.round(v / 1000) * 1000);
const moraal = d => { const T0 = T(); T0.moraal = clamp(T0.moraal + d, 20, 100); };
const fans = d => { const T0 = T(); T0.fans = clamp((T0.fans ?? 50) + d, 0, 100); };
const bestuur = d => { const T0 = T(); T0.bestuur = clamp(T0.bestuur + d, 0, 100); };
const krant = () => KRANTEN[CLUBS[T().club].t];
const uitzondering = x => !!(x.kind || x.vriend); // je eigen kind en je jeugdvriend: die verlengen vanzelf
export const actief = () => { const T0 = T(); return !!(T0 && !T0.gestopt && !T0.o23); };

// ---------- Basis: contractduur en status ----------
// Oude opslag (of een nieuwe jeugdspeler): een contract van 1 tot 4 jaar; jong langer, oud korter
export function zorgContract(x){
  if (x.contractTot == null || x.contractTot <= S.jaar){
    const l = lft(x), jaren = l <= 21 ? randInt(2, 4) : l >= 31 ? randInt(1, 2) : randInt(1, 4);
    x.contractTot = S.jaar + jaren;
  }
  x.contract = x.contractTot - S.jaar;
  return x;
}
export const jarenOver = x => Math.max(0, (x.contractTot ?? S.jaar + 1) - S.jaar);
export const loopAf = x => zorgContract(x) && x.contractTot <= S.jaar + 1;
// Stopt hij deze zomer toch al? (spelers stoppen op hun 34e, een keeper op zijn 36e: transfers/markt.js)
export const stoptVanzelf = x => lft(x) + 1 >= (x.pos === 'K' ? 36 : 34);
// Een oudere speler: alleen nog een eenjarig contract
export const oud = x => lft(x) >= (x.pos === 'K' ? 33 : 31);
// Een clubicoon: al jaren bij de club en een vaste kracht
export function icoon(x){
  const lang = (x.cSz || 0) >= 4 || (!x.gekochtSz && x.nieuwWeek == null && !x.jeugd && lft(x) >= 30);
  return !uitzondering(x) && lang && (x.basis || isSter(x));
}
export const publiekslieveling = x => icoon(x) || (isSter(x) && x.basis !== false);
// 'verlengd' | 'weg' (laten gaan) | 'weigert' | 'stopt' | 'open' (aflopend, nog niets besloten) | 'loopt'
export function cStatus(x){
  if (!loopAf(x)) return x.cVerlengd === S.jaar ? 'verlengd' : 'loopt';
  if (uitzondering(x)) return 'loopt';
  if (stoptVanzelf(x)) return 'stopt';
  if (x.cWeg === S.jaar) return 'weg';
  if (x.cWeigert === S.jaar) return 'weigert';
  return 'open';
}
export const aflopend = () => actief() ? mijnSel().filter(x => loopAf(x) && !uitzondering(x)) : [];
export const openContracten = () => aflopend().filter(x => cStatus(x) === 'open');

// ---------- De eis van de speler ----------
// Wat zou hij op de markt verdienen? (zoals loon() in eisen-spelers.js, maar met zijn klasse van nu)
const marktLoon = x => Math.max(Math.round(5000 * geldF()), Math.round(prijs(x) * (x.basis ? .32 : .26) / 1000) * 1000);
const speelt = x => { const w = T().wed || 0; return x.basis || (w >= 4 && (x.bT || 0) >= w * .5); };
// Zijn eis voor een nieuw contract (vast per speler per seizoen: opnieuw laden verandert niets)
export function eisVan(x){
  if (x.cEis && x.cEis.jaar === S.jaar) return x.cEis;
  const T0 = T(), oudLoon = loon(x), l = lft(x), ster = isSter(x), e = ego(x), b = x.boos || 0, seed = `${x.n}|${x.v}|${S.jaar}|c`;
  // salaris: zijn marktwaarde, meer als hij speelt, een ster is, een groot ego heeft of boos is
  let f = 1.04 + (speelt(x) ? .08 : -.06) + (ster ? .1 : 0) + e / 600 + b * .02 + (h01(seed + 'f') - .5) * .08;
  let nieuw = Math.max(marktLoon(x), oudLoon) * f;
  // "eerst een groot contract": een ster met ego die weet dat clubs azen
  const groot = ster && !oud(x) && h01(seed + 'g') < .3 + e / 250 + (x.cAzen === S.jaar ? .2 : 0);
  if (groot) nieuw *= 1.3;
  if (oud(x)) nieuw = oudLoon * (.8 + h01(seed + 'o') * .2); // een oudere speler levert in
  const jaren = oud(x) ? 1 : l <= 23 ? 4 : l <= 27 ? 3 + (groot ? 1 : 0) : l <= 29 ? 2 + (groot ? 1 : 0) : 2;
  // wil hij überhaupt verlengen? (boos, wil weg, of te goed voor jouw club)
  const kans = (x.wilWeg ? .55 : 0) + (b >= 6 ? .35 : b >= 3 ? .12 : 0) + (ster && x.k >= CLUBS[T0.club].s + 4 ? .2 : 0) + (!speelt(x) && l >= 24 ? .1 : 0);
  const nee = !oud(x) && h01(seed + 'n') < kans;
  x.cEis = {jaar:S.jaar, loon:rondL(nieuw), oud:oudLoon, jaren, groot, nee, geduld:groot || e >= 70 ? 1 : 2, top:false};
  return x.cEis;
}
// Wat het verlengen kost uit je transferbudget: de loonsverhoging, voor de eerste twee seizoenen (zoals bij een loonseis)
export const verlengKost = (x, bedrag = eisVan(x).loon) => Math.max(0, bedrag - eisVan(x).oud) * Math.min(eisVan(x).jaren, 2);
function betaal(k){
  const T0 = T(), van = Math.min(Math.max(0, T0.budget), k); T0.budget -= van;
  if (van < k){ bestuur(-4); return ` Je transferbudget was niet genoeg: het bestuur moest bijspringen (bestuur -4).`; }
  return k ? ` Dat kost ${geldTxt(k)} van je budget.` : '';
}
// Tekenen: nieuw salaris en een nieuwe einddatum
function teken(x, bedrag){
  const E = eisVan(x), kost = verlengKost(x, bedrag);
  x.loon = bedrag; x.loonJaar = S.jaar; x.contractTot = Math.max(x.contractTot, S.jaar + 1) + E.jaren; x.contract = x.contractTot - S.jaar;
  x.cVerlengd = S.jaar; x.cWeg = null; x.cWeigert = null; x.ontevreden = 0; x.boos = Math.max(0, (x.boos || 0) - 2);
  if (x.eis === 'loon') x.eis = null;
  return betaal(kost);
}
// Hij weigert (verder) te praten: hij vertrekt transfervrij. Bij een ster: de krant
function weigert(x){
  x.cWeigert = S.jaar;
  if (isSter(x) || publiekslieveling(x)){
    krantMelding(`${nm(x)} weigert nieuw contract bij ${CLUBS[T().club].n}`, `De ${POS_NAAM[x.pos].toLowerCase()} (${lft(x)}) dreigt deze zomer transfervrij te vertrekken. Zijn zaakwaarnemer: "Er liggen genoeg aanbiedingen."`, krant());
    fans(-2);
    return ` De krant smult ervan: ${nm(x)} dreigt transfervrij te vertrekken (fans -2).`;
  }
  return '';
}

// ---------- Je keuzes ----------
// Zijn eis accepteren
export function accepteer(n){
  const x = vind(n); if (!x || cStatus(x) !== 'open') return null;
  const E = eisVan(x); if (E.nee) return `${nm(x)} wil niet praten over een nieuw contract.`;
  const extra = teken(x, E.loon);
  if (E.groot) moraal(-1);
  return `${nm(x)} tekent bij tot de zomer van ${x.contractTot}, voor ${geldTxt(E.loon)} per seizoen.${E.groot ? ' Een paar spelers fronsen bij dat salaris (moraal -1).' : ''}${extra}`;
}
export const BOD_STAPPEN_C = [[-.1, '−10%'], [-.2, '−20%']];
// Een lager bod: kans op ja, anders een tegenvoorstel of houdt het op
export function biedLager(n, stap){
  const x = vind(n); if (!x || cStatus(x) !== 'open') return null;
  const E = eisVan(x); if (E.nee) return `${nm(x)} wil niet praten over een nieuw contract.`;
  const bod = rondL(E.loon * (1 + stap)); E.ronde = (E.ronde || 0) + 1;
  const kans = clamp(.85 + stap * 3 - (E.groot ? .2 : 0) - (x.boos || 0) * .03 + (oud(x) ? .15 : 0) + (speelt(x) ? 0 : .1) + (T().moraal - 60) / 200 - ego(x) / 400, .05, .9);
  if (h01(`${x.n}|${S.jaar}|bod${E.ronde}`) < kans){ const extra = teken(x, bod); return `Na wat heen en weer gaat ${nm(x)} akkoord: ${geldTxt(bod)} per seizoen, tot de zomer van ${x.contractTot}.${extra}`; }
  E.geduld--;
  if (stap <= -.2) x.boos = clamp((x.boos || 0) + 1, 0, 10);
  if (E.geduld <= 0) return `${nm(x)} en zijn zaakwaarnemer staan op: "Dan weten we genoeg." Hij verlengt niet en vertrekt aan het eind van het seizoen transfervrij.` + weigert(x);
  E.loon = rondL(Math.max(bod + 1000, E.loon * .95));
  return `"Daar tekent hij niet voor," zegt de zaakwaarnemer. "Voor ${geldTxt(E.loon)} per seizoen is het rond." Nog één kans.`;
}
// Hij wil niet praten: één laatste poging met een topbod (zijn eis + 15%)
export function topBod(n){
  const x = vind(n); if (!x || cStatus(x) !== 'open') return null;
  const E = eisVan(x); if (!E.nee || E.top) return null;
  E.top = true; const bod = rondL(E.loon * 1.15);
  if (h01(`${x.n}|${S.jaar}|top`) < .35 - (x.wilWeg ? .15 : 0)){ E.nee = false; const extra = teken(x, bod); return `Het geld doet het: ${nm(x)} draait bij en tekent voor ${geldTxt(bod)} per seizoen, tot de zomer van ${x.contractTot}.${extra}`; }
  return `Zelfs ${geldTxt(bod)} per seizoen is niet genoeg. ${nm(x)} vertrekt aan het eind van het seizoen transfervrij.` + weigert(x);
}
// Laten aflopen: hij vertrekt aan het eind van het seizoen transfervrij
export function laatGaan(n){
  const x = vind(n); if (!x || !loopAf(x) || uitzondering(x)) return null;
  x.cWeg = S.jaar;
  if (stoptVanzelf(x)) return `${nm(x)} stopt aan het eind van het seizoen.`;
  if (publiekslieveling(x)){
    const ster = isSter(x); fans(ster ? -4 : -3); moraal(-1);
    krantMelding(`${CLUBS[T().club].n} laat ${nm(x)} gaan`, `Het contract van de ${POS_NAAM[x.pos].toLowerCase()} (${lft(x)}) wordt niet verlengd. Op de tribune snappen ze er niets van.`, krant());
    return `${nm(x)} krijgt geen nieuw contract. De fans zijn boos en in de kleedkamer is het stil (fans -${ster ? 4 : 3}, moraal -1).`;
  }
  return `${nm(x)} krijgt geen nieuw contract en vertrekt aan het eind van het seizoen transfervrij.`;
}
// Nu nog verkopen (alleen als het transfervenster open is): met een aflopend contract brengt hij minder op
export function verkoopNu(n){
  const T0 = T(), x = vind(n); if (!x) return null;
  if (!vensterOpen()) return 'Het transfervenster is dicht. Verkopen kan pas weer in de winterstop of de zomer.';
  const uit = biedAan(n);
  if (T0.bod && T0.bod.naam === n && !T0.bod.ongevraagd && loopAf(x)){
    T0.bod.som = Math.max(1000, Math.round(T0.bod.som * .6 / 1000) * 1000);
    return `${CLUBS[T0.bod.koper].n} biedt ${geldTxt(T0.bod.som)} voor ${nm(x)}. Weinig, maar zijn contract loopt af.`;
  }
  return uit;
}

// ---------- Elke week (trainer/prive.js, na eisenWeek) ----------
export function contractenWeek(){
  if (!actief()) return;
  const T0 = T(), C = T0.contr = T0.contr || {}, sel = mijnSel();
  for (const x of sel) zorgContract(x);
  // andere clubs azen op een ster met een aflopend contract (vanaf een paar weken voor de winterstop)
  if (S.ronde >= WINTER - 4){
    for (const x of sel.filter(x => isSter(x, sel) && cStatus(x) === 'open' && x.cAzen !== S.jaar)){
      if (h01(`${x.n}|${S.jaar}|${S.ronde}|az`) >= .1) continue;
      x.cAzen = S.jaar;
      const t = CLUBS[T0.club].t, l = [Math.max(1, t - 1), t].flatMap(d => divClubs(d)).filter(i => i !== T0.club && CLUBS[i].s >= CLUBS[T0.club].s);
      const wie = l.length ? CLUBS[pick(l)].n : 'Buitenlandse clubs';
      if (x.cEis && x.cEis.jaar === S.jaar && !x.cEis.nee) x.cEis.loon = rondL(x.cEis.loon * 1.1); // (de prijs stijgt)
      krantMelding(`${wie} aast op ${nm(x)}`, `Het contract van de ${POS_NAAM[x.pos].toLowerCase()} van ${CLUBS[T0.club].n} loopt deze zomer af. Transfervrij is hij een koopje.`, krant());
      break;
    }
  }
  if (S.wachtEv || S.ev) return;
  // het afscheid van een clubicoon (de laatste weken van het seizoen)
  if (S.ronde >= AANTAL_RONDES - 2){
    const x = sel.find(x => icoon(x) && x.cAfscheid !== S.jaar && ['weg', 'weigert', 'stopt'].includes(cStatus(x)));
    if (x){ x.cAfscheid = S.jaar; S.wachtEv = afscheidEvent(x); return; }
  }
  // het overzicht: in de winter en een paar weken voor het einde
  const moment = S.ronde >= AANTAL_RONDES - 6 ? 'eind' : S.ronde >= WINTER ? 'winter' : null;
  if (!moment || C[moment] === S.jaar) return;
  C[moment] = S.jaar; if (moment === 'eind') C.winter = S.jaar;
  const open = openContracten(); if (!open.length) return;
  const ster = open.find(x => isSter(x, sel));
  S.wachtEv = ster ? sterEvent(ster) : overzichtEvent(open, moment);
}

// ---------- Events ----------
const ev = (soort, tekst, opts) => ({soort, tekst, opts});
const weg = n => `${n} is er niet meer.`;
function overzichtEvent(open, moment){
  const namen = open.slice(0, 4).map(nm).join(', ') + (open.length > 4 ? ` en nog ${open.length - 4}` : '');
  return ev('club', `${moment === 'eind' ? 'Nog een paar weken en het seizoen zit erop.' : 'De winterstop.'} De technisch directeur legt een lijstje op je bureau: ${open.length === 1 ? 'één contract loopt' : `${open.length} contracten lopen`} deze zomer af (${namen}). "Wie houden we, wie laten we gaan?"`, [
    {l:'Naar de contracten', f(){ tmp.trTab = 'contracten'; return 'Je bekijkt de aflopende contracten.'; }},
    {l:'Later', sim:true, f(){ return 'Het lijstje gaat in de la. Je kunt het altijd terugvinden bij Contracten.'; }}]);
}
// Een ster met een aflopend contract: zijn zaakwaarnemer komt langs
function sterEvent(x){
  const n = x.n, wie = nm(x), E = eisVan(x);
  const tekst = E.nee
    ? `De zaakwaarnemer van ${wie} belt. "Zijn contract loopt deze zomer af. Hij wil iets nieuws, ergens anders. Er liggen aanbiedingen."`
    : E.groot
      ? `De zaakwaarnemer van ${wie} komt langs. "Zijn contract loopt af en iedereen weet het. Hij verlengt alleen voor een groot contract: ${geldTxt(E.loon)} per seizoen, ${E.jaren} jaar. Nu verdient hij ${geldTxt(E.oud)}."`
      : `De zaakwaarnemer van ${wie} komt langs. "Zijn contract loopt deze zomer af. Hij wil graag blijven: ${geldTxt(E.loon)} per seizoen, ${E.jaren} jaar."`;
  const opts = E.nee
    ? [{l:`Een topbod: ${geldTxt(rondL(E.loon * 1.15))} per seizoen`, f(){ return vind(n) ? topBod(n) || '' : weg(wie); }},
       {l:'Dan gaat hij maar', f(){ return vind(n) ? laatGaan(n) || '' : weg(wie); }}]
    : [{l:`Akkoord: ${geldTxt(E.loon)} per seizoen (kost ${geldTxt(verlengKost(x))} van je budget)`, f(){ return vind(n) ? accepteer(n) || '' : weg(wie); }},
       {l:`Een lager bod (−10%: ${geldTxt(rondL(E.loon * .9))})`, f(){ return vind(n) ? biedLager(n, -.1) || '' : weg(wie); }},
       {l:'Laten gaan', f(){ return vind(n) ? laatGaan(n) || '' : weg(wie); }}];
  opts.push({l:'"We praten later verder."', sim:true, f(){ return `De zaakwaarnemer knikt. "Wacht niet te lang. Andere clubs wachten ook niet." Je vindt ${wie} bij Contracten.`; }});
  return ev('transfer', tekst, opts);
}
// Het afscheid van een clubicoon
function afscheidEvent(x){
  const n = x.n, wie = nm(x), stopt = stoptVanzelf(x);
  return ev('club', `${wie} (${lft(x)}) speelt zijn laatste thuiswedstrijd voor ${CLUBS[T().club].n}. ${stopt ? 'Hij stopt met voetballen.' : 'Zijn contract loopt af en hij vertrekt.'} Het stadion maakt spandoeken. Hoe neem je afscheid?`, [
    {l:'Een erehaag en een bloemetje voor de wedstrijd', sim:true, f(){ fans(3); moraal(2); return `Het hele stadion staat op voor ${wie}. Hij huilt, de spelers ook een beetje (fans +3, moraal +2).`; }},
    {l:'Hij krijgt de aanvoerdersband en speelt de hele wedstrijd', f(){ const x = vind(n); if (!x) return weg(wie); fans(4); moraal(1); x.boos = 0; x.ontevreden = 0;
      return `${wie} leidt het team nog één keer het veld op. Na het laatste fluitsignaal draagt het team hem op de schouders (fans +4, moraal +1).`; }},
    {l:'Geen poespas: het gaat om de wedstrijd', f(){ fans(-3); moraal(-1); return `Geen afscheid voor ${wie}. De fans zingen zijn naam toch, en kijken boos naar de dug-out (fans -3, moraal -1).`; }}]);
}

// ---------- Einde van het seizoen ----------
// Aanroepen in trainerNieuwSeizoen, NA S.jaar++ en vóór seizoenStart: wie zijn contract afloopt (contractTot <= S.jaar)
// en niet verlengde, verlaat de selectie transfervrij. De rest: één jaar minder (x.contract), één seizoen langer bij de club.
// Geeft de regels terug (voor het weekoverzicht); de krant krijgt een samenvatting.
export function contractenSeizoenEinde(){
  if (!actief()) return [];
  const T0 = T(), sel = mijnSel(), weg = [], voor = refKracht();
  for (const x of sel.slice()){
    if (x.contractTot != null && x.contractTot <= S.jaar){
      if (uitzondering(x)){ x.contractTot = S.jaar + 1; continue; } // (je kind en je jeugdvriend: stilletjes verlengd)
      if (stoptVanzelf(x)) continue; // (hij stopt deze zomer toch al: dat doet transfers/markt.js, straks bij het openen van het venster)
      sel.splice(sel.indexOf(x), 1); weg.push(x);
      opst().ids = opst().ids.filter(n => n !== x.n);
      if (T0.wensen) T0.wensen.beloftes = (T0.wensen.beloftes || []).filter(p => p.n !== x.n);
      noteerDeal(T0.club, null, x, 'trainer', {som:0, transfervrij:true});
      continue;
    }
    zorgContract(x); x.cSz = (x.cSz || 0) + 1;
  }
  if (!weg.length) return [];
  selectie(T0.club); // (de jeugd vult aan)
  herbereken(voor); pasToe();
  const lijst = weg.map(nm).join(', ');
  krantMelding(`${weg.length === 1 ? `${nm(weg[0])} vertrekt` : `${weg.length} spelers vertrekken`} transfervrij bij ${CLUBS[T0.club].n}`, `Hun contracten liepen af: ${lijst}.`, krant());
  return [`Transfervrij vertrokken (contract afgelopen): ${lijst}.`];
}
