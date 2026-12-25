import { partnerTransfer } from '../prive/partner.js';
import { bewaarVoorTransfer } from './ongedaan.js';
import { hoogtepunt } from '../speler/hoogtepunten.js';
import { S, bodSom, club, gemCijfer, kanBetalen, mod, ovr, salarisVoor, seizoenLabel, tmp, waarde, somVoor } from '../../core/state.js';
import { geldTxt, randInt, rnd, shuffle } from '../../core/utils.js';
import { AANV, CLUBS, DIVS, LAAGSTE, LEGENDE, MIN, NIVEAU } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { KRANTEN } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { kinderen } from '../prive/gezin.js';
import { social } from '../prive/social.js';
import { seizoenDeel, startNieuwSeizoen } from '../seizoen/seizoen.js';
import { huurClubs, huurNodig, huurOuder, terugVanHuur } from '../speler/o23.js';
import { startStatus, statusNaam, statusNiveau, statusPunten } from '../speler/status.js';
import { wereldsterBods, buitenlandseBods, ck, clubInfo, isBuitenland, wisselLand, winterInhalen } from './buitenland.js';
import { agentDeelTeken, agentNaam, agentReset, doelBod, doelInfo, doelVan, infoVan, isDoel, isHier, sleutel } from './zaakwaarnemer.js';
import { fans, modFans, rivaal, zetFans } from '../wedstrijd/fans-pers.js';
import { bewaarVertrek } from '../wedstrijd/reunie.js';
import { nieuweWeek } from '../week.js';
import { clubTransfers, naMarkt } from './markt.js';
import { pers } from '../speler/persoonlijkheid.js';
import { rivaalVenster } from '../speler/rivaal.js';
import { wordClubloos } from '../speler/clubloos.js';
import { partnerKans, startBuitenland, thuis as thuisStart } from '../prive/buitenland-leven.js';
import { vriendBodVenster } from '../speler/journey.js';
import { eersteSeizoen, nieuwBijClub } from './vertrek.js';
import { clubAfscheid } from './clubafscheid.js';
import { affaireVenster, affaireVerhuis } from '../prive/affaire-transfer.js';
import { ik } from '../../core/geslacht.js';

/* ===================== Transfers ===================== */
// Je laatste seizoen (aangekondigd): je eerste club wil dat je bij hen afsluit, voor een fractie van je salaris.
// Niet als je er al speelt, en maar één keer
export function eersteClubBod(){
  const sp = S.sp, c0 = S.car && S.car.clubs && S.car.clubs[0]; if (!sp.laatsteSeizoen || sp.eersteClubBod || !c0) return null;
  const land = c0.land || 'Nederland', o = {club:c0.club, ...(land !== thuisLand() ? {land} : {})};
  if (!o.land && sp.club === c0.club && !sp.huur) return null;
  const c = clubInfo(o); if (!c || c.n === 'Lege plaats' || !(c.t >= 1)) return null; // (de club speelt niet meer in een competitie)
  sp.eersteClubBod = true;
  const salaris = Math.max(100, Math.round(Math.min(sp.salaris * .2, salarisVoor(c.t, ovr(sp), c.s) * .6) / 100) * 100);
  return {...o, salaris, jaren:1, laatsteDans:true, oudSalaris:sp.salaris};
}
// Een club biedt alleen als jij niet véél beter bent dan zijn ploeg: zo'n speler kan hij niet betalen, en die wil er ook niet heen.
// normaal: gewone biedingen · lijst: je staat op de transferlijst · weg: je moet weg of je contract loopt af
export const AMBITIE = {normaal:12, lijst:15, weg:15};
export const pastBijClub = (s, marge = AMBITIE.normaal) => s >= ovr(S.sp) - marge;
export function transferScore(){
  const sp = S.sp, gem = gemCijfer() ?? S.vorigGem;
  return ovr(sp) + (sp.rep - 30) * .08 + (gem - 6.5) * 3 + (sp.transferWens ? 2 : 0) + Math.min(1.5, Math.max(0, Math.log10(social().volgers + 1) - 4) * .75) - (sp.imago > 0 ? 5 : 0);
}
// Clubs die je willen hebben: één niveau hoger, of een sterkere club op je eigen niveau
export function kandidaatClubs(){
  const sp = S.sp, eigen = club(), score = transferScore();
  if (sp.clubWed < 10) return []; // eerst jezelf bewijzen bij je huidige club
  return CLUBS.map((c, i) => i).filter(i => {
    if (i === sp.club) return false;
    const c = CLUBS[i]; if (!pastBijClub(c.s)) return false;
    // Net goed genoeg voor een hoger niveau? Dan bieden vooral de kleinere clubs daar. Topclubs willen meer
    if (c.t < eigen.t) return c.t >= eigen.t - 1 && score >= MIN[c.t] && score >= c.s - 3;
    if (c.t === eigen.t) return c.s > eigen.s && score >= c.s + 1;
    return false;
  });
}
// Wil deze club jou? Je moet goed genoeg zijn voor het niveau en voor de club zelf (een sterke club haalt geen veel zwakkere speler)
export function wilJou(i, marge = 5){
  const c = CLUBS[i], o = ovr(S.sp);
  return c.t >= 1 && o >= MIN[c.t] - 4 && o >= c.s - marge;
}
// Hoeveel clubs zich melden als je een nieuwe club zoekt: minder als je slecht speelt of al wat ouder bent
function aantalBelangstellend(basis){
  const sp = S.sp, gem = gemCijfer() ?? S.vorigGem ?? 6.5;
  let n = basis;
  if (gem < 6 && rnd() < .6) n--;
  if (gem < 5.5 && rnd() < .5) n--;
  if (sp.leeftijd >= 33 && rnd() < .5) n--;
  if (sp.leeftijd >= 35) n--;
  return Math.max(0, n);
}
export function maakAanbiedingen(modus){
  const sp = S.sp, eigen = club(), o = ovr(sp), score = transferScore();
  const omhoog = kandidaatClubs();
  let ids = [], o23Uit = [];
  if (modus === 'normaal' || modus === 'vrij'){
    const k = (rnd() < .6 ? 1 : 0) + (rnd() < .35 ? 1 : 0) + (sp.transferWens ? 1 : 0) + (eigen.t > 1 && score >= MIN[eigen.t - 1] + 4 ? 1 : 0);
    ids = shuffle(omhoog).slice(0, Math.min(3, k, omhoog.length));
    // Op de transferlijst: je club werkt mee, dus er melden zich altijd een paar clubs (ook van je eigen niveau of net lager)
    if (sp.transferlijst && ids.length < 2){
      const extra = CLUBS.map((c, i) => i).filter(i => i !== sp.club && !ids.includes(i) && (CLUBS[i].t === eigen.t || CLUBS[i].t === eigen.t + 1) && wilJou(i, 6) && pastBijClub(CLUBS[i].s, AMBITIE.lijst));
      ids = ids.concat(shuffle(extra).slice(0, 2 - ids.length));
    }
  }
  if (modus === 'weg' || modus === 'vrij' || modus === 'clubloos'){
    // Met een slechte naam (contract ontbonden) willen alleen clubs van een lager niveau je hebben (of, in de laagste league, andere clubs daar)
    const slecht = sp.ontbonden || sp.imago > 0;
    if (slecht) ids = ids.filter(i => CLUBS[i].t > eigen.t);
    const past = i => { const t = CLUBS[i].t;
      if (slecht) return eigen.t === LAAGSTE ? t === LAAGSTE : t > eigen.t;
      return t > eigen.t || (t === eigen.t && (modus === 'clubloos' || CLUBS[i].s <= eigen.s)); };
    const n = aantalBelangstellend(slecht ? randInt(1, 2) : modus === 'weg' ? randInt(2, 3) : randInt(1, 2));
    // Loopt je contract af (of moet je weg) en ben je goed: dan melden eerst sterkere clubs van je eigen niveau of één hoger
    let erbij = 0;
    if (!slecht){
      const sterk = CLUBS.map((c, i) => i).filter(i => i !== sp.club && !ids.includes(i) && CLUBS[i].t >= Math.max(1, eigen.t - 1) && CLUBS[i].t <= eigen.t && CLUBS[i].s > eigen.s && wilJou(i) && pastBijClub(CLUBS[i].s));
      const l = shuffle(sterk).slice(0, Math.min(2, n)); ids = ids.concat(l); erbij = l.length;
    }
    // Daarna lagere clubs, maar niet veel zwakker dan jij. Is er zo niemand, dan de sterkste clubs die je willen
    const alle = CLUBS.map((c, i) => i).filter(i => i !== sp.club && !ids.includes(i) && past(i) && wilJou(i));
    const omlaag = alle.filter(i => pastBijClub(CLUBS[i].s, AMBITIE.weg)), rest = Math.max(0, n - erbij);
    ids = ids.concat(omlaag.length ? shuffle(omlaag).slice(0, rest) : erbij ? [] : alle.sort((a, b) => CLUBS[b].s - CLUBS[a].s).slice(0, Math.min(4, rest))); // (wel sterke clubs? dan geen zwakke)
    // Geen club die je wil? Dan zit je straks zonder club
  }
  // Vast in de O23 (nog niet goed genoeg voor jouw eerste elftal)? Dan melden zich clubs waar je klasse wél goed genoeg is
  // voor het eerste elftal: een stap terug in niveau, maar wel echte wedstrijden. Met je zaakwaarnemer op zoek (o23.zoek) meer
  if (modus === 'normaal' && sp.o23){
    const gem = sp.o23.cijfers.length ? sp.o23.cijfers.slice(-8).reduce((t, x) => t + x, 0) / Math.min(8, sp.o23.cijfers.length) : 6.5;
    const past = CLUBS.map((c, i) => i).filter(i => i !== sp.club && !ids.includes(i) && CLUBS[i].t >= 1 && o >= CLUBS[i].s - 6 && CLUBS[i].s <= o + 8 && o >= MIN[CLUBS[i].t] - 6);
    const n = (sp.o23.zoek ? 2 : rnd() < .55 ? 1 : 0) + (gem >= 7 ? 1 : 0) + ((sp.leeftijd || 0) >= 18 ? 1 : 0);
    o23Uit = shuffle(past).slice(0, Math.min(3, n)); ids = ids.concat(o23Uit);
  }
  if (modus === 'normaal') ids = ids.filter(i => o23Uit.includes(i) || kanBetalen(sp, CLUBS[i])); // (je hebt een contract: alleen clubs die je marktwaarde kunnen betalen, bieden)
  return ids.map(i => {
    const c = CLUBS[i];
    return {club:i, salaris:Math.round(salarisVoor(c.t, o, c.s) * (.9 + rnd() * .3) / 100) * 100,
      jaren: sp.leeftijd >= 31 ? randInt(1, 2) : randInt(2, 4),
      ...(modus === 'clubloos' ? {salaris:Math.round(salarisVoor(c.t, o, c.s) * .8 / 100) * 100, jaren:1} : {}),
      som: modus === 'normaal' ? bodSom(sp, c) : 0, ...(o23Uit.includes(i) ? {o23Uit:true} : {})};
  }).sort((a, b) => CLUBS[a.club].t - CLUBS[b.club].t || CLUBS[b.club].s - CLUBS[a.club].s);
}

// De droomclub van je zaakwaarnemer: alleen als die club je nu nog wil (na een slecht seizoen niet meer)
const wilJouDoel = dd => { const c = infoVan(dd); return ovr(S.sp) >= c.s - 8; };
export function openVenster(soort){
  const sp = S.sp;
  clubTransfers(soort); // de andere clubs (en die van jou) kopen en verkopen ook
  const rvTekst = rivaalVenster(soort);
  let terug = null;
  if (sp.huur){
    if (soort === 'winter'){
      S.venster = {soort, modus:'huur', intro:`Je bent verhuurd aan ${club().n} tot het einde van het seizoen. Daarna ga je terug naar ${huurOuder().n}.`, bods:[], verlenging:null, blijven:true, agentBod:null};
      S.fase = 'venster';
      return;
    }
    terug = terugVanHuur();
  }
  let modus = 'normaal', intro;
  if (sp.clubloos){
    modus = 'clubloos';
    intro = `Je zit al ${sp.clubloos.weken} ${sp.clubloos.weken === 1 ? 'week' : 'weken'} zonder club. ${soort === 'winter' ? 'De winterstop' : 'De zomer'} is je kans: je zaakwaarnemer belt iedereen.`;
  } else if (sp.ontbonden){
    modus = 'weg';
    intro = `Je contract bij ${club().n} is ontbonden. Je zaakwaarnemer heeft rondgebeld, maar door je slechte naam willen alleen een paar kleinere clubs je een kans geven.`;
  } else if (sp.vert < 15 && statusNiveau() < AANV){
    modus = 'weg';
    intro = `De trainer roept je bij zich: "Je past niet meer in mijn plannen." ${club().n} stuurt je weg. Je moet een nieuwe club zoeken.`;
  } else if (soort === 'zomer' && sp.contract <= 0){
    if (sp.vert >= 40 || statusNiveau() >= 2){ modus = 'normaal'; intro = `Je contract loopt af. ${club().n} wil graag verlengen.`; }
    else { modus = 'vrij'; intro = `Je contract loopt af en ${club().n} verlengt niet. Je moet een nieuwe club vinden.`; }
  } else {
    intro = soort === 'winter' ? 'Winterstop! De transfermarkt is open.' : 'Zomer! De transfermarkt is open.';
  }
  if (sp.transferlijst && modus === 'normaal') intro += ' Je staat op de transferlijst: je club laat je gaan als je een club kiest.';
  // Je eerste seizoen bij deze club (vertrek.js): nog geen biedingen. De droomclub en het bod via je vriend wachten tot de zomer
  const eerste = modus === 'normaal' && !terug && !(soort === 'zomer' && sp.contract <= 0) && nieuwBijClub() && // (is je contract afgelopen, dan ben je vrij om te gaan)
    !(sp.o23 && sp.o23.zoek); // (je zaakwaarnemer zoekt een club voor je: dan mag het wel) // (je eerste jaar bij de club: niet verkopen, niet verhuren)
  // Net terug van een huurperiode: je eigen club beslist (o23.js terugVanHuur). Wil die je terug of verhuurt die je opnieuw,
  // dan komen er geen andere clubs langs; alleen de huurclub kan je via een koopoptie overnemen. Bij verkoop: de transferlijst
  const naHuur = terug && modus === 'normaal' ? terug.oordeel : null;
  // Nog lang geblesseerd (meer dan 8 weken): geen club durft het aan, en verhuren kan ook niet. Je eigen club kan wel verlengen
  const blesWk = sp.clubloos ? 0 : (sp.blessure || 0), zwaar = blesWk > 8;
  const stil = naHuur === 'terug' || naHuur === 'verhuur' || zwaar;
  if (naHuur === 'verkoop' && !zwaar) sp.transferlijst = true;
  let bods = eerste || stil ? [] : maakAanbiedingen(modus), agentBod = null;
  // De droomclub van je zaakwaarnemer (een club in het buitenland komt in de zomer, met een overstap naar dat land)
  const ag = sp.agent, dd = doelBod();
  if (!eerste && !stil && dd && ag.gehaald && !isHier(dd) && wilJouDoel(dd)){
    const dc = infoVan(dd), key = sleutel(dd);
    bods = bods.filter(b => sleutel(doelVan(b.club, b.land)) !== key);
    bods.unshift({club:dd.club, ...(dd.land ? {land:dd.land} : {}), salaris:Math.round(salarisVoor(dc.t, ovr(sp), dc.s) * 1.05 / 100) * 100, jaren: sp.leeftijd >= 31 ? randInt(1, 2) : randInt(2, 4), som: waarde(sp), viaAgent:true});
    agentBod = key;
  }
  // Je jeugdvriend heeft zijn trainer overgehaald (journey.js)
  const vb = modus !== 'weg' && !eerste && !stil ? vriendBodVenster(soort) : null;
  if (vb && vb.bod){ bods = bods.filter(b => !(b.club === vb.bod.club && (b.land || null) === (vb.bod.land || null))); bods.unshift(vb.bod); }
  if (terug && terug.koop != null && !bods.some(b => b.club === terug.koop.club && (b.land || null) === (terug.koop.land || null))){
    const hc = clubInfo(terug.koop);
    bods.unshift({...terug.koop, salaris:Math.round(salarisVoor(hc.t, ovr(sp), hc.s) / 100) * 100, jaren:randInt(2, 3), som:somVoor(sp, hc, .9), huurKoop:true}); // (de koopoptie: een vooraf afgesproken prijs)
  }
  let ster = false; // (een wereldster: de topclubs komen altijd, ook in je eerste jaar bij je club; alleen niet als je nog lang geblesseerd bent)
  if (!zwaar){ const heeft = new Set(bods.map(b => (b.land || '') + b.club)), ws = wereldsterBods(modus, soort === 'winter').filter(b => !heeft.has(b.land + b.club));
    if (ws.length){ ster = true; bods = ws.concat(bods); intro += ` Je bent een van de beste ${ik.spelers || 'spelers'} van de wereld, en dat weten de grootste clubs van Europa ook: ${ws.map(b => `${clubInfo(b).n} (${b.land || thuisLand()})`).join(', ')} willen je hebben!`; } }
  let verlenging = null, blijven = false;
  if (modus === 'normaal'){
    if (soort === 'zomer' && sp.contract <= 0) verlenging = {club:sp.club, salaris:Math.round(salarisVoor(club().t, ovr(sp), club().s) * (statusNiveau() >= LEGENDE ? 1.2 : 1) / 100) * 100, jaren: sp.leeftijd >= 31 ? 1 : randInt(2, 3), verlenging:true};
    else blijven = true;
  }
  if ((modus === 'weg' || modus === 'vrij' || modus === 'clubloos') && !bods.length) intro += modus === 'clubloos' ? ' Maar er is nog steeds geen club die je wil hebben. Blijf trainen en houd je fit.' : ' Je zaakwaarnemer belt rond, maar geen enkele club wil je hebben. Je zit zonder club.';
  else if (modus === 'clubloos') intro += ' Deze clubs willen je een kans geven:';
  if (eerste && ster) intro += ` Je speelt nog maar kort bij ${club().n}, maar voor zo'n bod laat de club je gaan.`;
  else if (eerste) intro += ` Je speelt je eerste seizoen bij ${club().n}. De club laat je nog niet gaan: vanaf de zomer kunnen clubs een bod op je doen.`;
  else if (modus === 'normaal' && !bods.length && !huurNodig() && !sp.huurWens) intro += ' Er meldt zich geen enkele club. Gewoon doorwerken en laten zien wat je kan!';
  if (agentBod != null) intro += ` Je zaakwaarnemer heeft goed nieuws: ${doelInfo().n}${dd.land ? ` uit ${dd.land}` : ''} wil je hebben!`;
  // Zelf om een huurperiode gevraagd (vertrek.js): niet als je contract nu afloopt
  const eigenHuur = !!sp.huurWens && modus === 'normaal' && !sp.transferlijst && !verlenging;
  if (sp.huurWens && !eigenHuur) intro += ' Je huurverzoek vervalt: eerst moet je contract geregeld zijn.';
  const huurOpties = !zwaar && modus === 'normaal' && (huurNodig() || eigenHuur || naHuur === 'verhuur') && !sp.transferlijst ? huurClubs() : null;
  if (naHuur === 'verhuur' && huurOpties && huurOpties.length) blijven = false; // (je club heeft geen plek voor je: je gaat weer op huur)
  sp.huurWens = false;
  if (huurOpties && huurOpties.length) intro = (eigenHuur ? `Je vroeg om een huurperiode. ${club().n} heeft deze clubs gevonden. ` : `${club().n} wil je verhuren, zodat je elders wedstrijden speelt en jezelf kunt bewijzen. `) + intro;
  if (zwaar) intro = (modus === 'normaal' ? '' : intro + ' ') + `Je bent nog ${blesWk} weken geblesseerd${sp.blesSoort && sp.blesSoort.kort ? ` (${sp.blesSoort.kort})` : ''}. Geen enkele club durft een bod te doen op een ${ik.speler} die nog zo lang uit de roulatie is. ${modus === 'normaal' ? (verlenging ? `${club().n} wil je contract wel verlengen.` : `Je blijft bij ${club().n} en werkt aan je herstel.`) : 'Eerst herstellen, dan zien we verder.'}`;
  if (terug) intro = terug.tekst + (terug.koop != null ? ` ${clubInfo(terug.koop).n}${terug.koop.land ? ` uit ${terug.koop.land}` : ''} wil de koopoptie lichten en je definitief overnemen!` : '') + ' ' + (stil ? '' : intro);
  if (modus !== 'clubloos' && !eerste && !stil){ const bl = buitenlandseBods(modus, soort === 'winter').filter(b => !bods.some(x => x.club === b.club && x.land === b.land)); if (bl.length){ bods = bods.concat(bl); const gs = bl.find(b => b.gescout); intro += `${gs ? ` ${clubInfo(gs).n} uit ${gs.land} heeft je het hele seizoen gevolgd en doet een bod!` : ''} Er is ook interesse uit het buitenland: ${[...new Set(bl.map(b => b.land))].join(' en ')}!`; } sp.scout = null; }
  if (bods.some(b => b.o23Uit)) intro += ` Je zaakwaarnemer heeft clubs gevonden waar je meteen bij het eerste elftal hoort, in plaats van bij de O23.`;
  else if (sp.o23 && sp.o23.zoek && modus === 'normaal' && !stil) intro += ' Je zaakwaarnemer heeft rondgebeld, maar nog geen club gevonden waar je goed genoeg bent voor het eerste elftal. Hij blijft zoeken.';
  if (rvTekst) intro += ' ' + rvTekst;
  if (vb) intro += ' ' + vb.tekst;
  const eb = soort === 'zomer' && !zwaar ? eersteClubBod() : null;
  if (eb){ bods = bods.filter(b => !(b.club === eb.club && (b.land || null) === (eb.land || null))); bods.unshift(eb);
    intro = `${clubInfo(eb).n} belt: "Kom je laatste seizoen spelen waar het allemaal begon." Ze kunnen je maar een fractie betalen van wat je nu verdient. ` + intro; }
  if (sp.relatie) bods.forEach(b => { if (isBuitenland(b) && b.partnerMee === undefined) b.partnerMee = b.land === thuisStart() || rnd() < partnerKans(); });
  // Je club wil je na je huurperiode kwijt (transferlijst): dan kun je niet 'gewoon blijven'. Je kiest een club, of je tekent nergens
  // en laat je contract ontbinden: dan zit je zonder club en wacht je tot er een club belt
  const clubWilWeg = naHuur === 'verkoop' && !zwaar && bods.length > 0;
  if (clubWilWeg) blijven = false;
  try { const at = affaireVenster({soort, modus, bods}); if (at) intro += ' ' + at; } catch (e){ console.error('affaire', e); }
  S.venster = {soort, modus, intro, bods, verlenging, blijven, agentBod, huurOpties, ...(eigenHuur ? {eigenHuur} : {}), ...(clubWilWeg ? {clubWilWeg} : {})};
  sp.transferWens = false;
  S.fase = 'venster';
}

// Voert een clubwissel uit en geeft een tekst terug over wat er gebeurt
export function wissel(o, hoe){
  try { bewaarVoorTransfer(`Transfer naar ${clubInfo(o).n}`); } catch (e){} // (eerst een kopie van je spel: dan kun je deze transfer nog terugdraaien, ongedaan.js)
  const sp = S.sp, oc = club(), oud = {n:oc.n, t:oc.t, s:oc.s}, oudStatus = sp.status, teksten = [], oudId = sp.club, oudLand = thuisLand(), landWissel = isBuitenland(o);
  const los = sp.clubloos, naarRivaal = !los && !landWissel && rivaal(oudId) === o.club, naarDoel = isDoel(o); // vóór de landwissel bepalen
  // De huurclub koopt je (koopoptie): je blijft waar je al speelde. Geen nieuwe stad, geen nieuwe taal, geen nieuwe groep
  const H = sp.huurStaat, blijf = !!(o.huurKoop && H && H.club === o.club && (H.land || null) === (o.land || null)); sp.huurStaat = null;
  if (hoe === 'geforceerd') modFans(-20, oudId);
  seizoenDeel(); // (midden in het seizoen: wat je bij je oude club haalde)
  if (!los && !naarRivaal) clubAfscheid(oudId, hoe); // een afscheid (en misschien erelegende) als je er veel betekende
  if (!los) bewaarVertrek(oudId, hoe, naarRivaal); // zonder club: het vertrek is al bewaard toen je club je liet gaan
  sp.clubloos = null;
  if (naarRivaal){ zetFans(oudId, 5); if (sp.fans[ck(o.club)] === undefined) zetFans(o.club, 35); }
  if (landWissel) wisselLand(o.land);
  const nieuw = CLUBS[o.club], terugNaar = (sp.oudeClubs || {})[ck(o.club)];
  sp.transferlijst = false; sp.o23 = null; // (een nieuwe club: je komt bij de selectie van het eerste elftal, niet bij hun O23)
  sp.club = o.club; sp.vert = sp.imago > 0 ? 35 : 45; mod('moraal', 10); sp.clausule = null;
  if (sp.ontbonden){ sp.ontbonden = false; sp.naOntbinding = true; krantMelding(`Nieuwe kans voor ${sp.naam} bij ${nieuw.n}`, `Na de ontbinding bij ${oud.n} krijgt ${ik.hij} een tweede kans. "${ik.Hij} weet dat dit ${ik.zijn} laatste kans is," zegt de trainer.`); }
  sp.salaris = o.salaris; sp.contract = o.jaren; sp.sindsTransfer = 0; sp.huurTerug = false;
  if (landWissel && S.venster && S.venster.soort === 'winter') teksten.push(winterInhalen()); // midden in het seizoen naar een ander land
  S.car.clubs.push({club:o.club, van:S.jaar, land:thuisLand(), n:nieuw.n});
  if (landWissel && blijf) teksten.push(`Je blijft in ${o.land}, bij de club waar je al gehuurd was.`);
  else if (landWissel){ S.car.hist.push(`${seizoenLabel()}: verhuisd van ${oudLand} naar ${o.land}`); teksten.push(`Je verhuist naar ${o.land}! Je speelt voortaan in de ${DIVS[nieuw.t]}.`);
    if (pers('heimwee') < 0){ mod('moraal', 4); teksten.push('Een nieuw land, een nieuw avontuur: je hebt er zin in!'); }
    else if (pers('heimwee') > 0){ mod('moraal', -pers('heimwee')); teksten.push('Je mist je familie nu al. De eerste weken in een nieuw land zijn zwaar.'); }
    if (o.land === (S.startLand || 'Nederland')) krantMelding(`${sp.naam} keert terug naar ${o.land}`, `Na ${ik.zijn} avontuur in ${oudLand} speelt ${ik.hij} weer in eigen land, bij ${nieuw.n}.`, KRANTEN[0]);
    else krantMelding(`${sp.naam} kiest voor avontuur in ${o.land}`, `De ${ik.speler} van ${oud.n} tekent bij ${nieuw.n}. "Ik wil een nieuwe uitdaging," zegt ${ik.hij}.`, KRANTEN[0]);
    if (sp.agent && sp.agent.doel != null && !naarDoel) agentReset(`Je speelt nu in ${o.land}. Heb je hier een droomclub? Zeg het maar.`); }
  const prijs = o.som ? ` voor ${geldTxt(o.som)}` : '';
  if (los) S.car.hist.push(`${seizoenLabel()}: na ${los.weken} ${los.weken === 1 ? 'week' : 'weken'} zonder club tekent ${ik.hij} bij ${nieuw.n}`);
  else if (hoe === 'weg') S.car.hist.push(`${seizoenLabel()}: weggestuurd bij ${oud.n} → ${nieuw.n}`);
  else if (hoe === 'gekocht' || hoe === 'geforceerd') S.car.hist.push(`${seizoenLabel()}: gekocht door ${nieuw.n}${prijs} (van ${oud.n})`);
  else if (hoe === 'droom') S.car.hist.push(`${seizoenLabel()}: droomtransfer naar ${nieuw.n}${prijs}, geregeld door je zaakwaarnemer`);
  else S.car.hist.push(`${seizoenLabel()}: vertrek bij ${oud.n} → ${nieuw.n}${prijs}`);
  if (nieuw.t < oud.t) S.car.hist.push(`${seizoenLabel()}: stap omhoog naar ${NIVEAU[nieuw.t].toLowerCase()} (${DIVS[nieuw.t]})`);
  // Nieuwe status: hangt af van hoe goed en bekend je bent
  sp.clubWed = 0; sp.clubSz = 0; sp.legendeHier = false;
  sp.status = startStatus(o.club);
  if (blijf){ sp.status = Math.max(sp.status, H.status || 0); sp.clubWed = H.clubWed || 0; sp.clubSz = H.clubSz || 0; } // (je hoeft je daar niet opnieuw te bewijzen)
  sp.statusNiveau = statusNiveau();
  teksten.push(`Je bent nu speler van ${nieuw.n}.${o.som ? ` De transfersom is ${geldTxt(o.som)}.` : ''}`);
  if (sp.naOntbinding) sp.naOntbinding = false;
  else if (los) krantMelding(`${sp.naam} heeft weer een club`, `Na ${los.weken} ${los.weken === 1 ? 'week' : 'weken'} zonder club tekent ${ik.hij} bij ${nieuw.n} (${DIVS[nieuw.t]}). "Ik heb elke dag alleen getraind. Nu wil ik laten zien dat ik er nog ben."`, KRANTEN[Math.min(nieuw.t, LAAGSTE)]);
  else transferNieuws(hoe, oud, nieuw, o);
  if (terugNaar){ const f = fans(o.club);
    if (f >= 55){ teksten.push(`Je keert terug bij ${nieuw.n}! De fans zijn dolblij.`); krantMelding(`De verloren ${ik.zoon} keert terug: ${sp.naam} weer bij ${nieuw.n}`, `De supporters hangen al een spandoek op: "Welkom thuis!"`); }
    else { teksten.push(`Je keert terug bij ${nieuw.n}. Niet iedereen is daar blij mee.`); krantMelding(`Omstreden terugkeer van ${sp.naam} bij ${nieuw.n}`, `Een deel van de supporters is ${ik.zijn} vertrek nog niet vergeten.`); } }
  if (naarRivaal){ teksten.push(`Je stapt over naar de aartsrivaal! De fans van ${oud.n} verbranden je shirt. Bij ${nieuw.n} moeten ze je ook nog leren vertrouwen.`); krantMelding(`Verrader! ${sp.naam} kiest voor aartsrivaal ${nieuw.n}`, `Bij ${oud.n} zijn ze woedend. Supporters hingen een spandoek op: "Nooit meer welkom".`); }
  if (sp.statusNiveau >= 3) teksten.push('De fans kennen je al: je bent meteen een fanfavoriet!');
  else if (sp.statusNiveau === 2) teksten.push('De trainer ziet je meteen als vaste waarde.');
  else teksten.push(`Je begint als ${statusNaam(sp.statusNiveau).toLowerCase()}: je moet je basisplaats nog verdienen.`);
  if (landWissel && blijf && H.bl){ sp.buitenland = H.bl; sp.heimwee = H.heimwee || 0; teksten.push('Je kent de stad, de taal en de groep al.'); } // (je leven daar gaat gewoon door)
  else if (landWissel){ const t = startBuitenland(o.land); if (t) teksten.push(t); }
  if (sp.relatie && blijf) sp.relatie.vraag = null; // (je blijft waar je al woonde: je partner ook)
  else if (sp.relatie && landWissel){
    sp.relatie.vraag = null;
    const naam = sp.relatie.naam, mee = o.partnerMee ?? (o.land === thuisStart() || rnd() < partnerKans());
    if (mee){ sp.relatie.stad = null; sp.relatie.afstand = null; sp.relatie.komt = 0; teksten.push(`${naam} verhuist met je mee!${kinderen().length ? ' De kinderen gaan mee.' : ''}`); if (sp.buitenland) sp.heimwee = Math.max(0, (sp.heimwee || 0) - 10); }
    else { const kids = kinderen().length; teksten.push(eindRelatie(`${naam} blijft in ${oudLand}. Jullie gaan uit elkaar.`)); if (sp.buitenland){ sp.heimwee = Math.min(100, (sp.heimwee || 0) + 20 + (kids ? 10 : 0)); if (kids) teksten.push(`Je gaat ${kinderen().length === 1 ? kinderen()[0].naam : 'de kinderen'} heel erg missen.`); } }
  } else if (sp.relatie && !sp.relatie.vraag && !sp.relatie.stad && nieuw.t === 1 && nieuw.s >= 80 && !(oud.t === 1 && oud.s >= 80)){
    const naam = sp.relatie.naam;
    if (sp.relatie.getrouwd || sp.relatie.samen || rnd() < .3 + sp.relatie.band / 200) teksten.push(`${naam} verhuist mee naar het buitenland!${kinderen().length ? ' De kinderen gaan er naar een internationale school.' : ''}`);
    else teksten.push(eindRelatie(`${naam} wil niet mee naar het buitenland. Jullie gaan uit elkaar.`));
  }
  if (sp.relatie) teksten.push(...partnerTransfer(oudLand, oud, nieuw));
  if (!blijf) { try { const at = affaireVerhuis(oudId, oudLand, oud.n, landWissel); if (at) teksten.push(at); } catch (e){ console.error('affaire', e); } } // (je affaire blijft achter: affaire-transfer.js) // (partner.js: ambitieus / heimwee)
  if (sp.agent && naarDoel) agentReset(`Gelukt! Je speelt nu bij ${nieuw.n}${landWissel ? ` in ${o.land}` : ''}. Heb je een nieuw doel? Zeg het maar.`);
  tmp.ondertekening = {clubId:o.club, jaren:o.jaren, salaris:o.salaris, som:o.som || 0}; // de animatie (contract tekenen) na de volgende weergave
  if (!blijf) hoogtepunt('transfer', {club:nieuw.n, oud:los ? null : oud.n, buitenland:landWissel}, true); // (hoogtepunten.js; niet als je bij je huurclub blijft: daar woon je al)
  return teksten.join(' ');
}
export function transferNieuws(hoe, oud, nieuw, o){
  const sp = S.sp, naam = sp.naam, som = o.som ? geldTxt(o.som) : null, jaren = o.jaren ? `${o.jaren} jaar` : 'onbepaalde tijd';
  let kop, tekst;
  if (hoe === 'geforceerd'){ kop = `${naam} forceert transfer naar ${nieuw.n}`; tekst = `${oud.n} gaf uiteindelijk toe${som ? ` voor ${som}` : ''}. De supporters van ${oud.n} zijn woedend.`; }
  else if (hoe === 'gekocht'){ kop = som ? `${nieuw.n} betaalt ${som} voor ${naam}` : `${nieuw.n} haalt ${naam} bij ${oud.n}`; tekst = `${naam} komt over van ${oud.n}${o.jaren ? ` en tekent voor ${jaren}` : ''}`; }
  else if (hoe === 'droom'){ kop = `Droomtransfer: ${naam} tekent bij ${nieuw.n}`; tekst = `${ik.Zijn} zaakwaarnemer ${agentNaam()} regelde de overstap van ${oud.n}${som ? ` voor ${som}` : ''}`; }
  else if (hoe === 'weg'){ kop = `${oud.n} zet ${naam} op straat`; tekst = `${ik.Hij} vindt een nieuwe club: ${nieuw.n} (${DIVS[nieuw.t]}).`; }
  else { kop = `${naam} verruilt ${oud.n} voor ${nieuw.n}`; tekst = `${o.jaren ? `${ik.Hij} tekent voor ${jaren}` : '' + ik.Hij + ' tekent een contract'}${som ? `, de transfersom is ${som}` : ''}`; }
  krantMelding(kop, tekst, KRANTEN[Math.min(nieuw.t, oud.t)]);
}
export function teken(o){
  const sp = S.sp, V = S.venster;
  if (V.agentBod != null && !isDoel(o) && doelInfo()) agentReset(`Je koos niet voor ${doelInfo().n}. Zeg het maar als je een nieuw doel hebt.`);
  if (o.club !== sp.club || isBuitenland(o) || sp.clubloos) S.verhuisTekst = wissel(o, o.viaAgent ? 'droom' : V.modus === 'weg' ? 'weg' : 'vertrek');
  else {
    mod('vert', 5); sp.transferlijst = false; sp.transferWens = false;
    sp.salaris = o.salaris; sp.contract = o.jaren;
    S.car.hist.push(`${seizoenLabel()}: contract verlengd bij ${club().n}`);
    S.verhuisTekst = `Je contract bij ${club().n} loopt nu nog ${o.jaren} jaar (tot ${S.jaar + 1 + o.jaren}).`;
    hoogtepunt('verlenging', {club:club().n, tot:S.jaar + 1 + o.jaren}, true);
  }
  if (o.laatsteDans){ S.car.hist.push(`${seizoenLabel()}: terug naar ${club().n} voor ${ik.zijn} laatste seizoen`);
    krantMelding(`${sp.naam} sluit carrière af bij ${club().n}`, `Terug waar het allemaal begon. ${ik.Hij} levert flink in op ${ik.zijn} salaris: "Dit ben ik deze club verschuldigd."`, KRANTEN[0]); }
  sp.clausule = o.clausule ? {bedrag:o.clausule, club:o.club} : null;
  if (o.tekengeld){ const deel = agentDeelTeken(o.tekengeld); sp.geld += o.tekengeld - deel; S.verhuisTekst = (S.verhuisTekst ? S.verhuisTekst + ' ' : '') + `Je krijgt ${geldTxt(o.tekengeld - deel)} tekengeld op je rekening${deel ? ` (${geldTxt(deel)} gaat naar je zaakwaarnemer ${agentNaam()})` : ''}.`; }
  sluitVenster();
}
// In de transferperiode: meer salaris vragen bij een aanbod
export function vraagMeer(o){
  const V = S.venster, c = clubInfo(o);
  o.gevraagd = true;
  if (rnd() < (o.verlenging ? .45 + statusNiveau() * .08 : .55)){ o.salaris = Math.round(o.salaris * 1.2 / 100) * 100; V.melding = `${c.n} gaat akkoord: ${geldTxt(o.salaris)} per jaar.`; }
  else if (o.verlenging) V.melding = `${c.n} blijft bij het eerste voorstel.`;
  else { V.bods = V.bods.filter(b => b !== o); V.melding = `${c.n} vindt je te duur en trekt het bod in.`; }
}
// Blijven terwijl er clubs aan je trokken: de fans waarderen dat
export function blijf(){
  const V = S.venster;
  if (S.sp.transferlijst){ S.sp.transferlijst = false; S.sp.transferWens = false; S.verhuisTekst = `Je blijft toch bij ${club().n}. De club haalt je van de transferlijst.`; mod('vert', 2); sluitVenster(); return; }
  if (V.huurOpties && V.huurOpties.length && V.eigenHuur){ S.verhuisTekst = `Je bedenkt je en blijft toch bij ${club().n}.`; sluitVenster(); return; }
  if (V.huurOpties && V.huurOpties.length){ mod('vert', -8); statusPunten(-3); S.verhuisTekst = `Je weigert de verhuur. De trainer is er niet blij mee: je moet knokken voor je plek bij ${club().n}.`; sluitVenster(); return; }
  if (V.agentBod != null && doelInfo()) agentReset(`Je zei nee tegen ${doelInfo().n}. Zeg het maar als je een nieuw doel hebt.`);
  if (V.bods.length){ statusPunten(3); S.verhuisTekst = `Je blijft bij ${club().n}. De fans waarderen je trouw.`; }
  sluitVenster();
}
// Geen club (of geen van de clubs die je willen): verder zonder club
export function zonderClub(){ const V = S.venster; wordClubloos(V.modus === 'normaal' && V.verlenging ? 'zelf' : V.modus === 'weg' || V.clubWilWeg || S.sp.transferlijst ? 'weg' : 'vrij'); sluitVenster(); }
// Al zonder club en (nog) niet tekenen
export function blijfWachten(){ S.verhuisTekst = S.venster.bods.length ? 'Je zegt nee tegen de clubs die zich meldden. Je wacht op iets beters.' : 'Er is nog steeds geen club. Je blijft alleen trainen.'; sluitVenster(); }
export function sluitVenster(){
  const soort = S.venster.soort; S.venster = null; tmp.oh = null;
  if (soort === 'winter') nieuweWeek();
  else startNieuwSeizoen();
  if (!S.sp.clubloos) naMarkt(); // nieuwe en vertrokken teamgenoten, en als aanvoerder de verwelkoming
  if (S.verhuisTekst){ S.week.tekst.unshift(S.verhuisTekst); S.verhuisTekst = null; }
}
