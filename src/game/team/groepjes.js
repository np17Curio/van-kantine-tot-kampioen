import { S, mod } from '../../core/state.js';
import { clamp, pick, rnd } from '../../core/utils.js';
import { selectie } from '../competitie/spelers.js';
import { ck } from '../transfers/buitenland.js';
import { band, zetBand } from './kleedkamer.js';
import { team } from '../../core/geslacht.js';
import { stuurBericht } from '../telefoon.js';
import { isAanvoerder } from './aanvoerder.js';

/* ===================== Kleedkamerdrama: groepjes, een concurrent en een aanvoerder met ruzie ===================== */
// In elke kleedkamer zijn groepjes: de oudgedienden (ervaren, de trainer luistert naar ze), de jonge honden (honger, lol) en de
// feestbeesten (altijd in voor een avondje uit). Jij kiest bij wie je hoort, of je blijft neutraal. Dat kost of levert band op met de
// spelers, en de trainer en je moraal merken het. Daarnaast is er een teamgenoot die jouw plek wil (de concurrent) en soms
// krijgt de aanvoerder ruzie met een groepje: dan moet je kiezen. Alles in S.sp.groep, per club; oude saves beginnen gewoon leeg.
// Events komen via S.wachtEv, niet elke week: hooguit om de 5 tot 9 weken een kleedkamer-moment.

export const GROEPEN = {
  oud:{n:'De oudgedienden', i:'🧓', d:'Ervaren spelers. De trainer luistert naar ze, ze houden van discipline.', voordeel:'Vertrouwen trainer +4', kleur:'#f5c451'},
  jong:{n:'De jonge honden', i:'🐺', d:'Hongerig en fanatiek. Na de training blijven ze extra trainen en ze willen allemaal naar de top.', voordeel:'Moraal +4 · focus +2', kleur:'#5af0a0'},
  feest:{n:'De feestbeesten', i:'🎉', d:'Altijd in voor een grap en een avondje uit. De sfeer is top, de discipline wat minder.', voordeel:'Moraal +8 · focus −3 · vertrouwen −2', kleur:'#ff3d8b'},
};
const MIJN_LINIE = {SPITS:'A', MID:'M', VERD:'V', KEEPER:'K'};
// een vast getal per naam (wie bij welk groepje hoort blijft hetzelfde)
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

// Bij welk groepje hoort een teamgenoot? (null = bij niemand)
export function groepVan(x){
  if (!x) return null;
  const lft = x.lft || 25, h = hash(x.n || '');
  if (lft >= 29) return 'oud';
  if (lft <= 22) return h % 4 === 0 ? 'feest' : 'jong';
  return h % 3 === 0 ? 'feest' : h % 3 === 1 ? null : lft >= 26 ? 'oud' : 'jong';
}
export const leden = (g, sel = selectie(S.sp.club)) => sel.filter(x => groepVan(x) === g);

// De toestand, lui aangemaakt (en opnieuw bij een andere club)
export function groepjes(){
  const sp = S.sp;
  if (!sp.groep || sp.groep.club !== ck(sp.club)) sp.groep = {club:ck(sp.club), kant:null, gewisseld:null, conc:null, ruzie:null, volgende:(S.ronde || 0) + 4};
  const g = sp.groep, sel = selectie(sp.club);
  // de concurrent: een basisspeler (of de sterkste bank-speler) op jouw linie, niet je vriend of rivaal
  if (!g.conc || !sel.some(x => x.n === g.conc.n)){
    const linie = MIJN_LINIE[sp.pos] || 'M', kand = sel.filter(x => x.pos === linie && !x.vriend && !x.rivaal).sort((a, b) => (b.basis ? 1 : 0) - (a.basis ? 1 : 0) || b.k - a.k);
    g.conc = kand[0] ? {n:kand[0].n, stap:0, maat:false} : null;
  }
  return g;
}
// De aanvoerder (als jij het niet bent): de oudste basisspeler met de meeste klasse
export function aanvoerder(){
  const sel = selectie(S.sp.club).filter(x => x.basis && x.pos !== 'K');
  return sel.sort((a, b) => (b.lft || 0) * 2 + (b.k || 0) - ((a.lft || 0) * 2 + (a.k || 0)))[0] || null;
}
export const gemBand = g => { const l = leden(g); return l.length ? Math.round(l.reduce((t, x) => t + band(x.n), 0) / l.length) : 50; };

// Aansluiten bij een groepje (of neutraal: null). Wisselen mag één keer per seizoen; je oude groepje neemt het je kwalijk
export function sluitAan(kant){
  const sp = S.sp, g = groepjes(), w = S.week, oud = g.kant;
  if (oud === kant) return '';
  if (g.gewisseld === S.jaar && oud) return 'Je bent dit seizoen al eens van groepje gewisseld.';
  const sel = selectie(sp.club);
  if (oud){ leden(oud, sel).forEach(x => zetBand(x.n, -6)); if (g.kant) g.gewisseld = S.jaar; }
  g.kant = kant;
  let t;
  if (!kant){ mod('moraal', -1); t = 'Je houdt je overal buiten. Niemand is boos, maar echt bij een groepje hoor je ook niet.'; }
  else {
    leden(kant, sel).forEach(x => zetBand(x.n, 8));
    for (const ander of Object.keys(GROEPEN)) if (ander !== kant) leden(ander, sel).forEach(x => zetBand(x.n, -2));
    if (kant === 'oud'){ mod('vert', 4); }
    if (kant === 'jong'){ mod('moraal', 4); mod('focus', 2); }
    if (kant === 'feest'){ mod('moraal', 8); mod('focus', -3); mod('vert', -2); }
    const G = GROEPEN[kant], wie = pick(leden(kant, sel)) || null;
    t = `Je sluit je aan bij ${G.n.toLowerCase()}. ${G.voordeel}.`;
    if (wie) stuurBericht({van:`${wie.v}. ${wie.n}`, tekst:kant === 'feest' ? (S.sp.leeftijd < 18 ? 'Welkom bij de club 🎉 zaterdag na de wedstrijd: jij trakteert op patat!' : 'Welkom bij de club 🍻 zaterdag na de wedstrijd: jij trakteert!') : kant === 'oud' ? 'Goed dat je erbij bent. Hard werken, dan komt het goed.' : 'Yes! Morgen na de training nog even extra schieten?', soort:'team', icoon:G.i});
  }
  if (w && w.tekst) w.tekst.push(t);
  return t;
}

// ---------- elke week (vanuit kleedWeek in kleedkamer.js) ----------
export function groepjesWeek(eerste){
  const sp = S.sp; if (eerste || !sp || sp.clubloos || sp.o23 || !sp.club && sp.club !== 0) return;
  const g = groepjes(), sel = selectie(sp.club);
  // bij je groepje groeit de band een beetje vanzelf
  if (g.kant) leden(g.kant, sel).forEach(x => zetBand(x.n, .6));
  if (g.kant === 'feest' && (S.ronde % 3) === 0) mod('focus', -1);
  // een kleedkamer-moment? (niet als er al iets klaarstaat, niet in de laatste week)
  if (S.wachtEv || (S.ronde || 0) < g.volgende) return;
  const h = hash(`${S.jaar}|${S.ronde}|${sp.naam}`);
  g.volgende = (S.ronde || 0) + 5 + h % 5;
  const soorten = [];
  if (g.conc) soorten.push('conc');
  if (g.kant) soorten.push('groep');
  const aanv = aanvoerder(); if (aanv && !jijAanvoerder()) soorten.push('ruzie');
  if (!soorten.length) return;
  const soort = soorten[(h >>> 4) % soorten.length];
  const ev = soort === 'conc' ? concurrentEvent(g) : soort === 'groep' ? groepEvent(g) : ruzieEvent(g, aanv);
  if (ev) S.wachtEv = ev;
}
const jijAanvoerder = () => { try { return isAanvoerder(); } catch (e){ return false; } };

// ---------- de concurrent ----------
function concurrentEvent(g){
  const c = g.conc, n = c.n, b = band(n);
  if (c.maat){ // jullie zijn al maatjes: een vriendelijk moment
    return {soort:'club', tekst:`${n} komt naar je toe na de training. "Wij vechten om dezelfde plek, maar ik gun het je wel, hoor. Zullen we samen extra trainen?"`, opts:[
      {l:'Samen extra trainen', f(){ zetBand(n, 6); mod('fit', -4); mod('focus', 3); return `Jullie trainen tot het donker wordt. Band met ${n} +6, focus +3.`; }},
      {l:'Liever alleen', f(){ zetBand(n, -3); return `${n} knikt. "Prima." ${team.Hij} loopt wat teleurgesteld weg.`; }}]};
  }
  const stap = c.stap++;
  if (stap % 3 === 0) return {soort:'club', tekst:`Je hoort van een teamgenoot dat ${n} bij de trainer heeft gezeurd: "Waarom speelt ${S.sp.naam} en ik niet?" ${team.Hij} wil jouw plek.`, opts:[
    {l:`${n} erop aanspreken`, f(){ if (b >= 45 || rnd() < .4){ zetBand(n, 6); c.maat = band(n) >= 60; return `Jullie praten het uit. "Ik wil gewoon spelen, net als jij." Het respect is wederzijds. Band +6.`; }
      zetBand(n, -8); mod('moraal', -3); return `Het loopt uit op een schreeuwpartij in de kleedkamer. Band −8, moraal −3.`; }},
    {l:'Laten zien op de training', f(){ mod('vert', 3); mod('fit', -6); return 'Je zegt niks en traint als een beest. De trainer ziet het. Vertrouwen +3, fitheid −6.'; }},
    {l:'Zelf naar de trainer stappen', f(){ if (S.sp.vert >= 60){ mod('vert', 2); zetBand(n, -5); return `De trainer stelt je gerust: "Jij bent mijn eerste keus." ${n} hoort ervan. Vertrouwen +2, band −5.`; }
      mod('vert', -3); return 'De trainer houdt niet van gezeur. "Laat het maar zien op het veld." Vertrouwen −3.'; }}]};
  if (stap % 3 === 1) return {soort:'club', tekst:`Op de training gaat ${n} er wel heel hard in. Een sliding van achteren: je ligt op de grond.`, opts:[
    {l:'Terug duwen', f(){ zetBand(n, -10); mod('vert', -2); return `Jullie staan neus aan neus. De trainer stuurt jullie allebei naar binnen. Band −10, vertrouwen −2.`; }},
    {l:'Opstaan en doorgaan', f(){ mod('moraal', -2); mod('vert', 2); zetBand(n, 2); return `Je klopt het gras van je broek en speelt door. De trainer knikt goedkeurend. Vertrouwen +2.`; }},
    {l:'Grapje maken', f(){ if (rnd() < .55){ zetBand(n, 9); return `"Rustig, het is maar een partijtje!" ${n} moet lachen en helpt je overeind. Band +9.`; } zetBand(n, -4); return `${n} vindt het niet grappig. Band −4.`; }}]};
  return {soort:'club', tekst:`${n} en jij zitten naast elkaar in de bus. Het is een beetje ongemakkelijk stil.`, opts:[
    {l:'Een gesprek beginnen', f(){ zetBand(n, 10); if (band(n) >= 60){ c.maat = true; stuurBericht({van:n, tekst:'Leuk gesprek in de bus. Concurrenten op het veld, maar daarbuiten gewoon maten 🤝', soort:'team', icoon:'🤝'}); return `Jullie praten de hele rit. Concurrenten op het veld, maatjes daarbuiten. Band +10.`; } return `Het ijs is een beetje gebroken. Band +10.`; }},
    {l:'Oortjes in', f(){ mod('focus', 2); return 'Je zet je muziek aan en focust op de wedstrijd. Focus +2.'; }}]};
}

// ---------- jouw groepje vraagt iets ----------
function groepEvent(g){
  const k = g.kant, G = GROEPEN[k], wie = pick(leden(k)) || {n:'een teamgenoot', v:''}, n = wie.n;
  if (k === 'feest') return {soort:'club', tekst:`${G.i} De feestbeesten gaan zaterdagavond na de wedstrijd stappen. ${n}: "Jij gaat mee, toch?"`, opts:[
    {l:'Natuurlijk!', f(){ leden(k).forEach(x => zetBand(x.n, 4)); mod('moraal', 6); mod('fit', -6); mod('focus', -4); return 'Een legendarische avond. Groepje band +4, moraal +6, fitheid −6, focus −4.'; }},
    {l:'Even een drankje, dan naar huis', f(){ leden(k).forEach(x => zetBand(x.n, 2)); mod('moraal', 2); return 'Je doet even mee en gaat op tijd naar huis. Moraal +2.'; }},
    {l:'Ik sla over', f(){ leden(k).forEach(x => zetBand(x.n, -3)); mod('focus', 3); return '"Saai!" roepen ze in de groepsapp. Groepje band −3, focus +3.'; }}]};
  if (k === 'oud') return {soort:'club', tekst:`${G.i} De oudgedienden vinden dat een jonge speler te laat op de training kwam. ${n}: "Daar moeten we iets van zeggen. Jij ook?"`, opts:[
    {l:'Meedoen met de preek', f(){ leden(k).forEach(x => zetBand(x.n, 4)); leden('jong').forEach(x => zetBand(x.n, -3)); mod('vert', 2); return 'De jonge speler krijgt de wind van voren. De oudgedienden zijn blij met je, de jonge honden niet. Vertrouwen +2.'; }},
    {l:'Hem apart nemen', f(){ leden(k).forEach(x => zetBand(x.n, 1)); leden('jong').forEach(x => zetBand(x.n, 2)); mod('moraal', 2); return 'Je zegt het rustig, onder vier ogen. Iedereen waardeert dat. Moraal +2.'; }},
    {l:'"Laat hem toch"', f(){ leden(k).forEach(x => zetBand(x.n, -5)); leden('jong').forEach(x => zetBand(x.n, 3)); return 'De oudgedienden kijken je vreemd aan. Groepje band −5.'; }}]};
  return {soort:'club', tekst:`${G.i} De jonge honden willen een challenge: wie raakt vaker de lat vanaf de zestien? ${n} daagt je uit.`, opts:[
    {l:'Uitdaging aannemen', f(){ const win = rnd() < clamp(.35 + (S.sp.a.afw || 50) / 200, .2, .8); leden(k).forEach(x => zetBand(x.n, 3));
      if (win){ mod('moraal', 5); stuurBericht({van:'Teamgroep', tekst:`🎯 ${S.sp.naam} wint de lat-challenge! Respect.`, soort:'team', icoon:'🎯'}); return 'Vijf keer de lat! Je wint en de filmpjes gaan rond in de teamgroep. Moraal +5.'; }
      mod('moraal', -1); return `${n} wint nipt. Je moet morgen de ballen opruimen. Moraal −1.`; }},
    {l:'Geen tijd', f(){ leden(k).forEach(x => zetBand(x.n, -2)); return 'Ze gaan zonder jou. Groepje band −2.'; }}]};
}

// ---------- de aanvoerder krijgt ruzie met een groepje ----------
function ruzieEvent(g, aanv){
  const tegen = g.kant && g.kant !== groepVan(aanv) ? g.kant : pick(Object.keys(GROEPEN).filter(k => k !== groepVan(aanv))) || 'feest';
  const G = GROEPEN[tegen], A = aanv.n;
  g.ruzie = {met:tegen, aanv:A, jaar:S.jaar, ronde:S.ronde};
  const eigen = g.kant === tegen;
  return {soort:'club', tekst:`Ruzie in de kleedkamer. Aanvoerder ${A} vindt dat ${G.n.toLowerCase()} de sfeer verpesten. Het wordt een schreeuwpartij en iedereen kijkt naar jou: aan wiens kant sta jij?${eigen ? ' (Het is jouw groepje.)' : ''}`, opts:[
    {l:`Achter de aanvoerder (${A})`, f(){ zetBand(A, 10); leden(tegen).forEach(x => zetBand(x.n, eigen ? -8 : -4)); mod('vert', 3); g.ruzie = null; return `Je kiest voor ${A}. De trainer waardeert het, ${G.n.toLowerCase()} zijn boos op je. Vertrouwen +3.`; }},
    {l:`Achter ${G.n.toLowerCase()}`, f(){ zetBand(A, -12); leden(tegen).forEach(x => zetBand(x.n, 6)); mod('vert', -3); mod('moraal', 2); g.ruzie = null; return `Je neemt het op voor ${G.n.toLowerCase()}. ${A} vergeet dat niet snel. Vertrouwen −3.`; }},
    {l:'Bemiddelen', f(){ if (rnd() < clamp(.3 + (S.sp.rep || 0) / 150, .3, .75)){ zetBand(A, 4); leden(tegen).forEach(x => zetBand(x.n, 3)); mod('moraal', 4); g.ruzie = null; return 'Je brengt ze bij elkaar. Na een uur praten geven ze elkaar een hand. Iedereen ziet je als een leider. Moraal +4.'; }
      zetBand(A, -3); leden(tegen).forEach(x => zetBand(x.n, -2)); mod('moraal', -2); return 'Je probeert te bemiddelen, maar beide kanten vinden dat je ze laat vallen. Moraal −2.'; }}]};
}
