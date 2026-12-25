import { S, mod } from '../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../core/utils.js';
import { isVrouw, pa, partnerVrouw, vr as vw } from '../core/geslacht.js';
import { stuurBericht, telefoon, registreerActie } from './telefoon.js';
import { UIT_EXTRA } from '../data/appjes-extra.js';
import { bijJou as vriendBijJou, vriendActief, vriendClubNaam, vriendContact, vriendGeblesseerd, vriendGestopt, zetBand as zetVriendBand } from './speler/journey.js';
import { mijnAgent } from './transfers/zaakwaarnemer.js';
import { kandidaatClubs } from './transfers/transfers.js';
import { isActief, maatBlessure, naamVan, samen } from './team/maten.js';
import { band as kkBand, zetBand as kkZetBand } from './team/kleedkamer.js';
import { selectie } from './competitie/spelers.js';
import { ouders, woontBijOuders } from './prive/familie.js';
import { passendeAppjes, pastBijWonen } from './prive/partner-huur.js';
import { modArgwaan } from './prive/argwaan.js';
import { flirt, flirts, hervatBlok, hervatFlirt, modGevoel } from './prive/flirt.js';
import { exBelReactie, exGeblokt, exReactie, exStartBand, exVriend, exWrok, zetExVriend } from './prive/exen.js';
import { belKind, EIGEN_TELEFOON, kindContacten, kindInfoNaam, VOLWASSEN } from './prive/kinderen.js';
import { kindLeeftijd } from './prive/gezin.js';
import { isSpeler, perRol, rol } from './prive/rol.js';
import { AANTAL_RONDES, CLUBS } from '../data/gegevens.js';

/* ===================== Zelf appen en bellen: iedereen in je telefoon ===================== */
// Naast je flirt (flirt.js) kun je ook je beste vriend, je partner, je ouders, je zaakwaarnemer, je maten, je kinderen
// (kinderen.js: kindContacten/belKind) en een ex zelf een appje sturen of bellen.
// Hooguit APP_MAX appjes per contact per week, en één keer bellen per contact per week.
// Opslag: S.sp.contact = {wk:'jaar-ronde', app:{van:n}, bel:{van:true}, band:{van:n} (band met wie geen eigen veld heeft), geldJaar}

const APP_MAX = 2;
const sleutel = () => `${S.jaar}-${S.ronde}`;
function st(){
  const sp = S.sp, s = sp.contact || (sp.contact = {wk:null, app:{}, bel:{}, band:{}});
  if (!s.band) s.band = {};
  if (s.wk !== sleutel()){ s.wk = sleutel(); s.app = {}; s.bel = {}; }
  return s;
}

/* ---------- wie staat er in je telefoon? ---------- */
// [{van, soort:'vriend'|'partner'|'ouders'|'agent'|'maat'|'kind'|'ex', icoon, app, bel}]
export function contacten(){
  const sp = S && S.sp; if (!sp) return [];
  const l = [], gezien = new Set();
  const voeg = (van, soort, icoon, x = {}) => {
    if (!van || gezien.has(van)) return;
    try { if (flirt(van)) return; } catch {} // (een flirt heeft zijn eigen chat: flirt.js)
    gezien.add(van); l.push({van, soort, icoon, app:true, bel:true, ...x});
  };
  const r = sp.relatie; if (r && !r.uit && r.naam) voeg(r.naam, 'partner', '❤️');
  const v = sp.vriend; try { if (v && v.voornaam && vriendContact()) voeg(v.voornaam, 'vriend', '🤝'); } catch {}
  voeg('Mam', 'ouders', '👩'); voeg('Pap', 'ouders', '👨');
  try { for (const k of kindContacten() || []) if (k && k.van) voeg(k.van, 'kind', k.icoon || '🧒', {app:!!k.app, bel:k.bel !== false, kan:k.kan !== false}); } catch {}
  try { if ((sp.leeftijd || 0) >= 17 || (sp.agent && sp.agent.wie)) voeg(mijnAgent().n, 'agent', '💼'); } catch {}
  for (const m of (S.maten && S.maten.lijst) || []) voeg(naamVan(m), 'maat', '⚽', {maat:m.id});
  const ber = (S.telefoon && S.telefoon.berichten) || [];
  // teamgenoten die je ooit appten (groepjes.js: je concurrent, iemand uit je groepje)
  for (const b of ber) if (b.soort === 'team' && b.van && b.van !== 'Teamgroep') voeg(b.van, 'maat', b.icoon || '⚽');
  // je ex-partners (ook als het eerst een flirt was): die weten nog wat er gebeurde (exen.js). Een ex die je blokkeerde zie je alleen als jullie al een gesprek hadden.
  // (een oud flirt-contact dat nooit je partner was loopt via 'Weer contact zoeken' in flirt.js)
  // ook de andere ouder van je kinderen (ook na een affaire): met die kun je over de kinderen appen, flirten of het weer proberen
  const kidsVan = naam => (sp.kinderen || []).filter(k => k.ouder === naam).map(k => k.naam);
  const exNamen = [...new Set([...(sp.exen || []), ...(sp.kinderen || []).map(k => k.ouder).filter(Boolean)])];
  for (const naam of exNamen){
    if (r && !r.uit && r.naam === naam) continue;
    const blok = exGeblokt(naam), kids = kidsVan(naam);
    if (!blok || ber.some(b => b.van === naam)) voeg(naam, 'ex', kids.length ? (partnerVrouw() ? '👩' : '👨') : '💔', {...(blok ? {app:false, bel:false, blok:true} : {}), kids});
  }
  return l;
}
export const contact = van => contacten().find(c => c.van === van) || null;
export const isContact = van => !!contact(van);

/* ---------- de band met iemand ---------- */
// Een maat: nog in jouw team (samen), bij een andere club (elders), of gestopt (met een nieuwe rol). Teamgenoten die je ooit appten (zonder maat-id) tellen als "in je team".
// Teamgenoten in je contacten die nu bij jouw club spelen (telefoon-bronnen.js: zij appen je ook zelf)
export const teamgenotenOpApp = () => contacten().filter(c => c.soort === 'maat' && metJou(c) && !eruit(c)); // (wie geblesseerd is, appt niet over de training of zaterdag)
// Ligt je vriend of (oud-)ploegmaat er met een blessure uit? Dan geen appjes over wedstrijden en trainingen, wel over het herstel
const eruit = c => c.soort === 'vriend' ? vriendGeblesseerd() : c.soort === 'maat' && c.maat != null && maatBlessure(c.maat);
const NIET_GEBLESSEERD = {vriend:['extra', 'rijden', 'opstelling', 'succes', 'club', 'kijken', 'karten'], maat:['drinken', 'nieuweClub', 'trainerElders', 'duel', 'trainer', 'afwerken', 'compliment', 'bus', 'tips', 'steun', 'wedden']};
const HERSTEL = {l:'🩹 Vragen hoe het herstel gaat', als:c => eruit(c), jij:['Hoe gaat het met je blessure? Doe je rustig aan?', 'Sterkte met je herstel! Kan ik iets voor je doen? 🙏'],
  re:[['Gaat wel.', 'Langzaam.'], ['Elke week een beetje beter 💪 Lief dat je het vraagt!', 'Het duurt lang, maar ik kom sterker terug 🙌']], band:[2, 4], moraal:1};
const past = (c, k, o) => (!o.als || o.als(c)) && !(eruit(c) && (NIET_GEBLESSEERD[c.soort] || []).includes(k));
const jong = () => ((S.sp && S.sp.leeftijd) || 18) < 18;
const metJou = c => { const m = maatVan(c); return isSpeler() && (m ? samen(m) : true); };
const maatElders = c => { const m = maatVan(c); return !!(m && isActief(m) && !(isSpeler() && samen(m))); };
const maatGestopt = c => { const m = maatVan(c); return !!(m && !isActief(m)); };
const maatClub = c => { const m = maatVan(c); return (m && m.clubNaam) || 'je nieuwe club'; };
const maatClubWoord = c => { const m = maatVan(c); return m && m.clubNaam ? m.clubNaam : 'jullie'; };
const maatRol = c => { const m = maatVan(c); return !m ? '' : m.rol === 'trainer' ? `trainer van ${m.rolClubNaam || 'een club'}` : m.rol === 'jeugdtrainer' ? 'jeugdtrainer' : m.rol === 'analist' ? 'analist op tv' : m.rol === 'assistent' ? 'assistent-trainer' : 'oud-voetballer'; };
const maatVan = c => c.maat != null ? ((S.maten && S.maten.lijst) || []).find(m => m.id === c.maat) || null : null;
const kindVan = c => (S.sp.kinderen || []).find(k => k.naam === c.van) || null;
const teamSleutel = van => van.replace(/^\S+\.\s+/, '');
const inSelectie = n => { try { return !S.sp.clubloos && S.sp.club != null && selectie(S.sp.club).some(x => x.n === n); } catch { return false; } };
const STANDAARD = {agent:60, ex:30, kind:70, maat:50};
function bandVan(c){
  const sp = S.sp;
  if (c.soort === 'vriend') return sp.vriend ? (sp.vriend.band ?? 60) : 0;
  if (c.soort === 'partner') return sp.relatie ? (sp.relatie.band ?? 50) : 0;
  if (c.soort === 'ouders') return ouders().band;
  if (c.soort === 'maat'){ const m = maatVan(c); if (m) return samen(m) ? kkBand(m.n) : (m.band ?? 50); const n = teamSleutel(c.van); if (inSelectie(n)) return kkBand(n); }
  if (c.soort === 'kind'){ const k = kindVan(c); if (k && typeof k.band === 'number') return k.band; }
  return st().band[c.van] ?? standaard(c);
}
// een ex begint koeler naarmate er meer wrok is (exen.js)
const standaard = c => c.soort === 'ex' ? exStartBand(c.van) : STANDAARD[c.soort] ?? 50;
function zetBandC(c, n){
  if (!n) return;
  if (n > 0 && bandVan(c) >= 80) n = Math.ceil(n / 2); // (een al hele goede band groeit langzamer)
  const sp = S.sp;
  if (c.soort === 'vriend'){ if (sp.vriend) zetVriendBand(n); return; }
  if (c.soort === 'partner'){ if (sp.relatie) sp.relatie.band = clamp((sp.relatie.band ?? 50) + n, 0, 100); return; }
  if (c.soort === 'ouders'){ const o = ouders(); o.band = clamp(o.band + n, 0, 100); return; }
  if (c.soort === 'maat'){
    const m = maatVan(c);
    if (m){ m.band = clamp(Math.round((m.band ?? 50) + n), 0, 100); if (samen(m)) kkZetBand(m.n, n); return; }
    const k = teamSleutel(c.van); if (inSelectie(k)){ kkZetBand(k, n); return; }
  }
  if (c.soort === 'kind'){ const k = kindVan(c); if (k && typeof k.band === 'number'){ k.band = clamp(k.band + n, 0, 100); return; } }
  const s = st(); s.band[c.van] = clamp((s.band[c.van] ?? standaard(c)) + n, 0, 100);
}
// warm (1) of koel (0)
const DREMPEL = {vriend:25, partner:35, ouders:35, maat:40, agent:40, kind:30, ex:45};
const warm = c => bandVan(c) >= (DREMPEL[c.soort] ?? 40) ? 1 : 0;

// Antwoorden op een vervolgvraag: band via deze actie (telefoon.js kent alleen vriend/partner/ouders, en clamp't op 0-100)
registreerActie('contact', (b, a) => { const c = contact(a.contact && a.contact.van); if (c){ zetBandC(c, a.contact.n || 0); gesproken(c.van); } });

/* ---------- lang niks van je gehoord: dan appen ze zelf ---------- */
// S.sp.contactLaatst[van] = weeknummer waarop je die persoon voor het laatst appte, belde of antwoordde.
// Je ouders (na 4 weken) en de moeder of vader van je kinderen (na 5 weken) appen je dan zelf, met antwoorden.
const weekNu = () => S.jaar * AANTAL_RONDES + S.ronde;
const laatst = () => S.sp.contactLaatst || (S.sp.contactLaatst = {});
function gesproken(van){ if (S && S.sp && van) laatst()[van] = weekNu(); }
const stilSinds = van => { const l = laatst(); if (l[van] == null) l[van] = weekNu(); return weekNu() - l[van]; };
const kidsBandN = (namen, n) => { for (const k of S.sp.kinderen || []) if (namen.includes(k.naam) && typeof k.band === 'number') k.band = clamp(k.band + n, 0, 100); };
registreerActie('stil', (b, a) => { const s = a.stil || {}; const c = contact(s.van); if (c){ zetBandC(c, s.n || 0); gesproken(c.van); } if (s.kids) kidsBandN(s.kids, s.k || 0); });
// (niet twee keer achter elkaar hetzelfde appje)
const anders = (van, l) => { const o = laatst(), k = "t:" + van, v = l.filter(t => t !== o[k]), x = pick(v.length ? v : l); o[k] = x; return x; };
const stilAntw = (van, l, n, extra = {}) => ({l, actie:'stil', stil:{van, n, ...extra}});

function oudersAppen(c){
  const w = warm(c), pap = c.van === 'Pap';
  const tekst = pap ? anders(c.van, w ? ['Hé! Je moeder zit te zeuren dat je nooit belt 😂 Alles goed daar?', perRol('Zag je laatste wedstrijd. Mooi gespeeld! Bel je ons eens? ⚽', 'Zag je ploeg zaterdag. Goed gecoacht, jongen! Bel je ons eens? ⚽', 'Je club stond in de krant! Je moeder heeft het uitgeknipt 😄 Bel je eens?'), 'Hoi. Lang niks gehoord. Alles goed met je?']
      : ['Leef je nog? Je moeder maakt zich zorgen.', 'We horen niks meer van je. Alles in orde?', 'Even een berichtje van je vader. Laat je eens wat horen.'])
    : anders(c.van, w ? ['Hoi lieverd! Lang niks gehoord. Alles goed daar? ❤️', 'We missen je! Kom je binnenkort eens eten? 🍲', 'Opa vroeg naar je. Hoe gaat het met je? 😊']
      : ['We horen niks meer van je. Leef je nog? 😕', 'Het is wel stil van jouw kant hè. Alles goed?', 'Je vader vraagt of je ons nog kent. Bel eens.']);
  zeg(c, tekst, [{sim:true, ...stilAntw(c.van, pick(['Sorry! Druk, druk. Ik bel jullie vanavond ❤️', 'Alles goed hier! Ik kom snel eten, beloofd 😊', 'Ik mis jullie ook. Zondag kom ik langs!']), 4, {})}, stilAntw(c.van, 'Alles goed. Druk met voetbal.', 0), stilAntw(c.van, 'Ja ja, ik leef nog.', -3)]);
}
function groteKidsAppen(c){
  const w = warm(c), kids = groot(c), n = kids[0], v = volw(c);
  const tekst = v ? anders(c.van, w ? [`${n} is zo volwassen geworden. Ik moest vandaag aan je denken, toen ${hijZij(n)} nog klein was 🥲`, 'Kun je je voorstellen dat ze nu hun eigen leven hebben? Het huis is zo stil.', `${n} vertelde dat jullie laatst wat gingen drinken. Fijn om te horen ❤️`]
      : [`${n} zei dat je ${hemHaar(n)} al weken niet hebt gesproken. Volwassen of niet, ${hijZij(n)} heeft je nog steeds nodig.`, 'Ik ga niet meer voor jou regelen dat de kinderen je zien. Ze zijn oud genoeg. Bel ze zelf.'])
    : anders(c.van, w ? [`${n} wil een scooter. Ik zeg nee, maar ${hijZij(n)} gaat het jou vast ook vragen 😂 Even één lijn trekken?`, `Ouderavond op school volgende week. Ga je mee? Dan horen we samen hoe ${n} het doet.`, `${n} heeft een ${kidsJongen(n) ? 'vriendinnetje' : 'vriendje'}, denk ik 😳 Niks zeggen hè!`]
      : [`${n} appt jou, zegt ${hijZij(n)}, maar je antwoordt nooit. Klopt dat?`, `${n} heeft een onvoldoende voor wiskunde. Misschien kun jij eens met ${hemHaar(n)} praten?`, `${n} was zaterdag pas om 2 uur thuis. Ik sta er weer alleen voor.`]);
  zeg(c, tekst, [{sim:true, ...stilAntw(c.van, v ? 'Ik bel ze deze week. Echt. En dank je, voor alles ❤️' : 'Goed dat je het zegt. Ik praat met ' + hemHaar(n) + '. We doen het samen.', 3, {kids, k:2})},
    stilAntw(c.van, 'Ik app ' + hemHaar(n) + ' zelf wel.', 0, {kids, k:0}), stilAntw(c.van, 'Bemoei je er niet mee hoe ik het doe.', -4, {kids, k:-1})]);
}
function ouderKindAppen(c){
  if (!klein(c).length) return groteKidsAppen(c);
  c = kl(c);
  const w = warm(c), kids = c.kids || [], k1 = kids[0] || 'de kleine', alle = kids.length > 1 ? 'de kinderen' : k1;
  const tekst = w ? anders(c.van, [`Hoi! ${k1} heeft een tekening voor je gemaakt 🎨 Bel je ${alle === k1 ? (kidsJongen(k1) ? 'hem' : 'haar') : 'ze'} eens?`, kids.length > 1 ? 'De kinderen missen je. Zin om dit weekend te videobellen? 😊' : `${k1} mist je. Zin om dit weekend te videobellen? 😊`, `${k1} had vandaag een 9 voor rekenen! Wilde het je even laten weten 😁`])
    : anders(c.van, [`${k1} vraagt steeds waarom je nooit belt. Wat moet ik zeggen?`, `Je bent nog steeds de ${isVrouw() ? 'moeder' : 'vader'} van ${kids.length > 1 ? 'je kinderen' : k1}, hoor. Laat eens wat van je horen.`, `${k1} heeft zaterdag een wedstrijd. Niet dat je komt, maar toch.`]);
  zeg(c, tekst, [{sim:true, ...stilAntw(c.van, pick([`Ik bel ${alle === k1 ? k1 : 'ze'} vanavond!`, 'Geef ze een dikke knuffel van me. Ik bel snel ❤️', 'Sorry, het was te druk. Ik ga het beter doen.']), 3, {kids, k:3})},
    stilAntw(c.van, 'Druk. Ik laat het snel weten.', -2, {kids, k:-1}), stilAntw(c.van, 'Kunnen we het daar een andere keer over hebben?', -4, {kids, k:-2})]);
}
const kidsJongen = naam => { const k = (S.sp.kinderen || []).find(x => x.naam === naam); return !!(k && k.jongen); };
// Elke week (game/week.js): wie te lang niks van je hoorde, appt misschien zelf (hooguit één per week)
export function stilteWeek(eerste){
  if (eerste || !S || !S.sp) return;
  const l = contacten();
  // ben je single, dan wil een ex met wie het goed ging het soms opnieuw proberen
  if (!(S.sp.relatie && !S.sp.relatie.uit) && !flirts().some(f => f.pad) && rnd() < .04){ // (niet als je al met iemand iets opbouwt)
    const ex = l.filter(c => c.soort === 'ex' && !c.blok && (S.sp.exen || []).includes(c.van) && !flirt(c.van) && exWrok(c.van) < 35 && bandVan(c) >= 30);
    if (ex.length){ const c = pick(ex); gesproken(c.van);
      zeg(c, anders(c.van, ['Ik moet steeds aan ons denken. Zullen we het nog een keer proberen? 🥺', 'Misschien is het gek... maar ik mis je. Ik wil het opnieuw proberen.', 'Ik zag je laatst op tv en ik dacht: waarom zijn wij eigenlijk uit elkaar? ❤️']),
        [{l:'Ja. Laten we het opnieuw proberen ❤️', actie:'exTerug', gevoel:Math.round(bandVan(c) + 10)}, {...stilAntw(c.van, 'Laten we eerst eens koffie drinken ☕', 2), sim:true}, stilAntw(c.van, 'Nee. Het is beter zo.', -3)]);
      return; }
  }
  // woon je nog thuis, dan zien je ouders je elke dag: geen "we missen je"-appjes (de teller begint pas als je het huis uit bent)
  const thuis = woontBijOuders(); if (thuis) for (const c of l) if (c.soort === 'ouders') gesproken(c.van);
  const ouders = thuis ? [] : l.filter(c => c.soort === 'ouders' && stilSinds(c.van) >= 4);
  const moeders = l.filter(c => c.soort === 'ex' && c.kids && c.kids.length && c.app !== false && !c.blok && stilSinds(c.van) >= (klein(c).length ? 5 : 8));
  for (const c of l) if (c.soort === 'ouders' || c.soort === 'ex') stilSinds(c.van); // (begint te tellen)
  const kand = [...moeders, ...(ouders.length ? [ouders.find(c => c.van === 'Mam' && rnd() < .7) || pick(ouders)] : [])];
  if (!kand.length || rnd() > .35) return;
  const c = pick(kand);
  if (c.soort === 'ouders'){ oudersAppen(c); for (const o of ouders) gesproken(o.van); } else { ouderKindAppen(c); gesproken(c.van); }
}

// Je partner: niks over 'thuis' als jullie niet samenwonen, en geen 'tot vanavond' als hij/zij ver weg woont (partner-huur.js)
const woonFilter = (c, l) => (c.soort === 'partner' ? passendeAppjes(l) : l);
// Een reactie die je het langst niet kreeg (en liefst nog nooit): zo krijg je op hetzelfde appje niet steeds hetzelfde terug
function minstGehoord(l){
  const t = telefoon(), G = t.reGehad || (t.reGehad = {}), min = Math.min(...l.map(x => G[x] || 0));
  const x = pick(l.filter(y => (G[y] || 0) === min)); G[x] = (t.reNr = (t.reNr || 0) + 1); return x;
}
const SOORT_BERICHT = {vriend:'vriend', partner:'partner', ouders:'familie', agent:'agent', maat:'team', kind:'familie', ex:'overig'};
function icoonVan(c){
  const b = [...telefoon().berichten].reverse().find(x => x.van === c.van && !x.eigen && x.icoon);
  return b ? b.icoon : c.icoon;
}
// de kinderen van een ex: namen, band en waar ze wonen
const kidsVanC = c => (S.sp.kinderen || []).filter(k => (c.kids || []).includes(k.naam));
// Kinderen met een eigen telefoon (vanaf ${EIGEN_TELEFOON}) appen je zelf: dan gaat het met hun moeder of vader niet meer over foto's en ophalen,
// maar over opvoeden, school, hun eerste liefde... en als ze volwassen zijn over hoe snel het ging.
const lft = naam => { const k = (S.sp.kinderen || []).find(x => x.naam === naam); try { return k ? kindLeeftijd(k) : 0; } catch { return 0; } };
const klein = c => (c.kids || []).filter(n => lft(n) < EIGEN_TELEFOON);
const groot = c => (c.kids || []).filter(n => lft(n) >= EIGEN_TELEFOON);
const kl = c => ({...c, kids:klein(c)}), gr = c => ({...c, kids:groot(c)});
const volw = c => groot(c).length > 0 && groot(c).every(n => lft(n) >= VOLWASSEN);
const hemHaar = n => kidsJongen(n) ? 'hem' : 'haar', hijZij = n => kidsJongen(n) ? 'hij' : 'ze';
const namen = c => c.kids.length === 1 ? c.kids[0] : c.kids.length === 2 ? `${c.kids[0]} en ${c.kids[1]}` : 'de kinderen';
function kidsBand(c, n){ for (const k of kidsVanC(c)) if (typeof k.band === 'number') k.band = clamp(k.band + n, 0, 100); }
function verWeg(c){ for (const k of kidsVanC(c)){ try { const i = kindInfoNaam(k.naam); if (i && !i.zelfdeLand && !i.bijJou) return i.land; } catch {} } return null; }
const zeg = (c, tekst, antw = null) => stuurBericht({van:c.van, tekst, soort:SOORT_BERICHT[c.soort] || 'overig', icoon:icoonVan(c), antw});
function eigen(c, tekst){ const b = zeg(c, tekst); if (b){ b.eigen = true; b.gelezen = true; } return b; }

/* ---------- wat je kunt sturen ---------- */
// Per soort: k → {l, jij:[jouw tekst], re:[[koel], [warm]], band:[koel, warm], moraal, focus, als(c), na(c, w) → andere reactie}
const OPTIES = {
  vriend:{
    grap:{l:'😂 Een grap sturen', jij:['Wat is het verschil tussen jou en een bal? Een bal gaat er wél in 😂', 'Ik zag je oude schoolfoto. Dat kapsel 💀', 'Ben je al hersteld van je laatste FIFA-pak slaag? 😎'],
      re:[['Haha. Ja.', 'Grappig hoor 🙄', 'Lol.'], ['HAHAHA 😂😂 jij bent echt ziek', 'Ik lag dubbel 💀 Wacht maar, wraak volgt', 'Haha die ga ik lenen 😂']], band:[1, 3], moraal:1},
    gamen:{l:'🎮 Afspreken om te gamen', jij:['Vanavond online? Ik moet revanche 🎮', 'Zin om te gamen dit weekend? Ik neem chips mee 🍿', 'FIFA vanavond? Loser betaalt de pizza 🍕'],
      re:[['Misschien. Ik zie wel.', 'Weet niet of ik tijd heb.', 'Hm, oké, als het lukt.'], ['JA. Ik maak je kapot 😎', 'Eindelijk! Ik dacht dat je het nooit meer zou vragen 🎮', 'Deal. Neem extra controllers mee 🍕']], band:[2, 4], moraal:2},
    advies:{l:'🤔 Om advies vragen', jij:['Mag ik je iets vragen? Ik twijfel over van alles de laatste tijd.', 'Jij kent me het best. Wat zou jij doen in mijn plek?', 'Heb je even? Ik zit ergens mee.'],
      re:[['Nu ineens wel hè. Maar oké, vertel.', 'Hm. Bel me maar even dan.', 'Ik weet het ook niet altijd, man.'], ['Altijd. Gewoon je eigen gevoel volgen, dat deed je vroeger ook 💪', 'Natuurlijk! Weet je nog wie je bent? Daar begint het mee.', 'Voor jou heb ik altijd tijd. Je komt er wel uit 🙏']], band:[2, 3], focus:2},
    sorry:{l:'🙏 Sorry zeggen', jij:['Sorry dat ik zo weinig van me laat horen. Ik mis onze tijd.', 'Ik ben een slechte vriend geweest de laatste tijd. Sorry.', 'Hé. Sorry voor alles. Echt.'],
      re:[['Hm. Fijn dat je het zegt.', 'Oké. We zien wel.', 'Woorden zijn makkelijk.'], ['Joh, zand erover. We zijn toch maten 🤝', 'Dank je. Dat betekent veel 🙏', 'Is al vergeten. Gamen binnenkort?']], band:[4, 3], moraal:1},
    // ---- jullie spelen in hetzelfde team (journey.js: bijJou) ----
    extra:{get l(){ return `⚽ Vragen of ${vw.hij} na de training extra blijft`; }, als:() => samenTeam(), jij:['Blijf je na de training? Even extra afwerken ⚽', 'Morgen een uur eerder op het veld? Ik wil vrije trappen oefenen 🎯', 'Na de training nog even samen naar de krachthonk? 💪'],
      re:[['Vandaag niet, ik ben kapot.', 'Misschien. Zie ik wel.', 'Ga jij maar, ik moet weg.'], ['Altijd! Wie mist, betaalt de koffie ☕', 'Deal. Ik sta om 9 uur klaar 💪', 'Ja! Net als vroeger op het veldje 😄']], band:[1, 3], focus:1},
    rijden:{l:'🚗 Samen naar de training rijden', als:() => samenTeam(), jij:['Zal ik je morgen ophalen voor de training? 🚗', 'Rij jij morgen of ik? Ik zet de muziek wel op 🎶', 'Samen naar de training morgen? Dan zijn we eens op tijd 😂'],
      re:[['Ik ga wel met de fiets.', 'Hoeft niet, ik rij zelf.', 'Oké, als het moet.'], ['Ja! Ik sta om half 9 buiten 🙌', 'Jij rijdt. Ik kies de muziek 😎', 'Top. Neem jij koffie mee? ☕']], band:[1, 3], moraal:1},
    opstelling:{l:'📋 Praten over de opstelling', als:() => samenTeam(), jij:['Zag je de opstelling voor zaterdag? Wat denk jij? 🤔', 'Denk je dat de trainer ons allebei laat beginnen?', 'Die nieuwe tactiek van de trainer... snap jij het? 😅'],
      re:[['Weet ik veel. Ik let op mezelf.', 'Geen idee. Wachten maar.', 'Ik heb zelf genoeg aan mijn hoofd.'], ['Jij staat erin, dat weet ik zeker. Samen het veld op 💪', 'Ik denk dat we samen beginnen. Dan gaan we ze slopen 🔥', 'Haha nee, ik snap er ook niks van 😂 Gewoon jouw kant op spelen.']], band:[1, 2], focus:1},
    // ---- je vriend speelt bij een andere club ----
    succes:{get l(){ return `🍀 ${vw.Hem} succes wensen met ${vw.zijn} wedstrijd`; }, als:() => elders(), jij:() => [`Succes zaterdag! Maak er een paar voor ${vriendClub()} 🔥`, 'Ik kijk zaterdag mee. Niet verliezen hè 😏', 'Succes, maat. Laat ze zien wie je bent ⚽'],
      re:[['Thanks.', 'Ja, we zien wel.', 'Oké, dank je.'], ['Dank je! Ik scoor er eentje voor jou 😎', 'Als ik scoor, doe ik ons oude juichgebaar 🙌', 'Thanks maat! Jij ook succes hè 💪']], band:[1, 3], moraal:1},
    club:{get l(){ return `🏟️ Vragen hoe het bij ${vriendClub()} gaat`; }, als:() => elders(), jij:() => [`Hoe gaat het eigenlijk bij ${vriendClub()}? Speel je een beetje?`, `Hoe is het in de kleedkamer bij ${vriendClub()}? Leuke gasten?`, 'Krijg je een beetje speeltijd? Ik zag je naam niet in de opstelling 🤔'],
      re:() => [['Gaat wel. Ik zit veel op de bank.', 'Wisselend. Trainer ziet het niet zo in me.', 'Lang verhaal. Een andere keer.'], [`Top! ${vriendClub()} is echt een mooie club. Ik speel bijna alles 💪`, 'Goed! Ik heb vorige week gescoord, zag je dat? 😎', 'Lekker. De jongens hier zijn top. Maar jij blijft mijn favoriete medespeler 😄']], band:[1, 3]},
    kijken:{l:'🎟️ Vragen of je een keer mag komen kijken', als:() => elders(), jij:() => [`Mag ik een keer komen kijken bij ${vriendClub()}? 🎟️`, 'Als ik een vrij weekend heb, kom ik naar je wedstrijd. Regel jij kaartjes?', 'Ik wil je een keer live zien spelen. Wanneer?'],
      re:[['Als je ooit tijd hebt.', 'Misschien. Zeg het maar.', 'Je komt toch niet.'], ['Ja!! Ik zet je op de gastenlijst 🎟️', 'Kom! Na afloop gaan we wat eten 🍔', 'Echt? Dan moet ik wel scoren 😂']], band:[2, 4], moraal:2},
  },
  partner:{
    lief:{l:'💌 Een lief bericht', jij:['Ik denk aan je ❤️', 'Je bent het beste wat me is overkomen 😘', 'Gewoon even zeggen dat ik van je hou.'],
      re:[['Oké. Lief.', 'Hm, waar komt dat ineens vandaan?', 'Dank je.'], ['Aww ❤️ Ik ook van jou!', 'Nu sta ik hier te glimlachen als een gek 😍', 'Jij bent echt de liefste 😘']], band:[2, 3], moraal:1},
    mis:{get l(){ return `🥺 Zeggen dat je ${pa.hem} mist`; }, jij:['Ik mis je. Is het al avond? 🥺', 'Nog drie uur en dan ben ik thuis. Ik mis je nu al.', 'Hotel is saai zonder jou 😔'],
      re:[['Dan moet je ook wat vaker thuis zijn.', 'Ja ja.', 'Oké.'], ['Ik mis jou ook! Kom snel thuis ❤️', 'Ik lig al op de bank op je te wachten 🥰', 'Ik tel de minuten 😘']], band:[1, 3], moraal:2},
    date:{l:'🍷 Een date voorstellen', jij:['Zaterdag na de wedstrijd uit eten? Alleen wij twee 🍷', 'Ik heb een tafel gereserveerd. Doe iets moois aan 😉', 'Zin in een avondje bioscoop? Jij kiest.'],
      re:[['Als je het niet weer afzegt.', 'We zien wel.', 'Hm, misschien.'], ['Ja!! Wat leuk 😍', 'Eindelijk weer een date 🥰 Ik heb er zin in!', 'Ik weet al wat ik aantrek 😏']], band:[2, 4], moraal:2},
    sorry:{l:'🙏 Sorry zeggen', jij:['Sorry voor laatst. Ik was niet eerlijk tegen je.', 'Het spijt me. Ik heb te weinig tijd voor je gemaakt.', 'Sorry schat. Ik doe beter mijn best.'],
      re:[['Sorry is niet genoeg. Laat het maar zien.', 'Hm. We praten vanavond.', 'Oké.'], ['Dank je. Ik weet dat het druk is ❤️', 'Is goed. Knuffel vanavond? 🤗', 'Lief dat je het zegt 😘']], band:[3, 2], moraal:1},
    ruzie:{l:'🕊️ De ruzie bijleggen', als:c => bandVan(c) < 50 || (S.sp.relatie && (S.sp.relatie.argwaan || 0) >= 30),
      jij:['Kunnen we praten? Ik wil niet dat het zo blijft tussen ons.', 'Ik hou van je. Laten we het uitpraten.', 'Ik wil geen ruzie meer. Wat kan ik doen?'],
      re:[['Ik weet niet of ik daar al klaar voor ben.', 'Vanavond. Maar dan wel echt praten.', 'We zien wel.'], ['Ik ook niet. Vanavond praten we ❤️', 'Dank je dat je de eerste stap zet 🥹', 'Kom maar thuis. Dan maken we het goed.']], band:[4, 3], moraal:1,
      na(c, w){ if (!w && rnd() < .35){ zetBandC(c, -2); mod('moraal', -1); return pick(['Laat me even met rust.', 'Nu nog niet. Ik ben echt boos.', 'Ik heb even tijd nodig.']); } return null; }},
  },
  ouders:{
    hoi:{l:'👋 Even hoi zeggen', jij:['Hoi! Alles goed daar? 😊', 'Hé, even een teken van leven 👋', 'Hoi hoi! Wat zijn jullie aan het doen?'],
      re:() => [[woontBijOuders() ? 'Hé. Je zit gewoon boven, hoor 😅' : 'Hé. Lang niks gehoord.', 'Hoi. Alles goed hier.', 'Ook hoi.'], ['Wat leuk dat je appt! ❤️', 'Hoi lieverd! We zitten net aan de koffie ☕', 'Hé schat! Alles goed hier. Jij ook?']], band:[2, 3], moraal:1},
    // (woon je nog thuis, dan zien jullie elkaar elke dag: geen "kom je eens langs" of "we missen je")
    hoe:{l:'❤️ Vragen hoe het gaat', jij:() => ['Hoe gaat het eigenlijk met jullie?', 'Hoe is het met de rug? En met opa?', woontBijOuders() ? 'Hoe was jullie dag? Ik zit nog even boven 😄' : 'Alles goed thuis? Ik heb jullie al even niet gesproken.'],
      re:() => [woontBijOuders() ? ['Gaat wel. Fijn dat je het vraagt.', 'Dat kun je ook gewoon aan tafel vragen 😅', 'Wel oké. Kom straks even naar beneden.'] : ['Gaat wel. Fijn dat je het vraagt.', 'Goed hoor. Kom je eens langs?', 'Wel oké. We missen je.'], ['Goed hoor! Lief dat je het vraagt ❤️', 'Prima! Opa vraagt elke dag naar je 😊', 'Alles goed. We zijn zo trots op je!']], band:[2, 4], moraal:1},
    bedank:{l:'🙏 Bedanken voor alles', jij:['Bedankt voor alles wat jullie voor me gedaan hebben. Echt.', 'Zonder jullie stond ik hier niet. Dank je ❤️', 'Al die ritjes naar de training vroeger... dank jullie wel.'],
      re:[['Oh. Dat is lief.', 'Graag gedaan, lieverd.', 'Dank je. Dat doet goed.'], ['Nu moet ik huilen 🥹❤️', 'Dat deden we graag. Elke minuut 😊', 'Wat lief. We zijn zo trots op je ❤️']], band:[3, 4], moraal:2},
    geld:{l:'💶 Geld aanbieden', als:() => (S.sp.geld || 0) >= 100000 && st().geldJaar !== S.jaar,
      jij:['Ik wil jullie iets geven. Jullie hebben zoveel voor me gedaan. Mag ik?', 'Ik maak wat geld over. Doe er iets leuks mee! 💶', 'Zullen jullie eindelijk die verbouwing doen? Ik betaal.'],
      re:[['Dat hoeft niet, hoor.', 'Hou je geld maar.', 'We redden ons wel.'], ['Dat is veel te veel! Maar... dank je lieverd ❤️', 'We gaan op vakantie! Dank je 🥹', 'Echt? Je vader weet niet wat hij moet zeggen 😂❤️']], band:[2, 6], moraal:2,
      na(c, w){ const s = st(); s.geldJaar = S.jaar;
        if (!w && rnd() < .5) return null;
        const b = clamp(Math.round((S.sp.geld || 0) * .02 / 100) * 100, 500, 20000); S.sp.geld -= b;
        if (S.week && S.week.tekst) S.week.tekst.push(`Je maakt ${geldTxt(b)} over naar je ouders.`);
        return w ? null : 'Nou... vooruit dan. Dank je wel.'; }},
  },
  agent:{
    // na je spelerscarrière: bijpraten over het voetbalwereldje
    wereld:{l:'📇 Bijpraten over het voetbalwereldje', als:() => !isSpeler(), jij:() => perRol([''], ['Hoor je nog wat over trainersbanen? Gewoon uit nieuwsgierigheid 😏', 'Wat zeggen ze in de wandelgangen over mijn ploeg?', 'Ken jij nog goede assistenten?'], ['Wat zeggen ze in de wandelgangen over mijn club?', 'Ken je nog een goede technisch directeur?', 'Weet je spelers die bij mijn club passen?']),
      re:[['Weinig tijd nu. Ik bel je.', 'Niks bijzonders.', 'Daar weet ik niks van.'], ['Je naam valt vaak, en meestal positief 😉', 'Ik heb een paar namen voor je. Ik stuur ze zo.', 'Ze zijn onder de indruk van wat je doet. Echt.']], band:[1, 3]},
    clubs:{l:'🔎 Vragen naar interesse van clubs', als:() => isSpeler(), jij:['Hoort u nog iets van andere clubs?', 'Zijn er clubs die naar me vragen?', 'Even checken: interesse van ergens?'],
      re:[['Rustig. Als er iets is, hoor je het.', 'Nog niks concreets. Speel gewoon goed.', 'Ik bel je wel als het nodig is.'], ['Er wordt naar je gevraagd. Ik houd het warm 😉', 'Een paar scouts hebben gebeld. Geduld, het komt.', 'Je naam valt vaker dan je denkt. Rustig blijven.']], band:[0, 1], focus:-1,
      na(){ let k = []; try { k = kandidaatClubs(); } catch {} if (!k.length || rnd() < .4) return null; const c = CLUBS[pick(k)]; return c ? `${c.n} heeft naar je gevraagd. Niks zeggen, ik houd je op de hoogte.` : null; }},
    speeltijd:{l:'😤 Klagen over je speeltijd', als:() => isSpeler(), jij:['Ik speel veel te weinig. Kunt u niet met de trainer praten?', 'Ik zit alweer op de bank. Dit gaat zo niet.', 'Ik moet spelen. Anders ga ik weg.'],
      re:[['Klagen helpt niet. Laat het zien op de training.', 'Rustig. Zo werkt het niet.', 'Ik ga niet bij de trainer zeuren voor je.'], ['Ik snap je. Ik bel de technisch directeur even.', 'Geef het een paar weken. Anders zoeken we iets anders.', 'Ik houd het in de gaten. Blijf hard werken 💪']], band:[-1, 1], moraal:1},
    contract:{l:'📄 Praten over je contract', als:() => isSpeler(), jij:['Hoe staat het met mijn contract?', 'Kunnen we niet om een beter contract vragen?', 'Wanneer gaan we praten over verlengen?'],
      re:[['Eerst presteren, dan praten.', 'Daar is het nu niet het moment voor.', 'Ik kijk er later naar.'], ['Ik heb al een paar ideeën. Laat het aan mij over 😉', 'Goed dat je het vraagt. Ik ga het aankaarten.', 'We wachten op het juiste moment. Dan slaan we toe 💼']], band:[0, 1],
      na(c, w){ const n = S.sp.contract ?? 1; if (n <= 0) return 'Je contract loopt af. Nu moeten we beslissen: blijven of vertrekken.'; if (n === 1) return 'Nog één jaar. Dit is ons moment: goed spelen, dan stijgt je prijs.'; return w && rnd() < .5 ? `Je hebt nog ${n} jaar. Geen haast, maar ik denk al vooruit.` : null; }},
  },
  maat:{
    // (onder de 18 geen biertje: dan wordt het een frisje, de snackbar of een milkshake)
    drinken:{get l(){ return jong() ? '🥤 Na de training iets drinken' : '🍻 Na de training wat drinken'; }, als:c => metJou(c),
      jij:() => jong() ? ['Na de training nog een frisje in de kantine? 🥤', 'Zin om straks naar de snackbar te gaan? Ik trakteer 🍟', 'Milkshake halen na de training? 🥤'] : ['Na de training een biertje? 🍻', 'Zin om straks wat te drinken? Ik trakteer.', 'Terrasje na de training? ☀️'],
      re:() => [['Kan niet vandaag, sorry.', 'Misschien een andere keer.', 'Hm, ik ben moe.'], jong() ? ['Altijd! 🍟', 'Ik ben erbij. Jij betaalt 😏', 'Goed plan, ik sterf van de honger 😂'] : ['Altijd! 🍻', 'Ik ben erbij. Jij betaalt 😏', 'Goed plan, ik heb dorst 😂']], band:[1, 4], moraal:2},
    gamen:{l:'🎮 Gamen', jij:['Vanavond online? 🎮', 'Ik heb het nieuwe spel. Zin om mee te doen?', 'Even een potje vanavond?'],
      re:[['Vanavond niet, sorry.', 'Weet niet of ik tijd heb.', 'Misschien later.'], ['Ik log om 9 uur in 🎮', 'Jij gaat eraan 😎', 'Deal! Headset op 🎧']], band:[1, 3], moraal:1},
    // ---- een maat die naar een andere club ging ----
    bijpraten:{get l(){ return jong() ? '🥤 Afspreken om bij te praten' : '🍻 Een biertje drinken'; }, als:c => !metJou(c), jij:() => jong() ? ['Zin om deze week af te spreken? Even bijpraten 🍟', 'We hebben elkaar veel te lang niet gezien. Zullen we gamen of een stuk fietsen?', 'Ik trakteer op een milkshake. Zeg maar wanneer 🥤'] : ['Zin in een biertje deze week? Even bijpraten 🍻', 'We hebben elkaar veel te lang niet gezien. Terrasje? ☀️', 'Ik trakteer. Zeg maar wanneer 🍻'],
      re:[['Druk, druk. Later?', 'Misschien volgende week.', 'Hm, weet ik nog niet.'], ['Ja! Ik heb zoveel te vertellen 😄', 'Altijd. Jij betaalt wel 😏', 'Eindelijk! Ik mis jullie gezeik 😂']], band:[1, 4], moraal:2},
    nieuweClub:{get l(){ return '🏟️ Vragen hoe het bij de nieuwe club gaat'; }, als:c => maatElders(c), jij:c => [`Hoe bevalt het bij ${maatClub(c)}? Speel je een beetje?`, `Hoe is de kleedkamer bij ${maatClub(c)}? Beter dan bij ons? 😏`, 'Al een beetje gewend bij je nieuwe club?'],
      re:c => [['Gaat wel. Ik zit veel op de bank.', 'Wennen. Ik mis het oude team.', 'Wisselend.'], [`Top! ${maatClub(c)} is een mooie club. Ik speel bijna alles 💪`, "Goed! Maar zo'n gezellige kleedkamer als bij ons vind je nergens 😄", 'Lekker! Ik heb vorige week gescoord, zag je dat? 😎']], band:[1, 3]},
    trainerElders:{l:'🙊 Vragen hoe zijn nieuwe trainer is', als:c => maatElders(c), jij:['En, hoe is je nieuwe trainer? Net zo gestoord als die van ons? 😂', 'Laat jullie trainer jullie ook zoveel rennen? 🏃', 'Jullie trainer zag er op tv wel streng uit 😬'],
      re:[['Gaat wel. Ik zeg er liever niks over.', 'Hij is oké.', 'Daar wil ik het niet over hebben.'], ['Erger! Hij laat ons om 7 uur in het ijsbad zitten 🥶', "Haha, hij heeft ook zo'n lievelingsjas 😂", 'Valt mee. Hij geeft me tenminste een kans 😏']], band:[1, 3], moraal:1},
    duel:{l:'😏 Plagen over jullie volgende duel', als:c => maatElders(c) && isSpeler(), jij:['Als we tegen jullie spelen, ga ik je poorten 😏', 'Geen genade als we elkaar tegenkomen hè 😈', 'Ik heb jouw zwakke plekken al aan onze verdediging verteld 😂'],
      re:[['We zien wel.', 'Dat zeg je nu.', 'Haha, droom maar.'], ['Kom maar op! Na afloop ruilen we shirts 😄', 'Ik ken al jouw trucjes, vergeet dat niet 😎', 'Haha, die gaan we zien 🔥']], band:[1, 3], moraal:1},
    // ---- een maat die gestopt is ----
    nieuwLeven:{l:'💼 Vragen hoe zijn leven na het voetbal is', als:c => maatGestopt(c), jij:c => [`Hoe bevalt het als ${maatRol(c)}? 😄`, 'Mis je het voetbal niet?', 'Hoe is het leven zonder trainingen? Lekker uitslapen zeker 😴'],
      re:[['Wennen. Ik mis het meer dan ik dacht.', 'Gaat wel.', 'Lang verhaal.'], ['Heerlijk! Geen ijsbaden meer 😂', 'Goed! Maar ik mis de kleedkamer wel, eerlijk is eerlijk.', 'Top. Kom een keer langs, dan vertel ik je alles 🍻']], band:[1, 3]},
    trainer:{l:'🙊 Grap over de trainer', als:c => metJou(c), jij:['Zag je het hoofd van de trainer bij die oefening? 😂', 'Trainer heeft weer zijn lievelingsjas aan 🙈', 'Nog één keer "intensiteit" en ik ga gillen 😂'],
      re:[['Haha. Pas maar op wat je zegt.', 'Lol, zeg dat maar niet hardop.', 'Hm, ik weet niet hoor.'], ['HAHAHA ik lig dubbel 😂', 'Ik kon me niet inhouden op de training 💀', 'Stop, straks hoort hij het 😂']], band:[1, 3], moraal:1,
      na(c){ const m = maatVan(c); if ((m ? samen(m) : true) && rnd() < .06){ mod('vert', -1); if (S.week && S.week.tekst) S.week.tekst.push('Je grap over de trainer gaat rond in de groepsapp. De trainer krijgt het te horen (vertrouwen −1).'); } return null; }},
  },
  kind:{
    school:{l:'🎒 Vragen hoe het op school was', jij:['Hoe was school vandaag? 🎒', 'Hé kanjer, nog iets leuks gedaan op school?', 'Hoe ging je toets?'],
      re:[['Saai 🙄', 'Gewoon.', 'Weet ik niet meer.'], ['Leuk! We hadden gym en ik won met trefbal ⚽', 'Ik had een 8 voor rekenen!! 😁', 'Goed! Juf vroeg of je een keer langs wilt komen 😄']], band:[2, 3], moraal:2},
    mis:{l:'🥺 Zeggen dat je het mist', jij:['Ik mis je, kanjer ❤️', 'Nog een paar nachtjes en dan zie ik je weer 🥰', 'Ik denk aan je. Dikke knuffel!'],
      get re(){ return [['Oké.', 'Kom je dan ook echt?', 'Ik jou ook. Denk ik.'], [`Ik jou ook ${isVrouw() ? 'mama' : 'papa'} ❤️❤️`, 'Ik heb een tekening voor je gemaakt! 🎨', 'Dikke knuffel terug 🤗']]; }, band:[3, 3], moraal:2},
    succes:{l:'⚽ Succes wensen met de wedstrijd', jij:['Succes zaterdag! Je kunt het ⚽', 'Maak er een mooie wedstrijd van, kanjer!', 'Scoor er eentje voor mij 😉'],
      re:[['Ik heb geen zin.', 'Kom je kijken? Nee zeker.', 'Oké.'], ['Ik ga scoren!! Net als jij ⚽', 'Dank je! Kijk je mee? 😁', 'Ik doe jouw juichen na als ik scoor 😎']], band:[2, 3], moraal:2},
  },
  ex:{
    hoi:{l:'👋 Vragen hoe het gaat', jij:['Hé. Hoe gaat het met je?', 'Lang niet gesproken. Alles goed?', 'Ik moest ineens aan je denken. Hoe is het?'],
      re:[['Waarom app je?', 'Gaat prima. Zonder jou.', 'Hm. Goed.'], ['Goed hoor, en met jou?', 'Verrassend dat je appt 😊 Goed!', 'Prima. Fijn om iets van je te horen.']], band:[1, 3],
      na(){ if (S.sp.relatie && rnd() < .3) modArgwaan(2); return null; }},
    sorry:{l:'🙏 Sorry zeggen voor hoe het ging', jij:['Sorry voor hoe het tussen ons is gegaan.', 'Ik heb je pijn gedaan. Dat spijt me echt.', 'Ik wil gewoon even sorry zeggen.'],
      re:[['Daar is het een beetje laat voor.', 'Oké. Dank je, denk ik.', 'Laat maar.'], ['Dank je. Dat betekent veel.', 'Het is goed. We waren allebei niet perfect.', 'Lief dat je dat zegt. Echt.']], band:[3, 3], moraal:1},
    flirt:{l:'😏 Een beetje flirten', jij:['Je ziet er nog steeds goed uit, weet je dat? 😏', 'Ik moest vandaag aan ons denken. Aan de goede tijd 😉', 'Mis je mij nooit een klein beetje?'],
      re:[['Hou op. Dat is voorbij.', 'Haha. Nee.', 'Doe normaal 🙄'], ['Haha stop 😅 ...misschien een heel klein beetje.', 'Jij bent nog steeds niks veranderd 😏', 'Ik zeg niks... 🙈']], band:[-1, 3], moraal:1,
      // (koel? soms slaat het toch aan: hoe beter jullie band, hoe vaker)
      na(c, w){ if (S.sp.relatie && !S.sp.relatie.uit && rnd() < .3) modArgwaan(3); if (!w && rnd() < bandVan(c) / 90){ zetBandC(c, 4); return pick(OPTIES.ex.flirt.re[1]); } return null; }},
    // ---- vrienden blijven (exen.js: exVriend; jaloezie in je relatie: ex-vrienden.js) ----
    vrienden:{l:'🤝 Voorstellen om vrienden te blijven', als:c => (S.sp.exen || []).includes(c.van) && !exVriend(c.van) && !flirt(c.van) && exWrok(c.van) < 60,
      jij:['We waren misschien geen goed stel. Maar zullen we vrienden blijven?', 'Ik vind het jammer dat we elkaar nooit meer spreken. Vrienden?', 'Ik mis je als mens, niet als lief. Kunnen we vrienden zijn?'],
      re:[[''], ['']], band:[0, 1],
      na(c){ const kans = clamp((bandVan(c) - 15) / 45 - exWrok(c.van) / 120, .05, .9);
        if (rnd() < kans){ zetExVriend(c.van, true); zetBandC(c, 6); if (S.sp.relatie && !S.sp.relatie.uit && rnd() < .5) modArgwaan(2);
          return pick(['Vrienden. Ja. Dat lijkt me eigenlijk heel fijn 😊', 'Graag. Ik heb je ook gemist, gewoon als maatje 🤝', 'Deal. Maar geen gezeur over je nieuwe liefdes hè 😂']); }
        return pick(bandVan(c) < 30 ? ['Vrienden? Daar ben ik nog lang niet klaar voor.', 'Nee. Ik heb afstand nodig.'] : ['Misschien later. Het is nog te vers.', 'Ik weet het niet. Geef me wat tijd.']); }},
    koffie:{l:'☕ Afspreken voor koffie', als:c => exVriend(c.van), jij:['Zin in koffie deze week? Even bijkletsen ☕', 'Lunchen morgen? Ik trakteer 🥪', 'Even wandelen en kletsen dit weekend?'],
      re:[['Deze week lukt niet, sorry.', 'Misschien volgende week.', 'Druk, druk. Later?'], ['Ja, gezellig! Zelfde plek als altijd? ☕', 'Leuk! Ik heb zoveel te vertellen 😄', 'Graag! Dan hoor ik eindelijk al je verhalen.']], band:[1, 4], moraal:1,
      na(c, w){ if (S.sp.relatie && !S.sp.relatie.uit && rnd() < .5) modArgwaan(3);
        if (w && rnd() < .12){ zetBandC(c, 3); return pick(['Het was zo gezellig... net als vroeger. Is dat raar? 🙈', 'Soms vergeet ik dat we niet meer samen zijn, weet je dat?']); } return null; }},
    advies:{l:'💬 Om advies vragen over je liefdesleven', als:c => exVriend(c.van), jij:() => S.sp.relatie && !S.sp.relatie.uit ? [`Mag ik je iets vragen over ${S.sp.relatie.naam}? Jij kent mij het best.`, 'Ik heb wat gedoe thuis. Jij weet hoe ik ben. Wat zou jij doen?'] : ['Ik heb een date. Tips? 😅', 'Waarom gaat het bij mij altijd mis in de liefde, denk jij?'],
      re:[['Moet je mij dat vragen? 😅', 'Daar ga ik me niet mee bemoeien.', 'Zoek het lekker zelf uit 😂'], ['Gewoon eerlijk zijn. Dat was ons probleem ook 😉', 'Luisteren. Jij praat altijd te veel over voetbal 😂', 'Je bent een goeie. Laat dat gewoon zien.']], band:[1, 3], moraal:1,
      na(){ if (S.sp.relatie && !S.sp.relatie.uit && rnd() < .4) modArgwaan(3); return null; }},
    grap:{l:'😂 Herinneringen ophalen', als:c => exVriend(c.van), jij:['Weet je nog die vakantie met die lekke band? 😂', 'Ik kwam ons oude stamcafé tegen. Moest meteen aan jou denken 😄', 'Ik hoorde vandaag "ons liedje" op de radio 🙈'],
      re:[['Haha ja. Lang geleden.', 'Dat weet ik nog, ja.', 'Haha. Oké.'], ['HAHA hou op, ik lig dubbel 😂', 'Wat een tijd was dat 😄', 'Ik zet het nu ook op. Jij bent schuld 🎶']], band:[1, 3], moraal:1,
      na(){ if (S.sp.relatie && !S.sp.relatie.uit && rnd() < .3) modArgwaan(2); return null; }},
    afstand:{l:'✋ Wat meer afstand nemen', als:c => exVriend(c.van), jij:['Ik denk dat het beter is als we elkaar wat minder spreken.', 'Het is lastig thuis als wij zo vaak contact hebben. Sorry.', 'Ik moet even wat afstand nemen. Niet persoonlijk bedoeld.'],
      re:[['Oké. Duidelijk.', 'Jammer. Maar goed.', 'Zoals je wilt.'], ['Ik snap het. Ik ben er als je me nodig hebt.', 'Oké... ik vond het fijn. Maar ik snap het.', 'Is goed. Doe de groeten thuis.']], band:[-6, -4],
      na(c){ zetExVriend(c.van, false); if (S.sp.relatie && !S.sp.relatie.uit) modArgwaan(-6); return null; }},
    terug:{l:'💞 Vragen of het weer wat kan worden', als:c => !flirt(c.van) && !hervatBlok(c.van) && exWrok(c.van) < 75, jij:[''], re:[[''], ['']], band:[0, 0], hervat:true},
    // over jullie kinderen (alleen bij de andere ouder van je kinderen)
    kids:{l:'👨‍👧 Vragen hoe het met de kinderen gaat', als:c => klein(c).length > 0, jij:c => (c = kl(c), [`Hoe gaat het met ${namen(c)}?`, `Alles goed met ${namen(c)}? Ik mis ze.`, `Hoe doet ${c.kids[0]} het op school?`]),
      re:c => (c = kl(c), [[`Prima. ${namen(c)} doen het goed.`, 'Ze vragen niet meer zo vaak naar je.', 'Gaat wel. Je zou ze vaker moeten bellen.'], [`${c.kids[0]} heeft vandaag de hele dag over jou gepraat 😊`, `Goed! ${c.kids[0]} kijkt al je wedstrijden.`, 'Ze doen het super. Ik stuur je zo een foto 📸']]), band:[1, 2], moraal:1,
      na(c, w){ kidsBand(c, w ? 2 : 1); return null; }},
    foto:{l:'📸 Om een foto van de kinderen vragen', als:c => klein(c).length > 0, jij:['Stuur je een foto van de kinderen? 🥺', 'Heb je een nieuwe foto van ze? Ik mis ze.', 'Mag ik een foto? Ze worden zo snel groot.'],
      re:[['📸 [foto] Hier.', '📸 [foto]', 'Vooruit. 📸 [foto]'], ['📸 [foto] Kijk eens hoe groot ze worden 🥹', '📸 [foto] Net uit school. Ze zeggen hoi!', '📸 [foto] Ze lieten je trucjes in de tuin zien ⚽']], band:[1, 2], moraal:2},
    // ---- kinderen met een eigen telefoon (die app je zelf): overleggen als ouders ----
    groot:{get l(){ return '🧑‍🎓 Overleggen over de opvoeding'; }, als:c => groot(c).length > 0 && !volw(c),
      jij:c => { const n = groot(c)[0]; return [`Hoe gaat het eigenlijk op school met ${n}? ${hijZij(n) === 'hij' ? 'Hij' : 'Ze'} vertelt mij niks 😅`, `${n} wil een scooter. Wat vind jij?`, `Zullen we samen iets leuks regelen voor de verjaardag van ${n}?`, `Hoe laat mag ${n} eigenlijk thuis zijn bij jou?`]; },
      re:c => { const n = groot(c)[0]; return [['Dat moet je aan ' + n + ' zelf vragen. Jij hebt toch ' + (kidsJongen(n) ? 'zijn' : 'haar') + ' nummer.', 'Ik regel het hier wel. Zoals altijd.', 'Nu ineens interesse?'],
        [`Goed dat je het vraagt! Laten we één lijn trekken, anders speelt ${n} ons tegen elkaar uit 😂`, `${n} heeft een ${kidsJongen(n) ? 'vriendinnetje' : 'vriendje'}, denk ik. Niks zeggen dat ik het verteld heb 🤫`, 'Fijn dat we dit samen doen. Echt.']]; }, band:[1, 3],
      na(c, w){ kidsBand(gr(c), w ? 2 : 0); return null; }},
    trots:{l:'🥲 Praten over hoe groot ze zijn geworden', als:c => volw(c),
      jij:c => [`Ik zag ${namen(gr(c))} laatst. Wanneer zijn ze zo groot geworden? 🥲`, 'Weet je nog hun eerste stapjes? Het ging zo snel.', 'We hebben het toch maar mooi gedaan met ze, hè?'],
      re:c => [['Ja. Jij miste wel een hoop.', 'Ze zijn volwassen. Praat er met hen over.', 'Hm. Ging snel, ja.'], ['Ik zit hier ook met de fotoalbums 🥲', 'Ja. Ondanks alles hebben we dat goed gedaan ❤️', 'Het huis is zo stil zonder ze.']], band:[1, 3], moraal:2,
      na(c, w){ kidsBand(gr(c), w ? 1 : 0); return null; }},
    zien:{l:'📅 Vragen of je de kinderen mag zien', als:c => klein(c).length > 0, jij:['Mag ik de kinderen dit weekend zien?', 'Kan ik ze een keer ophalen? Ik mis ze echt.', 'Zullen we iets afspreken zodat ik ze kan zien?'],
      re:[['Als je deze keer op tijd bent.', 'Zaterdag om 10 uur. Niet te laat terugbrengen.', 'We zien wel. Je zegt het altijd af.'], ['Natuurlijk! Ze hebben er zin in 😊', 'Goed! Ze vragen steeds naar je.', 'Is goed. Fijn dat je het vraagt.']], band:[2, 2], moraal:1,
      na(c, w){ if (exWrok(c.van) >= 60 && rnd() < .5) return pick(['Over de kinderen praten we via de advocaat.', 'Nee. Niet na alles.']);
        if (verWeg(c)) return w ? `Ze wonen hier in ${verWeg(c)}. Kom maar hierheen, dan regel ik het 😊` : `Ze wonen in ${verWeg(c)}, weet je nog? Dan moet je hierheen komen.`;
        kidsBand(c, 3); return null; }},
  },
};

// Je beste vriend: in jouw team, of bij een andere club (journey.js)
const samenTeam = () => { try { return isSpeler() && vriendBijJou(); } catch { return false; } };
const elders = () => { try { return vriendActief() && !vriendGestopt() && !samenTeam(); } catch { return false; } };
const vriendClub = () => { try { return vriendClubNaam() || `${vw.zijn} club`; } catch { return `${vw.zijn} club`; } };
const VRAAG_VRIEND_TEAM = [['Wie is er morgen als eerste op de training? 😏', 'Ik! Ik zet de wekker extra vroeg ⏰', 'Zie je wel.'], ['Geef jij zaterdag eens een assist op mij? 😂', 'Als jij eens vrijloopt 😂', 'We zien wel.'], ['Zag je hoe de trainer keek na dat partijtje? 😬', 'Haha ja! Morgen laten we zien wat we kunnen 💪', 'Nee.']];
const VRAAG_VRIEND_ELDERS = () => [[`Kom je een keer kijken bij ${vriendClub()}? Ik regel kaartjes 🎟️`, 'Zeker! Zeg maar wanneer 🙌', 'Als ik tijd heb.'], ['Als we ooit tegen elkaar spelen, ga ik je poorten 😎', 'Dat zien we dan wel 😏 Ik ben er klaar voor', 'Haha, droom maar.']];
// Vervolgvraag (soms, met antwoorden): zo ontstaat een gesprekje. [tekst, warm antwoord, kort antwoord]
const VRAAG = {
  get vriend(){ return samenTeam() ? VRAAG_VRIEND_TEAM : elders() ? [...VRAAG_VRIEND_ELDERS(), ...this.vriendOud] : this.vriendOud; },
  vriendOud:[['Trouwens, wanneer kom je weer eens langs?', 'Snel! Ik app je deze week een datum 🤝', 'Weet ik nog niet.'], ['Zag je die goal van gisteren in de Champions League? 🔥', 'Belachelijk! Die ga ik op de training proberen 😂', 'Nee, gemist.'], ['Hoe is het eigenlijk in de kleedkamer bij jullie?', 'Goed! Ik vertel je alles als we elkaar zien 😄', 'Gaat wel.']],
  partner:[['Wat wil je vanavond eten? 🍝', 'Laat mij maar koken vanavond 😘', 'Maakt niet uit.'], ['Kom je vanavond op tijd thuis?', 'Ja! Ik kom meteen na de training ❤️', 'Weet ik nog niet.'], ['Zullen we dit weekend iets leuks doen?', 'Ja! Jij mag kiezen 🥰', 'Misschien, ik moet rusten.']],
  get ouders(){ return [woontBijOuders() ? ['Eten is om 6 uur. Ben je op tijd thuis? 🍲', 'Ik ben er! Wat eten we? 😋', 'Weet ik nog niet.'] : this.oudersEten, ...this.oudersRest]; },
  oudersEten:['Kom je zondag eten? Ik maak je lievelingseten 🍲', 'Ik kom! Ik neem een toetje mee 😋', 'Ik weet nog niet of het lukt.'],
  oudersRest:[['Eet je wel genoeg groente?', 'Ja, elke dag 🥦❤️', 'Ja ja...'], ['Opa wil je graag weer eens zien. Bel je hem?', 'Ik bel hem vanavond, beloofd!', 'Misschien later.']],
  get agent(){ return isSpeler() ? this.agentSpeler : [['Hoe bevalt het leven na je spelerscarrière?', 'Heerlijk! Ik had het eerder moeten doen 😄', 'Wennen.'], ['Zin in een interview over je nieuwe rol?', 'Prima, regel het maar.', 'Liever niet.']]; },
  agentSpeler:[['Even tussendoor: hoe voel je je bij de club?', 'Goed! Ik zit hier op mijn plek.', 'Wisselend. Hou je ogen open.'], ['Zin in een interview volgende week? Goed voor je naam.', 'Prima, regel het maar.', 'Liever niet.'], ['Blijf je fit? Clubs kijken ook naar je fitheid.', 'Ik werk elke dag extra 💪', 'Ja ja, ik weet het.']],
  get maat(){ return [['Trouwens, kom je zaterdag op mijn verjaardag? 🎂', 'Natuurlijk! Ik neem iets lekkers mee 🎁', 'Ik zie nog even.'], ['Hoe is het met je blessuregevoel? Alles goed?', 'Prima, top fit 💪 Dank je!', 'Gaat wel.'], ['Samen extra schieten morgen?', 'Ja! Om 9 uur op het veld ⚽', 'Morgen niet.']].filter(v => (isSpeler() && !this.nietSamen) || !/blessure|training|trainer|wedstrijd/i.test(v[0])); },
  kind:[['Kom je kijken bij mijn wedstrijd? 🥺', 'Ik ben er! Ik sta vooraan te juichen 📣', 'Ik weet niet of het lukt...'], ['Mag ik een nieuwe voetbal? 😇', 'Natuurlijk, kanjer ⚽', 'We zien wel.'], ['Wanneer kom je weer?', 'Dit weekend! Ik beloof het 🤗', 'Binnenkort.']],
  get ex(){ return [['Gaat het wel goed met je? Echt?', 'Ja, het gaat goed. Dank je dat je het vraagt.', 'Prima.'], [perRol('Ik zag je laatst op tv. Je speelde goed.', 'Ik zag je laatst op tv, langs de lijn. Het staat je, trainer zijn.', 'Ik las over je club in de krant. Goed bezig.'), 'Dank je, dat is lief 😊', 'Oké.'], ['Zullen we een keer koffie drinken? Gewoon als vrienden.', 'Is goed. Gewoon als vrienden ☕', 'Liever niet.']]; }, // (een getter: de tekst hangt af van je rol nu)
};

// De extra appjes om te sturen (data/appjes-extra.js): een teamgenoot alleen als jullie samen spelen, je zaakwaarnemer alleen als speler
for (const [s, l] of Object.entries(UIT_EXTRA)) for (const [k, o] of Object.entries(l)){
  if (!OPTIES[s] || OPTIES[s][k]) continue;
  OPTIES[s][k] = s === 'maat' ? {...o, als:c => metJou(c)} : s === 'agent' ? {...o, als:() => isSpeler()} : o;
}
OPTIES.vriend.herstel = OPTIES.maat.herstel = HERSTEL;
function opties(c){ return OPTIES[c.soort] || {}; }
export const appOver = van => { const c = contact(van); if (!c || !c.app) return 0; return Math.max(0, APP_MAX - (st().app[van] || 0)); };
export function appOpties(van){
  const c = contact(van); if (!c || !c.app || appOver(van) <= 0) return [];
  return Object.entries(opties(c)).filter(([k, o]) => past(c, k, o)).map(([k, o]) => ({k, l:o.l}));
}

// Jouw appje, het effect en de reactie van de ander (soms met een vraag terug). Geeft de reactie terug (of null).
export function stuurAan(van, k){
  const c = contact(van); if (!c || !c.app || appOver(van) <= 0) return null;
  const o = opties(c)[k]; if (!o || !past(c, k, o)) return null;
  const s = st(); s.app[van] = (s.app[van] || 0) + 1; gesproken(van);
  // opnieuw beginnen met een ex: flirt.js (hervatFlirt) stuurt jouw appje en de reactie
  if (o.hervat){ hervatFlirt(van, {gevoel:bandVan(c)}); const t = [...telefoon().berichten].reverse().find(b => b.van === van && !b.eigen); return t ? t.tekst : null; }
  eigen(c, pick(woonFilter(c, typeof o.jij === 'function' ? o.jij(c) : o.jij)));
  const w = warm(c);
  // een ex die je pijn deed reageert op jullie verleden (exen.js), niet alsof er niks gebeurd is
  const boos = c.soort === 'ex' ? exReactie(van, k) : null;
  zetBandC(c, boos ? -1 : (o.band || [1, 2])[w]);
  if (o.moraal) mod('moraal', o.moraal);
  if (o.focus) mod('focus', o.focus);
  if (c.soort === 'partner' && k !== 'ruzie'){
    if (rnd() < .6) modArgwaan(-(w ? 2 : 1)); // (lief zijn maakt je partner wat minder achterdochtig)
    if (rnd() < .3) try { modGevoel('partner', 1); } catch {}
  }
  if (c.soort === 'partner' && k === 'ruzie') modArgwaan(-3);
  const anders = boos ? null : o.na ? o.na(c, w) : null;
  const re = boos || anders || minstGehoord(woonFilter(c, (typeof o.re === 'function' ? o.re(c) : o.re)[w]));
  zeg(c, re);
  // soms een vraag terug (bij een warme band vaker)
  if (c.soort === 'maat') VRAAG.nietSamen = !metJou(c); // (een oud-ploegmaat vraagt niet naar jullie training)
  const vr = c.soort === 'partner' ? VRAAG.partner.filter(pastBijWonen) : VRAAG[c.soort];
  if (vr && vr.length && !boos && !eruit(c) && rnd() < (w ? .35 : .15)){
    const [t, wa, kort] = pick(vr);
    zeg(c, t, [{l:wa, moraal:1, actie:'contact', contact:{van, n:2}, sim:true}, {l:kort, actie:'contact', contact:{van, n:-1}}]);
  }
  return re;
}

/* ---------- bellen ---------- */
// [koel, warm] uitkomsten, en wat het oplevert (bellen geeft meer band dan appen bij ouders, kinderen en je partner)
const BEL = {
  vriend:[['Je belt even met *. Het gesprek is kort en wat ongemakkelijk, maar het ijs is gebroken.', 'Je belt *. Eerst is het stil, dan praten jullie toch over vroeger.', 'Je belt *. Het gaat stroef, maar aan het eind lachen jullie weer even.'],
    ['Je belt * en jullie lachen een uur lang om oude verhalen.', 'Je belt * en hoort alle roddels uit de oude buurt. Heerlijk.', '* neemt meteen op: "Eindelijk!" Jullie kletsen tot het donker is.']],
  partner:[['Je belt *. Het gesprek is kort. "We praten vanavond wel."', 'Je belt *. Er valt veel stilte, maar je hoort dat het een beetje goed doet.', 'Je belt *. Eerst is het koel, maar aan het eind zegt * "tot vanavond".'],
    ['Je belt * en jullie kletsen alsof jullie elkaar weken niet gezien hebben.', 'Je belt * gewoon om de stem even te horen. Het maakt je dag beter.', 'Je belt * en jullie maken plannen voor het weekend. Je hangt glimlachend op.']],
  ouders:[['Je belt je ouders. Het blijft een beetje stroef, maar ze zijn blij dat je belt.', 'Je belt naar huis. Je moeder vraagt waarom je zo weinig belt.', 'Je belt je ouders. Kort gesprek, maar het ijs is gebroken.'],
    ['Je belt je ouders. Na een uur hangen jullie op. "Eet je wel genoeg groente?"', 'Je belt naar huis. Je vader wil alles weten over je laatste wedstrijd.', 'Je belt je ouders. Je moeder vertelt alle nieuwtjes uit de straat. Je mist thuis een beetje.']],
  agent:[['Je belt je zaakwaarnemer. Het is kort en zakelijk: "Ik bel je terug."', 'Je zaakwaarnemer neemt pas na lang overgaan op. Erg geïnteresseerd klinkt het niet.', 'Kort gesprek met je zaakwaarnemer. "Speel gewoon goed, dan komt de rest vanzelf."'],
    ['Je belt je zaakwaarnemer. Jullie lopen je plannen door: je voelt je gesteund.', 'Je zaakwaarnemer neemt meteen op en heeft goed nieuws: er wordt over je gepraat.', 'Een fijn gesprek met je zaakwaarnemer. Je weet weer waar je aan toe bent.']],
  maat:[['Je belt *. Het is een kort, wat onwennig gesprek.', 'Je belt *, maar die heeft weinig tijd.', 'Je belt *. Kort, maar het is een begin.'],
    ['Je belt * en jullie lachen om de training van vandaag.', 'Je belt *. Jullie spreken af om samen extra te trainen.', 'Je belt * en hoort alle roddels uit de kleedkamer 😂']],
  ex:[['Je belt *. Het gesprek is kort en ongemakkelijk.', 'Je belt *. Er wordt niet opgenomen; je spreekt iets in en hoort later een kort berichtje terug.', 'Je belt *. Het blijft beleefd, maar afstandelijk.'],
    ['Je belt * en jullie praten rustig bij. Het voelt goed om zonder ruzie te praten.', 'Je belt *. Jullie lachen zelfs even om vroeger.', 'Je belt *. Het is fijn om te horen dat het goed gaat.']],
};
const BELBAND = {vriend:4, partner:5, ouders:6, agent:2, maat:3, kind:5, ex:2};
const MINUTEN = {vriend:[20, 90], partner:[15, 60], ouders:[20, 75], agent:[5, 25], maat:[5, 40], kind:[5, 30], ex:[3, 20]};
const wie = c => c.soort === 'ouders' ? (c.van === 'Pap' ? 'je vader' : 'je moeder') : c.soort === 'agent' ? 'je zaakwaarnemer' : c.van;

const gesprekTekst = (k, min) => k === 'video' ? `📹 Videogesprek van ${min} min` : `📞 Gesprek van ${min} min`;
export const belOver = van => { const c = contact(van); if (!c || !c.bel || c.kan === false) return 0; return st().bel[van] ? 0 : 1; };
export function belOpties(van){
  const c = contact(van); if (!c || !c.bel || !belOver(van)) return [];
  const l = [{k:'bel', l:'📞 Bellen'}, {k:'video', l:'📹 Videobellen'}];
  if (['partner', 'ouders', 'vriend'].includes(c.soort)) l.push({k:'lang', l:'🕰️ Lang bijkletsen'});
  return l;
}
// Een gesprek: de uitkomst komt in S.week.tekst en als "📞 Gesprek van X min" in de chat. Geeft de tekst terug (of null).
export function bel(van, k = 'bel'){
  const c = contact(van); if (!c || !c.bel || !belOver(van)) return null;
  if (!belOpties(van).some(o => o.k === k)) k = 'bel';
  st().bel[van] = true; gesproken(van);
  const w = warm(c);
  // kinderen: kinderen.js regelt het gesprek, het effect en de weektekst
  if (c.soort === 'kind'){
    let r = null; try { r = belKind(van); } catch {}
    const ok = !!(r && r.ok !== false && r.tekst);
    const m = eigen(c, ok ? gesprekTekst(k, randInt(5, 30)) : '📞 Geen gehoor'); if (m) m.bel = k;
    return (r && r.tekst) || null;
  }
  const boos = c.soort === 'ex' ? exBelReactie(van) : null;
  let tekst = boos || pick(woonFilter(c, BEL[c.soort][w])).replace(/\*/g, wie(c));
  if (c.soort === 'ouders' && c.van === 'Pap') tekst = tekst.replace('Je moeder', 'Je vader');
  if (c.soort === 'ouders' && woontBijOuders() && !boos) tekst = w ? `Je belt ${wie(c)} vanaf je kamer, gewoon voor de grap. ${c.van === 'Pap' ? 'Hij' : 'Ze'} lacht en komt met thee naar boven ☕` : `Je belt ${wie(c)} vanaf je kamer. Van beneden klinkt het: "Kom gewoon even naar beneden!"`; // (je woont nog thuis)
  const extra = k === 'video' ? 1 : k === 'lang' ? 2 : 0;
  if (boos){ zetBandC(c, -1); mod('moraal', -1); } else { zetBandC(c, BELBAND[c.soort] + extra); mod('moraal', w ? 2 : 1); }
  if (k === 'lang') mod('focus', -1); // (laat opgebleven)
  if (c.soort === 'partner') modArgwaan(-(w ? 3 : 2));
  if (c.soort === 'ex' && S.sp.relatie && rnd() < .4) modArgwaan(3);
  const [lo, hi] = MINUTEN[c.soort] || [5, 30];
  const min = boos ? 1 : Math.max(1, Math.round(randInt(lo, hi) * (w ? 1 : .5) * (k === 'lang' ? 1.8 : k === 'video' ? 1.2 : 1)));
  const b = eigen(c, gesprekTekst(k, min)); if (b) b.bel = k;
  if (S.week && S.week.tekst) S.week.tekst.push(tekst);
  return tekst;
}

// Voor de lijst in Berichten: wie is het?
export function contactLabel(c){
  if (!c) return '';
  if (c.soort === 'partner') return `Je ${pa.vriend}`;
  if (c.soort === 'ouders') return c.van === 'Pap' ? 'Je vader' : 'Je moeder';
  if (c.soort === 'ex' && c.kids && c.kids.length) return `${pa.Vader} van ${c.kids.length <= 2 ? c.kids.join(' en ') : 'je kinderen'}${(S.sp.exen || []).includes(c.van) ? ' · je ex' : ''}${exVriend(c.van) ? ' · vrienden' : ''}`;
  if (c.soort === 'ex' && exVriend(c.van)) return 'Je ex · vrienden';
  if (c.soort === 'maat' && maatElders(c)) return `Oud-ploegmaat · ${maatClub(c)}`;
  if (c.soort === 'maat' && maatGestopt(c)) return `Oud-ploegmaat · ${maatRol(c)}`;
  return {vriend:'Je beste vriend', agent:'Je zaakwaarnemer', maat:'Ploegmaat', kind:'Je kind', ex:'Je ex'}[c.soort] || '';
}
// De band met iemand in je telefoon (0-100), of null als het geen contact is
export function modContactBand(van, n){ const c = contact(van); if (c) zetBandC(c, n); }
export function contactBand(van){ const c = contact(van); return c ? Math.round(bandVan(c)) : null;
}
