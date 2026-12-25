import { S, mod } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS, clubsLand, divClubs } from '../../data/gegevens.js';
import { SPEEL_LANDEN, thuisLand } from '../../data/landen.js';
import { selectie } from '../competitie/spelers.js';
import { fixture } from '../competitie/competitie.js';
import { vreemdeClub } from '../transfers/buitenland.js';
import { krantMelding } from '../media/roddel.js';
import { band } from './kleedkamer.js';
import { team, vrouwenWereld } from '../../core/geslacht.js';
import { stuurBericht } from '../telefoon.js';
import { herschik } from '../transfers/markt.js';

/* ===================== Je maten: teamgenoten met een eigen verhaal ===================== */
// Bij je eerste club kies je (vanzelf) 2 of 3 vaste teamgenoten: de jongens (of meiden) met wie het het beste klikt. Die volg je je
// hele carrière. Elk seizoen gebeurt er iets in hun leven: ze worden beter of zakken weg, maken een transfer (ook naar het buitenland,
// of naar de club van je rivaal), trouwen, krijgen een kind, raken zwaar geblesseerd en stoppen. Daarna worden ze trainer, analist
// op tv of jeugdtrainer. Je hoort het via de telefoon en de krant, en je komt ze tegen: als tegenstander, als trainer van een
// tegenstander (of van jouw club), en als jij zelf trainer bent als speler die bij je wil komen of als assistent.
// Alles in S.maten = {lijst:[maat], tegen:{jaar, ronde, namen}}; lui aangemaakt, dus oude saves beginnen gewoon zonder.
// Een maat: {id, voor, v, n, pos ('A','M','V','K'), lft, k, land, club (id in dat land), clubNaam, band, status ('actief' | 'gestopt'),
//   rol (null | 'trainer' | 'analist' | 'jeugdtrainer' | 'buiten'), rolClub, rolLand, getrouwd, kinderen, hist:[{jaar, t}], sinds, gezien:{}}

const VOOR_M = ['Sem', 'Daan', 'Milan', 'Jayden', 'Noah', 'Luuk', 'Bram', 'Ryan', 'Thijs', 'Mo', 'Kevin', 'Stijn', 'Jesse', 'Youssef', 'Tim', 'Joey', 'Lars', 'Nick', 'Dani', 'Rick'];
const VOOR_V = ['Lieke', 'Noor', 'Jill', 'Sanne', 'Fenna', 'Esmee', 'Lotte', 'Yara', 'Romée', 'Damaris', 'Sherida', 'Kerstin', 'Lynn', 'Fleur', 'Isa', 'Demi'];
export const POS_NAAM = {A:'aanvaller', M:'middenvelder', V:'verdediger', K:'keeper'};
export const ROL_NAAM = {trainer:'trainer', analist:'analist op tv', jeugdtrainer:'jeugdtrainer', buiten:'buiten het voetbal'};
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export const naamVan = m => `${m.voor} ${m.n}`;
export const isActief = m => m.status === 'actief';
const notitie = (m, t) => { m.hist.push({jaar:S.jaar, t}); if (m.hist.length > 24) m.hist.splice(0, m.hist.length - 24); };
// Waar speelt hij (of werkt hij)? Een club in het land waar jij nu speelt is een echte club (een id); anders alleen een naam
const zelfdeLand = m => m.land === thuisLand();
export function clubVan(m){ return zelfdeLand(m) && m.club != null && CLUBS[m.club] && CLUBS[m.club].n === m.clubNaam ? m.club : null; }
const rolClubId = m => m.rolLand === thuisLand() && m.rolClub != null && CLUBS[m.rolClub] && CLUBS[m.rolClub].n === m.rolClubNaam ? m.rolClub : null;
export const samen = m => isActief(m) && !S.sp.clubloos && clubVan(m) === S.sp.club;

// ---------- de maten kiezen (bij je eerste club, of nu bij een oude save) ----------
export function maten(){
  const sp = S && S.sp; if (!sp) return null;
  if (S.maten) return S.maten;
  if (S.trainer || sp.clubloos || sp.club == null || !CLUBS[sp.club] || S.selectie) return null; // (nog geen club: later)
  const mijn = sp.pos === 'KEEPER' ? 'K' : sp.pos === 'VERD' ? 'V' : sp.pos === 'MID' ? 'M' : 'A';
  const sel = selectie(sp.club).filter(x => x.n && !x.vriend && !x.rivaal);
  if (sel.length < 3) return null;
  // wie klikt het best: de band, dan zo oud als jij, en liefst niet allemaal van dezelfde linie
  const score = x => band(x.n) * 2 - Math.abs((x.lft || 25) - (sp.leeftijd || 20)) * 3 + (x.pos === mijn ? 6 : 0) + (hash(x.n) % 10);
  const kand = sel.slice().sort((a, b) => score(b) - score(a)), gekozen = [];
  for (const x of kand){ if (gekozen.length >= (hash(sp.naam || 'x') % 2 ? 3 : 2)) break; if (gekozen.filter(y => y.pos === x.pos).length >= 2) continue; gekozen.push(x); }
  const v = vrouwenWereld(), land = thuisLand(), bezet = new Set();
  const lijst = gekozen.map((x, i) => {
    const pool = v ? VOOR_V : VOOR_M; let voor = pool[hash(x.n + i) % pool.length]; while (bezet.has(voor)) voor = pick(pool); bezet.add(voor);
    const m = {id:i + 1, voor, v:x.v || voor[0], n:x.n, pos:x.pos || 'M', lft:x.lft || randInt(18, 26), k:x.k || CLUBS[sp.club].s, land, club:sp.club, clubNaam:CLUBS[sp.club].n,
      band:Math.round(band(x.n)), status:'actief', rol:null, getrouwd:false, kinderen:0, hist:[], sinds:S.jaar, gezien:{}};
    notitie(m, `Jullie worden teamgenoten bij ${m.clubNaam}.`);
    return m;
  });
  S.maten = {lijst, tegen:null, volgende:(S.weekNr || 0) + randInt(3, 7)};
  return S.maten;
}

// ---------- een club zoeken: sterker, zwakker of in het buitenland ----------
function zoekClub(m, richting){
  const thuis = thuisLand();
  if (richting === 'buitenland' || (richting === 'omhoog' && m.k >= 72 && rnd() < .4)){
    const land = pick(SPEEL_LANDEN.filter(l => l !== thuis)), max = clubsLand(land), ids = [];
    for (let id = 8; id < max; id++) ids.push(id);
    const kand = ids.map(id => ({id, c:vreemdeClub(land, id)})).filter(x => x.c && x.c.t >= 1).sort((a, b) => Math.abs(a.c.s - m.k) - Math.abs(b.c.s - m.k)).slice(0, 5);
    const x = kand.length ? pick(kand) : null; if (x) return {land, club:x.id, clubNaam:x.c.n, s:x.c.s};
  }
  const alle = [...divClubs(1), ...divClubs(2)].filter(id => id !== clubVan(m) && CLUBS[id]);
  const doel = richting === 'omhoog' ? m.k + 3 : richting === 'omlaag' ? m.k - 5 : m.k;
  const kand = alle.sort((a, b) => Math.abs(CLUBS[a].s - doel) - Math.abs(CLUBS[b].s - doel)).slice(0, 6);
  if (!kand.length) return null;
  const id = pick(kand); return {land:thuis, club:id, clubNaam:CLUBS[id].n, s:CLUBS[id].s};
}
// Naar een andere club: uit de selectie van de oude club, in die van de nieuwe (als die in jouw land is: dan zie je hem in het veld)
function verhuis(m, naar){
  const oud = clubVan(m);
  if (oud != null){ const sel = selectie(oud), i = sel.findIndex(x => x.n === m.n && (x.v || '') === (m.v || '')); if (i >= 0) sel.splice(i, 1); }
  m.land = naar.land; m.club = naar.club; m.clubNaam = naar.clubNaam;
  if (naar.land === thuisLand() && CLUBS[naar.club]){ const sel = selectie(naar.club); if (!sel.some(x => x.n === m.n)) { sel.push({v:m.v, n:m.n, pos:m.pos, basis:m.k >= CLUBS[naar.club].s - 2, k:m.k, lft:m.lft, maat:m.id, g:0, a:0}); herschik(sel); } }
}
// Hij of zij (een teamgenoot in jouw wereld)
const H = () => team.Hij;

// ---------- geblesseerd: hij speelt niet, tot m.blessure (weken) op 0 staat ----------
export const maatGeblesseerd = m => {
  // (oude opslag: hij meldde vorige zomer zijn kruisband, maar speelde gewoon door)
  if (m.blessure === undefined) m.blessure = m.zwaar != null && m.zwaar === S.jaar - 1 && S.ronde < 18 ? 18 - S.ronde : 0;
  return isActief(m) && m.blessure > 0;
};
export const maatBlessure = id => { const m = ((S.maten && S.maten.lijst) || []).find(x => x.id === id); return !!m && maatGeblesseerd(m); };
// Ook in de selectie van zijn club: startElf laat geblesseerden weg
function zetBles(m){ const c = clubVan(m); if (c == null) return; const x = selectie(c).find(y => y.n === m.n && (y.v || '') === (m.v || '') && !y.vriend && !y.rivaal); if (x && ((x.bles || 0) > 0 || m.blessure > 0)) x.bles = m.blessure; }
function herstelWeek(m){
  if (!maatGeblesseerd(m)) return;
  m.blessure--; zetBles(m);
  if (m.blessure <= 0){ notitie(m, 'Terug na een zware knieblessure.'); appje(m, 'Eindelijk weer fit! Mijn knie houdt het 💪 Ik mag weer spelen.', ['Top nieuws! Welkom terug 🙌', 'Rustig opbouwen, hè.']); }
}

// ---------- een bericht van een maat (met een antwoord: dat geeft band) ----------
function appje(m, tekst, antw = ['Gefeliciteerd! 🙌', 'Haha, top.']){
  const b = stuurBericht({van:naamVan(m), tekst, soort:'team', icoon:'⚽', antw:antw.map((l, i) => ({l, moraal:i === 0 ? 1 : 0}))});
  if (b) m.wacht = b.id;
}
// Beantwoordde je het vorige appje? Dan groeit jullie band een beetje (telefoon.js houdt bij wat je koos)
function leesAntwoorden(m){
  if (!m.wacht || !S.telefoon) return;
  const b = S.telefoon.berichten.find(x => x.id === m.wacht); if (!b){ m.wacht = null; return; }
  if (b.beantwoord != null){ m.band = clamp((m.band ?? 50) + (b.beantwoord === 0 ? 5 : 2), 0, 100); m.wacht = null; }
}

// ---------- elke week ----------
export function matenWeek(eerste){
  if (eerste || !S || !S.sp || S.trainer) return;
  const M = maten(); if (!M) return;
  for (const m of M.lijst){ herstelWeek(m); leesAntwoorden(m); if (samen(m)) m.band = Math.round(band(m.n)); }
  tegenstanderMelding(M);
  // af en toe een los appje, of iets kleins uit hun leven (niet elke week: om de 3 tot 7 weken één maat)
  if ((S.weekNr || 0) < (M.volgende || 0)) return;
  M.volgende = (S.weekNr || 0) + randInt(4, 8);
  const m = pick(M.lijst); if (!m) return;
  const r = rnd();
  if (isActief(m) && !m.getrouwd && m.lft >= 24 && r < .12){ m.getrouwd = true; notitie(m, `Trouwt.`); appje(m, `Ik ga trouwen!! 💍 En jij komt natuurlijk. Geen smoesjes.`, ['Natuurlijk ben ik erbij!', 'Eh… ik kijk even of ik kan.']); return; }
  if (m.getrouwd && m.kinderen < 3 && r < .22){ m.kinderen++; notitie(m, m.kinderen === 1 ? 'Wordt voor het eerst ouder.' : `Krijgt een ${m.kinderen}e kindje.`); appje(m, m.kinderen === 1 ? `Ik ben ${vrouwenWereld() ? 'moeder' : 'vader'} geworden! 👶 Slaap is voor later.` : `Nummer ${m.kinderen} is er! Het wordt druk thuis 😅`); return; }
  // (geblesseerd: dan gaat het over zijn herstel)
  if (maatGeblesseerd(m)){ const [t, a, b] = pick([[`Weer een dag alleen in de krachthonk… mijn knie wordt sterker, maar het duurt zo lang 😩`, 'Hou vol! Je komt sterker terug 💪', 'Sterkte.'], [`Nog ongeveer ${m.blessure} weken, zegt de fysio. Ik mis het veld zo erg.`, 'Aftellen maar! Ik kom snel langs 🙌', 'Dat valt mee toch?'], ['Vandaag voor het eerst weer een stukje gefietst. Kleine stapjes 🚴', 'Lekker bezig! Rustig aan opbouwen 💪', 'Mooi.']]); appje(m, t, [a, b]); return; }
  // gewoon even contact (speelt hij nu bij jou, dan appt hij al mee met je teamgenoten: telefoon-bronnen.js maatBericht)
  if (isActief(m) && samen(m)) return;
  // (elk appje met zijn eigen antwoorden: [tekst, warm antwoord, kort antwoord])
  const nu = isActief(m) ? ([[`Hoe is het daar bij ${S.sp.clubloos ? 'jou' : CLUBS[S.sp.club] ? CLUBS[S.sp.club].n : 'jou'}? Ik mis onze tijd samen.`, 'Ik mis jou ook, maat! Het gaat goed hier.', 'Gaat prima.'], [`Zag je laatste wedstrijd. Niet slecht, maat 😉`, 'Haha dank je! Van jou geleerd 😉', 'Thanks.'], [`Hier bij ${m.clubNaam} is het prima. Wanneer spreken we weer af?`, 'Na het seizoen! Ik trakteer 🍻', 'Ooit.']])
    : [[`Ik zat net te kijken naar beelden van vroeger. Wat waren we jong 😂`, 'Haha, en wat een kapsels hadden we 😂', 'Haha ja.'], [`Mis het voetbal soms wel, hoor. Geniet ervan zolang het kan.`, 'Doe ik, maat. Kom eens kijken!', 'Zal ik doen.'], m.rol === 'trainer' ? [`Trainer zijn is zwaarder dan ik dacht. Respect voor al die trainers die we gek maakten.`, 'Haha, karma 😂 Je doet het vast goed!', 'Succes ermee.'] : [`Kom je een keer langs? Ik ben benieuwd hoe het met je gaat.`, 'Graag! Ik kom na het seizoen langs.', 'Als ik tijd heb.']];
  const [tekst, warm, kort] = pick(nu); appje(m, tekst, [warm, kort]);
}

// Speel je deze week tegen een club van een maat (als speler of als trainer)? Een appje en een regel voor het verslag
function tegenstanderMelding(M){
  const sp = S.sp; if (sp.clubloos) return;
  let fx = null; try { fx = fixture(S.ronde); } catch (e){ fx = null; }
  if (!fx || fx.opp == null) { M.tegen = null; return; }
  const sl = `${S.jaar}-${S.ronde}`;
  const tegen = M.lijst.filter(m => (isActief(m) && clubVan(m) === fx.opp) || (m.rol === 'trainer' && rolClubId(m) === fx.opp));
  const speelt = tegen.filter(m => !maatGeblesseerd(m)); // (geblesseerd: dan staat hij niet tegenover je)
  M.tegen = speelt.length ? {jaar:S.jaar, ronde:S.ronde, opp:fx.opp, namen:speelt.map(m => m.id)} : null;
  for (const m of tegen){
    if (m.gezien[sl]) continue; m.gezien = {[sl]:1}; // (alleen de laatste onthouden)
    const club = CLUBS[fx.opp].n;
    if (maatGeblesseerd(m)) appje(m, `Zondag speel je tegen ${club}, maar ik kan niet meedoen met die knie 😩 Ik zit op de tribune.`, ['Balen! Ik kom na afloop even naar je toe 🙌', 'Sterkte met je herstel.']);
    else if (isActief(m)) appje(m, `Zondag staan we tegenover elkaar! ${club} tegen jou… ik ga je geen meter ruimte geven 😈`, ['Ik ga je pijn doen, maat 😂', 'Succes, maar niet te veel.']);
    else appje(m, `Zondag sta ik met ${club} langs de lijn tegen jullie. Ik ken al je trucjes, dus pas maar op 😉`, ['Ik heb nieuwe trucjes, coach.', 'Laat je spelers maar zweten.']);
  }
}
// Voor het wedstrijdverslag: een regel bij de aftrap als je tegen een oude maat speelt (of null)
export function matenVerslag(){
  const M = S && S.maten, W = S && S.M; if (!M || !M.tegen || !W) return null;
  if (M.tegen.jaar !== S.jaar || M.tegen.ronde !== S.ronde || (W.opp != null && W.opp !== M.tegen.opp)) return null;
  const lijst = M.lijst.filter(m => M.tegen.namen.includes(m.id) && !maatGeblesseerd(m)); if (!lijst.length) return null;
  const m = lijst[0];
  if (!isActief(m)) return `Langs de andere lijn staat je oude maat ${naamVan(m)}, nu trainer. Jullie geven elkaar een stevige hand.`;
  return pick([`Voor de aftrap geven jij en ${naamVan(m)} elkaar een knuffel. Daarna is het even geen vriendschap.`,
    `Je oude maat ${naamVan(m)} staat vandaag tegenover je. ${H()} knipoogt naar je in de spelerstunnel.`,
    `Weerzien met ${naamVan(m)}: de ${POS_NAAM[m.pos]} van ${CLUBS[M.tegen.opp] ? CLUBS[M.tegen.opp].n : 'de tegenstander'}, ooit je teamgenoot.`]);
}

// ---------- in de wedstrijd: een oude maat (als speler) bij de tegenstander ----------
// De maat die vandaag tegenover je staat (of null)
export function maatTegenstander(){
  const M = S && S.maten, W = S && S.M; if (!M || !M.tegen || !W || W.inter || W.o23 || W.proef || W.selectie) return null;
  if (M.tegen.jaar !== S.jaar || M.tegen.ronde !== S.ronde || (W.opp != null && W.opp !== M.tegen.opp)) return null;
  return M.lijst.find(m => M.tegen.namen.includes(m.id) && isActief(m) && !maatGeblesseerd(m) && clubVan(m) === M.tegen.opp) || null;
}
const maatOp = id => (S.maten && S.maten.lijst.find(m => m.id === id)) || null;
export const maatNaam = id => { const m = maatOp(id); return m ? m.voor : 'je oude maat'; };
export function zetMaatBand(id, n){ const m = maatOp(id); if (m) m.band = clamp((m.band ?? 50) + n, 0, 100); }
// Na afloop: shirts ruilen, samen napraten of plagen
export function maatNaOpties(M){
  const gewonnen = M.us > M.them, verloren = M.us < M.them;
  return [{toon:'kalm', l:'Shirts ruilen', e:'band +5'}, {toon:'bal', l:'Samen napraten bij de spelersbus', e:'band +3 · moraal +2'},
    gewonnen ? {toon:'fel', l:`${team.Hem} plagen met de uitslag`, e:'band −3 · moraal +3'} : verloren ? {toon:'fel', l:'Zonder iets te zeggen naar binnen', e:'band −5'} : {toon:'fel', l:'"Volgende keer pak ik je"', e:'band −1 · moraal +2'}];
}
export function maatNa(i){
  const W = S.M; if (!W || !W.maatTegen || W.maatTegen.keuze != null) return;
  const m = maatOp(W.maatTegen.id), o = maatNaOpties(W)[i]; if (!m || !o) return;
  W.maatTegen.keuze = i; const n = m.voor;
  if (o.toon === 'kalm'){ zetMaatBand(m.id, 5); notitie(m, 'Shirts geruild na een wedstrijd tegen elkaar.'); W.maatTegen.uit = `Jullie ruilen shirts in de middencirkel. "Deze hangt straks naast mijn bed," lacht ${n}.`; }
  else if (o.toon === 'bal'){ zetMaatBand(m.id, 3); mod('moraal', 2); W.maatTegen.uit = `Jullie praten nog een kwartier bij de spelersbus over vroeger, tot ${team.zijn} trainer toetert.`; }
  else if (W.us > W.them){ zetMaatBand(m.id, -3); mod('moraal', 3); W.maatTegen.uit = `Je wijst lachend naar het scorebord. ${n} schudt ${team.zijn} hoofd: "Dit krijg je terug, maat."`; }
  else if (W.us < W.them){ zetMaatBand(m.id, -5); W.maatTegen.uit = `Je loopt zonder iets te zeggen naar binnen. Even later appt ${n}: "Alles goed?"`; }
  else { zetMaatBand(m.id, -1); mod('moraal', 2); W.maatTegen.uit = `"Volgende keer pak ik je," zeg je. "Dat zei je bij de training ook altijd," grijnst ${n}.`; }
}

// ---------- elk seizoen: het leven gaat door ----------
export function matenSeizoen(){
  const M = S && S.maten; if (!M) return;
  for (const m of M.lijst){
    m.lft++;
    if (!samen(m)) m.band = clamp((m.band ?? 50) - 1, 0, 100); // (uit het oog…)
    if (isActief(m)) actiefSeizoen(m); else gestoptSeizoen(m);
  }
}
function actiefSeizoen(m){
  if (m.blessure > 0 || m.blessure === undefined){ m.blessure = 0; zetBles(m); } // (een oude blessure is na dit seizoen voorbij)
  // groeien of wegzakken
  const d = m.lft <= 23 ? randInt(1, 4) : m.lft <= 28 ? randInt(-1, 2) : m.lft <= 31 ? randInt(-2, 0) : randInt(-4, -1);
  m.k = clamp(m.k + d, 30, 95);
  if (d >= 3) notitie(m, `Breekt door: klasse ${m.k}.`);
  // zwaar geblesseerd
  if (rnd() < .07){ m.k = clamp(m.k - randInt(3, 6), 30, 95); m.zwaar = S.jaar; m.blessure = randInt(16, 22); zetBles(m); notitie(m, 'Zware knieblessure: maanden aan de kant.');
    appje(m, `Kruisband… 😞 Ik lig er zeker een half jaar uit.`, ['Sterkte, ik kom langs!', 'Je komt sterker terug.']); }
  // stoppen
  const stopKans = m.lft >= 37 ? 1 : m.lft >= 33 ? .25 + (m.lft - 33) * .15 : m.zwaar === S.jaar && m.lft >= 30 ? .3 : 0;
  if (rnd() < stopKans){ stop(m); return; }
  if (m.blessure > 0) return; // (net zwaar geblesseerd: geen club koopt hem nu)
  // een transfer
  const s = clubVan(m) != null ? CLUBS[clubVan(m)].s : m.k;
  const R = S.sp.rivaal, rivClub = R && !R.gestopt && R.club != null && CLUBS[R.club] && R.club !== S.sp.club ? R.club : null;
  let naar = null;
  if (rivClub != null && rnd() < .05) naar = {land:thuisLand(), club:rivClub, clubNaam:CLUBS[rivClub].n, s:CLUBS[rivClub].s};
  else if (m.k > s + 4 && rnd() < .4) naar = zoekClub(m, 'omhoog');
  else if (m.k < s - 6 && rnd() < .4) naar = zoekClub(m, 'omlaag');
  else if (rnd() < .1) naar = zoekClub(m, rnd() < .3 ? 'buitenland' : 'gelijk');
  if (naar && naar.clubNaam !== m.clubNaam){
    const wasSamen = samen(m), buitenland = naar.land !== thuisLand();
    verhuis(m, naar);
    const bijRivaal = rivClub != null && naar.club === rivClub && !buitenland;
    notitie(m, `Transfer naar ${m.clubNaam}${buitenland ? ` (${m.land})` : ''}.`);
    appje(m, bijRivaal ? `Ik heb getekend bij ${m.clubNaam}… ja, de club van jouw rivaal. Sorry maat 🙈 Zaken zijn zaken.`
      : wasSamen ? `Het is officieel: ik ga naar ${m.clubNaam}. Ik ga de kleedkamer met jou missen 😢`
      : `Nieuws! Ik ga naar ${m.clubNaam}${buitenland ? ` in ${m.land}` : ''}. ${buitenland ? 'Avontuur!' : 'Een nieuwe stap.'}`, ['Gefeliciteerd! Verdiend.', bijRivaal ? 'Verrader! 😤' : 'Ik ga je missen.']);
    if (m.k >= 60) krantMelding(`${naamVan(m)} naar ${m.clubNaam}`, `${m.voor} ${m.n} (${m.lft}) maakt de overstap naar ${m.clubNaam}${buitenland ? ` in ${m.land}` : ''}.${wasSamen ? ` ${H()} speelde samen met ${S.sp.naam}.` : ''}`);
  }
}
function stop(m){
  const oud = clubVan(m);
  if (oud != null){ const sel = selectie(oud), i = sel.findIndex(x => x.n === m.n && (x.v || '') === (m.v || '')); if (i >= 0) sel.splice(i, 1); }
  m.status = 'gestopt'; m.gestopt = S.jaar; m.rol = null;
  notitie(m, `Stopt met voetballen, op ${m.lft}-jarige leeftijd.`);
  appje(m, `Het is klaar. Ik stop. Mijn lijf wil niet meer… Bedankt voor alles, maat. Jij moet nog even doorgaan, hè!`, ['Wat een carrière! 🙏', 'Nee joh, nog één jaar!']);
  if (m.k >= 58) krantMelding(`${naamVan(m)} zet punt achter carrière`, `${m.voor} ${m.n} stopt op ${m.lft}-jarige leeftijd met voetballen.`);
}
function gestoptSeizoen(m){
  if (m.rol && m.rol !== 'buiten'){
    // een trainer kan opklimmen, of bij jouw club terechtkomen
    if (m.rol === 'trainer' && rnd() < .3){ const naar = zoekClub({...m, k:clamp((m.k || 60) + randInt(-4, 6), 35, 90)}, 'gelijk'); if (naar && naar.land === thuisLand()) zetRol(m, 'trainer', naar, true); }
    if (m.rol === 'trainer' && !S.trainer && !S.sp.clubloos && rnd() < .06 && CLUBS[S.sp.club]) zetRol(m, 'trainer', {land:thuisLand(), club:S.sp.club, clubNaam:CLUBS[S.sp.club].n}, true);
    return;
  }
  if (m.rol === 'buiten') return;
  // het jaar na het stoppen: wat ga je doen?
  const r = rnd();
  if (r < .45){ const naar = zoekClub({...m, k:clamp((m.k || 60) - 8, 35, 90)}, 'gelijk'); if (naar) { zetRol(m, 'trainer', {...naar, land:thuisLand()}); return; } }
  if (r < .65){ m.rol = 'analist'; notitie(m, 'Wordt analist op tv.'); appje(m, `Je kunt me voortaan op tv zien! Ik ben analist geworden. Ik zal mild zijn over jou… misschien 😏`, ['Haha, ik ga kijken! Wees lief 😂', 'Pas maar op wat je zegt.']); return; }
  if (r < .88){ m.rol = 'jeugdtrainer'; m.rolClubNaam = m.clubNaam; notitie(m, `Wordt jeugdtrainer bij ${m.clubNaam}.`); appje(m, `Ik ben jeugdtrainer geworden bij ${m.clubNaam}. Die kids zijn net zo eigenwijs als wij vroeger 😂`); return; }
  m.rol = 'buiten'; notitie(m, 'Begint een eigen zaak, buiten het voetbal.'); appje(m, 'Ik heb een eigen zaak geopend! Voetbal blijft mijn liefde, maar dit is ook mooi.');
}
function zetRol(m, rol, naar, wissel){
  m.rol = rol; m.rolLand = naar.land; m.rolClub = naar.club; m.rolClubNaam = naar.clubNaam;
  const bijJou = !S.trainer && !S.sp.clubloos && naar.land === thuisLand() && naar.club === S.sp.club;
  notitie(m, `${wissel ? 'Wordt' : 'Begint als'} trainer van ${naar.clubNaam}.`);
  if (bijJou){ mod('vert', 5); appje(m, `Je gaat het niet geloven… ik ben jouw nieuwe trainer! 😅 Geen voorkeursbehandeling, hè.`, ['Haha, coach! Ik ga hard werken.', 'Dit wordt raar…']);
    krantMelding(`${naamVan(m)} nieuwe trainer van ${naar.clubNaam}`, `De oud-ploeggenoot van ${S.sp.naam} neemt het roer over.`); }
  else appje(m, `Ik ben trainer geworden van ${naar.clubNaam}! Wie weet sta ik ooit tegenover je 😉`);
}

// ---------- als jij trainer bent ----------
// Eén keer per seizoen: een actieve maat die bij je wil komen (een transfervrije speler) of een gestopte maat die assistent wil worden
export function matenTrainer(){
  const M = S && S.maten, T = S && S.trainer; if (!M || !T) return null;
  if (M.trainerJaar === S.jaar) return M.aanbod || null;
  M.trainerJaar = S.jaar; M.aanbod = null;
  const speler = M.lijst.filter(m => isActief(m) && clubVan(m) !== T.club && m.lft <= 34).sort((a, b) => b.band - a.band)[0];
  const assistent = !T.maatAssistent && M.lijst.filter(m => !isActief(m) && m.rol !== 'trainer').sort((a, b) => b.band - a.band)[0];
  if (speler && rnd() < .6){ M.aanbod = {soort:'speler', id:speler.id};
    appje(speler, `Hé coach! 😄 Mijn contract loopt af. Zou ik bij jou kunnen komen spelen? Je weet wat je aan me hebt.`, ['Ik ga erover nadenken!', 'We zien wel.']); }
  else if (assistent){ M.aanbod = {soort:'assistent', id:assistent.id};
    appje(assistent, `Ik hoorde dat je trainer bent. Zoek je nog een assistent? Ik zou het geweldig vinden om weer samen te werken.`, ['Laten we praten!', 'Ik denk erover na.']); }
  return M.aanbod;
}
export function accepteerMaat(){
  const M = S.maten, T = S.trainer; if (!M || !T || !M.aanbod) return null;
  const m = M.lijst.find(x => x.id === M.aanbod.id); if (!m){ M.aanbod = null; return null; }
  let tekst;
  if (M.aanbod.soort === 'speler' && CLUBS[T.club]){ verhuis(m, {land:thuisLand(), club:T.club, clubNaam:CLUBS[T.club].n}); notitie(m, `Tekent transfervrij bij ${m.clubNaam}, onder jou als trainer.`);
    tekst = `${naamVan(m)} tekent transfervrij bij ${m.clubNaam}. Je oude maat speelt nu voor jou.`; }
  else { T.maatAssistent = m.id; m.rol = 'assistent'; m.rolClubNaam = CLUBS[T.club] ? CLUBS[T.club].n : ''; notitie(m, 'Wordt jouw assistent-trainer.');
    tekst = `${naamVan(m)} wordt je assistent-trainer. Samen langs de lijn, net als vroeger in de kleedkamer.`; }
  m.band = clamp((m.band ?? 50) + 8, 0, 100); M.aanbod = null;
  return tekst;
}
export function weigerMaat(){ const M = S.maten; if (!M || !M.aanbod) return; const m = M.lijst.find(x => x.id === M.aanbod.id); if (m) m.band = clamp((m.band ?? 50) - 4, 0, 100); M.aanbod = null; }

// Een korte zin over waar een maat nu is (voor de kaartjes en de carrière-tegel)
export function waarNu(m){
  if (maatGeblesseerd(m)) return `Geblesseerd aan zijn knie bij ${m.clubNaam}: nog ${m.blessure} ${m.blessure === 1 ? 'week' : 'weken'}`.replace('zijn', team.zijn);
  if (isActief(m)) return samen(m) ? `Je teamgenoot bij ${m.clubNaam}` : `Speelt bij ${m.clubNaam}${m.land !== thuisLand() ? ` (${m.land})` : ''}`;
  if (m.rol === 'trainer') return `Trainer van ${m.rolClubNaam}`;
  if (m.rol === 'assistent') return `Jouw assistent-trainer`;
  if (m.rol === 'jeugdtrainer') return `Jeugdtrainer bij ${m.rolClubNaam || m.clubNaam}`;
  if (m.rol === 'analist') return 'Analist op tv';
  if (m.rol === 'buiten') return 'Buiten het voetbal';
  return 'Gestopt met voetballen';
}
