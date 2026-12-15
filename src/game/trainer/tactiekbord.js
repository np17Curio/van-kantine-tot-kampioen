import { S } from '../../core/state.js';
import { tik } from './live.js';

/* ===================== Live coachen: het tactiekbord ===================== */
// Elke keer dat de wedstrijd stilligt (een moment, de rust, de 70e minuut) pas je het bord aan: mentaliteit, pressing,
// speelstijl, tempo en losse instructies. Het effect telt mee in elk volgend stuk van de wedstrijd (trainer.js speelStuk):
// dT/dO = de kracht van jou en de tegenstander, f = hoeveel goals er vallen (voor én tegen), moe = hoe snel je spelers moe worden,
// bal = balbezit. Sommige keuzes werken alleen in de juiste situatie (sterker of zwakker, voor of achter).
export const BORD = {
  ment:{n:'Mentaliteit', opts:{
    zeerVerd:{n:'Zeer verdedigend', d:'Iedereen achter de bal. Weinig goals, maar jij scoort ook nauwelijks.'},
    verd:    {n:'Verdedigend',      d:'Eerst de nul. Minder goals, voor en tegen.'},
    balans:  {n:'Balans',           d:'Geen extra risico.'},
    aanv:    {n:'Aanvallend',       d:'Meer mensen voorin. Meer goals, voor en tegen.'},
    alles:   {n:'Alles of niets',   d:'Iedereen naar voren. Veel kansen, maar achterin staat het open.'},
  }},
  druk:{n:'Pressing', opts:{
    laag:  {n:'Laag blok',   d:'Inzakken op eigen helft. Ze komen er moeilijk door; je spelers sparen energie.'},
    midden:{n:'Middenblok',  d:'De gewone stand.'},
    hoog:  {n:'Hoge druk',   d:'Jagen op hun verdedigers. Sterk tegen een zwakkere ploeg, maar je spelers worden sneller moe.'},
  }},
  stijl:{n:'Speelstijl', opts:{
    gemengd: {n:'Gemengd',          d:'Een beetje van alles.'},
    kort:    {n:'Kort combineren',  d:'Veel balbezit. Werkt het best als je beter bent.'},
    vleugels:{n:'Via de vleugels',  d:'Breed spelen en voorzetten. Goed tegen een ploeg die de bus parkeert.'},
    lang:    {n:'Lange ballen',     d:'Snel naar voren, over hoge druk heen. Minder balbezit.'},
    counter: {n:'Counteren',        d:'Ze laten komen en snel uitbreken. Sterk tegen een betere ploeg.'},
  }},
  tempo:{n:'Tempo', opts:{
    laag:   {n:'Laag',    d:'De bal rustig rond laten gaan. Minder goals; je spelers sparen energie.'},
    normaal:{n:'Normaal', d:'De gewone stand.'},
    hoog:   {n:'Hoog',    d:'Snel spelen. Meer kansen, maar je spelers worden sneller moe.'},
  }},
};
export const INSTRUCTIES = {
  tijd:      {n:'Tijd rekken',          d:'Rustig inwerpen, lang over een wissel doen. Alleen slim als je voor staat.'},
  hard:      {n:'Hard in de duels',     d:'Ze voelen je. Iets sterker, maar meer kans op een kaart.'},
  buitenspel:{n:'Buitenspelval',        d:'De verdediging hoog en op één lijn. Goed tegen een zwakkere aanval, riskant tegen snelle spitsen.'},
  standaard: {n:'Standaardsituaties',   d:'Lange mensen mee naar voren bij corners en vrije trappen. Iets meer goals.'},
  flanken:   {n:'Backs mee opkomen',    d:'Extra man op de flank. Meer kansen, maar ruimte achter je backs.'},
};
// Het bord aan het begin: de mentaliteit volgt je tactiek van voor de wedstrijd (die zit al in de krachtverhouding)
export function nieuwBord(tk){ const ment = tk === 'aanval' ? 'aanv' : tk === 'verdedig' ? 'verd' : 'balans'; return {ment, druk:'midden', stijl:'gemengd', tempo:'normaal', instr:{}, start:ment}; }
const MENT = {zeerVerd:{dT:-1, dO:-1.6, f:.6}, verd:{dT:-.3, dO:-.8, f:.8}, balans:{dT:0, dO:0, f:1}, aanv:{dT:.7, dO:.5, f:1.25}, alles:{dT:1.5, dO:1.6, f:1.5}};
// Het effect van het bord nu (in de situatie van nu)
export function bordMod(L){
  const B = L.bord; if (!B) return {dT:0, dO:0, f:1, moe:1, bal:0};
  const sterker = L.T - L.O, d = L.a - L.b, I = B.instr || {};
  const m = MENT[B.ment], s = MENT[B.start] || MENT.balans; // (alleen het verschil met je tactiek van voor de wedstrijd)
  let dT = m.dT - s.dT, dO = m.dO - s.dO, f = m.f / s.f, moe = 1, bal = B.ment === 'zeerVerd' ? -8 : B.ment === 'verd' ? -4 : B.ment === 'aanv' ? 3 : B.ment === 'alles' ? 6 : 0;
  if (B.druk === 'laag'){ dO -= .6; dT -= .3; moe *= .8; bal -= 5; }
  if (B.druk === 'hoog'){ dT += sterker > 0 ? 1.1 : .4; dO += .3; moe *= 1.35; bal += 4; }
  if (B.stijl === 'kort'){ dT += sterker > 0 ? .8 : .2; bal += 7; f *= .95; }
  if (B.stijl === 'vleugels'){ dT += d < 0 || (L.bordTegen === 'bus') ? 1 : .5; }
  if (B.stijl === 'lang'){ dT += L.bordTegen === 'druk' ? 1 : .3; f *= 1.05; bal -= 7; }
  if (B.stijl === 'counter'){ dT += sterker < 0 ? 1.1 : .1; f *= .95; bal -= 9; if (B.druk === 'hoog') dT -= .6; } // (counteren en hoog drukken gaan slecht samen)
  if (B.tempo === 'laag'){ f *= .85; dO -= .2; moe *= .85; bal += 3; }
  if (B.tempo === 'hoog'){ f *= 1.15; dT += .4; moe *= 1.2; }
  if (I.tijd){ if (d > 0){ f *= .75; dO -= .3; } else dT -= .6; }
  if (I.hard){ dT += .5; }
  if (I.buitenspel){ dO += sterker > 1 ? -.7 : sterker < -1 ? .6 : -.2; }
  if (I.standaard){ dT += .4; dO += .1; }
  if (I.flanken){ dT += .6; dO += .5; moe *= 1.1; }
  return {dT, dO, f, moe, bal};
}
// Je assistent kijkt mee: één tip voor het bord
export function bordTip(L){
  const B = L.bord, d = L.a - L.b, min = L.min || 0, sterker = L.T - L.O, I = B.instr || {};
  if (d < 0 && min >= 70 && B.ment !== 'alles') return '"We moeten nu alles op de aanval zetten, trainer."';
  if (d > 0 && min >= 70 && !I.tijd) return '"Laat ze de tijd rekken, trainer. Elke minuut telt."';
  if (d > 0 && min >= 60 && (B.ment === 'aanv' || B.ment === 'alles')) return '"We staan voor. Moeten we nog zo open spelen?"';
  if (L.bordTegen === 'bus' && B.stijl !== 'vleugels') return '"Ze staan met z\'n allen achterin. Via de vleugels komen we erdoor."';
  if (L.bordTegen === 'druk' && B.stijl !== 'lang') return '"Ze jagen hoog. Speel de bal lang over hun druk heen."';
  if (sterker < -1.5 && B.stijl !== 'counter') return '"Ze zijn sterker dan wij. Laten we ze laten komen en counteren."';
  if (sterker > 1.5 && B.druk !== 'hoog') return '"We zijn beter. Zet ze hoog vast, dan komen ze er niet uit."';
  if (B.stijl === 'counter' && B.druk === 'hoog') return '"Counteren én hoog drukken? Dat bijt elkaar, trainer."';
  if (I.buitenspel && sterker < -1) return '"Die buitenspelval is gevaarlijk tegen hun snelle spitsen."';
  if ((B.druk === 'hoog' || B.tempo === 'hoog') && min >= 60) return '"Pas op, trainer: met dit tempo zijn ze straks op."';
  return '"Zo is het goed, trainer."';
}
// Een keuze op het bord (soort = ment/druk/stijl/tempo) of een instructie aan of uit
export function zetBord(soort, k){ const L = S.trainer && S.trainer.live; if (!L || !L.bord || !BORD[soort] || !BORD[soort].opts[k]) return; L.bord[soort] = k; }
export function wisselInstructie(k){ const L = S.trainer && S.trainer.live; if (!L || !L.bord || !INSTRUCTIES[k]) return; const I = L.bord.instr; if (I[k]) delete I[k]; else I[k] = true; }
// Bij het hervatten: wat er veranderde in het verslag en de ticker (één regel per stilstand)
export function meldBord(L){
  const B = L.bord; if (!B) return; const was = L.bordWas || {ment:B.start, druk:'midden', stijl:'gemengd', tempo:'normaal', instr:{}};
  const nu = [];
  for (const s of Object.keys(BORD)) if (B[s] !== was[s]) nu.push(`${BORD[s].n.toLowerCase()}: ${BORD[s].opts[B[s]].n.toLowerCase()}`);
  for (const k of Object.keys(INSTRUCTIES)) if (!!B.instr[k] !== !!(was.instr || {})[k]) nu.push(`${INSTRUCTIES[k].n.toLowerCase()} ${B.instr[k] ? 'aan' : 'uit'}`);
  L.bordWas = {...B, instr:{...B.instr}};
  if (!nu.length) return;
  const min = L.min || 0;
  tik(L, Math.max(1, min), `Je past de tactiek aan (${nu.join(', ')}).`, 'jij');
  L.keuzes.push(`${min ? `${min}e minuut` : 'Aftrap'}: ${nu.join(', ')}.`);
}
