import { S, mod, seizoenLabel } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS, clubsLand, landBasis } from '../../data/gegevens.js';
import { SPEEL_LANDEN, thuisLand } from '../../data/landen.js';
import { selectie } from './spelers.js';
import { KRANTEN } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { stuurBericht } from '../telefoon.js';
import { vreemdeClub } from '../transfers/buitenland.js';

/* ===================== Clubgeschiedenis die verandert ===================== */
// Eén keer per seizoen (vanuit landsterkte.js ontwikkelLanden, bij het seizoenseinde) gebeurt er af en toe iets groots
// met een club, ergens in de wereld (vaker in je eigen land en bij clubs waar je speelde):
//   overname    een rijke eigenaar koopt de club: een paar seizoenen sterker (nieuwe spelers) en meer geld
//   faillissement  de club zit diep in de schulden: de beste spelers worden verkocht, de sterkte zakt; later vaak een doorstart
//   sprookje    een gouden generatie: een kleine club stijgt een paar seizoenen snel
// Clubs in je eigen land hebben een echte selectie (S.sel): daar gaan de spelers zelf beter of slechter worden, zodat de
// clubsterkte niet meteen terugzakt (markt.js trekt de sterkte elk seizoen richting de basiself). Clubs in andere landen
// hebben alleen een sterkte (S.landen[land].clubs). Alles staat in S.clubHist (per club) en S.clubVerloop (wat nog loopt).
export const VERLOOP = {
  overname:{n:'Rijke eigenaar', i:'💰', cls:'omhoog'},
  faillissement:{n:'Financiële problemen', i:'💸', cls:'teveel'},
  doorstart:{n:'Doorstart', i:'🔄', cls:''},
  sprookje:{n:'Gouden generatie', i:'✨', cls:'omhoog'},
};
const sleutel = (land, id) => `${land}|${id}`;
const V = () => S.clubVerloop || (S.clubVerloop = {loopt:{}, log:[]});
export const clubHist = (id, land = thuisLand()) => ((S && S.clubHist) || {})[sleutel(land, id)] || [];
// Loopt er iets bij deze club? ({soort, tot}) — de rijke eigenaar ook voor transferbods (transferbod.js)
export function clubStatus(id, land = thuisLand()){ const l = S && S.clubVerloop && S.clubVerloop.loopt[sleutel(land, id)]; return l && l.tot >= S.jaar ? l : null; }
export const isRijk = (id, land) => { const l = clubStatus(id, land); return !!(l && l.soort === 'overname'); };

// ---------- clubs: naam, niveau en sterkte (thuisland: CLUBS, anders S.landen) ----------
function landLijst(land){
  const L = S.landen = S.landen || {};
  if (!L[land] || !L[land].clubs) L[land] = {...(L[land] || {}), clubs:landBasis(land).map(x => x.slice())};
  return L[land].clubs;
}
function clubVan(land, id){
  if (land === thuisLand()) { const c = CLUBS[id]; return c && c.t >= 1 ? {land, id, n:c.n, t:c.t, s:c.s, thuis:true} : null; }
  const x = landLijst(land)[id]; if (!x || !(x[0] >= 1)) return null;
  const n = vreemdeClub(land, id).n; return n && n !== 'Lege plaats' ? {land, id, n, t:x[0], s:x[1], thuis:false} : null;
}
const plafond = t => t === 1 ? 95 : 86; // (een club in de 2e league wordt niet sterker dan de top van de 1e)
function zetSterkte(c, d){
  const nieuw = clamp(Math.round(c.s + d), 30, plafond(c.t));
  if (c.thuis){ CLUBS[c.id].s = nieuw; if (S.clubs && S.clubs[c.id]) S.clubs[c.id][1] = nieuw; }
  else landLijst(c.land)[c.id][1] = nieuw;
  c.s = nieuw; return nieuw;
}
// De spelers van een club in je eigen land: beter (nieuwe aankopen) of slechter (verkocht); je rivaal, je vriend, je kind niet
const beschermd = x => !!(x.vriend || x.kind || x.jij || (S.sp && [S.sp.rivaal, ...(S.sp.rivalen || [])].some(R => R && x.n === R.n && x.v === R.v)));
function spelersBeter(c, basis, bank){
  if (!c.thuis) return; let sel; try { sel = selectie(c.id); } catch (e){ return; }
  for (const x of sel) if (!beschermd(x)) x.k = clamp(x.k + (x.basis ? basis : bank), 25, 95);
}
function besteWeg(c, n){
  if (!c.thuis) return []; let sel; try { sel = selectie(c.id); } catch (e){ return []; }
  const weg = sel.filter(x => !beschermd(x)).sort((a, b) => b.k - a.k).slice(0, n);
  for (const x of weg) sel.splice(sel.indexOf(x), 1);
  try { selectie(c.id); } catch (e){} // (aanvullen met jeugd)
  return weg.map(x => x.n);
}

// ---------- welke clubs zijn "van jou"? ----------
const naamKaal = n => String(n || '').replace(/ Vrouwen$/, '');
function mijnClubNamen(){ return new Set((S.car && S.car.seizoenen || []).map(x => naamKaal(x.club)).filter(n => n && n !== 'Zonder club')); }
const isHuidig = c => !!(S.sp && !S.sp.clubloos && c.thuis && c.id === S.sp.club);

// ---------- de gebeurtenissen ----------
const EIGENAREN = ['een Amerikaans investeringsfonds', 'een oliesjeik', 'een techmiljardair', 'een Chinees consortium', 'een Britse zakenman', 'een energiebedrijf', 'een oud-speler die rijk werd met een app'];
function noteer(c, soort, kop, tekst, jaren){
  const k = sleutel(c.land, c.id), H = S.clubHist = S.clubHist || {};
  (H[k] = H[k] || []).push({jaar:S.jaar, soort, kop, tekst});
  if (H[k].length > 12) H[k].splice(0, H[k].length - 12);
  if (jaren) V().loopt[k] = {soort, tot:S.jaar + jaren, sinds:S.jaar};
  else delete V().loopt[k];
  V().log.unshift({jaar:S.jaar, land:c.land, id:c.id, n:c.n, soort, kop}); V().log.length = Math.min(V().log.length, 20);
  krantMelding(kop, tekst, KRANTEN[c.thuis ? Math.max(1, Math.min(2, c.t)) : 0]);
  if (isHuidig(c) || mijnClubNamen().has(naamKaal(c.n))) stuurBericht({van:'Clubnieuws', tekst:`${kop}. ${tekst}`, soort:'club', icoon:'🏟️'});
}
function overname(c){
  const wie = pick(EIGENAREN), d = c.t === 1 ? randInt(3, 5) : randInt(4, 6);
  zetSterkte(c, d); spelersBeter(c, 3, 1);
  noteer(c, 'overname', `${c.n} overgenomen door ${wie}`, `De nieuwe eigenaar wil binnen een paar jaar de top halen. Er komt geld voor nieuwe spelers, een beter trainingscomplex en hogere salarissen.`, 3);
  if (isHuidig(c)){ const sp = S.sp, bonus = Math.max(500, Math.round(sp.salaris * .1 / 500) * 500);
    sp.salaris = Math.round(sp.salaris * 1.2 / 100) * 100; sp.geld += bonus; mod('moraal', 6);
    return `Jouw club ${c.n} heeft een rijke eigenaar! Je salaris gaat 20% omhoog en je krijgt een welkomstbonus van ${geldTxt(bonus)}. De ambities zijn groot: de nieuwe eigenaar wil prijzen.`; }
  return null;
}
function faillissement(c){
  const d = -randInt(5, 8), weg = besteWeg(c, c.thuis ? randInt(2, 3) : 0);
  zetSterkte(c, d); spelersBeter(c, -1, 0);
  noteer(c, 'faillissement', `${c.n} in grote financiële problemen`, `De club kan de rekeningen niet meer betalen. ${weg.length ? `${weg.join(' en ')} ${weg.length === 1 ? 'is' : 'zijn'} verkocht om geld binnen te halen. ` : 'De beste spelers worden verkocht. '}Er dreigt een faillissement.`, 2);
  if (isHuidig(c)){ const sp = S.sp; sp.salaris = Math.round(sp.salaris * .65 / 100) * 100; sp.transferlijst = true; mod('moraal', -8);
    return `Jouw club ${c.n} zit in grote geldproblemen. Je moet 35% salaris inleveren, maar de club laat je gaan als er een bod komt: je staat op de transferlijst.`; }
  return null;
}
function sprookje(c){
  zetSterkte(c, randInt(3, 5)); spelersBeter(c, 3, 2);
  noteer(c, 'sprookje', `Gouden generatie bij ${c.n}`, `Een groep jongens uit de eigen jeugd groeit tegelijk door. Kenners voorspellen een paar topjaren voor de kleine club.`, 2);
  if (isHuidig(c)){ mod('moraal', 4); return `Bij ${c.n} breekt een gouden generatie door. De ploeg wordt de komende jaren een stuk sterker.`; }
  return null;
}
// Wat nog loopt: de rijke eigenaar en de gouden generatie maken de club elk seizoen nog wat sterker; na financiële problemen een doorstart
function lopend(){
  const uit = [];
  for (const [k, l] of Object.entries(V().loopt)){
    const [land, idS] = k.split('|'), c = clubVan(land, +idS); if (!c){ delete V().loopt[k]; continue; }
    if (l.sinds === S.jaar) continue;
    if (l.soort === 'overname' && l.tot >= S.jaar){ zetSterkte(c, randInt(1, 3)); spelersBeter(c, 2, 1); }
    else if (l.soort === 'sprookje' && l.tot >= S.jaar){ zetSterkte(c, randInt(1, 2)); spelersBeter(c, 2, 1); }
    else if (l.soort === 'faillissement'){
      if (rnd() < .6 || l.tot < S.jaar){ zetSterkte(c, 2);
        noteer(c, 'doorstart', `Doorstart voor ${c.n}`, `Een groep lokale ondernemers redt de club. Met een kleiner budget en veel jeugd begint ${c.n} opnieuw.`, 0);
        if (isHuidig(c)) uit.push(`${c.n} is gered: een doorstart met lokale ondernemers.`); }
    }
    if (l.tot < S.jaar && V().loopt[k] === l) delete V().loopt[k];
  }
  return uit;
}

// ---------- kandidaten en de loting ----------
function kandidaten(){
  const thuis = thuisLand(), mijn = mijnClubNamen(), uit = [];
  for (const land of SPEEL_LANDEN){
    for (let id = 8; id < clubsLand(land); id++){
      const c = clubVan(land, id); if (!c) continue;
      c.gewicht = (land === thuis ? 3 : 1) * (mijn.has(naamKaal(c.n)) ? 3 : 1) * (isHuidig(c) ? 1.4 : 1);
      uit.push(c);
    }
  }
  return uit;
}
const loot = lijst => { const tot = lijst.reduce((a, c) => a + c.gewicht, 0); let r = rnd() * tot; for (const c of lijst){ r -= c.gewicht; if (r <= 0) return c; } return lijst[lijst.length - 1]; };
// welke clubs passen bij welke gebeurtenis
const PAST = {
  overname:c => c.s < 84,
  faillissement:c => c.s > 42 && !(c.t === 1 && c.s >= 84),
  sprookje:c => c.t === 2 || c.s < 66,
};

// Het seizoen: wat nog loopt verder, en 0-2 nieuwe gebeurtenissen. Geeft de zinnen voor jouw eigen club terug (meldingen)
export function clubVerloopSeizoen(){
  if (!S || !S.sp || S.trainer && !S.trainer.gestopt) return [];
  if (V().jaar === S.jaar) return []; V().jaar = S.jaar;
  const mijn = lopend();
  const r = rnd(), aantal = r < .25 ? 0 : r < .78 ? 1 : 2, alle = kandidaten(), gehad = new Set(Object.keys(V().loopt));
  for (let i = 0; i < aantal; i++){
    const soort = pick(['overname', 'overname', 'faillissement', 'sprookje']);
    const lijst = alle.filter(c => PAST[soort](c) && !gehad.has(sleutel(c.land, c.id))); if (!lijst.length) continue;
    const c = loot(lijst); gehad.add(sleutel(c.land, c.id));
    const t = ({overname, faillissement, sprookje})[soort](c); if (t) mijn.push(t);
  }
  for (const t of mijn){ stuurBericht({van:'De club', tekst:t, soort:'club', icoon:'🏟️'}); if (S.car && S.car.hist) S.car.hist.push(`${seizoenLabel()}: ${t}`); }
  if (S.eind) S.eind.clubVerloop = mijn; // (het seizoenseinde: render/views/seizoen.js kan ze tonen)
  return mijn;
}
// Voor tests (en een eventuele knop in de ontwikkelaarsmodus): een gebeurtenis bij een bepaalde club afdwingen
export function forceerGebeurtenis(soort, id = S.sp.club, land = thuisLand()){
  const c = clubVan(land, id); if (!c || !({overname, faillissement, sprookje})[soort]) return null;
  return ({overname, faillissement, sprookje})[soort](c);
}
// De laatste gebeurtenissen in de wereld (voor de view)
export const wereldLog = (n = 6) => ((S && S.clubVerloop && S.clubVerloop.log) || []).slice(0, n);
