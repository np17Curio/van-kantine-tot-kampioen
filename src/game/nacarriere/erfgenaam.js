import { S, mod, ovr } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { HAAR, HUID, KAPSELS_V, KAPSEL_KEUZE } from '../../data/uiterlijk.js';
import { kindLeeftijd } from '../prive/gezin.js';
import { kindVoetbal } from '../prive/kindvoetbal.js';
import { vreemdeClub } from '../transfers/buitenland.js';
import { nieuwSpel } from '../speler/status.js';
import { roddel } from '../media/roddel.js';
import { stuurBericht } from '../telefoon.js';

/* ===================== Nieuw spel+: verder als je kind ===================== */
// Na je carrière (het eindscherm) kun je verder als je zoon of dochter, of (zonder kinderen) als een neefje of nichtje.
// Het kind begint als een nieuwe speler van 15 (de jaren tot dan worden overgeslagen) met jouw achternaam, iets van jouw
// talent (erfgoed in nieuwSpel: betere start, hoger plafond, een bekende naam) en een uiterlijk dat op jou lijkt.
// Maar een bekende naam is ook druk (sp.erfgenaam.druk, 0-100): de media vergelijken je, fans roepen dingen, oud-teamgenoten
// van je ouder beginnen erover. Je ouder blijft in de wereld: appt je (telefoon), zit op de tribune.
// De stamboom staat in S.dynastie: één regel per afgesloten generatie (naam, jaren, clubs, prijzen, goals).

const POS_VAN = {K:'KEEPER', V:'VERD', M:'MID', A:'SPITS'};
const STARTLEEFTIJD = 15;
const ECHT = /^(Kampioen|Beker|Landskampioen|Champions|Europa|Super|WK|EK|Wereld|Europees|Ballon|Topscorer|Gouden|Standbeeld|Rugnummer)/;

// Wie kun je kiezen? Je kinderen (de oudste eerst), anders een neefje en een nichtje
export function erfgenaamOpties(){
  if (!S || !S.sp) return [];
  const ks = (S.sp.kinderen || []).filter(k => k && k.naam);
  if (ks.length) return ks.slice().sort((a, b) => (a.jaar || 0) - (b.jaar || 0)).map(k => {
    const vb = kindVoetbal(k);
    return {soort:'kind', naam:k.naam, vrouw:!k.jongen, leeftijd:kindLeeftijd(k), jaar:k.jaar || S.jaar, talent:vb ? vb.talent : null, pos:vb ? vb.pos : null, kind:k};
  });
  // zonder kinderen: de familienaam leeft voort via je broer of zus
  return [{soort:'neef', naam:pick(['Sem', 'Daan', 'Milan', 'Noah', 'Finn', 'Luuk']), vrouw:false, leeftijd:STARTLEEFTIJD, jaar:S.jaar - STARTLEEFTIJD, talent:null, pos:null},
    {soort:'neef', naam:pick(['Lieke', 'Noor', 'Fenna', 'Jill', 'Sanne', 'Isa']), vrouw:true, leeftijd:STARTLEEFTIJD, jaar:S.jaar - STARTLEEFTIJD, talent:null, pos:null}];
}

// Wat je ouder bereikte (als het nieuwe spel begint, bestaan de oude clubs niet meer: daarom nu de namen opslaan)
function clubNaam(c, land){
  try { if (land && land !== S.land && land !== S.startLand){ const v = vreemdeClub(land, c.club); if (v) return v.n; } } catch (e){}
  return CLUBS[c.club] ? CLUBS[c.club].n : '?';
}
export function generatieVan(oud = S){
  const sp = oud.sp, C = oud.car || {}, eer = (oud.einde && oud.einde.eer) || [];
  const clubs = []; for (const c of C.clubs || []){ const n = clubNaam(c, c.land); if (!clubs.includes(n)) clubs.push(n); }
  const prijzen = (C.prijzen || []).filter(p => ECHT.test(p));
  return {gen:((oud.dynastie || []).length) + 1, naam:sp.naam, vrouw:!!sp.vrouw, pos:sp.pos, van:(C.clubs && C.clubs[0] && C.clubs[0].van) || oud.jaar, tot:oud.jaar,
    clubs:clubs.slice(0, 8), prijzen:prijzen.slice(0, 12), nPrijzen:prijzen.length, wed:C.wed || 0, g:C.g || 0, a:C.a || 0, maxOvr:C.maxOvr || ovr(sp),
    legende:eer.map(e => e.club), standbeeld:eer.some(e => e.soort === 'standbeeld'), caps:Object.values(C.int || {}).reduce((t, x) => t + (x.caps || 0), 0)};
}
// Hoe bekend was je ouder? 0 (een amateur) tot 100 (een wereldster met standbeeld)
export function roem(g){ return clamp(Math.round((g.maxOvr - 55) * 1.4 + g.nPrijzen * 3 + g.legende.length * 8 + (g.standbeeld ? 10 : 0) + Math.min(15, g.caps / 5)), 0, 100); }
// Het erfgoed: een paar punten extra op elke eigenschap, een hoger plafond, en al wat reputatie (een bekende naam)
export function erfgoedVoor(g, keuze){
  const r = roem(g), neef = keuze.soort === 'neef', talent = keuze.talent != null ? (keuze.talent - 50) / 10 : 0;
  const f = neef ? .5 : 1;
  return {attr:clamp(Math.round((r / 25 + talent * .6 + randInt(-1, 2)) * f), 0, 6), pot:clamp(Math.round((r / 25 + talent * .5 + randInt(-1, 2)) * f), 0, 5), rep:Math.round(r / 6 * f)};
}
const achternaam = naam => { const d = String(naam || '').trim().split(/\s+/); return d.length > 1 ? d.slice(1).join(' ') : d[0] || ''; };
function uiterlijkVan(ouder, vrouw){
  const u = (ouder && ouder.uiterlijk) || {};
  const huid = u.huid != null ? clamp(u.huid + pick([-1, 0, 0, 0, 1]), 0, HUID.length - 1) : randInt(0, HUID.length - 1);
  const haar = u.haar != null && u.haar !== HAAR.length - 1 && rnd() < .6 ? u.haar : randInt(0, HAAR.length - 2); // (niet grijs)
  const kapsel = vrouw ? pick(KAPSELS_V) : pick(KAPSEL_KEUZE.map(k => k[0]).filter(k => k !== 'kaal'));
  return {huid, haar, kapsel, schoen:randInt(0, 4)};
}

// Begin het nieuwe spel als dit kind (keuze uit erfgenaamOpties)
export function startErfgenaam(keuze){
  const oud = S, sp = oud.sp, g = generatieVan(oud), r = roem(g);
  const dynastie = [...(oud.dynastie || []), g];
  const neef = keuze.soort === 'neef', vrouw = !!keuze.vrouw;
  const rel = neef ? (sp.vrouw ? 'tante' : 'oom') : (sp.vrouw ? 'moeder' : 'vader');
  // wanneer begint het: als het kind 15 is (zit het daar al overheen, dan nu)
  // (is het kind al ouder, bijvoorbeeld na je jaren als trainer of clubeigenaar, dan begint het verhaal in het jaar dat het 15 was)
  const startJaar = (keuze.jaar != null ? keuze.jaar : oud.jaar - STARTLEEFTIJD) + STARTLEEFTIJD;
  const pos = keuze.pos && POS_VAN[keuze.pos] ? POS_VAN[keuze.pos] : pick(['SPITS', 'MID', 'MID', 'VERD', 'KEEPER']);
  const naam = `${keuze.naam} ${achternaam(sp.naam)}`.trim(), herkomst = {...(sp.herkomst || {geboren:'Nederland', vader:'Nederland', moeder:'Nederland'})};
  if (oud.land && !neef) herkomst.geboren = oud.land;
  const land = oud.startLand || oud.land || 'Nederland', slot = oud.slot || 1;
  const ouder = {naam:sp.naam, vrouw:!!sp.vrouw, rel, roem:r, maxOvr:g.maxOvr, g:g.g, a:g.a, wed:g.wed, nPrijzen:g.nPrijzen, clubs:g.clubs, legende:g.legende,
    leeftijd:Math.max(30, (sp.leeftijd || 35) + (startJaar - oud.jaar)), pos:sp.pos};
  nieuwSpel(naam, pos, herkomst, land, {leeftijd:STARTLEEFTIJD, vrouw, uiterlijk:uiterlijkVan(sp, vrouw), slot, erfgoed:erfgoedVoor(g, keuze), pers:[], vriend:{}});
  // het nieuwe spel loopt vanaf het jaar waarin het kind 15 is
  S.jaar = startJaar; if (S.car && S.car.clubs[0]) S.car.clubs[0].van = startJaar; if (S.sp.journey) S.sp.journey.jaar = startJaar;
  S.dynastie = dynastie;
  S.sp.erfgenaam = {ouder, gen:dynastie.length + 1, druk:clamp(25 + Math.round(r * .55), 20, 85), volgende:randInt(4, 7), gehad:[], sindsG:0, beter:false};
  const E = S.sp.erfgenaam;
  stuurBericht({van:ouderLabel(E), tekst:neef ? `Hé ${keuze.naam}! Je ${rel} hier. Ik hoorde dat je voor de selectiedagen gaat. Geniet ervan, en laat je niks wijsmaken door wie mijn naam kent.`
    : `Vandaag is het zover, ${keuze.naam}. Je eerste selectiedag. Ik ben zo trots. Speel je eigen spel, niet het mijne. Liefs, ${rel === 'vader' ? 'pa' : 'ma'}`, soort:'familie', icoon:ouder.vrouw ? '👩' : '👨',
    antw:[{l:'Dank je! Ik ga ervoor.', moraal:3, band:{wie:'ouders', n:3}}, {l:'Ik wil het zelf doen, zonder jouw naam.', moraal:1}]});
  if (r >= 40) roddel(`De ${vrouw ? 'dochter' : 'zoon'} van ${sp.naam} gaat voetballen`, `${naam} (15) begint aan de selectiedagen. "Het is een ander${vrouw ? '' : 'e'} ${vrouw ? 'speelster' : 'speler'}," zegt ${sp.naam}. Alle ogen zijn gericht op ${vrouw ? 'haar' : 'hem'}.`);
}

// ---------- tijdens het spelen ----------
export const isErfgenaam = () => !!(S && S.sp && S.sp.erfgenaam && S.sp.erfgenaam.ouder);
export const ouderLabel = E => { const o = E.ouder; return o.rel === 'vader' ? 'Papa' : o.rel === 'moeder' ? 'Mama' : `${o.rel === 'oom' ? 'Oom' : 'Tante'} ${String(o.naam).split(' ')[0]}`; };
const kindWoord = () => S.sp.vrouw ? 'dochter' : 'zoon';
const verwant = E => E.ouder.rel === 'vader' || E.ouder.rel === 'moeder' ? `de ${kindWoord()} van ${E.ouder.naam}` : `${S.sp.vrouw ? 'het nichtje' : 'het neefje'} van ${E.ouder.naam}`;
const druk = n => { const E = S.sp.erfgenaam; E.druk = clamp(E.druk + n, 0, 100); };
export const drukLabel = d => d >= 75 ? 'Enorm' : d >= 55 ? 'Hoog' : d >= 35 ? 'Merkbaar' : d >= 15 ? 'Laag' : 'Geen';
// Hoe sta je ervoor tegenover je ouder (goals, wedstrijden, klasse)?
export function vergelijking(){
  const E = S.sp.erfgenaam, o = E.ouder, C = S.car || {};
  return {g:[C.g || 0, o.g], wed:[C.wed || 0, o.wed], ovr:[C.maxOvr || ovr(S.sp), o.maxOvr], prijzen:[(C.prijzen || []).filter(p => ECHT.test(p)).length, o.nPrijzen]};
}

// Elke week (game/week.js): de druk loopt langzaam af (en sneller als het goed gaat), te veel druk kost moraal en focus;
// soms een appje van je ouder, en om de paar weken een moment waarop iemand je met je ouder vergelijkt
export function erfgenaamWeek(eerste){
  if (!isErfgenaam() || eerste) return;
  const sp = S.sp, E = sp.erfgenaam;
  druk(sp.vorm > .6 ? -2 : sp.vorm < -.6 ? 1 : -.6);
  if (E.druk >= 60) mod('moraal', -1);
  if (E.druk >= 80) mod('focus', -1);
  // beter dan je ouder? Een keer een groot moment
  if (!E.beter && (S.car.maxOvr || 0) > E.ouder.maxOvr && !S.wachtEv){ E.beter = true; S.wachtEv = beterEvent(E); return; }
  // appjes: na goals (trots) of zomaar
  const g = (S.ss && S.ss.g) || 0;
  if (g > E.sindsG && rnd() < .45) stuurBericht({van:ouderLabel(E), tekst:pick([`Wat een goal! Ik sprong op van de bank. ${g === 1 ? 'Je eerste van het seizoen!' : `Al ${g} dit seizoen.`}`, `Ik zag je goal. Die had ik zelf niet beter gemaakt. Echt niet.`, `Goal! De buren hoorden me juichen.`]), soort:'familie', icoon:E.ouder.vrouw ? '👩' : '👨'});
  else if (rnd() < .1){ // (elk appje met zijn eigen antwoorden: [tekst, warm antwoord, kort antwoord])
    const [tekst, warm, kort] = pick([['Goed slapen voor de wedstrijd, he. Dat vergat ik vroeger altijd.', 'Haha, ik lig om tien uur in bed. Beloofd!', 'Ik ben geen klein kind meer.'],
      ['Trek je niks aan van de kranten. Die schreven over mij ook onzin.', 'Dank je. Fijn om te horen dat jij dat ook had.', 'Ik lees ze toch niet.'],
      [`Zondag zit ik op de tribune. Ik zeg niks, beloofd.`, 'Leuk! Tot zondag ❤️', 'Als je maar echt niks zegt.'],
      ['Hoe gaat het op de training? Luistert de trainer naar je?', 'Goed! Hij geeft me steeds meer vertrouwen.', 'Laat me nou maar.']]);
    stuurBericht({van:ouderLabel(E), tekst, soort:'familie', icoon:E.ouder.vrouw ? '👩' : '👨', antw:[{l:warm, moraal:2, band:{wie:'ouders', n:2}}, {l:kort, moraal:-1, band:{wie:'ouders', n:-2}}]});
  }
  E.sindsG = g;
  // een vergelijkmoment (niet tijdens de selectiedagen of zonder club)
  if (S.selectie || sp.clubloos || S.wachtEv) return;
  if (--E.volgende > 0) return;
  E.volgende = randInt(6, 10);
  const ev = drukEvent(E); if (ev) S.wachtEv = ev;
}
// Op de tribune (voor het wedstrijdverslag): soms zit je ouder te kijken
export function ouderOpTribune(){
  if (!isErfgenaam() || !S.M || rnd() > .35) return null;
  const E = S.sp.erfgenaam, o = E.ouder;
  return pick([`${o.naam} zit op de tribune. De camera zoomt even in: ${o.vrouw ? 'ze' : 'hij'} steekt een duim op.`, `In het vak achter de dug-out zit ${o.naam}. Het publiek scandeert even ${o.vrouw ? 'haar' : 'zijn'} naam.`, `${o.naam} kijkt mee vanaf de tribune, met een sjaal van jouw club om.`]);
}

// ---------- de momenten ----------
const SOORTEN = ['journalist', 'fans', 'teamgenoot', 'ouder', 'record'];
function drukEvent(E){
  const o = E.ouder, sp = S.sp, v = vergelijking(), wie = verwant(E);
  const nog = SOORTEN.filter(s => !E.gehad.slice(-3).includes(s) && (s !== 'record' || v.g[0] >= Math.max(5, v.g[1] * .25)));
  const soort = pick(nog.length ? nog : SOORTEN.filter(s => s !== 'record')); E.gehad.push(soort); if (E.gehad.length > 8) E.gehad.shift();
  const titel = 'Een bekende naam';
  if (soort === 'journalist') return {soort:'verhaal', titel, beeld:'krant', tekst:`Een journalist houdt je staande na de training. "Je bent ${wie}. Hoe voelt het om altijd met ${o.vrouw ? 'haar' : 'hem'} vergeleken te worden?"`, opts:[
    {l:'"Ik ben trots op mijn ' + o.rel + ', maar ik ben mezelf."', f(){ druk(-6); mod('rep', 2); return `Een sterk antwoord. De krant kopt: "${sp.naam}: ik ben mezelf". Het voelt goed.`; }},
    {l:'"Vraag maar aan mijn ' + o.rel + '." en doorlopen', f(){ druk(4); mod('rep', -1); return 'De journalist schrijft dat je kortaf was. "Net zo eigenwijs als ' + (o.vrouw ? 'mama' : 'papa') + '," staat er in de krant.'; }},
    {l:'Een grapje maken: "Ik heb betere benen."', f(){ if (rnd() < .6){ druk(-4); mod('moraal', 3); return 'Het hele land lacht mee. Zelfs je ' + o.rel + ' deelt het fragment.'; } druk(3); return 'Het grapje valt verkeerd. Fans van je ' + o.rel + ' vinden het respectloos.'; }}]};
  if (soort === 'fans') return {soort:'verhaal', titel, beeld:'foto', tekst:`Bij een uitwedstrijd hangt een spandoek: "${String(sp.naam).split(' ')[0].toUpperCase()} = NOOIT ZO GOED ALS ${String(o.naam).split(' ')[0].toUpperCase()}". De thuisfans fluiten bij elke balaanraking van je.`, opts:[
    {l:'Het gebruiken als brandstof', f(){ if (rnd() < .55){ druk(-8); mod('vert', 4); return 'Je speelt met een vuur dat je trainer nog niet kende. Na afloop loop je langs het spandoek en wijs je naar je naam op je rug.'; } druk(5); mod('moraal', -3); return 'Je wilt te graag en forceert alles. Het lukt niet. Het spandoek hangt er na afloop nog steeds.'; }},
    {l:'Het negeren en je werk doen', f(){ druk(-3); return 'Je speelt een degelijke wedstrijd. Het spandoek verdwijnt na rust. Niemand had het over je naam.'; }},
    {l:'Een handkusje naar het vak geven', f(){ druk(-2); mod('rep', 3); if (rnd() < .3){ mod('vert', -3); return 'De fans gaan los, de scheidsrechter vindt het provoceren. Je trainer is niet blij.'; } return 'Het vak ontploft van woede, de rest van het stadion lacht. Een beeld dat overal rondgaat.'; }}]};
  if (soort === 'teamgenoot') { const n = pick(['Ronald', 'Marco', 'Dennis', 'Kevin', 'Patrick', 'Edwin', 'Sanne', 'Daphne']);
    return {soort:'verhaal', titel, beeld:'handdruk', tekst:`${n}, ooit een teamgenoot van je ${o.rel}, is nu assistent bij je club. "Je ${o.rel} zou die bal nooit zo gespeeld hebben," zegt ${n} op de training. "Maar goed, jij bent jij."`, opts:[
      {l:'Om advies vragen: hoe deed mijn ' + o.rel + ' het?', f(){ mod('vert', 4); druk(2); sp.a.pas = Math.min(99, (sp.a.pas || 50) + 1); return `${n} vertelt een uur lang verhalen en geeft je een paar trucjes. +1 passen. Maar het gevoel dat je in iemands schaduw staat, wordt er niet kleiner op.`; }},
      {l:'"Ik speel mijn eigen spel."', f(){ druk(-5); if (rnd() < .5){ mod('vert', -2); return `${n} trekt een wenkbrauw op. Een beetje brutaal, vindt de staf.`; } return `${n} lacht. "Precies wat je ${o.rel} ook altijd zei."`; }}]}; }
  if (soort === 'ouder') return {soort:'prive', titel, beeld:'telefoon', tekst:`Je ${o.rel} belt na de wedstrijd. ${o.vrouw ? 'Ze' : 'Hij'} heeft alles gezien en heeft "een paar puntjes". Het gesprek duurt al twintig minuten.`, opts:[
    {l:'Luisteren en de tips aannemen', f(){ mod('focus', 4); druk(3); return 'Je ' + o.rel + ' heeft gelijk over je positie bij hoekschoppen. Irritant, maar handig.'; }},
    {l:'Zeggen dat het zo genoeg is', f(){ druk(-6); mod('moraal', 2); if (S.sp.ouders) S.sp.ouders.band = clamp((S.sp.ouders.band ?? 70) - 4, 0, 100); return `Het blijft even stil. "Je hebt gelijk," zegt je ${o.rel}. "Ik moet je je eigen weg laten gaan." Het lucht op.`; }},
    {l:'Voorstellen om samen een keer te trainen', f(){ mod('moraal', 4); druk(-2); const k = pick(['afw', 'drib', 'pas']); sp.a[k] = Math.min(99, (sp.a[k] || 50) + 1); return `Op het oude veldje achter het huis. Je ${o.rel} is trager geworden, maar die ene beweging kan ${o.vrouw ? 'ze' : 'hij'} nog. +1 ${k === 'afw' ? 'afwerken' : k === 'drib' ? 'dribbelen' : 'passen'}.`; }}]};
  // record: je komt in de buurt van de cijfers van je ouder
  return {soort:'verhaal', titel, beeld:'trofee', tekst:`Een statisticus rekent het uit: je hebt nu ${v.g[0]} goals in je carrière. Je ${o.rel} maakte er ${v.g[1]}. De krant schrijft: "${v.g[0] >= v.g[1] ? 'Het record van thuis is gebroken!' : `Nog ${v.g[1] - v.g[0]} te gaan.`}"`, opts:[
    {l:'"Dat record is van ons allebei."', f(){ druk(-5); mod('rep', 2); return 'Een mooie quote. Je ' + o.rel + ' stuurt een hartje.'; }},
    {l:'"Ik ga er veel overheen."', f(){ druk(3); mod('vert', 2); mod('rep', 1); return 'Grote woorden. Iedereen gaat het nu bijhouden.'; }}]};
}
function beterEvent(E){
  const o = E.ouder;
  return {soort:'hoogtepunt', titel:'Uit de schaduw', beeld:'trofee', tekst:`Je klasse (${S.car.maxOvr}) is nu hoger dan je ${o.rel} ooit was (${o.maxOvr}). De kranten noemen je niet meer "${verwant(E)}". Ze noemen je ${o.vrouw ? 'moeder' : 'vader'} nu "de ${o.rel} van ${S.sp.naam}".`, opts:[
    {l:'Je ' + o.rel + ' bellen', f(){ E.druk = Math.max(0, E.druk - 30); mod('moraal', 8); stuurBericht({van:ouderLabel(E), tekst:'Ik zei het toch. Beter dan ik. Ik heb het ingelijst, dat krantenstuk.', soort:'familie', icoon:o.vrouw ? '👩' : '👨'}); return `Je ${o.rel} neemt meteen op en zegt eerst niks. Dan: "Dat wist ik al toen je 6 was."`; }},
    {l:'Het stil vieren', f(){ E.druk = Math.max(0, E.druk - 25); mod('moraal', 5); return 'Je kijkt even naar de krant, glimlacht, en gaat trainen. Er valt een last van je schouders.'; }}]};
}
