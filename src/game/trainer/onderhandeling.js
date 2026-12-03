import { S } from '../../core/state.js';
import { clamp, geldTxt } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { metVoorletter } from '../media/nieuws.js';
import { loon } from './eisen-spelers.js';
import { mijnSel, refKracht } from './ploeg.js';
import { NIVEAU, haalGescout, scoutRapporten } from './scouting.js';
import { thuisLand } from '../../data/landen.js';
import { MAX_SEL, magKopen, vensterOpen, vensterSleutel, voerKoopUit } from './transfers.js';

/* ===================== Trainer: onderhandelen over een aankoop ===================== */
// Klik je op Koop (markt) of Kopen (scoutrapport), dan begint een onderhandeling in twee fases:
//  1. met de club: jij doet een bod (met extra's: in termijnen betalen, een doorverkooppercentage). De club heeft een
//     geheime ondergrens en weinig geduld (hooguit 3 rondes). Ze nemen het aan, doen een tegenbod, raken geïrriteerd of
//     stoppen ermee. Soms biedt een andere club ook: dan stijgt de prijs en wordt het spannend.
//  2. met de speler en zijn zaakwaarnemer: salaris, contractjaren, een rol (belofte) en eventueel tekengeld.
//     De zaakwaarnemer heeft een karakter (hebberig, redelijk, loyaal). Is jouw club te klein of de rol te laag, dan haakt hij af.
// Lukt het, dan volgt de 'Deal!' en tekent hij (de gewone aankoop: nieuws en de presentatie in het stadion).
// Mislukt het, dan is de speler voor dit transfervenster niet meer beschikbaar.
// De stand staat in S.trainer.onderh (blijft bewaard); bij een nieuw venster (maakMarkt) gaat hij weg.
// Alles hangt af van een vaste 'dobbelsteen' per speler en venster (h01): opnieuw laden verandert de uitkomst niet.

export const MAX_RONDES = 3;
export const BOD_STAPPEN = [[-.2, '−20%'], [-.1, '−10%'], [0, 'Vraagprijs'], [.1, '+10%']];
export const TERMIJN_RENTE = .05; // (in termijnen betalen kost 5% extra)
export const DOORVERKOOP = 10;    // (procent van een volgende transfer naar de oude club)
export const ROLLEN = {
  ster:{n:'Sterspeler', d:'Hij is het gezicht van het team.', w:3},
  basis:{n:'Basisspeler', d:'Een vaste plek in de basis.', w:2},
  rotatie:{n:'Rotatie', d:'Hij speelt regelmatig, niet altijd.', w:1},
  talent:{n:'Talent', d:'Hij krijgt de tijd om te groeien.', w:1},
};
export const AGENTEN = {
  hebberig:{n:'Hebberig', f:1.25, min:.97, geduld:2, tg:1.6,
    q:'"Mijn cliënt weet wat hij waard is. En ik ook."'},
  redelijk:{n:'Redelijk', f:1.1, min:.9, geduld:3, tg:1,
    q:'"Laten we er samen uitkomen. Hij wil graag komen, als het klopt."'},
  loyaal:{n:'Loyaal', f:1, min:.85, geduld:3, tg:.7,
    q:'"Het gaat hem niet om het geld. Hij wil spelen en zich thuis voelen."'},
};
const DIRECTEUREN = ['Gerard Bosman', 'Hans van Leeuwen', 'Erik Smeets', 'Ruud Hoekstra', 'Frank de Graaf', 'Marco Visser', 'Peter Mulder', 'Jan-Willem Brouwer'];
const ZAAKWAARNEMERS = ['Mino Ricci', 'Jorge Paz', 'Kees Verbeek', 'Rob Jansen', 'Ali Demir', 'Pini Zahar', 'Sandro Lupo', 'Dirk Kramer'];

// Vaste dobbelsteen (0-1) uit een tekst: zelfde speler, zelfde venster, zelfde uitkomst
export function h01(s){ let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 100000) / 100000; }
const kies = (l, s) => l[Math.floor(h01(s) * l.length) % l.length];
const rond = v => v >= 1e6 ? Math.round(v / 5e4) * 5e4 : v >= 1e5 ? Math.round(v / 5e3) * 5e3 : Math.max(1000, Math.round(v / 1e3) * 1e3);
const rondOp = v => v >= 1e6 ? Math.ceil(v / 5e4) * 5e4 : v >= 1e5 ? Math.ceil(v / 5e3) * 5e3 : Math.max(1000, Math.ceil(v / 1e3) * 1e3);
const rondL = v => Math.max(1000, Math.round(v / 1000) * 1000);
const T = () => S.trainer;
const zeg = (O, w, t) => { O.log.push({w, t}); if (O.log.length > 8) O.log.splice(0, O.log.length - 8); };

// De open onderhandeling (of null). Is het venster dicht of al een ander venster, dan is hij voorbij
export function onderh(){
  const T0 = T(); if (!T0 || !T0.onderh) return null;
  if (!vensterOpen() || T0.onderh.key !== vensterSleutel()){ T0.onderh = null; return null; }
  return T0.onderh;
}
// Afgehaakt voor dit venster?
export const afgehaakt = r => !!r && r.weg === vensterSleutel();

// Gemeenschappelijke controles voor je begint (en voor je tekent)
function bezwaar(som){
  const T0 = T();
  if (!vensterOpen()) return 'Het transfervenster is dicht.';
  if (mijnSel().length >= MAX_SEL) return `Je selectie is vol (${MAX_SEL} spelers). Verkoop eerst iemand.`;
  const mag = magKopen(som); if (mag) return mag;
  if (som > T0.budget) return `Daar heb je het budget niet voor (${geldTxt(T0.budget)} over).`;
  return null;
}

// ---------- Beginnen ----------
export function onderhandelMarkt(i){
  const T0 = T(), m = T0.markt && T0.markt[i]; if (!m) return 'Het transfervenster is dicht.';
  return start({bron:'markt', n:m.n, v:m.v, van:m.van, pos:m.pos, lft:m.lft, k:m.k, basis:!!m.basis, ster:!!m.ster,
    clubNaam:CLUBS[m.van].n, sterkte:CLUBS[m.van].s, vraag:m.prijs}, m);
}
export function onderhandelScout(id){
  const r = scoutRapporten().find(x => x.id === id); if (!r) return null;
  if (!vensterOpen()) return 'Het transfervenster is dicht. Je kunt hem kopen als het weer open is.';
  return start({bron:'scout', id, n:r.n, v:r.v, van:r.van ?? null, pos:r.pos, lft:r.lft, k:r.k, kLo:r.kLo, kHi:r.kHi, jeugd:r.soort === 'jeugd', land:r.land,
    clubNaam:r.club, sterkte:r.van != null ? CLUBS[r.van].s : r.k + 3 + (NIVEAU[r.land] ?? 0), vraag:r.prijs,
    hoger:Math.max(0, (NIVEAU[r.land] ?? 0) - (NIVEAU[thuisLand()] ?? 0))}, r); // (uit een sterker voetballand komt hij minder graag)
}
function start(o, bronItem){
  const T0 = T(), lopend = onderh();
  if (lopend){ if (lopend.n === o.n && lopend.v === o.v) return null; return `Je bent nog in gesprek over ${metVoorletter(lopend)}. Rond dat eerst af of trek je terug.`; }
  const b = bezwaar(Math.round(o.vraag * .8)); if (b) return b;
  if (afgehaakt(bronItem)) return `${o.clubNaam} wil deze transferperiode niet meer over ${metVoorletter(o)} praten.`;
  const key = vensterSleutel(), seed = `${o.n}|${o.v}|${key}`, mijn = CLUBS[T0.club];
  // De geheime ondergrens van de club: sterkere clubs, basisspelers en sterren zijn duurder; jouw naam helpt
  const f = clamp(.9 + (o.sterkte - mijn.s) / 100 + (o.basis ? .05 : 0) + (o.ster ? .08 : 0) - (T0.rep - 50) / 400 + (h01(seed + 'g') - .5) * .14, .78, 1.15);
  const geduld = o.sterkte >= mijn.s + 6 || o.ster ? MAX_RONDES - 1 : MAX_RONDES;
  const O = {...o, key, seed, fase:'club', dir:kies(DIRECTEUREN, seed + 'd'), grens:o.vraag * f, geduld, geduldMax:geduld, stemming:100,
    tegen:null, ronde:0, rivaal:null, ext:{termijnen:false, doorverkoop:false}, log:[]};
  O.trek = trek(O);
  zeg(O, 'club', kies([
    `${metVoorletter(o)} is eigenlijk niet te koop. Maar goed: wat heb je in gedachten?`,
    `We vragen ${geldTxt(o.vraag)}. Daar valt over te praten. Een beetje.`,
    `Iedereen belt over ${metVoorletter(o)}. Verras me.`,
  ], seed + 's'));
  T0.onderh = O;
  return null;
}

// ---------- Fase 1: de club ----------
export const waardeFactor = O => 1 + (O.ext.doorverkoop ? .07 : 0) + (O.ext.termijnen ? .03 : 0);
export const bodBedrag = (O, stap) => rond(O.vraag * (1 + stap));
// Wat je nu uit je budget betaalt (en wat later komt)
export function betaling(O, bod){
  const tot = O.ext.termijnen ? rond(bod * (1 + TERMIJN_RENTE)) : bod, nu = O.ext.termijnen ? rond(tot / 2) : tot;
  return {tot, nu, later:tot - nu};
}
export function zetExtra(soort){ const O = onderh(); if (!O || O.fase !== 'club') return null; O.ext[soort] = !O.ext[soort]; return null; }
// Hoe sterk is de interesse van een andere club? (alleen na je eerste bod, één keer)
const rivaalKans = O => .12 + (O.ster ? .25 : 0) + (O.basis ? .1 : 0) + (O.k > refKracht() ? .1 : 0) + (O.jeugd ? .08 : 0);
function rivaalNaam(O){
  const l = Object.keys(CLUBS).map(Number).filter(i => i !== T().club && i !== O.van && CLUBS[i] && CLUBS[i].t >= 1 && Math.abs(CLUBS[i].s - O.sterkte) <= 8);
  return l.length ? CLUBS[kies(l, O.seed + 'rn')].n : 'een buitenlandse club';
}
export function doeBod(stap){ const O = onderh(); if (!O || O.fase !== 'club') return null; return bied(O, bodBedrag(O, stap)); }
export function neemTegenbod(){ const O = onderh(); if (!O || O.fase !== 'club' || !O.tegen) return null; return bied(O, O.tegen); }
function bied(O, bod){
  const T0 = T(), b = betaling(O, bod);
  const mag = magKopen(b.tot); if (mag) return mag;
  if (b.nu > T0.budget) return `Daar heb je het budget niet voor (${geldTxt(T0.budget)} over).`;
  O.ronde++; O.laatste = bod;
  const ext = O.ext.termijnen && O.ext.doorverkoop ? ', in twee termijnen en met 10% van een volgende transfer' : O.ext.termijnen ? ', in twee termijnen' : O.ext.doorverkoop ? ', plus 10% van een volgende transfer' : '';
  zeg(O, 'jij', `Ik bied ${geldTxt(bod)}${ext}.`);
  const w = bod * waardeFactor(O), s = O.seed + O.ronde;
  if (w >= O.grens){ // akkoord!
    zeg(O, 'club', bod >= O.vraag * 1.05 ? 'Daar zeggen we geen nee tegen! Afgesproken.' : kies(['Afgesproken. We hebben een deal.', 'Daar kunnen we mee leven. Hand erop.', 'Goed bod. Je hoort het goed: ja.'], s));
    O.som = bod; O.betaal = b; O.fase = 'speler'; startAgent(O);
    return null;
  }
  const gat = 1 - w / O.grens, beledigd = gat > .22;
  O.stemming = clamp(Math.round(O.stemming - 12 - gat * 200 - (beledigd ? 20 : 0)), 0, 100);
  O.geduld--;
  if (O.geduld <= 0 || O.stemming <= 0){
    zeg(O, 'club', kies(['Dit schiet niet op. We stoppen ermee.', 'Bel ons niet meer over hem. Hij blijft hier.', 'Jammer. We worden het niet eens.'], s));
    return mislukt(O, `${O.clubNaam} breekt de onderhandelingen af. ${metVoorletter(O)} is deze transferperiode niet meer te koop.`);
  }
  // Een andere club meldt zich (na je eerste bod, één keer): de prijs stijgt, het geduld daalt
  if (O.ronde === 1 && !O.rivaal && h01(O.seed + 'r') < rivaalKans(O)){
    O.rivaal = rivaalNaam(O); O.grens *= 1.06;
    zeg(O, 'info', 'Een andere club heeft ook een bod gedaan!');
    zeg(O, 'info', `${O.rivaal} zit ook aan tafel.`);
  }
  const vorige = O.tegen || O.vraag * (O.grens > O.vraag ? O.grens / O.vraag : 1);
  O.tegen = Math.max(rondOp(O.grens / waardeFactor(O)), rond((vorige * 2 + bod) / 3));
  const t = geldTxt(O.tegen);
  zeg(O, 'club', beledigd ? kies([`Is dit een grap? Voor dat geld krijg je zijn schoenen nog niet. Wij willen ${t}.`, `Met zo'n bod beledig je ons. ${t}, anders houdt het op.`], s)
    : O.rivaal && O.ronde === 1 ? `Er ligt nog een bod. Voor ${t} is hij van jou, maar wacht niet te lang.`
    : kies([`Dat is te weinig. Voor ${t} is hij van jou.`, `We komen je tegemoet: ${t}. Lager gaan we niet.`, `Doe ${t} en we praten verder.`], s));
  if (O.geduld === 1) zeg(O, 'info', 'Dit is hun laatste woord: nog één kans.');
  return null;
}

// ---------- Fase 2: de speler en zijn zaakwaarnemer ----------
// Welke rol verwacht hij bij jou? (naar zijn klasse tegenover jouw selectie)
export function verwachteRol(O){
  const sel = mijnSel(), ks = sel.map(x => x.k).sort((a, b) => b - a), basis = sel.filter(x => x.pos === O.pos && x.basis).map(x => x.k);
  if (O.k >= (ks[2] ?? 0) && O.k >= refKracht() + 3) return 'ster';
  if (!basis.length || O.k >= Math.min(...basis) - 1) return 'basis';
  return O.lft <= 21 ? 'talent' : 'rotatie';
}
// Een rol voor deze speler (een talent-rol voor een 25-jarige is een belediging)
const rolW = (rol, lft) => rol === 'talent' && lft > 21 ? 0 : ROLLEN[rol].w;
// Hoe graag wil hij naar jouw club? (0-100: jouw naam tegenover zijn niveau)
function trek(O){
  const d = O.k - CLUBS[T().club].s;
  return clamp(Math.round(65 + (T().rep - 50) * .6 - Math.max(0, d - 2) * 4 + (O.jeugd ? 10 : 0) - (O.hoger || 0) * 4 + (h01(O.seed + 't') - .5) * 20), 0, 100);
}
export const trekLabel = t => t >= 60 ? ['Wil graag komen', 'r-veilig'] : t >= 40 ? ['Twijfelt', 'r-gem'] : ['Jullie club is eigenlijk te klein', 'r-riskant'];
const voorkeurJaren = O => O.lft <= 21 ? 4 : O.lft >= 30 ? 3 : 4;
function startAgent(O){
  const type = (x => x < .3 ? 'hebberig' : x < .75 ? 'redelijk' : 'loyaal')(h01(O.seed + 'a')), A = AGENTEN[type];
  const basisLoon = loon({n:O.n, v:O.v, k:O.k, lft:O.lft, basis:O.basis}), klein = O.trek < 40 ? 1 + (40 - O.trek) / 80 : 1;
  const wens = rondL(basisLoon * A.f * klein), verwacht = verwachteRol(O);
  O.ag = {naam:kies(ZAAKWAARNEMERS, O.seed + 'z'), type, basisLoon, wens, min:wens * A.min, geduld:A.geduld, geduldMax:A.geduld, stemming:100, tegen:null, verwacht, voorkeur:voorkeurJaren(O)};
  O.aanb = {loon:wens, jaren:O.ag.voorkeur, rol:verwacht, tg:0};
  zeg(O, 'agent', A.q.replace(/"/g, ''));
  if (O.trek < 5){
    zeg(O, 'agent', 'Eerlijk gezegd: jullie club is te klein voor hem. Hij komt niet.');
    return mislukt(O, `${metVoorletter(O)} wil niet naar een club van dit niveau. De transfer gaat niet door.`);
  }
  zeg(O, 'agent', `Hij wil ${geldTxt(wens)} per seizoen.`);
  if (O.rivaal){ O.ag.geduld = Math.max(1, O.ag.geduld - 1); zeg(O, 'agent', `Weet wel: ${O.rivaal} wil hem ook.`); }
}
export const TEKENGELD = [[0, 'Geen'], [.25, '¼ jaarsalaris'], [.5, '½ jaarsalaris']];
export const LOON_STAPPEN = [[-.2, '−20%'], [-.1, '−10%'], [0, 'Zijn eis'], [.1, '+10%']];
export const loonBedrag = (O, stap) => rondL(O.ag.wens * (1 + stap));
export const tekengeld = (O, f) => rondL(O.ag.wens * f) * (f > 0 ? 1 : 0);
// Wat kost het voorstel jou nu uit je transferbudget? (tekengeld en het extra loon boven zijn gewone salaris, het eerste seizoen)
export function extraKost(O, a = O.aanb){ return (a.tg || 0) + Math.max(0, a.loon - O.ag.basisLoon); }
export function zetAanbod(veld, waarde){ const O = onderh(); if (!O || O.fase !== 'speler') return null; O.aanb[veld] = waarde; return null; }
// Hoe weegt de zaakwaarnemer het voorstel? (null = de rol is te laag, daar praat hij niet over)
function oordeel(O, a){
  const A = AGENTEN[O.ag.type], rd = rolW(a.rol, O.lft) - rolW(O.ag.verwacht, O.lft);
  if (rd <= -2 || (rd < 0 && O.trek < 40)) return null;
  const rolF = rd >= 1 ? .08 : rd === 0 ? 0 : -.15, dj = a.jaren - O.ag.voorkeur;
  const jaarStraf = O.ag.type === 'hebberig' ? (dj > 0 ? dj * .06 : -dj * .02) : O.ag.type === 'loyaal' ? (dj < 0 ? -dj * .05 : 0) : Math.abs(dj) * .04;
  const f = 1 + rolF - jaarStraf, score = (a.loon + a.tg * A.tg / a.jaren) * f;
  return {score, f, rd, dj, nodig:rondOp(Math.max(O.ag.wens * .8, O.ag.min / f - a.tg * A.tg / a.jaren))};
}
export function doeVoorstel(){
  const O = onderh(); if (!O || O.fase !== 'speler') return null;
  const T0 = T(), a = {...O.aanb}, kost = O.betaal.nu + extraKost(O, a);
  if (kost > T0.budget) return `Dat past niet in je budget: transfersom nu ${geldTxt(O.betaal.nu)} plus ${geldTxt(extraKost(O, a))} aan tekengeld en extra loon (${geldTxt(T0.budget)} over).`;
  O.ag.ronde = (O.ag.ronde || 0) + 1;
  const s = O.seed + 'ag' + O.ag.ronde, typ = O.ag.type;
  zeg(O, 'jij', `${geldTxt(a.loon)} per seizoen, ${a.jaren} jaar, als ${ROLLEN[a.rol].n.toLowerCase()}${a.tg ? `, met ${geldTxt(a.tg)} tekengeld` : ''}.`);
  const o = oordeel(O, a);
  if (o && o.score >= O.ag.min){
    zeg(O, 'agent', kies(['Dan hebben we een deal. Waar moet hij tekenen?', 'Mijn cliënt is blij. Akkoord!', 'Hand erop. Hij komt.'], s));
    if (o.rd >= 1) zeg(O, 'speler', a.rol === 'ster' ? 'Sterspeler? Ik ga jullie niet teleurstellen!' : 'Dat vertrouwen neem ik graag aan, trainer.');
    else zeg(O, 'speler', kies(['Ik kan niet wachten om te beginnen!', 'Eindelijk. Hier wilde ik spelen.', 'Ik ga alles geven voor deze club.'], s + 'sp'));
    O.akkoord = a; O.fase = 'deal';
    return null;
  }
  O.ag.geduld--;
  O.ag.stemming = clamp(Math.round(O.ag.stemming - (o ? 12 + (1 - o.score / O.ag.min) * 150 : 35)), 0, 100);
  if (O.ag.geduld <= 0 || O.ag.stemming <= 0){
    zeg(O, 'agent', !o ? 'Daar komt hij niet voor. We gaan ergens anders tekenen.' : O.trek < 40 ? 'Eerlijk gezegd: jullie club is te klein voor hem. We stoppen.' : kies(['Sorry trainer. We gaan ergens anders tekenen.', 'Dit wordt niks. Hij blijft liever waar hij is.'], s));
    return mislukt(O, `${metVoorletter(O)} wijst je aanbod af. De transfer gaat niet door, ook al was je eruit met ${O.clubNaam}.`);
  }
  if (!o){ O.ag.tegen = null; zeg(O, 'agent', 'Daar komt hij niet voor. Hij wil een grotere rol.'); }
  else {
    O.ag.tegen = Math.max(o.nodig, a.loon + 1000);
    const t = geldTxt(O.ag.tegen);
    if (o.dj > 0 && typ === 'hebberig') zeg(O, 'agent', 'Zo lang? Hij wil zich niet vastleggen.');
    else if (o.dj < 0 && typ !== 'hebberig') zeg(O, 'agent', 'Zo kort? Hij zoekt juist zekerheid.');
    zeg(O, 'agent', typ === 'hebberig' ? `Te weinig. Voor ${t} per seizoen tekent hij.` : typ === 'redelijk' ? `We zitten dichtbij. Maak er ${t} per seizoen van en hij tekent.` : `Doe ${t} per seizoen, dan is het rond.`);
  }
  if (O.ag.geduld === 1) zeg(O, 'info', 'De zaakwaarnemer wordt ongeduldig: nog één kans.');
  return null;
}
export function neemLoonEis(){ const O = onderh(); if (!O || O.fase !== 'speler' || !O.ag.tegen) return null; O.aanb.loon = O.ag.tegen; return doeVoorstel(); }

// ---------- Tekenen (de gewone aankoop: nieuws en de presentatie) ----------
export function teken(){
  const O = onderh(); if (!O || O.fase !== 'deal') return null;
  const T0 = T(), a = O.akkoord, extra = extraKost(O, a);
  if (mijnSel().length >= MAX_SEL) return `Je selectie is vol (${MAX_SEL} spelers). Verkoop eerst iemand.`;
  if (O.betaal.nu + extra > T0.budget) return `Daar heb je het budget niet meer voor (${geldTxt(T0.budget)} over).`;
  const deal = {nu:O.betaal.nu, extra, termijn:O.betaal.later, venster:O.key, loon:a.loon, jaren:a.jaren, rol:a.rol, tg:a.tg, doorverkoop:O.ext.doorverkoop};
  T0.onderh = null;
  if (O.bron === 'markt'){
    const i = (T0.markt || []).findIndex(m => m.n === O.n && m.v === O.v && m.van === O.van);
    if (i < 0) return `${metVoorletter(O)} is al naar een andere club.`;
    return klaar(voerKoopUit(i, O.betaal.tot, deal), deal);
  }
  return klaar(haalGescout(O.id, O.betaal.tot, deal), deal);
}
// (bij de melding: wanneer de tweede termijn komt)
const klaar = (uit, deal) => uit && /^Gelukt/.test(uit) && deal.termijn ? `${uit} De tweede termijn (${geldTxt(deal.termijn)}) betaal je in de volgende transferperiode.` : uit;
// Mislukt: de speler is dit venster niet meer beschikbaar (het verslag blijft staan tot je het sluit)
function mislukt(O, tekst){
  O.fase = 'mislukt'; O.uit = tekst;
  const r = O.bron === 'markt' ? (T().markt || []).find(m => m.n === O.n && m.v === O.v && m.van === O.van) : scoutRapporten().find(x => x.id === O.id);
  if (r){ r.weg = O.key; r.tegenbod = null; }
  return tekst;
}
export function trekTerug(){
  const O = onderh(); if (!O) return null;
  if (O.fase === 'mislukt'){ T().onderh = null; return null; }
  mislukt(O, ''); T().onderh = null;
  return `Je trekt je terug. ${O.clubNaam} wil deze transferperiode niet meer over ${metVoorletter(O)} praten.`;
}
