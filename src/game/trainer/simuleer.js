import { S, seizoenLabel } from '../../core/state.js';
import { AANTAL_RONDES, CLUBS, DIVS, LAAGSTE, ligaVan, rondesVan, rondesVoor } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { stand } from '../competitie/spelers.js';
import { BEKERS } from '../competitie/beker.js';
import { trainerVerder, trainerVrij, trainerWedstrijd, volgendeWedstrijd } from '../trainer.js';
import { dramaAuto, dramaKeuze } from './drama.js';
import { rivaalClub } from './pers.js';
import { geldig, vulAan } from './ploeg.js';
import { o23Stand } from './loopbaan.js';
import { isVriendClub } from './vriend-trainer.js';
import { deadlineDay, vensterSleutel, weigerBod } from './transfers.js';
import { kiesEvent } from '../gebeurtenissen.js';
import { appjesBeantwoorden } from '../seizoensim.js';
import { geefNaam } from '../prive/gezin.js';
import { clamp, rnd } from '../../core/utils.js';

/* ===================== Trainer: belangrijke wedstrijden en een seizoen simuleren ===================== */

// ---------- Wat is een belangrijke wedstrijd voor een trainer? ----------
// Een finale of halve finale, je eerste wedstrijd bij een nieuwe club, de derby tegen de rivaal, een titel-, promotie- of
// degradatieduel in de laatste speelrondes, een Champions League-avond, een topper (beide ploegen in de top 3) en de
// seizoensopener. Geeft null of {k, kop, regel (een zin voor de opkomst), spandoek (pixeltekst), tags (andere redenen)}.
// Deze ene lijst geldt voor de opkomst van de trainer (render/trainer-opkomstscene.js) en voor het simuleren hieronder.
export function trainerDuel(W = volgendeWedstrijd()){
  const T0 = S.trainer; if (!T0 || !W || W.opp == null || !CLUBS[W.opp] || !CLUBS[T0.club]) return null;
  const c = CLUBS[T0.club], zij = CLUBS[W.opp].n, l = [];
  if (W.beker){
    const B = BEKERS[W.beker.k] || {}, naam = W.beker.naam;
    if (W.beker.ronde === 'Finale') l.push({k:'finale', kop:`Finale van de ${naam}`, regel:'Eén wedstrijd van de beker af. Alle ogen op jou, trainer.', spandoek:'FINALE'});
    else if (W.beker.ronde === 'Halve finale') l.push({k:'halve', kop:`Halve finale van de ${naam}`, regel:'Nog één horde tot de finale.', spandoek:'HALVE FINALE'});
    else if (W.beker.k === 'cl') l.push({k:'europa', kop:`${naam}: ${W.beker.ronde.toLowerCase()}`, regel:'Een Europese avond. Heel Europa kijkt mee.', spandoek:'EUROPESE AVOND'});
    else if (B.europa && W.beker.ronde === 'Kwartfinale') l.push({k:'europa', kop:`${naam}: kwartfinale`, regel:'Een Europese avond. Heel Europa kijkt mee.', spandoek:'EUROPESE AVOND'});
  }
  if (!T0.o23 && isVriendClub(W.opp)){ const v = S.sp.vriend; l.push({k:'vriend', kop:`Tegen je beste vriend ${v.voornaam}`, regel:`${v.voornaam} staat aan de andere kant. Wie verliest, betaalt het etentje.`, spandoek:'VRIENDENDUEL'}); }
  if (!(T0.hier > 0)) l.push({k:'eerste', kop:`Je eerste wedstrijd als trainer van ${c.n}${T0.o23 ? ' O23' : ''}`, regel:'Iedereen wil zien wat de nieuwe trainer kan.', spandoek:'DE NIEUWE TRAINER'});
  if (!W.beker){
    if (W.opp === rivaalClub()) l.push({k:'derby', kop:'Derby', regel:`Derby tegen ${zij}. Alle ogen op jou, trainer.`, spandoek:'DERBY'});
    l.push(...standDuel(T0, c, W));
  }
  if (!l.length) return null;
  const [eerste, ...rest] = l;
  return {...eerste, tags:rest.map(x => x.kop)};
}
// De stand: titel, promotie of degradatie in de laatste drie speelrondes, een topper, of de eerste speelronde
function standDuel(T0, c, W){
  const t = c.t, uit = [];
  if (T0.o23){ if (rondesVoor(t, S.ronde) === 0) uit.push({k:'opener', kop:'De eerste wedstrijd van het seizoen', regel:'Een nieuw seizoen, een nieuwe kans.', spandoek:'SEIZOENSSTART'}); return uit; }
  const st = stand(t), pt = id => (S.tab && S.tab[id] ? S.tab[id].pt : 0), ik = st.indexOf(T0.club), zij = st.indexOf(W.opp), n = st.length;
  if (ik < 0) return uit;
  const gespeeld = rondesVoor(t, S.ronde), over = rondesVan(t) - gespeeld; // (wedstrijden die nog komen, deze meegeteld)
  const L = ligaVan(thuisLand()), po = L.po || {}, mijn = pt(T0.club);
  if (over > 0 && over <= 3 && gespeeld > 0){
    const rest = over * 3, laatste = over === 1 ? 'De laatste speelronde.' : `Nog ${over} wedstrijden.`;
    const titel = ik === 0 ? n > 1 && pt(st[1]) + rest >= mijn : mijn + rest >= pt(st[0]);
    if (titel) uit.push({k:'titel', kop:t === LAAGSTE && L.omhoog > 0 ? 'Titelstrijd: kampioen en promotie' : 'Titelstrijd', regel:`${laatste} Het kampioenschap ligt binnen handbereik.`, spandoek:'TITELSTRIJD'});
    // promotie: de plekken voor directe promotie en de nacompetitie (barrage of play-offs)
    const omhoogTot = t === LAAGSTE && L.omhoog > 0 ? Math.max(L.omhoog, po.soort === 'barrage' ? po.onder || 0 : po.soort === 'playoff' ? po.tot || 0 : 0) : 0;
    if (!titel && omhoogTot && ik >= 0 && mijn + rest >= pt(st[Math.min(n, omhoogTot) - 1]) && (ik >= omhoogTot || n <= omhoogTot || pt(st[omhoogTot]) + rest >= mijn))
      uit.push({k:'promotie', kop:'Promotieduel', regel:`${laatste} Promotie is nog binnen bereik.`, spandoek:'PROMOTIEDUEL'});
    // degradatie: de plekken voor directe degradatie en de barrage
    const omlaag = t === 1 && L.omlaag > 0 ? Math.max(L.omlaag, po.soort === 'barrage' && po.boven ? n - po.boven + 1 : 0) : 0, eersteGevaar = n - omlaag;
    if (omlaag && eersteGevaar > 0 && ik >= eersteGevaar - 3 && (ik >= eersteGevaar || mijn <= pt(st[eersteGevaar]) + rest))
      uit.push({k:'degradatie', kop:'Degradatiekraker', regel:`${laatste} Verliezen is geen optie: het gaat om lijfsbehoud.`, spandoek:'DEGRADATIEKRAKER'});
  }
  if (gespeeld >= 4 && ik < 3 && zij >= 0 && zij < 3) uit.push({k:'topper', kop:`Topper tegen ${CLUBS[W.opp].n}`, regel:`De top van de ${DIVS[t]}: ${ik + 1}e tegen ${zij + 1}e.`, spandoek:'TOPPER'});
  if (gespeeld === 0) uit.push({k:'opener', kop:'De eerste wedstrijd van het seizoen', regel:'Een nieuw seizoen, een nieuwe kans.', spandoek:'SEIZOENSSTART'});
  return uit;
}

// ---------- Een stuk van het seizoen simuleren ----------
// modus 'moment': snel spelen (met de week ertussen: privé, drama, pers, transfervenster) tot er iets is waar jij bij moet zijn:
//   een belangrijke wedstrijd, het transfervenster gaat open, een bod op een speler, een speler of probleem in de kleedkamer,
//   een persconferentie bij een grote wedstrijd, een privégebeurtenis (of een geboorte), ontslag, of het einde van het seizoen.
// modus 'seizoen': door tot het einde van het seizoen; de assistent beslist (kleedkamer: de rustige weg, het transfervenster gaat
//   dicht zonder transfers). Stopt alleen bij een privégebeurtenis, een bod, ontslag, een opstelling die niet klopt of het einde.
// Geeft het verslag {wed:[…], reden, uitleg, …} en zet S.trainer.sim (voor het overzicht op het wedstrijdscherm).
const MAX_STAPPEN = 400;
// Rest van het seizoen: niets laat het simuleren stoppen behalve ontslag (en het einde van het seizoen).
// Gebeurtenissen (privé, de kleedkamer, de voorbereiding, contracten) krijgen de keuze van een gewone trainer (sim:true),
// een baby krijgt de eerste naam, een bod op een speler slaat je assistent af, je appjes beantwoord je warm
// (net als bij het simuleren als speler) en je maakt tijd voor je partner, zodat jullie band niet wegzakt.
function regelZelf(V, T0){
  const sp = S.sp, auto = V.prive || (V.prive = []);
  for (let n = 0; n < 12 && S.fase === 'event' && S.ev && S.ev.opts && S.ev.opts.length; n++){
    const i = Math.max(0, S.ev.opts.findIndex(o => o.sim)); const l = S.ev.opts[i].l;
    try { kiesEvent(i); auto.push(l); } catch (e){ console.error('sim-event', e); S.ev = null; S.fase = 'trainer'; }
    if (S.fase === 'event' && !S.ev) S.fase = 'trainer';
  }
  if (S.fase !== 'trainer') return;
  if (sp && sp.geboorte && sp.geboorte.opties){ const naam = sp.geboorte.opties[0]; geefNaam(naam); auto.push(`👶 ${naam} is geboren`); }
  let biedingen = 0; while (T0.bod && biedingen < 10){ weigerBod(); biedingen++; } // (na een bod komt soms meteen het volgende)
  if (biedingen) auto.push(biedingen === 1 ? 'Je assistent sloeg een bod op een van je spelers af' : `Je assistent sloeg ${biedingen} biedingen op je spelers af`);
  try { appjesBeantwoorden('trainer'); } catch (e){ console.error('sim-appjes', e); }
  const r = sp && sp.relatie; if (r && !r.uit && rnd() < .5) r.band = clamp((r.band ?? 50) + 2, 0, 100); // (samen eten, een avondje uit)
}
// Kleine kleedkamerzaken (te laat, ruzie, een krantenstuk, een verjaardag) lost je assistent tijdens het simuleren zelf op,
// met de verstandigste keuze. Alleen grote dingen (een bod, een speler die speeltijd eist) laten het simuleren stoppen.
const KLEIN_DRAMA = {telaat:0, ruzie:0, media:1, uitje:1};
function regelKleinDrama(V, T0){
  const D = T0.drama; if (!D || D.klaar || !(D.soort in KLEIN_DRAMA)) return;
  dramaKeuze(KLEIN_DRAMA[D.soort]); (V.auto = V.auto || []).push(D.uit);
}
export function simuleerTrainer(modus = 'moment'){
  const T0 = S.trainer; if (!T0 || S.fase !== 'trainer') return null;
  const c = CLUBS[T0.club], tabel = () => T0.o23 ? o23Stand() : stand(c.t);
  const V = {modus, jaar:S.jaar, wed:[], krant:[], aangevuld:0, plekVoor:tabel().indexOf(T0.club) + 1, ptVoor:T0.o23 ? null : (S.tab[T0.club] || {}).pt || 0, rondeVoor:S.ronde, reden:null, uitleg:''};
  const stop = (reden, uitleg) => { V.reden = reden; V.uitleg = uitleg; return true; };
  if (T0.venster) T0.simVenster = simVensterSleutel(); // (het venster dat je nu al ziet, hoeft het simuleren niet te stoppen)
  let eerste = true, vorige = null;
  for (let n = 0; n < MAX_STAPPEN; n++){
    if (modus === 'seizoen') regelZelf(V, T0); // (rest van het seizoen: je assistent en jij regelen alles onderweg)
    // ergens anders beland (een gebeurtenis, het einde van het seizoen, ontslagen …)? Dan stoppen
    if (S.fase !== 'trainer'){ fase(V, T0); break; }
    if (T0.ontslag){ stop('ontslag', 'Je bent ontslagen.'); break; }
    if (S.sp && S.sp.geboorte){ stop('geboorte', 'Er is een kind geboren. Kies eerst een naam (bij Privé).'); break; }
    if (T0.bod){ stop('bod', 'Er ligt een bod op een van je spelers.'); break; }
    if (modus === 'seizoen'){ dramaAuto(); if (T0.venster) sluitVenster(T0); }
    else { regelKleinDrama(V, T0); if (!eerste && redenVoorStop(V, T0)) break; }
    if (T0.drama && !T0.drama.klaar){ stop('drama', 'Er speelt iets in de kleedkamer. Dat moet je eerst oplossen.'); break; }
    // (beveiliging: komt het spel niet verder, dan stoppen in plaats van eindeloos door te gaan)
    const nu = `${S.jaar}|${S.ronde}|${(T0.bekerQ || []).length}`;
    if (nu === vorige){ stop('vast', 'Het simuleren kwam niet verder.'); break; }
    vorige = nu; eerste = false;
    const W = volgendeWedstrijd();
    if (!W){ trainerVrij(); continue; } // een speelvrije week
    // de opstelling: wie geblesseerd of geschorst is, wordt vervangen (de assistent doet dat ook vlak voor de aftrap)
    if (!geldig()){ vulAan(); V.aangevuld++; }
    if (!geldig()){ stop('opstelling', 'Je opstelling klopt niet: er zijn niet genoeg fitte spelers voor deze formatie.'); break; }
    trainerWedstrijd(); // (een persconferentie die nog openstaat, slaat de assistent over: die is niet verplicht)
    const Lw = T0.laatste;
    if (Lw) V.wed.push({opp:Lw.oppId, thuis:Lw.thuis, a:Lw.a, b:Lw.b, beker:Lw.beker ? `${Lw.beker.naam} · ${Lw.beker.ronde}` : null, pens:Lw.pens || null, plek:Lw.plek || null});
    for (const k of S.krantWacht || []) if (k && k.kop && V.krant.length < 8 && !V.krant.includes(k.kop)) V.krant.push(k.kop);
    if (T0.ontslag){ stop('ontslag', 'Het bestuur heeft genoeg gezien: je bent ontslagen.'); break; } // (de uitslag blijft in beeld)
    if (S.fase !== 'trainerUitslag'){ fase(V, T0); break; }
    S.krantWacht = [];
    trainerVerder();
  }
  if (!V.reden) stop('vast', 'Het simuleren is gestopt.');
  V.plekNa = tabel().indexOf(T0.club) + 1; V.ptNa = T0.o23 ? null : (S.tab && S.tab[T0.club] || {}).pt;
  T0.sim = V;
  return V;
}
// In modus 'moment': moet je hier zelf iets doen?
function redenVoorStop(V, T0){
  const W = volgendeWedstrijd(), D = W && trainerDuel(W);
  if (D){ V.reden = 'duel'; V.uitleg = `Belangrijke wedstrijd: ${D.kop}.`; V.duel = D.k; return true; }
  // het transfervenster: stoppen als het opengaat en op deadline day (niet elke week dat het open is)
  if (T0.venster && T0.simVenster !== simVensterSleutel()){ T0.simVenster = simVensterSleutel(); V.reden = 'venster';
    V.uitleg = deadlineDay() ? 'Deadline day: de laatste week van de transferperiode.' : `Het transfervenster is open (${T0.venster === 'winter' ? 'de winterstop' : 'de zomer'}).`; return true; }
  if (T0.drama && !T0.drama.klaar){ V.reden = 'drama'; V.uitleg = T0.drama.soort === 'bod' ? 'Er ligt een bod op een van je beste spelers.' : 'Er speelt iets in de kleedkamer.'; return true; }
  if (T0.pers && ['nieuw', 'derby', 'beker'].includes(T0.pers.soort)){ V.reden = 'pers'; V.uitleg = 'De pers wil je spreken voor een grote wedstrijd.'; return true; }
  return false;
}
// De wedstrijd ging door, maar het spel staat ergens anders: waarom?
function fase(V, T0){
  const f = S.fase;
  if (f === 'event'){ V.reden = 'event'; V.uitleg = S.ev && S.ev.soort === 'club' ? 'Een speler wil je spreken.' : S.ev && S.ev.soort === 'transfer' ? 'Er ligt een bod op een van je spelers.' : 'Er gebeurt iets in je privéleven.'; }
  else if (f === 'trainerSeizoen'){ V.reden = 'seizoen'; V.uitleg = `Het seizoen ${seizoenLabel()} zit erop.`; }
  else if (f === 'trainerAanbod'){ V.reden = 'ontslag'; V.uitleg = 'Je bent ontslagen.'; }
  else if (f === 'trainerUitslag'){ V.reden = T0.ontslag ? 'ontslag' : 'uitslag'; V.uitleg = T0.ontslag ? 'Je bent ontslagen.' : 'De uitslag van de laatste wedstrijd.'; }
  else { V.reden = 'anders'; V.uitleg = 'Het simuleren is gestopt.'; }
}
const simVensterSleutel = () => `${vensterSleutel()}${deadlineDay() ? '|deadline' : ''}`;
// Modus 'seizoen': het transfervenster gaat dicht zonder transfers (dat doet de eerste wedstrijd ook)
function sluitVenster(T0){ T0.venster = null; T0.markt = null; }
// Hoeveel wedstrijden nog te gaan dit seizoen (voor de knop)
export const wekenOver = () => Math.max(0, AANTAL_RONDES - S.ronde);
