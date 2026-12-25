import { S, mod, seizoenLabel } from '../../core/state.js';
import { clamp, pick, rnd, shuffle, randInt } from '../../core/utils.js';
import { kindNamenLand } from '../../data/voornamen-land.js';
import { ouders, oudersLand, oudersVer } from './familie.js';
import { isSpeler } from './rol.js';

/* ===================== Broer of zus ===================== */
// Je ouders kunnen nog een kind krijgen. Dat gebeurt gewoon of niet: jij vraagt er niet om, ze vertellen het je (KANS per week).
// Ben je ouder dan 25, dan kan het alleen nog adoptie zijn (zelden). Hooguit MAX_BRZUS.
// sp.brzus = [{naam, jongen, jaar (geboortejaar), band, adoptie?, gehad:[id's van gebeurtenissen]}]
// sp.brZw = {weken, adoptie, jongen} (op komst)
export const MAX_BRZUS = 2;
export const brzussen = () => (S.sp && S.sp.brzus) || [];
export const brzusLeeftijd = k => Math.max(0, S.jaar - k.jaar);
// De kans per week: de eerste het vaakst, een tweede wat minder, en na je 25e zelden (adoptie)
const kans = () => brzussen().length >= MAX_BRZUS ? 0 : S.sp.leeftijd > 25 ? .0008 : brzussen().length ? .0015 : .004;
const adoptieNu = () => S.sp.leeftijd > 25;
// [broertje|zusje] kiest de vorm voor een jongen of een meisje, {n} wordt de naam
const zin = (t, k) => t.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, a, b) => k.jongen ? a : b).replace(/\{n\}/g, k.naam || '');
export const brzusWoord = k => zin(brzusLeeftijd(k) < 13 ? '[broertje|zusje]' : '[broer|zus]', k);
const band = (k, d) => { k.band = clamp(k.band + d, 0, 100); };
const ouderBand = d => { const o = ouders(); o.band = clamp(o.band + d, 0, 100); };

/* ----- Op komst ----- */
function opKomst(){ const adoptie = adoptieNu(); S.sp.brZw = {weken:adoptie ? randInt(12, 20) : 28, adoptie, jongen:rnd() < .5}; }
function nieuwsEvent(){
  if (S.sp.brZw.adoptie) return {soort:'prive', tekst:'Je ouders willen je iets vertellen. "We denken er al heel lang over na," zegt je moeder. "We gaan een kind adopteren!"', opts:[
    {l:'Ze allebei een dikke knuffel geven', sim:true, f(){ ouderBand(6); mod('moraal', 5); return 'Je moeder huilt een beetje. Je vader ook, maar hij zegt dat het door de ui komt.'; }},
    {l:'"Dat is wel even wennen..."', f(){ ouderBand(-1); mod('focus', 1); return '"Dat snappen we," zegt je vader. Die avond lig je in bed en denk je: eigenlijk best leuk.'; }}]};
  return {soort:'prive', tekst:'Je ouders willen je iets vertellen. Je moeder pakt je hand vast. "Je wordt grote [broer|zus]!"'.replace(/\[([^|]*)\|([^\]]*)\]/, S.sp.vrouw ? '$2' : '$1'), opts:[
    {l:'Ze allebei een dikke knuffel geven', sim:true, f(){ ouderBand(6); mod('moraal', 5); return 'Je moeder huilt een beetje. Je vader ook, maar hij zegt dat het door de ui komt.'; }},
    {l:'"Dat is wel even wennen..."', f(){ ouderBand(-1); mod('focus', 1); return '"Dat snappen we," zegt je vader. Die avond lig je in bed en denk je: eigenlijk best leuk.'; }}]};
}
function komst(z){
  const sp = S.sp, gebruikt = [sp.naam, ...brzussen().map(k => k.naam), ...(sp.kinderen || []).map(k => k.naam)];
  const namen = shuffle(kindNamenLand(z.jongen, oudersLand()).filter(n => !gebruikt.includes(n))).slice(0, 3), k0 = {jongen:z.jongen};
  const erbij = naam => { const lft = z.adoptie ? randInt(3, 8) : 0, k = {naam, jongen:z.jongen, jaar:S.jaar - lft, band:60, gehad:[], ...(z.adoptie ? {adoptie:true} : {})};
    (sp.brzus = sp.brzus || []).push(k); sp.brZw = null; mod('moraal', 8); ouderBand(4);
    S.car.hist.push(`${seizoenLabel()}: ${zin(z.adoptie ? '[broertje|zusje] {n} geadopteerd' : '[broertje|zusje] {n} geboren', k)}`); return k; };
  if (z.adoptie){ const naam = namen[0]; return {soort:'prive', tekst:zin('Het is zover: je nieuwe [broertje|zusje] {n} komt vandaag thuis bij je ouders. [Hij|Zij] staat verlegen in de gang.', {...k0, naam}), opts:[
    {l:'Een bal meenemen en samen gaan voetballen', sim:true, f(){ const k = erbij(naam); band(k, 10); return zin('Na vijf minuten is {n} niet meer verlegen. Na tien minuten sta je met 3-0 achter.', k); }},
    {l:'Rustig samen een spelletje doen', f(){ const k = erbij(naam); band(k, 7); mod('focus', 2); return zin('{n} zegt bijna niks, maar wil wel naast jou op de bank zitten.', k); }}]}; }
  // (je ouders kiezen de naam: het is hun kind)
  const naam = namen[0], ver = oudersVer(), k1 = {...k0, naam};
  return {soort:'prive', tekst:zin(ver ? 'Je ouders bellen je met beeld. Je [broertje|zusje] is geboren! "[Hij|Zij] heet {n}," zegt je moeder trots.' : 'Je [broertje|zusje] is geboren! "[Hij|Zij] heet {n}," zegt je moeder trots.', k1), opts:ver ? [
    {l:'Naar het scherm zwaaien', sim:true, f(){ const k = erbij(naam); band(k, 5); return zin('{n} slaapt overal doorheen. Bij de eerste vrije dag vlieg je erheen.', k); }},
    {l:'Een cadeautje opsturen', f(){ const k = erbij(naam); band(k, 7); return zin('Een week later krijg je een foto: {n} met een knuffel die groter is dan [hijzelf|zijzelf].', k); }}] : [
    {l:zin('{n} even vasthouden', k1), sim:true, f(){ const k = erbij(naam); band(k, 8); return zin('Je houdt {n} vast alsof [hij|zij] van glas is.', k); }},
    {l:'Een mini-voetbalshirt geven', f(){ const k = erbij(naam); band(k, 6); return zin('Het shirt is nog veel te groot. {n} spuugt er meteen overheen.', k); }}]};
}

/* ----- Samen iets doen (1 per week) ----- */
export function brzusActieNaam(k){ const l = brzusLeeftijd(k); return oudersVer() ? 'Videobellen met {n}' : l < 4 ? 'Spelen met {n}' : l < 13 ? 'Voetballen met {n}' : 'Iets leuks doen met {n}'; }
export const brzusKnop = k => zin(brzusActieNaam(k), k);
const DOEN = {
  ver:['{n} laat via de telefoon al [zijn|haar] speelgoed zien. Eén voor één.', '{n} drukt per ongeluk de verbinding weg. Drie keer.'],
  klein:['Je bouwt een toren van blokken. {n} gooit hem om en lacht. Dat doen jullie twintig keer.', '{n} valt op je buik in slaap. Je durft een uur niet te bewegen.'],
  kind:['Je staat op doel en {n} mag schieten. Je duikt natuurlijk steeds de verkeerde kant op.', '{n} wil jouw schijnbeweging leren. Na een halfuur lukt het bijna.', 'Jullie voetballen tot het donker is. {n} heeft met 10-9 gewonnen, zegt [hij|zij].'],
  groot:['Jij en {n} gaan een hamburger eten en praten over vroeger.', 'Jullie gamen de hele avond. {n} wint alles en laat dat merken.', '{n} vertelt je iets wat jullie ouders nog niet weten. Je belooft niks te zeggen.'],
};
export function brzusActie(i){
  const k = brzussen()[i], w = S.week; if (!k || !w || w.brzus) return; const l = brzusLeeftijd(k), ver = oudersVer() && l < 18;
  w.brzus = true; band(k, ver ? 4 : 7); mod('moraal', ver ? 2 : 3); if (!ver && l >= 4 && l < 13) mod('fit', -1);
  w.tekst.push(zin(pick(DOEN[ver ? 'ver' : l < 4 ? 'klein' : l < 13 ? 'kind' : 'groot']), k));
}

/* ----- Gebeurtenissen, passend bij de leeftijd (elke gebeurtenis één keer per broer of zus) ----- */
const EV = [
  {id:'stap', van:1, tot:1, tekst:'{n} trekt zich op aan de bank en kijkt jou aan. Gaat [hij|zij] lopen?', opts:[
    ['Je armen wijd houden', 6, 5, 0, 'Eén stap. Twee. Drie! {n} valt in je armen en iedereen juicht harder dan bij jouw laatste goal.'],
    ['Snel filmen', 3, 3, 0, 'Het staat erop! Je ouders sturen het filmpje naar de hele familie.']]},
  {id:'woord', van:1, tot:3, tekst:'{n} wijst naar de tv, waar jouw wedstrijd wordt herhaald, en zegt: "Bal!"', opts:[
    ['Het nog tien keer laten zeggen', 5, 4, 0, '"Bal! Bal! Bal!" Je moeder had liever "mama" gehoord.'],
    ['{n} een kleine bal geven', 6, 3, 0, 'De bal gaat mee naar bed. En in bad. En naar opa en oma.']]},
  {id:'tekening', van:3, tot:6, tekst:'{n} heeft een tekening van jou gemaakt. Je hebt drie benen en een heel groot hoofd.', opts:[
    ['In je kluisje bij de club hangen', 7, 4, 0, 'Je teamgenoten vinden hem prachtig. Vooral dat derde been.'],
    ['Thuis op de koelkast hangen', 4, 2, 0, '{n} is apetrots en begint meteen aan de volgende.']]},
  {id:'training', van:5, tot:8, tekst:'{n} heeft vandaag voor het eerst voetbaltraining en is best zenuwachtig.', opts:[
    ['Langs de lijn gaan staan', 8, 5, -2, '{n} zwaait elke minuut naar je. De trainer vraagt of jij alsjeblieft even wilt weggaan.'],
    ['Een berichtje sturen met tips', 4, 2, 0, '"Kijk omhoog en heb plezier." {n} leest het drie keer voor.']]},
  {id:'mascotte', van:5, tot:10, tekst:'De club zoekt kinderen die met de spelers het veld op lopen. {n} wil maar één ding: jouw hand vasthouden.', opts:[
    ['Regelen!', 9, 7, 0, 'Jullie lopen samen het veld op. {n} knijpt je hand bijna fijn. Dit vergeten jullie nooit meer.'],
    ['Beloven dat het later een keer mag', -3, 0, 2, '{n} knikt dapper, maar je ziet een traan.']]},
  {id:'spreekbeurt', van:7, tot:12, tekst:'{n} houdt een spreekbeurt over jou en vraagt of je in de klas wilt komen.', opts:[
    ['Komen, met een tas vol shirts', 9, 5, -2, 'De hele klas gilt. {n} krijgt een 10 en is een week lang de populairste van de school.'],
    ['Een filmpje opnemen voor de klas', 5, 3, 0, 'De juf laat het filmpje drie keer zien. {n} krijgt een 9.']]},
  {id:'school', van:8, tot:12, tekst:'Op school geloven ze niet dat jij familie bent van {n}. [Hij|Zij] komt boos thuis.', opts:[
    ['{n} zelf van school ophalen', 8, 4, -1, 'Je staat bij het hek. Het hele schoolplein valt stil. {n} loopt heel langzaam naar je toe.'],
    ['Zeggen dat het niet uitmaakt', 3, 1, 0, '"Jij weet het en ik weet het," zeg je. {n} denkt na en knikt.']]},
  {id:'foto', van:13, tot:17, tekst:'{n} heeft een oude foto van jou online gezet. Je hebt er een beugel en een bloempotkapsel op.', opts:[
    ['Een nog ergere foto van {n} terugplaatsen', 5, 5, 0, 'Jullie volgers lachen zich rot. Je moeder vindt dat jullie allebei moeten stoppen.'],
    ['Vragen of de foto weg mag', -2, 0, 1, '"Oké dan," zegt {n}. Maar je teamgenoten hebben hem al uitgeprint.']]},
  {id:'stoppen', van:13, tot:18, tekst:'{n} wil stoppen met voetbal, maar durft het jou niet te zeggen. Je hoort het van je moeder.', opts:[
    ['Zeggen dat het helemaal oké is', 9, 3, 0, '{n} valt je om de nek. "Ik was zo bang dat je boos zou zijn." Volgende week begint [hij|zij] met muziekles.'],
    ['Vragen om het nog één seizoen te proberen', -5, 0, 1, '{n} haalt [zijn|haar] schouders op. Het blijft een beetje stil tussen jullie.']]},
  {id:'logeren', van:16, tot:30, tekst:'{n} staat voor je deur met een weekendtas. "Mag ik hier een paar dagen blijven?"', opts:[
    ['Natuurlijk, kom binnen', 9, 5, -2, 'Jullie kijken films tot diep in de nacht. Je koelkast is na twee dagen leeg.'],
    ['Eén nachtje dan, ik moet uitrusten', 2, 1, 2, '{n} slaapt op de bank en maakt de volgende ochtend ontbijt voor je.']]},
];
function brzusEvent(){
  const kand = []; for (const k of brzussen()){ const l = brzusLeeftijd(k); for (const e of EV) if (l >= e.van && l <= e.tot && !(k.gehad || []).includes(e.id) && !(oudersVer() && l < 16)) kand.push([k, e]); }
  if (!kand.length) return null; const [k, e] = pick(kand);
  return {soort:'prive', tekst:zin(e.tekst, k), opts:e.opts.map(([l, b, m, f, t], i) => ({l:zin(l, k), sim:i === 0, f(){ (k.gehad = k.gehad || []).push(e.id); band(k, b); if (m) mod('moraal', m); if (f) mod(f > 0 ? 'focus' : 'fit', f); return zin(t, k); }}))};
}
// Elke week (game/week.js), na de andere gebeurtenissen: er wordt er nooit een overschreven
export function brzusWeek(eerste){
  const sp = S.sp; if (!sp || !isSpeler() || eerste) return;
  for (const k of brzussen()){ if (k.band > 40) k.band = Math.max(40, k.band - .3); if (k.band >= 75 && rnd() < .15) mod('moraal', 1); }
  const z = sp.brZw; if (z && z.weken > 0) z.weken--;
  if (S.wachtEv || (S.fase === 'event' && S.ev)) return; // (is er al iets anders? dan volgende week)
  if (z){ if (z.weken <= 0) S.wachtEv = komst(z); return; }
  if (rnd() < kans()){ opKomst(); S.wachtEv = nieuwsEvent(); return; }
  if (rnd() < .06){ const e = brzusEvent(); if (e) S.wachtEv = e; }
}
