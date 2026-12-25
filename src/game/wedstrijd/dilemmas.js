import { S, mod } from '../../core/state.js';
import { pick, randInt, rnd } from '../../core/utils.js';
import { TEGENSTANDERS } from '../../data/gegevens.js';
import { ploeg, tegenPloeg, telt } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { krantMelding, roddel } from '../media/roddel.js';
import { vriendInTeam, vriendNaam, vriendPos, vriendSpeler } from '../speler/journey.js';
import { zetBand as kleedBand } from '../team/kleedkamer.js';
import { KAART_MOMENTEN, MOMENTS } from './momenten.js';
import { team, vr } from '../../core/geslacht.js';
import { tmp } from '../../core/state.js';
import { varAan } from './wedstrijd.js';
import { onrust } from '../speler/kalmte.js';

/* ===================== Dilemma's in de wedstrijd ===================== */
// Af en toe (hooguit één per wedstrijd) een keuze die verder gaat dan de wedstrijd zelf: wat is het juiste, wat is slim?
//   record     zelf schieten, of de bal geven aan je vriend/een teamgenoot die op een mijlpaal jaagt
//   schwalbe   je laten vallen voor een penalty (met kans op geel, en achteraf videobeelden)
//   fairplay   de bal uittrappen voor een geblesseerde tegenstander, terwijl jullie in de aanval zijn
//   provoceer  hun heethoofd uitlokken tot een rode kaart (of zelf geel pakken)
//   debutant   bij een grote voorsprong de penalty aan het jonge talent geven
// Ze worden ingepland als een gewoon moment (dilemma:true); welk dilemma het wordt, hangt af van de stand op dát moment
// (kiesDilemma, vanuit verderSpelen). De gevolgen buiten de wedstrijd (reputatie, moraal, de band in de kleedkamer, de krant)
// zitten in de uitkomsten; wedstrijd.js kies() verwerkt de rest (goal, assist, kaart, een penalty als vervolg).

export const DILEMMA_KANS = .2; // (kans per wedstrijd; in een derby of tegen je rivaal iets vaker)
const naam = () => S.sp.naam;

// ---------- wie speelt er mee in het dilemma? (vastgelegd in M.dil, zodat tekst en uitkomst over dezelfde speler gaan) ----------
const seizoenGoals = (club, n) => { const st = S.ss && S.ss.st; const r = st && st[club + '|' + n]; return r ? r.g : 0; };
function recordMaat(M){
  if (vriendInTeam(M) && vriendPos() !== 'KEEPER' && rnd() < .7){ // (een keeper loopt niet naast je voor hun doel)
    const x = vriendSpeler(); return {vriend:true, n:vriendNaam(), x}; }
  const P = ploeg(M); if (!P) return null;
  const kand = P.filter(x => x.basis && !x.vriend && x.pos !== 'K' && (x.pos === 'A' || x.pos === 'M')); if (!kand.length) return null;
  const x = pick(kand), g = seizoenGoals(S.sp.club, x.n);
  const doel = g === 0 ? 'nul' : (g + 1) % 5 === 0 ? 'mijlpaal' : 'topscorer';
  return {vriend:false, n:metVoorletter(x), x, g, doel};
}
function debutant(M){
  const P = ploeg(M); if (!P) return null;
  // (de jongste die op het veld staat, hooguit 22; anders een talent van de bank dat net is ingevallen, hooguit 21)
  const jongst = l => l.sort((a, b) => (a.lft || 30) - (b.lft || 30))[0], veld = x => x.pos !== 'K' && !x.vriend;
  let jong = jongst(P.filter(x => x.basis && veld(x) && (x.lft || 30) <= 22)), inval = false;
  if (!jong){ jong = jongst(P.filter(x => !x.basis && veld(x) && (x.lft || 30) <= 21)); inval = true; }
  return jong ? {n:metVoorletter(jong), x:jong, lft:jong.lft, g:seizoenGoals(S.sp.club, jong.n), inval} : null;
}
const tegenstander = M => { const T = tegenPloeg(M), x = T && pick(T.filter(y => y.basis && y.pos !== 'K')); return x ? metVoorletter(x) : pick(TEGENSTANDERS); };

// ---------- welk dilemma past nu? ----------
export function kiesDilemma(M){
  registreer();
  if (!M || M.dilemmaGehad || S.sp.pos === 'KEEPER') return null;
  const vs = M.us - M.them, opties = [];
  if (vs >= 3 && telt(M) && !M.geel){ const d = debutant(M); if (d) opties.push(['debutant', 6, d]); }
  { const r = recordMaat(M); if (r && vs >= -1) opties.push(['record', r.vriend ? 3 : 2, r]); }
  if (vs <= 0) opties.push(['schwalbe', M.min >= 70 ? 3 : 2, null]);
  opties.push(['fairplay', M.derby ? 2.5 : 1.5, {n:tegenstander(M)}]);
  opties.push(['provoceer', M.derby || M.rivaal ? 2.5 : 1, {n:tegenstander(M)}]);
  let tot = opties.reduce((a, o) => a + o[1], 0), r = rnd() * tot;
  for (const [soort, w, info] of opties){ r -= w; if (r <= 0){ M.dilemmaGehad = true; M.dil = {soort, ...(info || {})}; return 'dilemma_' + soort; } }
  return null;
}
// In planWedstrijd: hooguit één dilemma per wedstrijd, niet als je hele seizoen gesimuleerd wordt
export function planDilemma(M, start){
  registreer();
  if (tmp.simBezig || S.sp.pos === 'KEEPER' || !(M.rol === 'basis' || M.rol === 'invaller')) return;
  const p = DILEMMA_KANS + (M.derby || M.rivaal ? .1 : 0); if (rnd() >= p) return;
  M.ev.push({type:'moment', min:randInt(Math.max(start + 1, 25), 86), m:'dilemma', dilemma:true});
}
const dil = () => (S.M && S.M.dil) || {};
// (wat er gekozen is, voor het eindverslag: M.dilemmaKeuze)
const koos = (k) => { if (S.M) S.M.dilemmaKeuze = {soort:dil().soort, k}; };

// ---------- de dilemma's ----------
// Elke optie heeft 'gevolg': een korte zin over wat het buiten de wedstrijd kan betekenen (zichtbaar op de knop)
const DILEMMA_MOMENTEN = () => ({
  dilemma_record:{dilemma:{titel:'Zelf of je maat?', uitleg:'Je kunt zelf scoren, maar je teamgenoot jaagt op iets belangrijks.'},
    get teksten(){ const d = dil();
      if (d.vriend) return [`Je bent door, alleen nog de keeper. Naast je loopt ${d.n}, die al weken niet scoort en er wakker van ligt. ${vr.Hij} roept je naam.`];
      const wat = d.doel === 'nul' ? `heeft nog niet één keer gescoord dit seizoen en wordt er gek van` : d.doel === 'mijlpaal' ? `heeft nog één goal nodig voor ${team.zijn} ${d.g + 1}e van het seizoen` : `zit in de race om de topscorerstitel`;
      return [`Je bent door, alleen nog de keeper. ${d.n} loopt vrij naast je. ${team.Hij} ${wat}.`]; },
    opts:[
      {l:'Zelf afronden', st:'afw', b:56, vast:true, anim:['schot', 'normaal'], gevolg:'Goal voor jou, maar je teamgenoot baalt',
        ok(){ koos('zelf'); const d = dil(); if (!d.vriend && d.x) kleedBand(d.x.n, -4);
          return {t:`Je schiet zelf, en raak! ${d.n} steekt ${d.vriend ? vr.zijn : team.zijn} duim op, maar je ziet de teleurstelling.`, d:1.1, goal:true, vriend:d.vriend ? -2 : undefined}; },
        mis(){ koos('zelf'); const d = dil(); if (!d.vriend && d.x) kleedBand(d.x.n, -8); mod('moraal', -2);
          return {t:`Je schiet zelf... naast. ${d.n} stond helemaal vrij en slaat met ${d.vriend ? vr.zijn : team.zijn} handen op ${d.vriend ? vr.zijn : team.zijn} knieën.`, d:-.5, vriend:d.vriend ? -4 : undefined}; }},
      {l:'Breed leggen voor je teamgenoot', st:'pas', b:32, vast:true, anim:['pass', 'normaal'], gevolg:'Een assist en een maatje voor het leven',
        get l(){ return `Breed leggen op ${dil().n || 'je teamgenoot'}`; },
        ok(){ koos('geven'); const d = dil(); if (!d.vriend && d.x) kleedBand(d.x.n, 12); mod('moraal', 2);
          if (!d.vriend && d.doel === 'mijlpaal' && rnd() < .6) krantMelding(`${d.n} bereikt mijlpaal dankzij ${naam()}`, `${naam()} had zelf kunnen schieten, maar legde de bal breed. "Dat gun ik ${team.hem}," zei ${naam()} na afloop.`);
          return {t:`Je legt hem breed. ${d.n} schuift hem binnen en vliegt je in de armen.`, d:.9, assist:true, scorer:d.x || undefined, vriend:d.vriend ? 4 : undefined, vriendGoal:d.vriend || undefined}; },
        mis(){ koos('geven'); const d = dil(); if (!d.vriend && d.x) kleedBand(d.x.n, 4);
          return {t:`Je pass naar ${d.n} wordt er nog net uit getikt. ${d.vriend ? vr.Hij : team.Hij} knikt je toe: het gebaar telt.`, d:-.1, vriend:d.vriend ? 1 : undefined}; }}]},

  dilemma_schwalbe:{dilemma:{titel:'Laat je je vallen?', uitleg:'Een penalty kan de wedstrijd beslissen. Maar als ze het zien...'},
    get teksten(){ return [`Je dringt de zestien binnen. ${dil().n || 'Een verdediger'} komt aangestormd en raakt je net niet. Je zou kunnen gaan liggen...`, 'Je zit in de zestien met je rug naar het doel. Een licht duwtje in je rug. Eén zuchtje en je ligt.']; },
    opts:[
      {l:'Je laten vallen', st:'kalm', b:58, vast:true, kaart:'geel', gevolg:'Kans op een penalty, maar ook op geel en slechte pers',
        ok(){ koos('vallen'); const M = S.M, var_ = varAan(M);
          if (var_ && rnd() < .3){ mod('rep', -4); onrust(4, 'Schwalbe'); krantMelding(`VAR ontmaskert schwalbe van ${naam()}`, `De scheidsrechter keek de beelden terug en draaide de penalty terug. ${naam()} kreeg geel.`);
            return {t:'De scheidsrechter wijst naar de stip... maar de VAR grijpt in. Op de beelden zie je dat er geen contact was. Penalty terug, geel voor jou.', d:-.6, geel:true}; }
          if (rnd() < .4){ mod('rep', -3); mod('moraal', -2); const k = `Beelden: ${naam()} liet zich vallen`; if (rnd() < .5) roddel(k, `Op de tv-beelden is duidelijk te zien dat er geen contact was. Fans van ${M.zij || 'de tegenstander'} zijn woedend.`); else krantMelding(k, `De tv-beelden laten weinig twijfel: ${naam()} liet zich vallen. "Daar moet de bond iets mee," zegt de trainer van ${M.zij || 'de tegenstander'}.`); }
          return {t:'Je gaat met een theatrale zucht liggen. De scheidsrechter trapt erin: penalty!', d:.1, next:'penalty'}; },
        mis(){ koos('vallen'); mod('rep', -2); if (rnd() < .3) krantMelding(`Geel voor filmen: ${naam()}`, `De scheidsrechter trapte er niet in. ${naam()} kreeg geel voor een schwalbe.`);
          return {t:'Je laat je vallen, maar de scheidsrechter trapt er niet in: geel voor filmen. Het publiek fluit je uit.', d:-.5, geel:true}; }},
      {l:'Overeind blijven en zelf afronden', st:'afw', b:62, vast:true, anim:['schot', 'normaal'], gevolg:'Eerlijk, maar een lastigere kans',
        ok(){ koos('staan'); mod('rep', 1); return {t:'Je blijft staan, zet je af en schiet. Raak! Eerlijk verdiend.', d:1.2, goal:true}; },
        mis(){ koos('staan'); return {t:'Je blijft staan, maar je schot wordt geblokt. Je hebt in elk geval niks te verbergen.', d:-.1}; }},
      {l:'Afspelen op de vrije man', st:'pas', b:48, vast:true, anim:['pass', 'normaal'], gevolg:'Veilig: kans op een assist',
        ok(){ koos('pass'); return rnd() < .45 ? {t:'Je houdt de bal en legt hem terug op een teamgenoot, die hem binnenschiet.', d:.7, assist:true} : {t:'Je legt hem terug. Het schot van je teamgenoot gaat net over.', d:.2}; },
        mis(){ koos('pass'); return {t:'Je pass wordt onderschept. Moment voorbij.', d:-.2}; }}]},

  dilemma_fairplay:{dilemma:{titel:'Fair play?', uitleg:'Een tegenstander ligt geblesseerd, en jullie zijn net in de aanval.'},
    get teksten(){ return [`${dil().n || 'Een tegenstander'} ligt achter je op de grond en houdt ${team.zijn} enkel vast. De scheids heeft het niet gezien en jullie hebben een overtal.`]; },
    opts:[
      {l:'De bal uittrappen', st:'kalm', b:-60, vast:true, gevolg:'Kans weg, maar respect van iedereen',
        ok(){ koos('uit'); mod('rep', 3); mod('moraal', 2); const M = S.M;
          if (rnd() < .5) krantMelding(`Fair play van ${naam()}`, `${naam()} trapte de bal uit toen een speler van ${M.zij || 'de tegenstander'} geblesseerd lag, terwijl de ploeg een overtal had. Het publiek applaudisseerde.`);
          return {t:`Je trapt de bal over de zijlijn. ${dil().n || 'De tegenstander'} wordt verzorgd en het hele stadion applaudisseert voor je.`, d:.2}; },
        mis(){ return this.ok(); }},
      {l:'Doorspelen: de scheids floot niet', st:'afw', b:60, vast:true, anim:['schot', 'normaal'], gevolg:'Een kans, maar fluitconcert en slechte pers',
        ok(){ koos('door'); mod('rep', -3); const M = S.M; if (rnd() < .6) roddel(`Omstreden goal van ${naam()}`, `Een speler van ${M.zij || 'de tegenstander'} lag geblesseerd, ${naam()} speelde toch door en scoorde. Op social media regent het kritiek.`);
          return {t:'Je speelt door en schiet raak. Het publiek fluit, hun spelers stormen op de scheids af.', d:.6, goal:true, ruzie:true}; },
        mis(){ koos('door'); mod('rep', -2); return {t:'Je speelt door, maar schiet naast. Het fluitconcert is oorverdovend.', d:-.6}; }},
      {l:'Naar de scheids wijzen en wachten', st:'kalm', b:30, vast:true, gevolg:'Netjes, je houdt de bal',
        ok(){ koos('wijs'); mod('rep', 1); return {t:'Je stopt en wijst naar de scheids. Hij legt het spel stil; jullie houden de bal. Netjes opgelost.', d:.2}; },
        mis(){ koos('wijs'); return {t:'Terwijl jij naar de scheids wijst, pikt een tegenstander de bal af. Tja.', d:-.2}; }}]},

  dilemma_provoceer:{dilemma:{titel:'Uitlokken?', uitleg:'Hun heethoofd staat op ontploffen. Eén zinnetje en hij gaat eruit... of jij.'},
    get teksten(){ const g = S.M && S.M.geel ? ' Jij staat zelf al op geel.' : ''; return [`${dil().n || 'Hun verdediger'} heeft al geel en loopt al de hele wedstrijd te mopperen. Bij de volgende stilstand staat ${team.hij} naast je.${g}`]; },
    opts:[
      {l:'Iets in zijn oor fluisteren', st:'kalm', b:56, vast:true, anim:['duel', 'fluister'], kaart:'geel', toon:'fel', gevolg:'Tien tegen elf, maar niet sportief',
        get l(){ return `Iets in ${team.zijn} oor fluisteren`; },
        ok(){ koos('uitlokken'); mod('rep', -1); const M = S.M; M.tegenRood = true; if (rnd() < .4) roddel(`${naam()} lokt rode kaart uit`, `Wat zei ${naam()} tegen ${dil().n}? "Dat blijft op het veld," grijnsde ${naam()}.`);
          return {t:`Je fluistert iets. ${dil().n} ontploft en duwt je omver. ROOD voor ${team.hem}! Zij moeten met tien man verder.`, d:.4, minderThem:true, extraUs:rnd() < .5}; },
        mis(){ koos('uitlokken'); return {t:`${dil().n} lacht je uit en de scheids heeft het gezien: geel voor jou wegens uitlokking.`, d:-.4, geel:true}; }},
      {l:'Er niet op ingaan', st:'kalm', b:25, vast:true, toon:'kalm', gevolg:'Rustig blijven, je focus blijft scherp',
        ok(){ koos('rustig'); mod('focus', 2); return {t:'Je laat het gaan en draait je om. Je hoofd blijft bij de wedstrijd.', d:.2}; },
        mis(){ koos('rustig'); return {t:`${dil().n} blijft jennen, maar je houdt je in.`, d:0}; }}]},

  dilemma_debutant:{dilemma:{titel:'De penalty weggeven?', uitleg:'Het staat al lekker. Het jongste talent in jullie ploeg droomt van een goal.'},
    get teksten(){ const d = dil(); return [`Penalty voor jullie! De wedstrijd is al beslist. ${d.n} (${d.lft || 18})${d.inval ? ', net ingevallen,' : ''} kijkt je vanaf de rand van de zestien hoopvol aan. ${d.g ? `Het zou pas ${team.zijn} ${d.g + 1}e goal van het seizoen zijn.` : `Het zou ${team.zijn} eerste goal van het seizoen zijn.`}`]; },
    opts:[
      {l:'Zelf nemen', st:'kalm', b:-60, vast:true, gevolg:'Een goal erbij voor jezelf',
        ok(){ koos('zelf'); const d = dil(); if (d.x) kleedBand(d.x.n, -3); return {t:'Je pakt de bal zelf. Geen tijd voor sentiment.', d:0, next:'penalty'}; },
        mis(){ return this.ok(); }},
      {l:'De bal aan het talent geven', st:'kalm', b:-60, vast:true, gevolg:'De kleedkamer zal het nooit vergeten',
        get l(){ return `De bal aan ${dil().n || 'het talent'} geven`; },
        ok(){ koos('geven'); const d = dil(), M = S.M; if (d.x) kleedBand(d.x.n, 15); mod('moraal', 3); mod('rep', 1);
          for (const x of (ploeg(M) || [])) if (x !== d.x && rnd() < .5) kleedBand(x.n, 2);
          if (rnd() < .78){ if (rnd() < .6) krantMelding(`${naam()} geeft penalty weg aan ${d.n}`, `${d.n} (${d.lft || 18}) scoorde ${d.g ? 'vanaf de stip' : team.zijn + ' eerste goal van het seizoen'}, dankzij ${naam()}, die de bal gewoon aan ${team.hem} gaf. "Dit vergeet ${team.hij} nooit."`);
            return {t:`Je geeft de bal aan ${d.n}. ${team.Hij} legt aan... en scoort! Het hele team stormt op ${team.hem} af, en dan op jou.`, d:.3, teamGoal:true, teamScorer:d.x || null}; }
          return {t:`Je geeft de bal aan ${d.n}. ${team.Hij} legt aan... en de keeper stopt hem. Jij slaat als eerste een arm om ${team.hem} heen.`, d:.1}; },
        mis(){ return this.ok(); }}]},
});
// (kies() roept (ok ? opt.ok : opt.mis)() aan, zonder this: daarom hieronder ok/mis vast aan hun optie, zodat mis(){ return this.ok(); } werkt)
// Registreren in MOMENTS gebeurt lui: momenten.js en deze module importeren elkaar via een kring (wedstrijd.js, de views), dus
// MOMENTS bestaat misschien nog niet als dit bestand geladen wordt. registreer() is veilig vaker aan te roepen.
export function registreer(){
  if (!MOMENTS || MOMENTS.dilemma_record) return;
  const D = DILEMMA_MOMENTEN();
  for (const k in D) for (const o of D[k].opts){ const ok = o.ok, mis = o.mis; o.ok = () => ok.call(o); o.mis = () => mis.call(o); }
  Object.assign(MOMENTS, D); KAART_MOMENTEN.push('dilemma_schwalbe', 'dilemma_provoceer');
}
try { registreer(); } catch (e){ /* (nog in de importkring: later) */ }
// Het dilemma bij een momenttype (of undefined), voor de weergave
export const dilemmaVan = type => { registreer(); return type && MOMENTS[type] ? MOMENTS[type].dilemma : undefined; };

// Voor het eindverslag: wat koos je? (een zin, of null)
export function dilemmaTerugblik(M){
  const k = M && M.dilemmaKeuze; if (!k) return null;
  const T = {record:{zelf:'Je koos voor jezelf in plaats van je teamgenoot.', geven:'Je gunde je teamgenoot de goal.'},
    schwalbe:{vallen:'Je liet je vallen voor een penalty.', staan:'Je bleef eerlijk overeind.', pass:'Je speelde de bal af in plaats van te vallen.'},
    fairplay:{uit:'Je trapte de bal uit voor een geblesseerde tegenstander.', door:'Je speelde door terwijl een tegenstander lag.', wijs:'Je wachtte netjes op de scheids.'},
    provoceer:{uitlokken:'Je lokte een tegenstander uit.', rustig:'Je liet je niet uitdagen.'},
    debutant:{zelf:'Je nam de penalty zelf.', geven:'Je gaf de penalty aan het jonge talent.'}};
  return (T[k.soort] || {})[k.k] || null;
}
