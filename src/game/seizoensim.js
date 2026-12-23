import { S, tmp } from '../core/state.js';
import { rnd } from '../core/utils.js';
import { CLUBS, TRAINBAAR } from '../data/gegevens.js';
import { fixture } from './competitie/competitie.js';
import { naBeker, naWedstrijd } from './competitie/beker.js';
import { naNacompetitie } from './competitie/nacompetitie.js';
import { kiesEvent } from './gebeurtenissen.js';
import { naInterland } from './interlands/interlands.js';
import { geefNaam } from './prive/gezin.js';
import { flirts } from './prive/flirt.js';
import { beantwoord } from './prive/school.js';
import { beantwoord as telAntwoord, telefoon } from './telefoon.js';
import { gymGewoonte } from './speler/groei-melding.js';
import { doeActiviteit, plafond } from './week.js';
import { isDerby } from './wedstrijd/fans-pers.js';
import { rustWeek, simuleer, startWedstrijd } from './wedstrijd/wedstrijd.js';

/* ===================== Het seizoen simuleren ===================== */
// Speelt week na week door, en stopt bij de grote momenten: de transferperiode, een verhaalhoofdstuk, een interland,
// een eindtoernooi, een derby, een bekerwedstrijd, een transferbod en het einde van het seizoen. Kleine keuzes maakt het spel zelf, zoals een gewone
// speler: niet elke week de perfecte training en niet altijd de veiligste optie in de wedstrijd (anders groei je sneller dan als je zelf speelt).
// Ben je geblesseerd als je op simuleren klikt, dan stopt het niet bij wedstrijden (ook niet bij een derby: je zit toch
// op de tribune), maar wel zodra je weer fit bent.
const STOP = {venster:'de transferperiode is open', oproep:'de bondscoach roept je op', toernooi:'het eindtoernooi begint', seizoenEinde:'het seizoen zit erop'};
// Appjes beantwoorden zoals een gewone speler: bij vrienden, familie en je partner het warmste antwoord; bij een flirt meestal
// meegaan, soms kort, af en toe afspreken (dat opent de afspraak als gebeurtenis). Nooit zomaar blokkeren of het uitmaken.
function kiesAntwoord(b){
  const a = b.antw, sim = a.findIndex(x => x.sim); // (een gesprek of je partner die iets merkt: het antwoord dat een gewone speler kiest)
  if (sim >= 0) return sim;
  if (b.soort === 'flirt'){
    const i = d => a.findIndex(x => x.doe === d), af = i('afspreken'), fl = i('flirt'), k = i('kort'), h = i('afhouden'), r = rnd();
    if (af >= 0 && r < .15) return af;
    if (fl >= 0 && r < .6) return fl;
    return k >= 0 ? k : fl >= 0 ? fl : af >= 0 ? af : h >= 0 ? h : -1;
  }
  let beste = -1, score = -1e9;
  a.forEach((x, i) => { if (x.actie) return; const s = (x.band ? x.band.n || 0 : 0) + (x.moraal || 0); if (s > score){ score = s; beste = i; } });
  return beste;
}
// (een antwoord kan een nieuw appje opleveren, zoals het volgende bericht in een gesprek: daarom een paar rondes, anders voelt de ander zich genegeerd)
// (fase: het scherm waarin je bent; als trainer 'trainer'. Opent een antwoord een gebeurtenis, dan eerst die)
export function appjesBeantwoorden(fase = 'week'){
  for (let ronde = 0; ronde < 8; ronde++){
    const open = telefoon().berichten.filter(b => b.antw && b.beantwoord == null && !b.eigen && b.soort !== 'media');
    if (!open.length) return;
    let gedaan = 0;
    for (const b of open){
      if (S.fase !== fase) return; // (een afspraak opent een gebeurtenis: eerst die)
      const i = kiesAntwoord(b); if (i >= 0){ telAntwoord(b.id, i); gedaan++; }
    }
    if (!gedaan) return;
  }
}
// De sportschool tijdens het simuleren: net zo vaak als jij de laatste weken zelf ging (groei-melding.js gymGewoonte, hooguit
// 3 van de 5 weken: het kost je ook een training). Niet als je geblesseerd of moe bent (dan eerst revalideren of rust)
let GYM = null;
function weekKeuzes(){
  const sp = S.sp, w = S.week;
  appjesBeantwoorden(); if (S.fase !== 'week') return;
  if (w.school && !w.school.klaar) beantwoord(rnd() < .7 ? w.school.goed : (w.school.goed + 1) % 3);
  if (sp.geboorte && sp.geboorte.opties) geefNaam(sp.geboorte.opties[0]);
  if (!w.gedaan){
    if (sp.blessure > 0) doeActiviteit('revalidatie');
    else if (sp.fit < 55) doeActiviteit('rust');
    else if (GYM && GYM.kans && rnd() < GYM.kans){ GYM.n++; doeActiviteit('gym'); }
    // zoals een gewone speler: meestal trainen (je zwakste eigenschap die nog niet aan je plafond zit), soms rust, video of mentale training
    else { const r = rnd(), k = TRAINBAAR.filter(x => sp.a[x] < plafond()).sort((a, b) => sp.a[a] - sp.a[b])[0] || null;
      if (r < .6 && k) doeActiviteit('train', k); else if (r < .75) doeActiviteit('video'); else if (r < .85) doeActiviteit('mentaal'); else doeActiviteit('rust'); }
  }
}
// Elke bekerwedstrijd waarin je meedoet speel je zelf (niet alleen de halve finale en de finale): het simuleren stopt ervoor
function grootBeker(){
  const M = S.M; if (!M || !M.beker || M === BEGIN_M || !(M.rol === 'basis' || M.rol === 'invaller')) return null;
  return `de ${M.beker.ronde.toLowerCase()} van de ${M.beker.naam} tegen ${M.zij} speel je zelf`;
}
const naEind = M => M && M.inter ? naInterland() : M && M.po ? naNacompetitie() : M && M.beker ? naBeker() : naWedstrijd();
export function simuleerSeizoen(){
  tmp.simBezig = true; // (trager groeien: week.js)
  try { return simuleerDoor(); } finally { tmp.simBezig = false; }
}
// (de wedstrijd waar je op stond toen je op simuleren drukte: die speel je dan bewust niet zelf, dus die stopt het niet)
let BEGIN_M = null;
// Wat er gebeurde tijdens het simuleren (S.simVerslag, getoond in het weekscherm): je appjes, de gebeurtenissen en je privéleven
let VERSLAG = null;
function prive(){
  const sp = S.sp, r = sp.relatie;
  return {rel:r ? r.naam : null, zw:!!(sp.zwanger > 0 || (r && r.zwanger > 0)), kids:(sp.kinderen || []).map(k => k.naam), flirts:flirts().map(f => f.naam), vriend:sp.vriend ? sp.vriend.voornaam : null};
}
function priveVerschil(a, b){
  const uit = [];
  if (a.rel !== b.rel){
    if (a.rel && b.rel) uit.push(`💔 Het is uit met ${a.rel}. Nu ben je samen met ${b.rel}.`);
    else if (a.rel) uit.push(`💔 Het is uit met ${a.rel}.`);
    else uit.push(`❤️ Je hebt een relatie met ${b.rel}.`);
  }
  if (!a.zw && b.zw) uit.push('🤰 Er is een kindje op komst!');
  for (const k of b.kids) if (!a.kids.includes(k)) uit.push(`👶 Je kindje is geboren: ${k}.`);
  for (const f of b.flirts) if (!a.flirts.includes(f)) uit.push(`😏 Je hebt een nieuw geheim contact: ${f}.`);
  for (const f of a.flirts) if (!b.flirts.includes(f) && f !== b.rel) uit.push(`🚪 Het contact met ${f} is voorbij.`);
  if (a.vriend && !b.vriend) uit.push(`👋 Je bent je beste vriend ${a.vriend} kwijt.`);
  return uit;
}
function simuleerDoor(){
  BEGIN_M = S.fase === 'match' ? S.M : null;
  VERSLAG = {ev:[]}; const p0 = prive(), tel0 = telefoon().teller || 0;
  GYM = {kans:Math.min(.6, gymGewoonte()), n:0, s0:Math.round(S.sp.spier || 0)};
  const sp = S.sp, tel = {wed:0, W:0, G:0, V:0, g:0, a:0}, start = S.ronde, totFit = sp.blessure > 0; let reden = null, stil = 0, vorige = '';
  const geblesseerd = () => sp.blessure > 0;
  const telWed = M => { if (!M || M.geteldSim) return; M.geteldSim = true; tel.wed++; tel[M.us > M.them ? 'W' : M.us < M.them ? 'V' : 'G']++; tel.g += M.goals || 0; tel.a += M.assists || 0; };
  for (let n = 0; n < 2000; n++){
    const f = S.fase, sleutel = `${f}|${S.jaar}|${S.ronde}|${S.M ? S.M.idx : ''}`;
    if (sleutel === vorige){ if (++stil > 3){ reden = 'er moet iets gekozen worden'; break; } } else { stil = 0; vorige = sleutel; }
    if (STOP[f]){ reden = STOP[f]; break; }
    // weer fit: stoppen aan het begin van de week (of bij het bericht over je terugkeer), dan kies je zelf weer
    if (totFit && !geblesseerd() && (f === 'week' || f === 'event')){ reden = 'je bent weer fit'; break; }
    if (f === 'week'){
      weekKeuzes(); if (S.fase !== 'week') continue; // (een activiteit kan een gebeurtenis openen: die eerst)
      if (S.week.school && !S.week.school.klaar) { reden = 'eerst je schoolwerk'; break; }
      const fx = sp.clubloos ? null : fixture(S.ronde);
      if (!fx){ rustWeek(); continue; }
      if (!sp.o23 && isDerby(fx.opp) && !geblesseerd()){ reden = `de derby tegen ${CLUBS[fx.opp].n} speel je zelf`; break; }
      startWedstrijd(); if (S.fase === 'match'){ if ((reden = grootBeker())) break; simuleer(true); } continue;
    }
    if (f === 'match'){ if (S.M && S.M.derby && S.M.rol !== 'blessure'){ reden = `de derby tegen ${S.M.zij} speel je zelf`; break; } if ((reden = grootBeker())) break; simuleer(true); continue; }
    if (f === 'matchEnd'){ telWed(S.M); naEind(S.M); continue; }
    if (f === 'event'){
      if (S.ev && S.ev.soort === 'transfer'){ reden = 'er ligt een bod op je'; break; }
      // (sim:true = de keuze die alles bij het oude laat, zoals bij een affaire: niet meteen opbiechten of je partner verlaten)
      const o = (S.ev && S.ev.opts) || []; let i = o.findIndex(x => x.sim); if (i < 0) i = o.findIndex(x => x.toon === 'bal'); if (i < 0) i = 0;
      const ev = S.ev, wk = S.ronde + 1, voor = S.week ? S.week.tekst.length : 0;
      kiesEvent(i);
      if (ev && ev.tekst && o[i]) VERSLAG.ev.push({w:wk, tekst:ev.tekst, keuze:o[i].l, uit:S.week && S.week.tekst.length > voor ? S.week.tekst[voor] : ''});
      continue;
    }
    reden = 'hier kies je zelf'; break;
  }
  const weken = Math.max(0, S.ronde - start), samen = tel.wed ? ` ${tel.wed} ${tel.wed === 1 ? 'wedstrijd' : 'wedstrijden'} gesimuleerd: ${tel.W}W ${tel.G}G ${tel.V}V, ${tel.g} ${tel.g === 1 ? 'goal' : 'goals'} en ${tel.a} ${tel.a === 1 ? 'assist' : 'assists'} van jou.` : '';
  const gym = GYM.n ? ` ${GYM.n} keer naar de sportschool (spieren ${GYM.s0} → ${Math.round(sp.spier || 0)}).` : ''; tel.gym = GYM.n; GYM = null;
  S.simMelding = `⏸ Gesimuleerd tot week ${Math.min(S.ronde + 1, 99)}: ${reden || 'klaar'}.${samen}${gym}`;
  // (in het weekscherm staat de melding bovenaan het verslag: render/views/simverslag.js)
  if (S.fase === 'match' && S.M && S.M.log) S.M.log.unshift({m:'', t:S.simMelding, k:'info'});
  if (S.fase === 'venster' && S.venster) S.venster.intro = S.simMelding + ' ' + S.venster.intro;
  // je appjes van deze periode (nieuw binnengekomen), met wat het spel voor je terugstuurde
  const tel2 = telefoon().berichten.filter(b => b.id > tel0 && !b.eigen && b.soort !== 'media')
    .map(b => ({w:b.ronde + 1, van:b.van, icoon:b.icoon || '', tekst:b.tekst, antw:b.antw && b.beantwoord != null ? b.antw[b.beantwoord].l : ''}));
  S.simVerslag = {jaar:S.jaar, ronde:S.ronde, kop:S.simMelding, prive:priveVerschil(p0, prive()), ev:VERSLAG.ev.slice(-60), tel:tel2};
  VERSLAG = null;
  return {reden, weken, ...tel};
}
