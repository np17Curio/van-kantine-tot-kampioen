import { kindVoetbalWeek } from './prive/kindvoetbal.js';
import { clubGroei } from './speler/faciliteiten.js'; // (betere club, betere trainers en faciliteiten: sneller beter)
import { hoogtepuntWeek } from './speler/hoogtepunten.js';
import { shirtsWeek } from './speler/shirts.js';
import { gameRatingWeek } from './speler/game-rating.js';
import { S, groeiLeeftijd, mod, ovr, tmp, waarde, attr as attrN } from '../core/state.js';
import { clamp, rnd } from '../core/utils.js';
import { AANTAL_RONDES, TRAINBAAR, weekFactor } from '../data/gegevens.js';
import { maakEvent } from './gebeurtenissen.js';
import { uitgaanKrant } from './media/uitgaan-krant.js';
import { buitenWeek } from './prive/buiten-week.js';
import { dieren } from './prive/dieren.js';
import { familieWeek, oudersWonenWeek } from './prive/familie.js';
import { relatieWeek } from './prive/gezin.js';
import { onsWeek } from './prive/onenightstand.js';
import { vreemdWeek } from './prive/vreemdgaan.js';
import { spanningWeek } from './prive/relatie-spanning.js';
import { huisVraagWeek, huisWeek } from './prive/huizen.js';
import { brzusWeek } from './prive/broer-zus.js';
import { partnerVerhuisWeek } from './prive/partner-huur.js';
import { exVriendWeek } from './prive/ex-vrienden.js';
import { flirtWeek } from './prive/flirt.js';
import { argwaanWeek } from './prive/argwaan.js';
import { liefdesBijwerken } from './prive/dates.js';
import { intiemWeek } from './prive/intiem.js';
import { partnerSponsorFactor, partnerWeek } from './prive/partner.js';
import { haalFoutWeg, maakSchoolvraag, vakkenRecht } from './prive/school.js';
import { baardWeek } from './prive/schoenen.js';
import { agentAanbod, agentKarakterWeek, mijnAgent } from './transfers/zaakwaarnemer.js';
import { telefoonWeek } from './telefoon-bronnen.js';
import { erfgenaamWeek } from './nacarriere/erfgenaam.js';
import { matenWeek } from './team/maten.js';
import { isProf, maakSponsorEvent } from './prive/sponsors.js';
import { oudersVerWeg, woning, woningMoraal } from './prive/wonen-auto.js';
import { kalmData, kalmWeek, kroegEvent, kroegKans } from './speler/kalmte.js';
import { checkStatus, statusPunten } from './speler/status.js';
import { kleedWeek } from './team/kleedkamer.js';
import { rugnummer } from './team/rugnummers.js';
import { tactiekTraining } from './team/tactiek.js';
import { ergernis, tuchtWeek } from './team/tucht.js';
import { ck } from './transfers/buitenland.js';
import { maakBodEvent } from './transfers/transferbod.js';
import { focusBoost } from './wedstrijd/momenten.js';
import { doeVerhaal, isVerhaalActiviteit } from './speler/verhaal.js';
import { talentDoorbraak } from './speler/talent.js';
import { pers } from './speler/persoonlijkheid.js';
import { ouders } from './prive/familie.js';
import { maakRivaal, raceWeek, rivaalPrikkel } from './speler/rivaal.js';
import { clubloosWeek } from './speler/clubloos.js';
import { gbMoment } from './seizoen/gouden-bal.js';
import { buitenlandWeek } from './prive/buitenland-leven.js';
import { verleidingWeek, vriendWeek } from './speler/journey.js';
import { kampTalentWeek } from './prive/voetbalschool.js';
import { doelenWeek } from './seizoen/doelen.js';
import { meldGroei } from './speler/groei-melding.js'; // (de pop-up bij groei: render/groeipopup.js)
import { kinderenWeek } from './prive/kinderen.js';
import { stilteWeek } from './telefoon-contact.js';
import { geheimKindWeek } from './prive/geheim-kind.js';
import { omkopingWeek } from './speler/omkoping.js';

/* ===================== Week ===================== */
export function nieuweWeek(eerste){
  const sp = S.sp; S.weekNr = (S.weekNr || 0) + 1;
  if (!tmp.simBezig) S.simVerslag = null; // (het verslag van het simuleren: weg zodra je zelf weer een week speelt)
  if (!sp.rivaal && !S.trainer && !(sp.journey && !sp.journey.verleiding && S.jaar === sp.journey.jaar && sp.vriend)) maakRivaal(); // je vaste rivaal (in je eerste seizoen pas na de verleiding: misschien wordt je jeugdvriend het)
  if (!eerste){
    const deals = sp.sponsors || [];
    sp.herstel = weekHerstel(sp.fit); // ben je moe, dan herstel je meer (anders zak je in een lang seizoen weg)
    sp.fit = clamp(sp.fit + sp.herstel + (sp.items.fysio ? 8 : 0) + (sp.items.hoogtekamer ? 4 : 0) + (sp.items.jet ? 2 : 0) + (deals.some(d => d.cat === 'drank') ? 2 : 0), 0, 100);
    sp.moraal = clamp(sp.moraal + (60 - sp.moraal) * .08 + woningMoraal() + (sp.relatie && sp.relatie.samen ? 1 : 0) + ((sp.kinderen || []).length ? 1 : 0) + (sp.items.school ? 1 : 0) + (sp.relatie ? 1 : 0) + Math.min(2, dieren().length) + (sp.statusNiveau >= 3 ? 1 : 0), 0, 100);
    if (sp.relatie) sp.relatie.weken++;
    if (pers('familie')){ const o = ouders(); o.band = clamp(o.band + 1, 0, 100); if (sp.relatie) sp.relatie.band = clamp(sp.relatie.band + 1, 0, 100); if (sp.moraal < 50) sp.moraal = clamp(sp.moraal + 2, 0, 100); }
    sp.sindsTransfer = (sp.sindsTransfer || 0) + 1;
    if (sp.woning === 'villa') mod('fit', 2);
    if (sp.items.matras) mod('fit', 2);
  }
  sp.geld += sp.salaris / AANTAL_RONDES * (1 - mijnAgent().provisie); // (min de provisie van je zaakwaarnemer)
  if (!eerste){
    sp.focus = clamp(sp.focus + (65 - sp.focus) * (sp.focus < 50 || sp.focus > 80 ? .2 : .1) + (sp.focus < 75 ? (sp.items.meditatie ? 1 : 0) + (sp.items.matras ? 1 : 0) : 0) - (sp.leeftijd < 18 && sp.ouders.boos ? 2 : 0), 0, 100); // laag? dan herstel je sneller
  }
  if (!eerste && sp.spier && !(S.week && S.week.gym)) sp.spier = Math.max(0, sp.spier - .6); // (niet naar de sportschool: je spieren zakken heel langzaam weer af)
  S.week = {gedaan:false, tekst:[], school: sp.leeftijd < 18 ? maakSchoolvraag(sp) : null};
  if (S.ss && S.ss.waarde0 == null) S.ss.waarde0 = waarde(sp); // (je marktwaarde aan het begin van het seizoen: zo zie je hoeveel je gestegen of gezakt bent)
  if (sp.leeftijd < 18) vakkenRecht(sp, S.week); // (verhuisd naar een ander land: je oude cijfers horen bij de vakken van je nieuwe school)
  try { huisWeek(eerste); } catch (e){ console.error('huizen', e); } // (je huis verhuist niet mee naar een ander land)
  const huur = woning().huur;
  if (!eerste && huur){
    if (sp.geld >= huur) sp.geld -= huur;
    else { const was = woning().n.toLowerCase(), ver = oudersVerWeg(); sp.woning = ver ? 'clubkamer' : 'ouders'; mod('moraal', -6); if (sp.relatie) sp.relatie.samen = false; S.week.tekst.push(`Je kunt de huur van je ${was} niet meer betalen. ${ver ? 'Je ouders wonen te ver weg, dus de club regelt een simpele kamer voor je.' : 'Je trekt weer in bij je ouders.'}`); }
  }
  if (!sp.o23 && !sp.clubloos && !(sp.rug && sp.rug.club === ck(sp.club))) rugnummer();
  if (sp.rugMelding){ S.week.tekst.push(sp.rugMelding); sp.rugMelding = null; }
  baardWeek(); // begon je op je 15e: rond je 18e begint je baard te groeien
  if (!eerste) agentAanbod(); // goed genoeg geworden voor een betere zaakwaarnemer?
  kalmWeek(eerste);
  try { omkopingWeek(eerste); } catch (e){ console.error('omkoping', e); } // (omkoping.js: een vreemde die je wil omkopen; vóór tuchtWeek)
  if (!sp.clubloos) tuchtWeek(eerste);
  try { partnerVerhuisWeek(eerste); } catch (e){ console.error('partner verhuist', e); } // (na een huurperiode: gaat je partner mee?)
  relatieWeek(eerste); partnerWeek(eerste); onsWeek(eerste); vreemdWeek(eerste); try { spanningWeek(eerste); exVriendWeek(eerste); } catch (e){ console.error('spanning', e); } try { flirtWeek(eerste); argwaanWeek(eerste); liefdesBijwerken(); intiemWeek(eerste); } catch (e){ console.error('flirt', e); } erfgenaamWeek(eerste); try { matenWeek(eerste); } catch (e){ console.error('maten', e); } // (one night stand: een stalker, een zwangerschap of chantage)
  raceWeek(eerste); // je rivaal: de race en zijn blessure
  buitenlandWeek(eerste); // in het buitenland: taal en heimwee
  if (!eerste) gbMoment(); // Gouden Bal: wat veranderde er sinds vorige week
  buitenWeek(eerste);
  if (!sp.clubloos) kleedWeek(eerste);
  familieWeek(eerste); try { oudersWonenWeek(); } catch (e){ console.error('ouders wonen', e); } kinderenWeek(eerste); try { geheimKindWeek(eerste); stilteWeek(eerste); } catch (e){ console.error('stilte', e); } // (je kinderen: band, waar ze wonen, verjaardagen: prive/kinderen.js; oudersWonenWeek: naar een ander land terwijl je thuis woont, prive/familie.js)
  if (!eerste) kindVoetbalWeek(); // (je kinderen in de jeugd: hun wedstrijden)
  S.fase = sp.clubloos ? 'clubloos' : 'week';
  clubloosWeek(eerste); // zonder club: weken tellen, moraal en fitheid zakken
  // Sponsorgeld komt per week binnen. Een merk stopt als je reputatie te ver zakt of als je geen prof meer bent
  const stop = [];
  sp.sponsors = (sp.sponsors || []).filter(d => {
    if (!isProf()){ stop.push(`Je speelt niet meer als prof. ${d.merk} stopt de samenwerking.`); return false; }
    if (sp.rep < d.minRep){ stop.push(`${d.merk} stopt de samenwerking: je reputatie is te ver gezakt.`); return false; }
    return true;
  });
  const sGeld = sp.sponsors.reduce((a, d) => a + d.bedrag, 0) / AANTAL_RONDES * partnerSponsorFactor(); // (een bekende partner: meer sponsorgeld)
  sp.geld += sGeld; S.car.sponsor = (S.car.sponsor || 0) + sGeld;
  stop.forEach(t => S.week.tekst.push(t));
  if (!eerste && sp.relatie && sp.relatie.band < 25 && rnd() < .35){ mod('focus', -4); S.week.tekst.push(`Je hebt vaak ruzie met ${sp.relatie.naam}. Dat kost je concentratie.`); }
  if (!eerste && sp.items.console && rnd() < .12){ mod('fit', -6); S.week.tekst.push('Je hebt tot 2 uur \'s nachts gegamed. Je bent een beetje moe.'); }
  const st = sp.clubloos ? null : checkStatus(); if (st) S.week.tekst.push(st);
  // Een gebeurtenis die deze week klaarstaat (zoals een jubileum) verschijnt nu
  vriendWeek(eerste); // je jeugdvriend: jullie band, en misschien probeert de zaakwaarnemer het opnieuw
  verleidingWeek(eerste); // de winterstop van je eerste seizoen: een zaakwaarnemer wil je vriend weghalen (deze week nog, niet een week later)
  kampTalentWeek(eerste); // een talent van je voetbalkamp tekent bij je club (voetbalschool.js)
  hoogtepuntWeek(eerste); // een hoogtepunt van vorige week: met wie deel je het? (hoogtepunten.js)
  try { shirtsWeek(); gameRatingWeek(); } catch (e){ console.error('shirts/rating', e); } // (shirts.js, game-rating.js)
  doelenWeek(); // seizoensdoelen: het aanbod in week 1, en een melding als een doel gehaald is (seizoen/doelen.js)
  agentKarakterWeek(eerste); // je zaakwaarnemer doet iets dat bij zijn karakter past (transfers/zaakwaarnemer.js)
  try { telefoonWeek(); } catch (e){ console.error('telefoon', e); } // berichten op je telefoon (telefoon-bronnen.js)
  try { huisVraagWeek(); } catch (e){ console.error('huizen', e); } // (wat doe je met je huis in je oude land?)
  try { brzusWeek(eerste); } catch (e){ console.error('broer/zus', e); } // (een broertje of zusje op komst, of iets wat jullie meemaken)
  if (S.wachtEv){ S.ev = S.wachtEv; S.wachtEv = null; S.fase = 'event'; }
}
// Herstel tussen twee wedstrijden: hoe vermoeider, hoe meer. Elke week trainen en spelen komt zo uit rond 70 fitheid
export const weekHerstel = fit => Math.round(20 + (100 - fit) * .2);
// Elke training telt: je bouwt voortgang op per eigenschap (de trainkans, met een minimum), en bij 100% krijg je +1.
// Zo groei je per seizoen ongeveer even snel als met een kans per training, maar train je nooit voor niets
export const TRAIN_MIN = .12;
const pct = x => `${Math.round(x * 100)}%`;
export const trainXP = k => (S.sp.trainXP && S.sp.trainXP[k]) || 0;
export function trainVoortgang(attr, f = 1){
  const sp = S.sp, xp = sp.trainXP = sp.trainXP || {}, voor = xp[attr] || 0;
  let na = voor + Math.max(TRAIN_MIN * f, trainKans() * f * (.8 + rnd() * .4)), plus = 0;
  if (na >= 1){ const v0 = sp.a[attr]; verhoog(attr, (sp.leeftijd < 18 && rnd() < .15) ? 2 : 1); plus = sp.a[attr] - v0; na -= 1; }
  xp[attr] = na;
  return {plus, voor, na};
}
// Hoe jonger, hoe sneller je groeit: tot 21 jaar het snelst, daarna steeds langzamer
// Tijdens "seizoen simuleren" groei je trager dan als je elke week zelf kiest (SIM_GROEI)
export const SIM_GROEI = .85;
export const leeftijdGroei = () => { const l = groeiLeeftijd(S.sp); return (l <= 21 ? 1.5 : l <= 24 ? 1.12 : l <= 27 ? .75 : .5) * (tmp.simBezig ? SIM_GROEI : 1); }; // (ongeveer 25% sneller dan eerst: 1,2 · 0,9 · 0,6 · 0,4)
export function trainKans(){ const sp = S.sp; return weekFactor() * leeftijdGroei() * clubGroei() * (clamp((sp.pot - ovr(sp)) / 20, .1, .7) + (sp.items.trainer ? .15 : 0) + pers('train') + rivaalPrikkel()); } // (weekFactor: per seizoen even snel, hoe lang het seizoen ook is)
// Plafond per eigenschap: met jouw talent kun je een eigenschap niet eindeloos opkrikken
export const PLAFOND_MARGE = 10;
export const plafond = () => Math.min(99, S.sp.pot + PLAFOND_MARGE);
export function verhoog(k, n){
  const sp = S.sp;
  // Groei stopt bij het plafond. Ligt een eigenschap er al boven (oude opslag), dan blijft die staan
  if (n > 0){ const v0 = sp.a[k]; sp.a[k] = Math.max(sp.a[k], Math.min(sp.a[k] + n, plafond())); meldGroei({soort:'attr', k, van:v0, naar:sp.a[k]}); }
  else sp.a[k] = clamp(sp.a[k] + n, 1, 99);
}

export function doeActiviteit(soort, attr){
  const sp = S.sp, w = S.week; let t;
  if (!tmp.simBezig) tmp.trainAnim = {soort, attr}; // (een korte animatie van wat je doet: render/trainingscene.js, via core/ui.js)
  if (soort === 'train'){
    mod('fit', sp.items.fitness ? -5 : -8); mod('vert', 1);
    if (sp.a[attr] >= plafond()){
      const d = talentDoorbraak();
      t = d ? `Je traint keihard op ${attrN(attr).toLowerCase()}. ${d} Je plafond ligt nu op ${plafond()}.` : `Je ${attrN(attr).toLowerCase()} zit aan je plafond (${plafond()}). Train liever iets anders, of laat in wedstrijden zien dat er meer in je zit: sterke wedstrijden laten je talent groeien.`;
    } else {
      const g = trainVoortgang(attr), naam = attrN(attr).toLowerCase();
      t = g.plus ? `Je traint keihard op ${naam}. Het werpt z'n vruchten af: +${g.plus} ${naam}.` : `Je traint op ${naam}. Je wordt beter: voortgang ${pct(g.voor)} → ${pct(g.na)} naar +1.`;
    }
  } else if (soort === 'tactiek'){
    t = tactiekTraining();
  } else if (soort === 'rust'){
    mod('fit', 22); focusBoost(8); sp.vorm = clamp(sp.vorm + .3, -3, 3); kalmData().onrust *= .7;
    t = 'Je doet rustig aan: ijsbad, massage, vroeg naar bed. Je benen voelen weer fris.';
  } else if (soort === 'mentaal'){
    const n = focusBoost(12); mod('moraal', 2); mod('fit', 4); kalmData().onrust = Math.max(0, kalmData().onrust - 10);
    t = `Mentale training: je oefent met ademhaling en visualiseert je acties op het veld. Focus +${n}.`;
  } else if (soort === 'video'){
    const n = focusBoost(7); mod('vert', 4); mod('fit', -2);
    t = `Je bekijkt met de trainer beelden van je vorige wedstrijd. Je ziet precies wat er beter kan. Focus +${n}, en de trainer waardeert je inzet.`;
  } else if (soort === 'trainer'){
    mod('fit', -12); mod('vert', 7);
    t = 'Je blijft na de training hangen en vraagt de trainer om extra oefeningen. Hij knikt goedkeurend.';
  } else if (soort === 'extra'){
    // Voetbalgek: nog een uur doorgaan als de rest al onder de douche staat
    mod('fit', -6); mod('vert', 1);
    const k = TRAINBAAR.filter(x => sp.a[x] < plafond()).sort((a, b) => sp.a[a] - sp.a[b])[0];
    if (k && rnd() < .25 * weekFactor() * leeftijdGroei()){ const voor = sp.a[k]; verhoog(k, 1); t = `Als iedereen al naar huis is, sta jij nog op het veld. Je ${attrN(k).toLowerCase()} gaat van ${voor} naar ${sp.a[k]}.`; }
    else t = 'Je blijft na de training nog een uur ballen. Moe maar voldaan ga je naar huis.';
  } else if (soort === 'uit'){
    mod('moraal', 10 + pers('uitMoraal')); mod('fit', -6); mod('focus', -3 + pers('uitFocus'));
    if (rnd() < .3){ mod('rep', -3); mod('vert', -6); statusPunten(-3);
      t = sp.leeftijd < 18 ? 'Je hangt tot laat met vrienden in het dorp. Je komt te laat op de training en de trainer is niet blij.' : isProf() ? 'Gezellig avondje met de selectie... tot er een foto van jou op een tafel in de krant staat. De trainer is niet blij.' : 'Gezellig avondje met de selectie... maar je komt veel te laat thuis en verslaapt je voor de training. De trainer is niet blij.';
      if (sp.leeftijd >= 18){ ergernis(10); uitgaanKrant(rnd() < .5 ? 'feest' : 'boete', true); }
    } else { t = sp.leeftijd < 18 ? 'Je gaat met je vrienden naar de film en daarna patat halen. Even geen voetbal in je hoofd.' : 'Gezellig avondje uit met de selectie. De sfeer in de kleedkamer is top.'; if (sp.leeftijd >= 18){ ergernis(4); uitgaanKrant('uit'); } }
  } else if (soort === 'gym'){
    // De sportschool: hoe vaker je gaat, hoe gespierder (S.sp.spier 0-100) en breder je speler (render/pixel/uiterlijk.js, rig.js spierVan)
    mod('fit', sp.items.fitness ? -5 : -8);
    const voor = sp.spier || 0, na = sp.spier = Math.min(100, voor + Math.max(2, Math.round((100 - voor) * .1))); S.week.gym = true; meldGroei({soort:'spier', van:voor, naar:na});
    const groei = sp.a.cond < plafond() && rnd() < .2 * weekFactor(); if (groei) verhoog('cond', 1);
    const NIV = ['', 'Je ziet het in de spiegel: je wordt steviger.', 'Je armen worden breder en je buikspieren zijn te zien!', 'Een sixpack en een brede borst: je bent een beer geworden.'];
    const tier = w => w >= 70 ? 3 : w >= 40 ? 2 : w >= 15 ? 1 : 0;
    t = `Je gaat naar de sportschool: bankdrukken, squats en buikspieroefeningen. Spieren ${Math.round(voor)} → ${Math.round(na)}.${groei ? ` Je ${attrN('cond').toLowerCase()} gaat een punt omhoog.` : ''}${tier(na) > tier(voor) ? ' ' + NIV[tier(na)] : ''}`;
  } else if (soort === 'huiswerk'){
    mod('focus', 6); mod('fit', 6); S.week.huiswerk = true;
    const v = S.week.school; if (v && !v.klaar) haalFoutWeg(v);
    t = sp.ouders.boos ? 'Je zit de hele avond met je boeken. Je ouders zien het, en de onderwijscoach van de club ook: iedereen is tevreden.' : 'Je maakt al je huiswerk. Je bent goed voorbereid op school (één fout antwoord valt af).';
  } else if (soort === 'revalidatie'){
    mod('fit', 20);
    t = 'Revalidatie bij de fysio. Saai, maar nodig.';
  } else if (isVerhaalActiviteit(soort)) t = doeVerhaal(soort); // de keuzes van jouw startverhaal (speler/verhaal.js)
  w.gedaan = true; w.tekst.push(t);
  if (soort === 'uit' && sp.leeftijd >= 18 && rnd() < kroegKans()){ S.ev = kroegEvent(); S.fase = 'event'; return; }
  if (soort !== 'revalidatie'){
    const bod = maakBodEvent() || maakSponsorEvent();
    if (bod){ S.ev = bod; S.fase = 'event'; }
    else if (rnd() < .8){ S.ev = maakEvent(); if (S.ev) S.fase = 'event'; }
  }
}
