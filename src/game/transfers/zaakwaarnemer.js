import { S, club, gemCijfer, mod, ovr, tmp } from '../../core/state.js';
import { clamp, geldTxt, pick, rnd, shuffle } from '../../core/utils.js';
import { stuurBericht } from '../telefoon.js';
import { krantMelding, roddel } from '../media/roddel.js';
import { isProf } from '../prive/sponsors.js';
import { ik } from '../../core/geslacht.js';
import { kandidaatClubs } from './transfers.js';
import { scoutEvent } from './buitenland.js';
import { AGENTEN, CLUBS, CLUBS_LAND, DIVS, ELITE_LAND, MIN, clubsLand, divClubs } from '../../data/gegevens.js';
import { SPEEL_LANDEN, thuisLand } from '../../data/landen.js';
import { vreemdeClub } from './buitenland.js';
import { slotLand } from '../competitie/europa.js';
import { eersteSeizoen } from './vertrek.js';

/* ===================== Zaakwaarnemer ===================== */
// ---------- wie is je zaakwaarnemer? (sp.agent.wie, zonder: Rik, je eerste) ----------
export const mijnAgent = () => { const ag = S && S.sp && S.sp.agent; return AGENTEN.find(a => a.id === (ag && ag.wie)) || AGENTEN[0]; };
export const agentNaam = () => mijnAgent().n;

// ---------- het karakter van je zaakwaarnemer (AGENTEN[].kar in data/gegevens.js) ----------
// onderh: extra kans bij onderhandelen · salaris: zoveel extra salaris als een club akkoord gaat · teken: zijn deel van je tekengeld
// bods: extra kans op een transferbod tijdens het seizoen · buitenland: extra kans op interesse uit het buitenland
export const KARAKTERS = {
  zakelijk:{n:'Zakelijk', i:'📋', cls:'', d:'Doet wat er afgesproken is: eerlijk, zonder poespas.', onderh:0, salaris:0, teken:.05, bods:0, buitenland:0},
  loyaal:{n:'Loyaal', i:'🤝', cls:'omhoog', d:'Staat altijd voor je klaar, raadt slechte transfers af en vraagt weinig van je tekengeld.', onderh:0, salaris:0, teken:0, bods:-.04, buitenland:0},
  hebberig:{n:'Hebberig', i:'💰', cls:'teveel', d:'Haalt meer salaris binnen, maar neemt een flink deel van je tekengeld en duwt je naar transfers, soms zonder te overleggen.', onderh:.05, salaris:.06, teken:.15, bods:.08, buitenland:.05},
  netwerker:{n:'Netwerker', i:'🌍', cls:'omhoog', d:'Kent scouts in heel Europa: meer interesse uit het buitenland.', onderh:0, salaris:0, teken:.05, bods:.02, buitenland:.15},
  mediagenieker:{n:'Mediagenieker', i:'📸', cls:'', d:'Zet je in de schijnwerpers: je reputatie groeit sneller, maar je komt ook vaker in de roddelbladen.', onderh:0, salaris:.02, teken:.08, bods:0, buitenland:.03},
};
export const karakter = (a = mijnAgent()) => KARAKTERS[a && a.kar] || KARAKTERS.zakelijk;
// Wat houd je over van je tekengeld? (de rest gaat naar je zaakwaarnemer)
export const agentDeelTeken = bedrag => Math.round((bedrag || 0) * karakter().teken / 100) * 100;
const hij = a => a.v ? 'Ze' : 'Hij';
const bericht = (tekst, antw) => stuurBericht({van:agentNaam(), tekst, soort:'agent', icoon:'💼', antw});

// Elke week (game/week.js): de zaakwaarnemer doet iets dat bij hem past. Hooguit één ding per week.
export function agentKarakterWeek(eerste){
  const sp = S && S.sp; if (!sp || eerste || !sp.agent || !S.week) return;
  const a = mijnAgent(), kar = a.kar || 'zakelijk', ag = sp.agent, wk = S.jaar * 100 + S.ronde;
  const vrij = !sp.o23 && !sp.huur && !sp.clubloos;
  if (kar === 'hebberig' && vrij){
    // zonder overleg in de krant aanbieden (hooguit één keer per seizoen)
    if (ag.lekJaar !== S.jaar && club().t <= 3 && rnd() < .025){
      ag.lekJaar = S.jaar; mod('vert', -3);
      krantMelding(`Zaakwaarnemer biedt ${sp.naam} aan`, `${a.n} belt volgens ingewijden de ene club na de andere: "${sp.naam} is klaar voor de volgende stap." Bij ${club().n} zijn ze er niet blij mee.`);
      bericht('Sorry dat ik niet eerst belde, maar je naam moet rond. Geloof me, dit levert straks een mooi contract op.');
      S.week.tekst.push(`Je zaakwaarnemer ${a.n} heeft je zonder overleg aangeboden bij andere clubs. De trainer leest het in de krant (vertrouwen −3).`);
      return;
    }
    // een transfer doordrukken: een event waarin jij kiest (hooguit twee keer per seizoen)
    if (!S.wachtEv && (ag.pushJaar !== S.jaar || (ag.pushN || 0) < 2) && (sp.sindsTransfer || 0) >= 3 && rnd() < .05){
      const kand = kandidaatClubs(); if (!kand.length) return;
      const c = CLUBS[pick(kand)];
      if (ag.pushJaar !== S.jaar){ ag.pushJaar = S.jaar; ag.pushN = 0; } ag.pushN++;
      bericht(`Er is interesse uit ${c.n}. Zal ik het openbreken? Dit is je kans op het grote geld.`);
      S.wachtEv = {soort:'transfer', beeld:'telefoon', info:[{t:`💼 ${a.n}`, cls:''}, {t:`${KARAKTERS.hebberig.i} ${KARAKTERS.hebberig.n}`, cls:'teveel'}],
        tekst:`Je zaakwaarnemer ${a.n} belt, opgewonden: "${c.n} wil je hebben. Ik kan het openbreken: dan bied ik je overal aan, en in de volgende transferperiode staan ze in de rij. Wat zeg je?"`, opts:[
        {l:'Doe maar: bied me aan', f(){ sp.transferWens = true; mod('vert', -2); return `${a.n} gaat aan de slag. In de volgende transferperiode melden zich meer clubs. De trainer hoort het en is er niet blij mee (vertrouwen −2).`; }},
        {l:'Nee, ik ben hier gelukkig', f(){ if (rnd() < .35){ mod('vert', -4); krantMelding(`${sp.naam} op weg naar ${c.n}?`, `Zaakwaarnemer ${a.n} laat doorschemeren dat ${a.v ? 'haar' : 'zijn'} cliënt openstaat voor een transfer.`);
            return `${a.n} doet het toch. Een dag later staat het in de krant: "${sp.naam} op weg naar ${c.n}?" De trainer is boos (vertrouwen −4).`; }
          mod('moraal', 2); return `"Jammer. Je laat veel geld liggen," zegt ${a.n}. Maar ${hij(a).toLowerCase()} laat het rusten.`; }},
        {l:'Alleen voor een echte topclub', f(){ ag.alleenTop = true; return `"Goed, dan wacht ik op iets groots," zegt ${a.n}. "Maar dat wordt lastig onderhandelen."`; }}]};
      return;
    }
  }
  if (kar === 'loyaal' && sp.moraal < 38 && (ag.steunWk || 0) < wk - 6){
    ag.steunWk = wk; mod('moraal', 4);
    bericht(`Hé, ik zag dat het even niet loopt. Maak je niet druk om de krant of om je plek, dat komt goed. Bel me als je wilt praten.`, [{l:'Dank je, dat had ik nodig', moraal:2}, {l:'Ik red me wel', moraal:0}]);
    S.week.tekst.push(`Je zaakwaarnemer ${a.n} belt even om te vragen hoe het met je gaat. Dat doet je goed (moraal +4).`);
    return;
  }
  if (kar === 'netwerker' && vrij && !sp.scout && !S.wachtEv && sp.leeftijd >= 18 && rnd() < .05){
    const ev = scoutEvent(true);
    if (ev){ S.wachtEv = ev; bericht('Ik heb wat telefoontjes gepleegd. Er zitten zondag scouts uit het buitenland op de tribune. Laat je zien!'); }
    return;
  }
  if (kar === 'mediagenieker' && isProf()){
    sp.rep = Math.min(100, (sp.rep || 0) + .12); // (elke week een beetje meer naamsbekendheid: ±4 per seizoen)
    if ((ag.mediaWk || 0) < wk - 5 && rnd() < .06){
      ag.mediaWk = wk; sp.rep = Math.min(100, sp.rep + 1);
      if (rnd() < .5){ mod('moraal', -2); roddel(`${sp.naam} gespot op exclusief feest`, `Op uitnodiging van ${ik.zijn} zaakwaarnemer ${a.n}. "Je moet gezien worden," zegt ${a.n}.`);
        bericht('Ik heb je op de gastenlijst gezet van het feest van het jaar. Slecht voor je nachtrust, goed voor je naam.'); }
      else bericht('Je zit volgende week aan tafel bij een talkshow. Gewoon jezelf zijn, de camera houdt van je.');
    }
  }
}
// Wil deze zaakwaarnemer jou hebben? Hij kijkt naar je klasse en je reputatie
export function magAgent(a){
  const sp = S.sp, o = ovr(sp), r = Math.round(sp.rep || 0), mis = [];
  if (o < a.klasse) mis.push(`klasse ${a.klasse} nodig (jij ${o})`);
  if (r < a.rep) mis.push(`reputatie ${a.rep} nodig (jij ${r})`);
  return {ok:!mis.length, reden:mis.join(', ')};
}
export const agentGewisseld = () => !!(S.sp.agent && S.sp.agent.gewisseld === S.jaar);
// Overstappen naar een andere zaakwaarnemer: hoogstens één keer per seizoen. Je droomclub en de eisen blijven staan.
export function wisselAgent(id){
  const sp = S.sp, ag = sp.agent, a = AGENTEN.find(x => x.id === id), oud = mijnAgent();
  if (!a || a.id === oud.id || agentGewisseld()) return;
  const m = magAgent(a);
  if (!m.ok && a.id !== 'rik'){ ag.antwoord = `${a.n}: ${a.nee || '"Nog niet."'} (${m.reden})`; return; }
  ag.wie = a.id; ag.gewisseld = S.jaar; (ag.gehad = ag.gehad || []).includes(a.id) || ag.gehad.push(a.id);
  let t = `Je nieuwe zaakwaarnemer is ${a.n} (${karakter(a).n.toLowerCase()}). ${a.ja}`;
  stuurBericht({van:a.n, tekst:a.ja.replace(/^"|"$/g, ''), soort:'agent', icoon:'💼'});
  if (oud.id === 'rik'){ const vriend = sp.startVerhaal === 'bewijs'; t += ` ${oud.n} begrijpt het, maar je hoort dat hij teleurgesteld is${vriend ? '. Hij regelde je eerste kans, toen niemand je wilde' : ''}.`; if (vriend) mod('moraal', -3); }
  ag.antwoord = t;
  if (S.week && S.week.tekst) S.week.tekst.push(t);
}
// Eén keer per zaakwaarnemer: een bericht als je goed genoeg bent geworden voor een betere (vanuit nieuweWeek)
export function agentAanbod(){
  const sp = S.sp, ag = sp.agent; if (!ag || !S.week || sp.clubloos) return;
  const nu = mijnAgent(), i = AGENTEN.indexOf(nu);
  const a = AGENTEN.slice(i + 1).reverse().find(x => magAgent(x).ok && !(ag.gemeld || []).includes(x.id)); if (!a) return;
  (ag.gemeld = ag.gemeld || []).push(a.id);
  S.week.tekst.push(`${a.n}, zaakwaarnemer, heeft je zien spelen. ${a.v ? 'Ze' : 'Hij'} wil wel met je praten. Kijk bij je zaakwaarnemer (Andere zaakwaarnemer).`);
  stuurBericht({van:a.n, tekst:`Ik heb je zien spelen. Ik ben ${karakter(a).n.toLowerCase()}, zeggen ze. Zin om eens te praten?`, soort:'agent', icoon:'💼'});
}
export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
export const kaal = s => norm(s).replace(/^(fc|sv|vv|sc|ac|rksv|asv|kv|ksv|rfc|kfc|sk|rc|vk|cd|ud|sd|cf|us|as|ss|og|sl|gd|fk|tsv|vfb|vfl|sg|ol|og) /, '');
export function afstand(a, b){
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({length:n + 1}, (_, j) => j);
  for (let i = 1; i <= m; i++){ const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
// De seniorenclubs van je land (8-39): niet de jeugdteams, en niet de onzichtbare plaatsen (oude Elite, Europese gasten)
// De clubs van de leagues in je eigen land (de lege plaatsen van een kleiner land tellen niet mee)
export const senior = () => CLUBS.map((c, i) => i).filter(i => i >= 8 && i < CLUBS_LAND && CLUBS[i].t >= 1);
// Een doel is {club, land}: land is null voor een club uit het land waar je nu speelt.
// De Europese Elite (0-7) is in elk land dezelfde, dus die clubs horen altijd bij "hier".
export const doelVan = (id, land) => ({club:id, land: id < 8 || !land || land === thuisLand() ? null : land});
const alsDoel = x => typeof x === 'number' ? doelVan(x) : doelVan(x.club, x.land); // oude opslag: alleen een nummer
export const infoVan = d => d.land ? vreemdeClub(d.land, d.club) : CLUBS[d.club];
export const sleutel = d => (d.land ? d.land + '|' : '') + d.club;
export const doelBod = () => { const ag = S.sp.agent; return ag && ag.doel != null ? doelVan(ag.doel, ag.doelLand) : null; };
export const doelInfo = () => { const d = doelBod(); return d ? infoVan(d) : null; };
export const isDoel = o => { const d = doelBod(); return !!d && sleutel(d) === sleutel(doelVan(o.club, o.land)); };
export const isHier = d => !d.land && d.club === S.sp.club;
// Alle seniorenclubs om in te zoeken: eerst die van je eigen land, dan die van de andere landen (geen jeugdteams)
export function clubIndex(){
  const uit = senior().map(i => ({club:i, land:null, n:CLUBS[i].n}));
  for (const land of SPEEL_LANDEN){ if (land === thuisLand()) continue; for (let id = 8; id < clubsLand(land); id++) uit.push({club:id, land, n:vreemdeClub(land, id).n}); }
  return uit;
}
// Uit welk land komt een club uit de Europese Elite? De vaste topclubs hebben een eigen land, een gepromoveerde club het jouwe
export const eliteLand = d => d.club < 8 ? slotLand(d.club) : d.land || thuisLand();
// De hele Europese Elite (zoals die nu speelt)
export const eliteClubs = () => divClubs(0).map(i => doelVan(i));
// Alle clubs van een niveau in een land (voor de eisen en de clublijst). Niveau 0: de Elite-clubs uit dat land
export function clubsVanNiveau(land, t){
  const l = land || thuisLand();
  if (t === 0){
    const vast = ELITE_LAND.map((x, i) => i).filter(i => CLUBS[i].t === 0 && slotLand(i) === l).map(i => doelVan(i));
    if (l === thuisLand()) return vast.concat(divClubs(0).filter(i => i >= 8).map(i => doelVan(i)));
    const uit = []; for (let id = 8; id < clubsLand(l); id++) if (vreemdeClub(l, id).t === 0) uit.push({club:id, land:l});
    return vast.concat(uit);
  }
  if (l === thuisLand()) return divClubs(t).map(i => doelVan(i));
  const uit = []; for (let id = 8; id < clubsLand(land); id++) if (vreemdeClub(land, id).t === t) uit.push({club:id, land});
  return uit;
}
export function zoekClub(q){
  const n = norm(q), k = kaal(q); if (!n) return {geen:true};
  const idx = clubIndex(), d = x => ({club:x.club, land:x.land});
  const exact = idx.find(x => norm(x.n) === n || kaal(x.n) === k);
  if (exact) return {doel:d(exact)};
  const bevat = idx.filter(x => norm(x.n).includes(n) || (k.length >= 4 && n.includes(kaal(x.n))));
  if (bevat.length === 1) return {doel:d(bevat[0])};
  if (bevat.length > 1) return {sugg:bevat.slice(0, 4).map(d)};
  const grens = Math.max(2, Math.round(k.length * .35));
  // ook per woord vergelijken: "Scheldstad" vindt "Royal Scheldestad"
  const woorden = x => norm(x.n).split(' ').filter(w => w.length >= 4);
  const dichtbij = idx.map(x => ({x, a:Math.min(afstand(n, norm(x.n)), afstand(k, kaal(x.n)), ...woorden(x).map(w => afstand(k, w)))})).filter(y => y.a <= grens).sort((a, b) => a.a - b.a).slice(0, 3).map(y => d(y.x));
  return dichtbij.length ? {sugg:dichtbij} : {geen:true};
}
// Wat moet je dit seizoen laten zien voor deze club? Hoe sterker de club en hoe groter de stap, hoe meer
export function eisenVoor(doel){
  const sp = S.sp, dd = alsDoel(doel), c = infoVan(dd), sprong = club().t - c.t, f = clamp((c.s - 40) / 50, 0, 1);
  const kort = 1 - mijnAgent().korting; // (een betere zaakwaarnemer krijgt lagere eisen los)
  const zwaar = (sprong >= 2 ? 1.3 : sprong < 0 ? .5 : 1) * kort, r = x => Math.round(x * zwaar), gem = gemCijfer(), e = [];
  const voeg = (label, nodig, nu, fmt) => { if (nodig > 0) e.push({label, nodig, nu, fmt, ok: nu !== null && nu >= nodig}); };
  const zwakste = Math.min(...(c.t === 0 ? eliteClubs() : clubsVanNiveau(dd.land, c.t)).map(x => infoVan(x).s));
  voeg('Klasse', Math.round(MIN[c.t] - 2 + (c.s - zwakste) * .5 + (sprong >= 2 ? 2 : 0) - mijnAgent().korting * 20), ovr(sp));
  voeg('Wedstrijden gespeeld', sprong > 0 ? 8 : sprong === 0 ? 6 : 0, S.ss.wed);
  if (sprong >= 0) voeg('Gemiddeld cijfer', Math.round((6.4 + f * 1.1 + (sprong >= 2 ? .3 : 0) - mijnAgent().korting * 2) * 10) / 10, S.ss.wed ? Math.round(gem * 10) / 10 : null, 'cijfer');
  if (sp.pos === 'SPITS'){ voeg('Goals', r(3 + f * 9), S.ss.g); voeg('Assists', r(1 + f * 3), S.ss.a); }
  else if (sp.pos === 'MID'){ voeg('Goals', r(1 + f * 5), S.ss.g); voeg('Assists', r(2 + f * 6), S.ss.a); }
  else { voeg('Wedstrijden zonder tegengoal', r(2 + f * 4), S.ss.cs || 0); voeg('Assists', r(f * 3), S.ss.a); }
  return e;
}
export function agentReset(t){ const ag = S.sp.agent; ag.doel = null; ag.doelLand = null; ag.gehaald = false; ag.sugg = null; ag.antwoord = t; }
// Een club in het buitenland komt in de zomer: halverwege het seizoen van competitie (en land) wisselen kan niet
export const wanneerBod = d => d.land || eersteSeizoen() ? 'in de zomer' : 'in de volgende transferperiode';
export function agentCheck(){
  const ag = S.sp.agent, d = doelBod(); if (!d || ag.gehaald || isHier(d)) return null;
  if (!eisenVoor(d).every(e => e.ok)) return null;
  ag.gehaald = true;
  const c = infoVan(d), uit = d.land ? ` uit ${d.land}` : '';
  ag.antwoord = `Goed nieuws! ${c.n}${uit} heeft je gezien en wil je hebben. Hun bod komt ${wanneerBod(d)}.`;
  return `Je zaakwaarnemer belt: ${c.n}${uit} wil je hebben! Hun bod komt ${wanneerBod(d)}.`;
}
export function vraagAgent(){
  const ag = S.sp.agent, q = (tmp.agentQ || '').trim();
  ag.sugg = null;
  if (!q){ ag.antwoord = 'Typ eerst de naam van een club.'; return; }
  tmp.agentQ = '';
  if (/\bo19\b|\bu19\b|jeugd|youth|juvenil|primavera|juniores/.test(norm(q))){ ag.antwoord = 'Dat is een jeugdteam. Ik regel alleen transfers naar een 1e elftal.'; return; }
  const r = zoekClub(q);
  if (r.doel) return kiesDoel(r.doel);
  if (r.sugg){ ag.sugg = r.sugg; ag.antwoord = `"${q}"? Bedoel je een van deze clubs?`; return; }
  const tip = shuffle(divClubs(Math.max(1, club().t - 1))).slice(0, 2).map(i => CLUBS[i].n);
  ag.antwoord = `"${q}" ken ik niet. Typ een club uit het spel, bijvoorbeeld ${tip.join(' of ')}. Tijdens het typen krijg je suggesties.`;
}
export function kiesDoel(doel){
  const ag = S.sp.agent, d = alsDoel(doel), c = infoVan(d), eigen = club(), sprong = eigen.t - c.t, div = d.land ? c.div : DIVS[c.t];
  ag.sugg = null;
  if (isHier(d)){ ag.antwoord = `Je speelt al bij ${c.n}!`; return; }
  if (d.land && S.sp.leeftijd < 18){ ag.antwoord = `${c.n} uit ${d.land}? Een transfer naar het buitenland kan pas vanaf je 18e. Tot die tijd regel ik alleen clubs in ${thuisLand()}.`; return; }
  if (sprong > mijnAgent().bereik){
    const stap = clubsVanNiveau(d.land, eigen.t - 1), naam = d.land ? infoVan(stap[0] || d).div : DIVS[eigen.t - 1];
    ag.sugg = shuffle(stap).slice(0, 3);
    ag.antwoord = `${c.n} speelt in de ${div}. Dat is ${sprong} niveaus hoger dan waar jij nu speelt, en zo'n club kijkt nog niet naar je.${mijnAgent().bereik < 3 ? ' (Een zaakwaarnemer met een groter netwerk kan verder kijken.)' : ''} Maak eerst een stap naar de ${naam}${d.land ? ` in ${d.land}` : ''}, bijvoorbeeld:`;
    return;
  }
  ag.doel = d.club; ag.doelLand = d.land; ag.gehaald = false;
  const wie = d.land ? `${c.n} uit ${d.land}, in de ${div}` : c.n;
  const intro = sprong >= 3 ? `${wie}? Drie niveaus hoger! Via mijn netwerk kan ik daar binnenkomen, maar dan moet je echt uitblinken.`
    : sprong === 2 ? `${wie}? Dat is twee niveaus hoger dan waar je nu speelt. Dan moet je echt uitblinken.`
    : sprong === 1 ? `${wie}? Mooi doel: een stap omhoog${d.land ? '' : ` naar de ${div}`}.`
    : sprong === 0 && c.s > eigen.s ? `${wie}? Een sterkere club op jouw niveau. Dat kan.`
    : `${wie}? Dat is geen stap omhoog, maar als jij dat wilt, regel ik het.`;
  ag.antwoord = `${intro}${d.land ? ' Een avontuur in het buitenland!' : ''} Dit moet je dit seizoen laten zien. Haal je alles, dan komt ${c.n} ${wanneerBod(d)} met een bod.`;
  agentCheck();
}
