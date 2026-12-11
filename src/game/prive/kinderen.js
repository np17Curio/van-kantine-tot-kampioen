import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { thuisLand } from '../../data/landen.js';
import { AANTAL_RONDES, INTER_WEKEN, WINTER, weekFactor } from '../../data/gegevens.js';
import { fixture } from '../competitie/competitie.js';
import { thuis, VLUCHT } from './buitenland-leven.js';
import { kinderen, kindLeeftijd } from './gezin.js';
import { kindProf } from './kindvoetbal.js';
import { focusBoost } from '../wedstrijd/momenten.js';
import { isVrouw, voor } from '../../core/geslacht.js';
import { registreerActie, stuurBericht, telefoon } from '../telefoon.js';
import { perRol } from './rol.js';

/* ===================== Je kinderen: band, waar ze wonen, bellen en bezoeken ===================== */
// Per kind (S.sp.kinderen): band (0-100), ouder (naam van de andere ouder, null = onbekend), land (waar het kind woont als het
// niet bij jou woont), bijMij (woont bij jou, ook zonder relatie), gezien (weken zonder contact), jarigWeek/jarig (verjaardag),
// belofte (weken om een belofte waar te maken), scoorde (laatste wedstrijdnummer waarvoor je een appje kreeg).
// Een kind woont bij jou als je samenwoont met de andere ouder (of als het bij jou kwam wonen); dan verhuist het met je mee.
// Anders woont het bij de andere ouder, in het land waar het woonde. Vanaf 18 woont het op zichzelf.

const g = k => voor(!k.jongen);
const pap = () => isVrouw() ? 'mam' : 'pap';
export const VOLWASSEN = 18, EIGEN_TELEFOON = 10;
export const fase = k => { const l = kindLeeftijd(k); return l < 2 ? 'baby' : l < 4 ? 'peuter' : l < 12 ? 'kind' : l < VOLWASSEN ? 'tiener' : 'volwassen'; };
export const ouderNaam = k => k.ouder || 'de andere ouder';
const vind = naam => kinderen().find(k => k.naam === naam);
const zetBand = (k, d) => { k.band = clamp((k.band ?? 60) + d, 0, 100); };
const wk = () => { const w = S.week || (S.week = {tekst:[]}); w.tekst = w.tekst || []; return w; };
const gedaan = () => { const w = wk(); return w.kids || (w.kids = {}); };

// Woont het kind bij jou?
function woontBijJou(k){
  if (kindLeeftijd(k) >= VOLWASSEN) return false;
  if (k.bijMij) return true;
  const r = S.sp.relatie;
  return !!(r && r.samen && k.ouder && r.naam === k.ouder);
}
// Wie is de andere ouder van een kind uit een oude opslag? Met wie had je een relatie toen het geboren werd (liefdesgeschiedenis: dates.js),
// anders je huidige partner (als jullie toen al samen waren), een affaire uit die tijd, of je enige ex. Niks te vinden: null (dan kies je zelf).
function afleidenOuder(k){
  const sp = S.sp, r = sp.relatie, l = sp.liefdes || [], j = k.jaar;
  if (j == null) return null;
  const actief = x => x.start && x.start.jaar != null && x.start.jaar <= j && (!x.eind || x.eind.jaar == null || x.eind.jaar >= j - 1);
  const rel = l.filter(x => x.soort === 'relatie' && actief(x)).sort((a, b) => b.start.jaar - a.start.jaar);
  if (rel.length) return rel[0].naam;
  if (r && r.naam && S.jaar - (r.weken || 0) / AANTAL_RONDES <= j + .5) return r.naam;
  const aff = l.filter(x => x.soort !== 'relatie' && actief(x));
  if (aff.length === 1) return aff[0].naam;
  const ons = sp.ons && sp.ons.alimentatie && sp.ons.alimentatie.naam;
  if (ons && !kinderen().some(x => x !== k && x.ouder === ons)) return ons;
  const exen = sp.exen || []; if (exen.length === 1 && !(r && r.naam)) return exen[0];
  return null;
}
// Wie kan de andere ouder zijn? (om zelf te kiezen als het spel het niet weet)
export function mogelijkeOuders(){
  const sp = S.sp, l = new Set();
  if (sp.relatie && sp.relatie.naam) l.add(sp.relatie.naam);
  for (const n of sp.exen || []) l.add(n);
  for (const x of sp.liefdes || []) if (x.naam) l.add(x.naam);
  for (const n of Object.keys(sp.flirtOud || {})) l.add(n);
  return [...l];
}
export function zetOuderZelf(naam, ouder){ const k = vind(naam); if (k && ouder) k.ouder = ouder; }
// Oude opslag: ontbrekende velden aanvullen
function vul(k){
  const sp = S.sp, r = sp.relatie;
  if (k.ouder === undefined) k.ouder = r && r.samen ? r.naam : null;
  if (!k.ouder){ const o = afleidenOuder(k); if (o) k.ouder = o; }
  const bij = woontBijJou(k);
  if (k.land === undefined) k.land = bij ? thuisLand() : thuis();
  if (k.band === undefined) k.band = bij ? 72 : kindLeeftijd(k) >= VOLWASSEN ? 55 : k.land === thuisLand() ? 60 : 48;
  if (k.gezien === undefined) k.gezien = 0;
  if (k.jarigWeek === undefined) k.jarigWeek = randInt(2, Math.max(3, AANTAL_RONDES - 5));
  return k;
}
function landVan(k){
  if (woontBijJou(k)){ k.land = thuisLand(); return k.land; }
  if (kindLeeftijd(k) >= VOLWASSEN){ try { const P = kindProf(k); if (P && P.land) return P.land; } catch {} }
  return k.land || thuis();
}
// Alles over één kind
export function kindInfo(k){
  vul(k);
  const bijJou = woontBijJou(k), land = landVan(k), zelfdeLand = land === thuisLand();
  return {k, band:Math.round(k.band), bijJou, land, zelfdeLand, afstand:bijJou ? 'thuis' : zelfdeLand ? 'zelfde land' : 'buitenland', ouder:k.ouder || null,
    volwassen:kindLeeftijd(k) >= VOLWASSEN, fase:fase(k), leeftijd:kindLeeftijd(k)};
}
export const kindInfoNaam = naam => { const k = vind(naam); return k ? kindInfo(k) : null; };
export function waarTekst(k){
  const i = kindInfo(k);
  if (i.bijJou) return 'woont bij jou';
  if (i.volwassen) return `woont op zichzelf in ${i.land}`;
  return k.ouder ? `woont bij ${k.ouder} in ${i.land}` : `woont bij de andere ouder in ${i.land}`;
}
export function bandTekst(v, k){
  if (v >= 85) return 'Jullie zijn twee handen op één buik';
  if (v >= 70) return 'Een hechte band';
  if (v >= 55) return 'Het gaat goed tussen jullie';
  if (v >= 40) return 'Jullie zien elkaar te weinig';
  if (v >= 25) return 'Jullie groeien uit elkaar';
  if (v >= 10) return `${k ? k.naam : 'Je kind'} is boos op je`;
  return 'Wil je niet meer spreken';
}

/* ---------- bij de geboorte en na een breuk ---------- */
export function zetKindOuder(k, naam){
  if (!k) return;
  const r = S.sp.relatie;
  k.ouder = naam || (r && r.naam) || null;
  // (de baby woont waar de moeder of vader woont: woont die met jullie andere kinderen in een ander land, dan daar)
  const broer = !(r && r.samen && r.naam === k.ouder) && kinderen().find(x => x !== k && x.ouder === k.ouder && x.land && !x.bijMij);
  k.land = broer ? broer.land : thuisLand(); k.band = 75; k.gezien = 0;
  k.jarigWeek = Math.min(Math.max(2, S.ronde ?? 2), Math.max(3, AANTAL_RONDES - 3));
  k.jarig = S.jaar;
}
// Uit elkaar met naamEx: de kinderen van die ex blijven waar ze zijn (bij de ex), niet meer bij jou. Geeft een zin terug.
export function kinderenNaBreuk(naamEx){
  const r = S.sp.relatie, lijst = [];
  for (const k of kinderen()){
    if (k.ouder === undefined || k.ouder === null) k.ouder = r && r.samen ? naamEx : k.ouder ?? null;
    vul(k);
    if (k.ouder !== naamEx || k.bijMij || kindLeeftijd(k) >= VOLWASSEN) continue;
    k.land = thuisLand(); zetBand(k, -6); k.gezien = 0; lijst.push(k);
  }
  if (!lijst.length) return '';
  const namen = lijst.length === 1 ? lijst[0].naam : lijst.slice(0, -1).map(k => k.naam).join(', ') + ' en ' + lijst[lijst.length - 1].naam;
  return lijst.length === 1 ? `${namen} blijft bij ${naamEx} wonen. Je ziet ${g(lijst[0]).hem} voortaan om het weekend.` : `${namen} blijven bij ${naamEx} wonen. Je ziet ze voortaan om het weekend.`;
}

/* ---------- vrije weken en vliegen ---------- */
// null = een gewone week met een wedstrijd
export function vrijeWeek(){
  const sp = S.sp; if (sp.clubloos) return 'clubloos';
  const w = S.ronde ?? 0;
  if (w >= AANTAL_RONDES) return 'zomer';
  if (w === WINTER || w === WINTER + 1) return 'winter';
  if (INTER_WEKEN.includes(w)) return 'interland';
  let fx = null; try { fx = fixture(w); } catch { fx = null; }
  return fx ? null : 'vrij';
}
const vakantie = () => ['clubloos', 'zomer', 'winter', 'interland'].includes(vrijeWeek());
const prijsNaar = land => land === thuis() ? 0 : (VLUCHT[land] ?? 500);
export function vliegPrijs(land){ const jij = thuisLand(); if (land === jij) return 0; return Math.max(150, prijsNaar(land) + prijsNaar(jij)); }
export const bezoekPrijs = k => vliegPrijs(kindInfo(k).land);
export const overkomPrijs = k => { const p = vliegPrijs(kindInfo(k).land); return kindLeeftijd(k) < 12 ? p * 2 : p; }; // (een jong kind vliegt met de andere ouder mee)
export const cadeauPrijs = () => clamp(Math.round((S.sp.geld || 0) * .01 / 10) * 10, 40, 1500);

/* ---------- wat kan er nu? ---------- */
const alGedaan = k => !!gedaan()[k.naam];
export function waaromNiet(k, soort = 'samen'){
  const i = kindInfo(k), sp = S.sp;
  if (alGedaan(k)) return `Deze week heb je al iets met ${k.naam} gedaan.`;
  if (soort === 'samen'){
    if (!i.bijJou && !i.zelfdeLand) return `${k.naam} woont in ${i.land}. Bellen of erheen vliegen kan wel.`;
    return null;
  }
  if (soort === 'bel') return null;
  if (soort === 'bezoek'){
    if (i.bijJou || i.zelfdeLand) return `${k.naam} woont in hetzelfde land. Gewoon langsgaan.`;
    if (sp.geld < bezoekPrijs(k)) return `Daar heb je niet genoeg geld voor (${geldTxt(bezoekPrijs(k))}).`;
    return null;
  }
  if (soort === 'overkomen'){
    if (i.bijJou || i.zelfdeLand) return `${k.naam} woont in hetzelfde land.`;
    if (!vakantie()) return 'Kan alleen in de winterstop of een interlandperiode (schoolvakantie).';
    if (sp.geld < overkomPrijs(k)) return `Daar heb je niet genoeg geld voor (${geldTxt(overkomPrijs(k))}).`;
    return null;
  }
  return null;
}
export const kanTijdSamen = k => waaromNiet(k, 'samen') ? null : kindInfo(k);
export const kanBellen = k => waaromNiet(k, 'bel') ? null : kindInfo(k);
export const kanBezoeken = k => waaromNiet(k, 'bezoek') ? null : kindInfo(k);
export const kanOverkomen = k => waaromNiet(k, 'overkomen') ? null : kindInfo(k);
// Wat kost een bezoek je extra in een week met een wedstrijd?
export const bezoekMetWedstrijd = () => !vrijeWeek();

/* ---------- teksten per leeftijd ---------- */
const SAMEN = {
  baby:k => [`Je speelt de hele middag met ${k.naam} op de vloer. ${g(k).Hij} lacht om alles.`, `Je duwt ${k.naam} in de kinderwagen door het park. Na tien minuten slaapt ${g(k).hij}.`, `Je geeft ${k.naam} de fles en zingt een liedje. Vals, maar ${g(k).hij} vindt het prachtig.`],
  peuter:k => [`Je leert ${k.naam} een balletje trappen in de tuin. Talent!`, `Jullie bouwen een toren van blokken. ${k.naam} schopt hem om en ligt dubbel.`, `Je neemt ${k.naam} mee naar de speeltuin. ${g(k).Hij} wil honderd keer van de glijbaan.`],
  kind:k => [`Je gaat met ${k.naam} naar de dierentuin. ${g(k).Hij} wil alles weten over de leeuwen.`, `Jullie bakken pannenkoeken. De keuken is een ravage, ${k.naam} is apetrots.`, `Je speelt een partijtje voetbal met ${k.naam} in het park. ${g(k).Hij} wint met 10-9.`, `Jullie fietsen samen naar het strand en eten een patatje.`],
  tiener:k => [`Je neemt ${k.naam} mee naar een concert. ${g(k).Hij} doet stoer, maar zingt alles mee.`, `Jullie gamen tot diep in de nacht. ${k.naam} maakt je helemaal in.`, `Je gaat met ${k.naam} shoppen. ${g(k).Hij} kiest de duurste schoenen.`, `Jullie eten samen een hamburger. ${k.naam} vertelt meer dan je had verwacht.`],
  volwassen:k => [`Je gaat met ${k.naam} uit eten. ${g(k).Hij} wil betalen. Je laat het toe.`, `Jullie kijken samen een wedstrijd in het café. ${k.naam} heeft overal commentaar op.`, `Je helpt ${k.naam} met verhuizen. Na afloop pizza op de vloer.`],
};
const BEL = {
  baby:k => [`Je videobelt met ${ouderNaam(k)}. ${k.naam} kijkt met grote ogen naar het scherm en probeert de telefoon op te eten.`, `${ouderNaam(k)} houdt de telefoon bij ${k.naam}. Je hoort een hoop gebrabbel. Prachtig.`],
  peuter:k => [`Je videobelt met ${k.naam}. ${g(k).Hij} laat al ${g(k).zijn} knuffels één voor één zien.`, `${k.naam} roept "${pap()}!" naar het scherm en rent dan weg. ${ouderNaam(k)} lacht.`],
  kind:k => [`Je belt met ${k.naam}. ${g(k).Hij} vertelt over school, voetbal en de hond van de buren.`, `Je videobelt met ${k.naam}. ${g(k).Hij} wil weten wanneer je weer scoort.`],
  tiener:k => [`Je belt ${k.naam}. Je krijgt vooral "ja", "nee" en "weet ik niet". Maar aan het eind: "Fijn dat je belde."`, `Je belt met ${k.naam}. ${g(k).Hij} vertelt over een ruzie met een vriend. Je luistert vooral.`],
  volwassen:k => [`Je belt met ${k.naam} over werk, de liefde en de wedstrijd van zaterdag.`, `${k.naam} belt terug als je net in bad zit. Jullie praten een uur.`],
};
const NEE = k => kindLeeftijd(k) < 12 ? `${k.naam} wil niet aan de telefoon komen. ${ouderNaam(k)}: "Het is nu even niet zo'n goed moment."` : `${k.naam} drukt je weg. Even later: "Laat me even met rust."`;

/* ---------- acties ---------- */
function doeSamen(k, eerste){
  const i = kindInfo(k);
  gedaan()[k.naam] = 'samen'; k.gezien = 0; k.belofte = 0;
  if (kindLeeftijd(k) >= 12 && k.band < 10 && rnd() < .5){ zetBand(k, 2); return `${k.naam} heeft geen zin om iets met je te doen. Jullie zitten zwijgend in de auto.`; }
  zetBand(k, i.bijJou ? 4 : 7);
  if (eerste){ mod('moraal', 5); focusBoost(2); } else mod('moraal', 2);
  return pick(SAMEN[fase(k)](k));
}
// Tijd met één kind (in hetzelfde land of bij jou)
export function tijdSamen(naam){
  const k = vind(naam); if (!k || !kanTijdSamen(k)) return null;
  const w = wk(), eerste = !w.kind; w.kind = true;
  const t = doeSamen(k, eerste); w.tekst.push(t); return t;
}
// Tijd met al je kinderen in de buurt tegelijk
export const kinderenDichtbij = () => kinderen().filter(k => kanTijdSamen(k));
export function tijdSamenAlle(){
  const lijst = kinderenDichtbij(); if (!lijst.length) return null;
  const w = wk(), eerste = !w.kind; w.kind = true;
  if (lijst.length === 1){ const t = doeSamen(lijst[0], eerste); w.tekst.push(t); return t; }
  lijst.forEach((k, i) => doeSamen(k, eerste && i === 0));
  const namen = lijst.slice(0, -1).map(k => k.naam).join(', ') + ' en ' + lijst[lijst.length - 1].naam;
  const t = pick([`Een hele dag met ${namen}: pretpark, patat en veel te veel suikerspin.`, `Je neemt ${namen} mee naar het bos. Iedereen komt modderig en blij thuis.`, `Spelletjesavond met ${namen}. Er wordt vals gespeeld. Door jou.`]);
  w.tekst.push(t); return t;
}
// Bellen of videobellen (ook vanaf de telefoon). Geeft {tekst, ok}
export function belKind(naam){
  const k = vind(naam); if (!k) return {tekst:'', ok:false};
  if (!kanBellen(k)) return {tekst:waaromNiet(k, 'bel'), ok:false};
  const w = wk(); gedaan()[k.naam] = 'bel';
  let t, ok = true;
  if (k.band < 25 && kindLeeftijd(k) >= 3 && rnd() < (k.band < 10 ? .8 : .45)){ t = NEE(k); ok = false; }
  else {
    k.gezien = 0; mod('moraal', 1);
    zetBand(k, k.band >= 75 ? .5 : fase(k) === 'baby' ? 1.5 : 3);
    t = kindInfo(k).bijJou ? `Je belt ${k.naam} even vanuit het spelershome. "${pap()}, je ziet me vanavond toch gewoon?"` : pick(BEL[fase(k)](k));
  }
  w.tekst.push(t); return {tekst:t, ok};
}
// Wie je in één reis ziet: al je kinderen die in hetzelfde land wonen (en die je deze week nog niet zag)
export const bezoekGroep = k => { const land = kindInfo(k).land; return [k, ...kinderen().filter(x => x !== k && kanBezoeken(x) && kindInfo(x).land === land)]; };
const namenLijst = l => l.length === 1 ? l[0].naam : l.slice(0, -1).map(x => x.naam).join(', ') + ' en ' + l[l.length - 1].naam;
// Naar het kind vliegen (een ander land), samen met de broertjes en zusjes die daar ook wonen: één ticket, één reis.
// In een week met een wedstrijd is de trainer daar niet blij mee.
export function bezoekKind(naam){
  const k = vind(naam); if (!k || !kanBezoeken(k)) return null;
  const sp = S.sp, p = bezoekPrijs(k), i = kindInfo(k), w = wk(), groep = bezoekGroep(k);
  sp.geld -= p;
  for (const x of groep){ gedaan()[x.naam] = 'bezoek'; x.gezien = 0; x.belofte = 0; zetBand(x, 14); }
  mod('moraal', 6); mod('fit', -6); mod('focus', -4);
  if (groep.length > 1){ let t = `Je vliegt naar ${i.land} (${geldTxt(p)}) en ziet ${namenLijst(groep)} in één reis. ${pick(['Ze vechten erom wie naast je mag zitten.', 'Twee dagen vol: school, voetbal in de tuin en samen ontbijten.', "Op het vliegveld staan ze met z'n allen te zwaaien."])}`;
    if (bezoekMetWedstrijd()){ mod('vert', -6); mod('fit', -4); mod('focus', -3); t += ' Je mist een training. De trainer is er niet blij mee.'; }
    w.tekst.push(t); return t; }
  let t = `Je vliegt naar ${i.land} (${geldTxt(p)}) om ${k.naam} te zien. ${pick([`${g(k).Hij} rent je tegemoet in de aankomsthal.`, `Jullie hebben twee dagen, en die zijn veel te kort.`, `${g(k).Hij} laat je ${g(k).zijn} kamer, ${g(k).zijn} school en ${g(k).zijn} vrienden zien.`])}`;
  if (bezoekMetWedstrijd()){ mod('vert', -6); mod('fit', -4); mod('focus', -3); t += ' Je mist een training. De trainer is er niet blij mee.'; }
  w.tekst.push(t); return t;
}
// Het kind komt in de vakantie naar jou
export function laatOverkomen(naam){
  const k = vind(naam); if (!k || !kanOverkomen(k)) return null;
  const sp = S.sp, p = overkomPrijs(k), w = wk();
  sp.geld -= p; gedaan()[k.naam] = 'overkomen'; k.gezien = 0; k.belofte = 0;
  zetBand(k, 12); mod('moraal', 6); mod('focus', -2);
  const t = kindLeeftijd(k) < 12 ? `${k.naam} komt in de vakantie naar je toe, met ${ouderNaam(k)} mee in het vliegtuig (${geldTxt(p)}). Jullie hebben een heerlijke week.` : `${k.naam} vliegt in de vakantie naar je toe (${geldTxt(p)}). ${g(k).Hij} kijkt mee op de training en wil daarna alles van de stad zien.`;
  w.tekst.push(t); return t;
}

/* ---------- telefoon ---------- */
export function kindIcoon(k){ const f = fase(k); return f === 'baby' ? '👶' : f === 'peuter' ? '🧒' : f === 'volwassen' ? '🧑' : k.jongen ? '👦' : '👧'; }
export function kindContacten(){
  return kinderen().map(k => { const i = kindInfo(k);
    return {van:k.naam, naam:k.naam, icoon:kindIcoon(k), app:kindLeeftijd(k) >= EIGEN_TELEFOON, bel:true, kind:true, bijJou:i.bijJou, land:i.land, band:i.band, kan:!alGedaan(k), via:kindLeeftijd(k) < EIGEN_TELEFOON && !i.bijJou ? ouderNaam(k) : null};
  });
}
// Appje van het kind (vanaf 10) of anders van de andere ouder. antw: [{l, n (band), moraal?, sim?, reactie?}]
function appje(k, tekst, icoon, antw){
  const van = kindLeeftijd(k) >= EIGEN_TELEFOON ? k.naam : (k.ouder || `Ouder van ${k.naam}`);
  return stuurBericht({van, tekst, soort:'familie', icoon, antw:antw.map(a => ({...a, actie:'kind', kind:k.naam}))});
}
registreerActie('kind', (b, a) => {
  const k = vind(a.kind); if (!k) return;
  zetBand(k, a.n || 0); k.gezien = 0;
  if (a.jarig) k.jarigApp = null;
  if (a.reactie) stuurBericht({van:b.van, tekst:a.reactie, soort:'familie', icoon:kindIcoon(k)});
});

/* ---------- gebeurtenissen ---------- */
function verjaardagEvent(k){
  const i = kindInfo(k), sp = S.sp, c = cadeauPrijs(), lft = kindLeeftijd(k);
  const opts = i.zelfdeLand ? [
    {l:`Langsgaan met een cadeau (${geldTxt(c)})`, f(){ if (sp.geld < c) return 'Daar heb je niet genoeg geld voor.'; sp.geld -= c; zetBand(k, 9); k.gezien = 0; mod('moraal', 3); return `${k.naam} scheurt het papier eraf en vliegt je om de nek.`; }},
    {l:`Een cadeau laten bezorgen (${geldTxt(c)})`, f(){ if (sp.geld < c) return 'Daar heb je niet genoeg geld voor.'; sp.geld -= c; zetBand(k, 4); return `Het cadeau komt aan. ${k.naam} stuurt een foto, maar had je liever zelf gezien.`; }},
    {l:'Even bellen', f(){ zetBand(k, 1); k.gezien = 0; return `Je zingt "Lang zal ${g(k).hij} leven" door de telefoon. ${k.naam} lacht, maar het blijft wat kort.`; }}]
  : [
    {l:`Erheen vliegen (${geldTxt(bezoekPrijs(k) + c)})`, f(){ const p = bezoekPrijs(k) + c; if (sp.geld < p) return 'Daar heb je niet genoeg geld voor.'; sp.geld -= p; zetBand(k, 16); k.gezien = 0; mod('moraal', 5); mod('fit', -5); if (bezoekMetWedstrijd()){ mod('vert', -6); return `Je staat onverwacht op de stoep in ${i.land}. ${k.naam} gelooft het niet. ${perRol('De trainer is minder blij: je mist een training.', 'Je assistent moet de training overnemen.', 'Op de club zoeken ze je.')}`; } return `Je staat onverwacht op de stoep in ${i.land}. ${k.naam} gelooft het niet.`; }},
    {l:`Videobellen en een cadeau opsturen (${geldTxt(c)})`, f(){ if (sp.geld < c) return 'Daar heb je niet genoeg geld voor.'; sp.geld -= c; zetBand(k, 5); k.gezien = 0; return `Jullie pakken samen het cadeau uit, ${k.naam} voor de camera en jij op de bank in ${thuisLand()}.`; }},
    {l:'Alleen een appje sturen', f(){ zetBand(k, -3); return `"Gefeliciteerd!! 🎉" Meer wordt het niet. ${k.naam} stuurt een duimpje terug.`; }}];
  return {soort:'prive', beeld:'berichten', tekst:`${k.naam} wordt vandaag ${lft}! ${i.zelfdeLand ? `${g(k).Hij} viert het bij ${ouderNaam(k)}.` : `${g(k).Hij} viert het in ${i.land}, ver bij je vandaan.`} Wat doe je?`, opts};
}
function vergeten(k){
  zetBand(k, -18); mod('moraal', -4);
  wk().tekst.push(`Je bent de verjaardag van ${k.naam} vergeten. ${ouderNaam(k)} stuurt een foto van de taart. Zonder jou.`);
}
function verjaardag(k){
  const i = kindInfo(k), lft = kindLeeftijd(k);
  if (lft < 1 || k.jarig === S.jaar) return;
  const ronde = S.ronde ?? 0, week = Math.min(k.jarigWeek, AANTAL_RONDES - 2);
  if (ronde < week) return;
  if (i.bijJou){ k.jarig = S.jaar; zetBand(k, 3); mod('moraal', 3); wk().tekst.push(`${k.naam} wordt ${lft}! Slingers, taart en een huis vol ${lft < 12 ? 'kinderen' : 'vrienden'}.`); return; }
  if (!S.wachtEv){ k.jarig = S.jaar; S.wachtEv = verjaardagEvent(k); return; }
  if (lft >= EIGEN_TELEFOON){
    k.jarig = S.jaar;
    const b = appje(k, `${pap() === 'pap' ? 'Pap' : 'Mam'}, je weet toch wel welke dag het vandaag is? 🎂`, '🎂', [
      {l:'Gefeliciteerd!! 🎉 Je cadeau is onderweg', n:6, moraal:2, sim:true, reactie:'Yesss 😍 dankjewel!!'},
      {l:'Natuurlijk! Ik bel je vanavond', n:3, reactie:'Oké 🙂'},
      {l:'Eh... gefeliciteerd?', n:-6, reactie:'Je was het vergeten hè. Laat maar.'}]);
    if (b){ k.jarigApp = b.id; k.jarigWeek2 = ronde + 2; }
    return;
  }
  if (ronde >= week + 2){ k.jarig = S.jaar; vergeten(k); } // (geen ruimte voor een gebeurtenis: twee weken later ben je het vergeten)
}
// Een appje voor de verjaardag waar je nooit op antwoordde
function checkJarigApp(k){
  if (!k.jarigApp) return;
  const b = telefoon().berichten.find(x => x.id === k.jarigApp);
  if (!b || b.beantwoord != null){ k.jarigApp = null; return; }
  if ((S.ronde ?? 0) >= (k.jarigWeek2 ?? 0) || (S.ronde ?? 0) < k.jarigWeek){ delete b.antw; k.jarigApp = null; vergeten(k); }
}
function schoolEvent(k){
  const i = kindInfo(k), sp = S.sp, p = bezoekPrijs(k);
  const rol = pick(['de hoofdrol in de schoolmusical', 'een solo op de blokfluit', 'een boom in het kerstspel', 'de presentatie van de spreekbeurt']);
  const opts = i.bijJou || i.zelfdeLand ? [
    {l:'Gaan kijken', f(){ zetBand(k, 8); k.gezien = 0; mod('moraal', 3); return `Je zit op de eerste rij. ${k.naam} zwaait midden in ${g(k).zijn} optreden naar je.`; }},
    {l:'De training gaat voor', f(){ zetBand(k, -8); mod('vert', 2); return `${k.naam} kijkt de hele avond naar de deur. Je komt niet.`; }}]
  : [
    {l:`Erheen vliegen (${geldTxt(p)})`, f(){ if (sp.geld < p) return 'Daar heb je niet genoeg geld voor.'; sp.geld -= p; zetBand(k, 13); k.gezien = 0; mod('fit', -4); if (bezoekMetWedstrijd()) mod('vert', -5); return `Je glipt net op tijd de aula in. ${k.naam} ziet je en straalt.`; }},
    {l:'Vragen of ze het filmen', f(){ zetBand(k, 2); return `Je kijkt het filmpje drie keer. ${k.naam} vraagt alleen: "Waarom was je er niet?"`; }},
    {l:'Je hebt het te druk', f(){ zetBand(k, -7); return 'Er staat een lege stoel met jouw naam erop.'; }}];
  return {soort:'prive', tekst:`${k.naam} heeft ${rol}, volgende week op school. ${g(k).Hij} vraagt of je komt kijken.`, opts};
}
function verWegEvent(k){
  const i = kindInfo(k);
  return {soort:'prive', tekst:`${k.naam} vraagt aan de telefoon: "Waarom woon je zo ver weg? In ${i.land} zien we je nooit."`, opts:[
    {l:'Uitleggen dat het je werk is', f(){ zetBand(k, 1); return `"Ja ja, voetbal." ${k.naam} snapt het, een beetje.`; }},
    {l:'Beloven dat je snel langskomt', f(){ zetBand(k, 5); k.belofte = 10; return `"Echt? Beloofd?" Nu moet je het wel waarmaken.`; }},
    {l:'Zeggen dat het niet anders kan', f(){ zetBand(k, -4); return `Het blijft stil aan de andere kant.`; }}]};
}
function wilBijJouEvent(k){
  const i = kindInfo(k);
  return {soort:'prive', tekst:`${k.naam} zegt het ineens: "Ik wil bij jou wonen${i.zelfdeLand ? '' : `, in ${thuisLand()}`}."`, opts:[
    {l:`Ja, als ${ouderNaam(k)} het goed vindt`, f(){ if (rnd() < (i.zelfdeLand ? .55 : .35)){ k.bijMij = true; k.land = thuisLand(); zetBand(k, 12); mod('moraal', 6); return `Na lange gesprekken met ${ouderNaam(k)} is het rond: ${k.naam} komt bij je wonen.`; } zetBand(k, 4); return `${ouderNaam(k)} wil er niks van weten. ${k.naam} is teleurgesteld, maar weet nu dat jij het wel wilde.`; }},
    {l:'Zeggen dat het beter is zo', f(){ zetBand(k, -6); return `${k.naam} knikt, maar zegt de rest van het gesprek weinig.`; }}]};
}
function tienerBoos(k){
  const i = kindInfo(k);
  const tekst = pick(i.bijJou ? ['Je bent er NOOIT. Altijd maar training en wedstrijden.', 'Iedereen op school weet wie je bent. Behalve ik eigenlijk.'] : ['Je bent er nooit. Ik ben het zat.', 'Mijn vrienden vragen waarom mijn vader of moeder nooit komt. Wat moet ik zeggen?']);
  const antw = [{l:'Sorry. Ik ga het beter doen ❤️', n:4, sim:true, reactie:'We zien wel.'}, {l:'Ik doe dit ook voor jou', n:-3, reactie:'Ja hoor.'}, {l:'Doe niet zo dramatisch', n:-10, reactie:'Laat maar. 🙄'}];
  if (kindLeeftijd(k) >= EIGEN_TELEFOON) appje(k, tekst, '😠', antw);
  else if (!S.wachtEv) S.wachtEv = {soort:'prive', tekst:`${k.naam} is boos: "${tekst}"`, opts:antw.map(a => ({l:a.l, f(){ zetBand(k, a.n); return a.reactie; }}))};
}
function scoorde(k){
  const sz = k.vb && k.vb.sz, L = sz && sz.laatste; if (!L || !L.g || k.scoorde === `${sz.jaar}-${sz.wed}`) return false;
  k.scoorde = `${sz.jaar}-${sz.wed}`;
  if (kindInfo(k).bijJou){ wk().tekst.push(`${k.naam} komt thuis met modder tot aan de oren: "Ik heb gescoord!"`); zetBand(k, 1); return true; }
  const tekst = kindLeeftijd(k) >= EIGEN_TELEFOON ? `IK HEB GESCOORD!! ${L.g > 1 ? `${L.g} keer!! ` : ''}⚽🔥` : `${k.naam} heeft vandaag gescoord bij de ${sz.team}! ${g(k).Hij} wilde dat jij het als eerste wist.`;
  appje(k, tekst, '⚽', [{l:'Wauw!! Zo trots op je! 🔥', n:3, moraal:2, sim:true, reactie:'😁😁😁'}, {l:'Mooi zo 👍', n:1}]);
  return true;
}
function mis(k){
  appje(k, pick(['Wanneer kom je weer? 🥺', 'Ik mis je.', 'Kun je in de vakantie komen?', 'Kijk, mijn nieuwe kamer! 📸']), '💬', [
    {l:'Ik mis jou ook! Snel ❤️', n:3, sim:true, reactie:'❤️'}, {l:'Ik bel je vanavond', n:2}, {l:'Druk nu, later', n:-2}]);
}

/* ---------- elke week ---------- */
export function kinderenWeek(eerste){
  const lijst = kinderen(); if (!lijst.length || !S.sp) return;
  lijst.forEach(vul);
  if (eerste) return;
  const f = weekFactor(); let somberheid = 0, gebeurd = false;
  for (const k of lijst){
    const i = kindInfo(k);
    k.gezien = (k.gezien || 0) + 1;
    // de band: bij jou groeit hij, om het weekend houdt hij redelijk stand, ver weg zakt hij
    let d;
    if (i.bijJou) d = k.band < 80 ? 1 : 0;
    else if (i.volwassen) d = -.8 - (k.gezien > 10 ? 1 : 0);
    else if (i.zelfdeLand) d = -.6 - (k.gezien > 8 ? .8 : 0);
    else d = -1.5 - (k.gezien > 6 ? 1 : 0);
    if (i.fase === 'tiener' && rnd() < .1) d -= 2; // (pubers)
    zetBand(k, d * f);
    if (k.belofte > 0 && --k.belofte === 0){ zetBand(k, -12); wk().tekst.push(`Je had ${k.naam} beloofd langs te komen. Het is er niet van gekomen. ${g(k).Hij} is erg teleurgesteld.`); }
    if (k.band < 25) somberheid++;
    else if (k.band >= 85 && rnd() < .08) mod('moraal', 1);
    checkJarigApp(k);
    verjaardag(k);
    if (!gebeurd && kindLeeftijd(k) >= 6 && kindLeeftijd(k) < VOLWASSEN && rnd() < .5) gebeurd = scoorde(k);
  }
  if (somberheid){ mod('moraal', -Math.min(2, somberheid)); if (rnd() < .15){ const k = pick(lijst.filter(k => k.band < 25)); wk().tekst.push(k.band < 10 ? `${k.naam} wil je niet meer spreken. Dat doet meer pijn dan een verloren finale.` : `Het zit niet goed tussen jou en ${k.naam}. Je ligt er wakker van.`); } }
  // af en toe iets bijzonders (hooguit één per week)
  if (gebeurd || rnd() > .12) return;
  const k = pick(lijst), i = kindInfo(k), lft = kindLeeftijd(k);
  const kansen = [];
  if (lft >= 4 && lft <= 12 && !S.wachtEv) kansen.push(() => { S.wachtEv = schoolEvent(k); });
  if (!i.zelfdeLand && !i.bijJou && lft >= 5 && lft < VOLWASSEN && !S.wachtEv && !k.belofte) kansen.push(() => { S.wachtEv = verWegEvent(k); });
  if (lft >= 13 && lft < VOLWASSEN && k.band < 55) kansen.push(() => tienerBoos(k));
  if (!i.bijJou && lft >= 8 && lft < 17 && k.band >= 65 && !S.wachtEv) kansen.push(() => { S.wachtEv = wilBijJouEvent(k); });
  if (!i.bijJou && lft >= EIGEN_TELEFOON && lft < VOLWASSEN && k.gezien > 3) kansen.push(() => mis(k));
  if (kansen.length) pick(kansen)();
}
