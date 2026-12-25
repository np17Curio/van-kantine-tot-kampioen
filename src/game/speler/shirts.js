import { S, club, mod } from '../../core/state.js';
import { clamp, pick, rnd } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { tenuesVoor } from '../../data/tenues.js';
import { ik, team, vr } from '../../core/geslacht.js';
import { VOORL, landNaam, selectie } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { registreerActie, stuurBericht } from '../telefoon.js';
import { rivaal, rivaalNaam } from './rivaal.js';
import { vriendBijTegenstander, vriendNaam } from './journey.js';
import { ouders } from '../prive/familie.js';

/* ===================== Shirts ruilen en matchballen ===================== */
// Na een bijzondere wedstrijd (een sterke tegenstander, een bekerfinale, een interland, je rivaal of je jeugdvriend aan de
// overkant) vraagt een speler van de tegenstander om je shirt, of vraag jij het zijne. Het shirt komt in je verzameling:
// S.sp.shirts = [{van, club, jaar, waarom, kleur}]. Een hattrick: je mag de matchbal houden (S.sp.ballen = [{jaar, tegen, goals}]).
// shirtsNaWedstrijd(M) noteert het na de wedstrijd (S.sp.shirtWacht); shirtsWeek() zet het de week erna klaar als keuze,
// of als appje als er al een andere keuze wacht.

export const shirts = () => (S.sp && (S.sp.shirts || (S.sp.shirts = []))) || [];
export const ballen = () => (S.sp && (S.sp.ballen || (S.sp.ballen = []))) || [];
const kleurVan = t => ({shirt:t.shirt, accent:t.accent, patroon:t.patroon, hals:t.hals, merk:t.merk});

// De beste speler van de tegenstander (niet je vriend of je rivaal: die krijgen hun eigen moment)
function sterVan(id){
  let l = []; try { l = selectie(id).filter(x => x.basis && !x.vriend && !x.rivaal && !x.ik); } catch (e){}
  if (!l.length) return null;
  l.sort((a, b) => (b.k || 0) - (a.k || 0));
  return metVoorletter(pick(l.slice(0, 2)));
}
const heeft = (van, clubNaam) => shirts().some(x => x.van === van && x.club === clubNaam);

// Na elke wedstrijd die jij speelde (competitie, beker, interland): is er een shirt te ruilen? En een matchbal?
export function shirtsNaWedstrijd(M){
  const sp = S.sp; if (!sp || !M || S.trainer || M.shirtKlaar) return; M.shirtKlaar = true;
  if (M.rol !== 'basis' && M.rol !== 'invaller') return;
  // Een hattrick (of meer): de matchbal is van jou
  if (M.goals >= 3){
    const tegen = M.inter ? M.zij : CLUBS[M.opp] ? CLUBS[M.opp].n : (M.zij || '');
    ballen().push({jaar:S.jaar, tegen, goals:M.goals, uitslag:`${M.us}-${M.them}`});
    sp.balTekst = M.goals >= 4 ? `${M.goals} goals tegen ${tegen}! De scheidsrechter geeft je de matchbal. Iedereen van je ploeg zet er een handtekening op.` : `Hattrick tegen ${tegen}! Je mag de matchbal houden. Je teamgenoten zetten er hun handtekening op.`;
  }
  if (sp.shirtWacht) return; // (er wacht er al een)
  const c = club(), gat = (M.oppS ?? (CLUBS[M.opp] ? CLUBS[M.opp].s : 0)) - (c ? c.s : 0);
  let w = null;
  if (M.inter){
    if (rnd() < (M.inter.toernooi ? .4 : .2)){ const n = `${pick(VOORL)}. ${landNaam(M.zij)}`; w = {van:n, club:M.zij, waarom:M.inter.toernooi ? 'toernooi' : 'interland', kleur:kleurVan(tenuesVoor(M, S.sp.club).zij)}; }
  } else if (CLUBS[M.opp]){
    const cn = CLUBS[M.opp].n, kl = kleurVan(tenuesVoor(M, S.sp.club).zij), finale = M.beker && M.beker.finale;
    if (vriendBijTegenstander(M.opp) && !heeft(vriendNaam(), cn) && rnd() < .7) w = {van:vriendNaam(), club:cn, waarom:'vriend', kleur:kl};
    else if (M.rivaal && rivaal() && !heeft(rivaalNaam(), cn) && rnd() < .4) w = {van:rivaalNaam(), club:cn, waarom:'rivaal', kleur:kl};
    else { const kans = finale ? .6 : gat >= 10 ? .3 : gat >= 5 ? .12 : M.beker ? .05 : .02;
      if (rnd() < kans){ const n = sterVan(M.opp); if (n && !heeft(n, cn)) w = {van:n, club:cn, waarom:finale ? 'finale' : 'sterk', kleur:kl}; } }
  }
  if (!w) return;
  w.jaar = S.jaar; w.uitslag = `${M.us}-${M.them}`; w.zijVragen = sp.rep >= 55 && w.waarom !== 'vriend' && w.waarom !== 'rivaal' && rnd() < .6;
  sp.shirtWacht = w;
}

// Waarom dit shirt bijzonder is (ook voor de prijzenkast)
export function shirtWaarom(x){
  return {vriend:'van je jeugdvriend', rivaal:'van je rivaal', finale:'bekerfinale', interland:'interland', toernooi:'eindtoernooi', sterk:'tegen een topclub'}[x.waarom] || '';
}
function bewaarShirt(w){ shirts().push({van:w.van, club:w.club, jaar:w.jaar, waarom:w.waarom, kleur:w.kleur}); }
function rivaalBand(n){ const R = rivaal(); if (R) R.band = clamp((R.band ?? -20) + n, -100, 100); }
function vriendBand(n){ const v = S.sp.vriend; if (v) v.band = clamp((v.band ?? 60) + n, 0, 100); }

function shirtEvent(w){
  const n = w.van, z = w.club;
  if (w.waarom === 'vriend') return {soort:'prive', tekst:`Na het laatste fluitsignaal loopt ${n} naar je toe, ${vr.zijn} shirt al half uit. "Ruilen? Voor bij mijn ouders aan de muur." Je denkt aan vroeger, toen jullie in de kantine elkaars shirts aantrokken.`, opts:[
    {l:`Ruilen met ${n}`, sim:true, f(){ bewaarShirt(w); vriendBand(5); mod('moraal', 3); return `Jullie trekken elkaars shirt aan en lopen samen naar de spelerstunnel. Het shirt van ${n} (${z}) hangt nu in je prijzenkast.`; }},
    {l:'"Volgende keer, als ik gewonnen heb"', f(){ vriendBand(-1); mod('focus', 2); return `${n} lacht. "Afgesproken. Dan blijf ik er nog wel een jaar op wachten."`; }}]};
  if (w.waarom === 'rivaal') return {soort:'prive', tekst:`In de tunnel staat ${n}, je rivaal. ${team.Hij} houdt ${team.zijn} shirt in ${team.zijn} hand. "Respect. Ruilen?" Het is even stil in de gang.`, opts:[
    {l:'Ruilen: respect', sim:true, f(){ bewaarShirt(w); rivaalBand(10); mod('moraal', 2); return `Jullie geven elkaar een hand en ruilen. Een fotograaf legt het vast. Het shirt van ${n} hangt nu in je prijzenkast, als herinnering aan jullie duels.`; }},
    {l:'Doorlopen', f(){ rivaalBand(-6); mod('focus', 4); return `Je loopt langs ${team.hem} heen. "Ook goed," hoor je achter je. Het vuur brandt weer wat feller.`; }}]};
  const wat = {finale:'de bekerfinale', interland:'de interland', toernooi:'het toernooi', sterk:'de wedstrijd'}[w.waarom] || 'de wedstrijd';
  if (w.zijVragen) return {soort:'prive', tekst:`Na ${wat} tegen ${z} (${w.uitslag}) komt ${n} naar je toe, de grote ster van de tegenstander. "Mag ik jouw shirt? Mijn kinderen zijn fan van je." Je kijkt even op: ${team.hij} vraagt het aan jou.`, opts:[
    {l:`Ruilen met ${n}`, sim:true, f(){ bewaarShirt(w); mod('moraal', 4); mod('rep', 1); return `Jullie ruilen op het veld. Een filmpje ervan gaat rond op social media. Het shirt van ${n} (${z}) hangt nu in je prijzenkast.`; }},
    {l:'Je shirt is voor je ouders', f(){ const o = ouders(); o.band = clamp((o.band ?? 70) + 4, 0, 100); mod('moraal', 2); return `"Sorry, dit shirt heb ik al beloofd." ${n} snapt het. Je moeder lijst het shirt in en hangt het in de gang.`; }}]};
  return {soort:'prive', tekst:`Na ${wat} tegen ${z} (${w.uitslag}) zie je ${n} naar de tunnel lopen. Een van de beste ${team.spelers} tegen wie je ooit speelde. Vraag je om ${team.zijn} shirt?`, opts:[
    {l:'Het shirt vragen', sim:true, f(){ if (rnd() < .85){ bewaarShirt(w); mod('moraal', 3); return `${n} trekt ${team.zijn} shirt meteen uit. "Goed gespeeld." Het hangt nu in je prijzenkast.`; } mod('moraal', -1); return `${n} heeft ${team.zijn} shirt al aan een ploeggenoot van je beloofd. Jammer, maar je hebt het gevraagd.`; }},
    {l:'Niet vragen', f(){ mod('focus', 2); return 'Je laat het zitten. Ooit vragen zij het aan jou.'; }}]};
}

// Als appje: het shirt komt binnen met de post, of de vraag staat op je telefoon
registreerActie('shirtRuil', (b, a) => { if (a.shirt) bewaarShirt(a.shirt); if (a.shirt && a.shirt.waarom === 'vriend') vriendBand(3); if (a.shirt && a.shirt.waarom === 'rivaal') rivaalBand(6); });
function shirtAppje(w){
  const n = w.van;
  const tekst = w.waarom === 'vriend' ? `Hé ${ik.knul}! Ik heb mijn shirt van zaterdag voor je bewaard 😄 Ruilen? Dan hangen we ze allebei op.`
    : w.waarom === 'rivaal' ? `Goed gespeeld vandaag. Respect. Ruilen we shirts? 👕`
    : `Hoi! Ik ben ${n} van ${w.club}. Wil je mijn shirt ruilen tegen het jouwe? 👕 Stuur maar via de kitman.`;
  stuurBericht({van:n, tekst, soort:w.waarom === 'vriend' ? 'vriend' : 'overig', icoon:'👕', antw:[{l:'Ja, graag! 👕', moraal:2, actie:'shirtRuil', shirt:w}, {l:'Laat maar, dank je.'}]});
}

// Begin van de week (game/week.js nieuweWeek, vóór S.wachtEv wordt opgepakt)
export function shirtsWeek(){
  const sp = S.sp; if (!sp || S.trainer) return;
  if (sp.balTekst){ if (S.week && S.week.tekst) S.week.tekst.push(sp.balTekst); sp.balTekst = null; }
  const w = sp.shirtWacht; if (!w) return; sp.shirtWacht = null;
  if (!S.wachtEv) S.wachtEv = shirtEvent(w); else shirtAppje(w);
}
