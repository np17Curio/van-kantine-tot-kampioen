import { vTrainerNalatenschap } from './trainer-nalatenschap.js';
import { S, resetTmp, seizoenLabel, setS, tmp, wis } from '../../core/state.js';
import { keuzeKnop, knop } from '../../core/ui.js';
import { clamp, esc, geldTxt } from '../../core/utils.js';
import { CLUBS, DIVS } from '../../data/gegevens.js';
import { lidw, startToernooi, toernooiAfzeggen } from '../../game/interlands/toernooi.js';
import { vKrant } from '../../game/media/nieuws.js';
import { vBekerUitslagen } from '../../game/competitie/beker.js';
import { isProf } from '../../game/prive/sponsors.js';
import { kiesVakantie, vakantieOpties } from '../../game/prive/vakantie.js';
import { besteSeizoen, carriereScore, eindTitel } from '../../game/seizoen/afscheid.js';
import { FEEST, kiesFeest } from '../../game/seizoen/kampioen.js';
import { vRecords } from '../../game/seizoen/records.js';
import { onthulGoudenBal, vGala } from '../../game/seizoen/gouden-bal-winst.js';
import { kondigAfscheidAan, naSeizoen, stoppen } from '../../game/seizoen/seizoen.js';
import { fmt1 } from '../../game/speler/o23.js';
import { startTrainer } from '../../game/trainer.js';
import { openVenster } from '../../game/transfers/transfers.js';
import { vTrainerSamenvatting } from './trainer.js';
import { vNaSamenvatting } from './nacarriere.js';
import { vErfgenaamKeuze } from './erfgenaam.js';
import { startAnalist } from '../../game/nacarriere/analist.js';
import { goedkoopste, kanEigenaar, startEigenaar } from '../../game/nacarriere/eigenaar.js';
import { vGbOpbouw } from './week.js';
import { vDoelenEinde } from './doelen.js';

// Wie werd Speler van het Seizoen, en hoe deed jij het in de verkiezing
function vSpelerVanHetSeizoen(E){
  const v = E.svs; if (!v) return '';
  if (v.jij) return `<p class="melding">Jij bent de Speler van het Seizoen in de ${E.divisie}!</p>`;
  if (!v.naam) return '';
  const jij = v.plek ? ` Jij werd ${v.plek}e in de verkiezing.` : v.reden ? ` Jij deed niet mee: ${v.reden.charAt(0).toLowerCase()}${v.reden.slice(1)}` : '';
  return `<p class="muted">Speler van het Seizoen in de ${E.divisie}: ${esc(v.naam)} (${esc(v.club)}).${esc(jij)}</p>`;
}
// Nacompetitie zonder wissel: gehandhaafd, of de promotie net gemist
function vPoZonderWissel(E){
  const p = E.po; if (!p || p.w === undefined) return '';
  const mijn = S.sp.club;
  if (p.hoog === mijn && p.w === mijn) return `<div class="kampioen"><span class="label">Gehandhaafd</span><p>${esc(E.clubNaam)} wint de nacompetitie en blijft in de ${DIVS[p.t]}.</p></div>`;
  if (p.soort && p.soort !== 'barrage' && p.w !== mijn) return `<p class="melding">${esc(E.clubNaam)} haalt de promotie niet via de play-offs${p.soort === 'finale' ? ': verloren in de finale' : ''}. Volgend seizoen weer in de ${DIVS[p.t + 1]}.</p>`;
  if (p.laag === mijn && p.w !== mijn) return `<p class="melding">${esc(E.clubNaam)} verliest de nacompetitie van ${esc(CLUBS[p.hoog].n)}. Geen promotie: volgend seizoen weer in de ${DIVS[p.t + 1]}.</p>`;
  return '';
}
// De Gouden Bal: eerst de 30 genomineerden (op alfabet), dan op het gala de uitslag met de punten van de jury
const gbZien = E => p => !(E.gb && E.gb.nom && !E.gb.onthuld && /^(Gouden Bal|Standbeeld)/.test(p)); // (de uitslag pas na het gala verklappen)
function vGoudenBalEinde(E){
  const G = E.gb, lbl = seizoenLabel(); if (!G) return '';
  if (!G.nom) return (G.plek <= 10 || E.t <= 2) ? `<div class="paneel"><span class="label">Gouden Bal ${lbl} · beste speler van de wereld</span>${G.plek === 1 && G.telt ? (E.gala ? vGala() : `<div class="kampioen"><h2>🏆 Jij wint de Gouden Bal!</h2><p>Je bent de beste speler van de wereld.</p></div>`) : ''}
      <ol class="gb">${G.lijst.slice(0, 5).map(x => `<li class="${x.jij ? 'mij' : ''}">${esc(x.naam)} <span class="muted">· ${esc(x.club)}${x.k ? ` · kl. ${x.k}` : ''}</span></li>`).join('')}</ol>
      ${G.plek > 5 ? `<p class="muted">${G.telt ? `Jij eindigt als ${G.plek}e.` : 'Je speelde te weinig wedstrijden om mee te doen.'}</p>` : ''}</div>` : `<p class="muted">De Gouden Bal gaat dit jaar naar ${esc(G.lijst[0].naam)} (${esc(G.lijst[0].club)}).</p>`; // (oude opslag)
  const jij = G.nom.find(x => x.jij), w = G.nom[0];
  const tags = x => (x.prijs || []).map(p => ` <span class="tag">${esc(p)}</span>`).join('');
  const stats = x => x.nul != null ? `${x.nul} keer de nul` : `${x.g} goals · ${x.a} assists`;
  const medaille = i => ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
  const rij = (x, i) => `<li class="${x.jij ? 'mij' : ''}" style="display:flex;justify-content:space-between;gap:8px"><span>${medaille(i)} ${esc(x.naam)} <span class="muted klein-tekst">· ${esc(x.club)}${x.pos ? ` · ${esc(x.pos)}` : ''} · ${stats(x)} · kl. ${x.k}</span>${tags(x)}</span><b style="white-space:nowrap">${x.pnt} pnt</b></li>`;
  const lijstStijl = 'list-style:none;padding-left:0';
  let inhoud;
  if (!G.onthuld){
    const alfa = G.nom.slice().sort((x, y) => String(x.an).localeCompare(String(y.an)));
    inhoud = `<p>${jij ? '⭐ <b>Je bent genomineerd!</b> Je staat bij de 30 beste spelers van de wereld.' : `Jij staat niet bij de 30 genomineerden. ${esc(G.reden || '')}`}</p>
      <ol class="gb" style="${lijstStijl};grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:2px 14px">${alfa.map(x => `<li class="${x.jij ? 'mij' : ''}">${esc(x.naam)} <span class="muted klein-tekst">· ${esc(x.club)}</span></li>`).join('')}</ol>
      <p class="muted klein-tekst">${G.jury} journalisten kiezen elk hun top 10: de nummer 1 krijgt 15 punten, dan 12, 10, 8, 7, 5, 4, 3, 2 en 1.</p>
      ${knop('🎟️ Naar het gala in Parijs: de uitslag', onthulGoudenBal, 'hoofd', 'data-blijf')}`;
  } else {
    const plekTxt = jij ? (G.plek === 1 ? '' : `<p>Jij eindigt als <b>${G.plek}e</b> met ${jij.pnt} punten${G.plek <= 3 ? ': op het podium!' : G.plek <= 10 ? ': in de top 10 van de wereld.' : '.'}</p>`) : `<p class="muted">Jij stond niet bij de 30 genomineerden.</p>`;
    const top = G.nom.slice(0, 10), rest = G.nom.slice(10);
    inhoud = `${jij && G.plek === 1 ? (E.gala ? vGala() : `<div class="kampioen"><h2>🏆 Jij wint de Gouden Bal!</h2><p>Je bent de beste speler van de wereld.</p></div>`) : `<p>De presentator opent de envelop... De Gouden Bal gaat naar <b>${esc(w.naam)}</b> (${esc(w.club)}) met ${w.pnt} punten.</p>`}
      ${plekTxt}
      <ol class="gb" style="${lijstStijl}">${top.map(rij).join('')}${jij && G.plek > 10 ? rij(jij, G.plek - 1) : ''}</ol>
      ${rest.length ? `<details><summary class="label" style="cursor:pointer">Plek 11 tot en met 30</summary><ol class="gb" style="${lijstStijl}">${rest.map((x, i) => rij(x, i + 10)).join('')}</ol></details>` : ''}`;
  }
  const kop = `Gouden Bal ${lbl} · ${G.onthuld ? 'de uitslag' : 'de 30 genomineerden'}`;
  return jij || E.t <= 2 ? `<div class="paneel"><span class="label">${kop}</span>${inhoud}</div>` : `<details class="paneel"><summary class="label" style="cursor:pointer">${kop}</summary>${inhoud}</details>`;
}
export function vSeizoenEinde(){
  const E = S.eind;
  return `<div class="verhaal"><span class="label">Einde seizoen ${seizoenLabel()}</span>
    <h2>${E.clubloos ? 'Een seizoen zonder club' : E.plek === 1 ? 'Kampioen!' : `${E.plek}e plaats`}</h2>
    <p>${E.clubloos ? `Je zat ${S.sp.clubloos.weken} ${S.sp.clubloos.weken === 1 ? 'week' : 'weken'} zonder club. Je trainde alleen, terwijl de competitie zonder jou doorging.` : `${esc(E.clubNaam)} eindigt als ${E.plek}e in de ${E.divisie}.${E.plek === 1 ? ' Er wordt gefeest tot diep in de nacht.' : E.plek >= 7 ? ' Een seizoen om snel te vergeten.' : ''}`}</p>
    ${E.delen ? (() => { const nu = E.delen[E.delen.length - 1], cijfer = g => g === null ? '' : `, gemiddeld cijfer ${g.toFixed(1).replace('.', ',')}`;
      return `<p>Jouw seizoen bij ${esc(nu.club)}: ${nu.wed} wedstrijden, ${nu.g} goals, ${nu.a} assists${cijfer(nu.gem)}.</p>
      <p class="muted">${E.delen.slice(0, -1).map(d => `Daarvoor bij ${esc(d.club)} (${esc(d.div)}): ${d.wed} wedstrijden, ${d.g} goals, ${d.a} assists${cijfer(d.gem)}.`).join(' ')} In totaal: ${E.wed} wedstrijden, ${E.g} goals, ${E.a} assists.</p>`; })()
    : E.o23 && E.o23.wed && !E.wed ? '' : `<p>Jouw seizoen: ${E.wed} wedstrijden, ${E.g} goals, ${E.a} assists, gemiddeld cijfer ${E.gem === null ? '–' : E.gem.toFixed(1).replace('.', ',')}.</p>`}
    ${E.o23 && E.o23.wed ? (() => { const Z = E.o23, zg = Z.c && Z.c.length ? (Z.c.reduce((t, x) => t + x, 0) / Z.c.length).toFixed(1).replace('.', ',') : '–';
      return `${Z.plek ? `<p>De O23 van ${esc(E.clubNaam)} eindigt als ${Z.plek}e in de O23-competitie.</p>` : ''}<p>Jouw seizoen bij de O23: ${Z.wed} wedstrijden, ${Z.g} goals, ${Z.a} assists, gemiddeld cijfer ${zg}.</p>${E.wed ? '' : '<p class="muted">In het eerste elftal kwam je dit seizoen nog niet in actie.</p>'}`; })() : ''}
    ${S.ss && S.ss.sterrenMax ? `<p class="seizoensterren">⭐ Sterren dit seizoen: <b>${S.ss.sterren || 0}</b> van ${S.ss.sterrenMax}${S.ss.perfect ? ` · ${S.ss.perfect} ${S.ss.perfect === 1 ? 'perfecte wedstrijd' : 'perfecte wedstrijden'}` : ''}</p>` : ''}
    ${E.topscorer ? `<p class="muted">Topscorer van de ${E.divisie}: ${esc(E.topscorer)}.</p>` : ''}
    ${vSpelerVanHetSeizoen(E)}</div>
    ${vDoelenEinde(E)}
    ${(E.clubVerloop || []).map(t => `<p class="melding">🏟️ ${esc(t)}</p>`).join('')}
    ${E.hof ? `<p class="melding">🏛️ ${esc(E.hof)}</p>` : ''}
    ${E.gb && E.gb.onderdelen ? `<details class="paneel"><summary class="label" style="cursor:pointer">Gouden Bal: zo kwamen jouw punten tot stand</summary>${vGbOpbouw(E.gb.onderdelen, 'Jouw punten')}</details>` : ''}
    ${vGoudenBalEinde(E)}
    ${E.mijnWissel ? (E.mijnWissel.naar < E.mijnWissel.van ? `<div class="kampioen"><span class="label">Promotie!</span><h2>Naar de ${DIVS[E.mijnWissel.naar]}</h2><p>${esc(E.clubNaam)} promoveert${E.mijnWissel.po ? ' via de nacompetitie' : ''}. Volgend seizoen spelen jullie een niveau hoger.</p></div>` : `<p class="melding" style="color:var(--fout);border-color:var(--fout)">${esc(E.clubNaam)} ${E.mijnWissel.po ? 'verliest de nacompetitie' : 'is laatste geworden'} en degradeert naar de ${DIVS[E.mijnWissel.naar]}.</p>`) : vPoZonderWissel(E)}
    ${E.plek === 1 ? (E.feest ? `<p class="moment">${esc(E.feest)}</p>` : `<div><span class="label">Het kampioensfeest! Hoe vier jij het?</span><div class="keuzes" style="margin-top:6px">${FEEST(isProf()).map((o, i) => keuzeKnop(o.l, '', () => kiesFeest(i))).join('')}</div></div>`) : ''}
    ${E.wissels && E.wissels.length ? `<details class="paneel"><summary class="label" style="cursor:pointer">Promotie en degradatie in alle competities</summary><div class="uitslagen" style="margin-top:8px">${E.wissels.filter(w => w.tekst).map(w => `<div class="pd europa"><span>🏆 ${esc(w.tekst)}</span></div>`).join('')}${E.wissels.filter(w => w.naar < w.van && !w.verborgen).map(w => `<div class="pd"><span class="goedtxt">▲ ${esc(CLUBS[w.id].n)}</span><span class="muted">naar de ${DIVS[w.naar]}${w.po ? ' (nacompetitie)' : ''}</span></div>`).join('')}${E.wissels.filter(w => w.naar > w.van && !w.terug && !w.europa).map(w => `<div class="pd"><span class="fouttxt">▼ ${esc(CLUBS[w.id].n)}</span><span class="muted">naar de ${DIVS[w.naar]}${w.po ? ' (nacompetitie)' : ''}</span></div>`).join('')}</div>${E.poAlle && E.poAlle.length ? `<span class="label" style="display:block;margin-top:10px">Nacompetitie</span>${vBekerUitslagen(E.poAlle.filter(x => x.w !== undefined).map(x => ({h:x.hoog, u:x.laag, gh:x.gh, gu:x.gu, pen:x.pen, w:x.w})))}` : ''}</details>` : ''}
    ${E.statusTekst ? `<p class="melding">${esc(E.statusTekst)}</p>` : ''}
    ${E.prijzen.filter(gbZien(E)).length ? `<div><span class="label">Prijzen</span><div class="prijzen" style="margin-top:6px">${E.prijzen.filter(gbZien(E)).map(p => `<span class="prijs">${esc(p)}</span>`).join('')}</div></div>` : ''}
    ${vKrant(E.gb && E.gb.nom && !E.gb.onthuld && E.krant ? E.krant.filter(k => !/wint de Gouden Bal|standbeeld/i.test(k.kop || '')) : E.krant)}
    ${E.toernooi && E.toernooi.reden ? `<div class="${E.toernooi.mee ? 'kampioen' : 'paneel'}"><span class="label">${esc(E.toernooi.titel)}</span><p>${esc(E.toernooi.reden)}</p></div>` : ''}
    ${E.plek === 1 && !E.feest ? '' : E.toernooi && E.toernooi.mee && !E.toernooiKlaar ? (E.toernooi.keuze ? `<div class="rij">${E.toernooi.keuze.map(o => knop(`Ja, ik kies voor ${esc(o.land)}: op naar ${lidw(o.naam)} ${esc(o.titel)}`, () => startToernooi(o.land), 'hoofd', `data-bevestig="Na dit toernooi kun je alleen nog voor ${esc(o.land)} uitkomen. Dit kun je niet terugdraaien." data-ja="Ja, ik kies voor ${esc(o.land)}"`)).join('')}${knop('Nee, ik kies nog niet en blijf thuis', toernooiAfzeggen, 'klein')}</div>` : knop(`Op naar ${lidw(E.toernooi.naam)} ${esc(E.toernooi.titel)}!`, startToernooi)) : knop('Naar de zomer', naSeizoen)}`;
}
export function vOntwikkeling(){
  const sp = S.sp;
  return `<div class="verhaal"><span class="label">Zomerstop</span><h2>Je bent nu ${sp.leeftijd}</h2>
    ${S.eind.ontw.map(t => `<p>${esc(t)}</p>`).join('')}
    <p class="muted">${sp.contract <= 0 ? 'Je contract is afgelopen.' : `Je contract loopt nog ${sp.contract} jaar.`}</p></div>
    ${S.eind.vakantie ? `<p class="moment">${esc(S.eind.vakantie)}</p>` : `<div><span class="label">Op vakantie! Waar ga je naartoe? Je hebt ${geldTxt(sp.geld)}</span><div class="keuzes" style="margin-top:6px">${vakantieOpties().map((o, i) => keuzeKnop(o.l, `${o.prijs ? geldTxt(o.prijs) : 'gratis'} · ${o.d}`, () => kiesVakantie(i), sp.geld < o.prijs ? 'disabled' : '')).join('')}</div></div>`}
    ${knop(S.eind.vakantie ? 'Naar de transfermarkt' : 'Geen vakantie, door naar de transfermarkt', () => openVenster('zomer'))}
    ${sp.laatsteSeizoen ? `<div class="paneel"><span class="label">Je laatste seizoen</span><p>Je hebt het aangekondigd: dit wordt je laatste seizoen. Daarna hang je je schoenen aan de wilgen.</p></div>`
    : sp.leeftijd >= 30 ? `<div class="paneel"><span class="label">Je bent ${sp.leeftijd}</span><p>Je mag nu zelf kiezen wanneer je stopt. Rond je 40e is het hoe dan ook voorbij (als keeper iets later). Daarna kun je trainer worden.</p>${tmp.stopVraag ? `<p>Je speelt dan nog één laatste seizoen, daarna stop je. Misschien belt je eerste club nog...</p><div class="rij">${knop('Ja, dit wordt mijn laatste seizoen', () => { tmp.stopVraag = false; kondigAfscheidAan(); }, 'klein')}${knop('Nee, ik ga nog even door', () => { tmp.stopVraag = false; }, 'klein', 'data-blijf')}</div>
      <p class="muted klein-tekst">${knop('Of: meteen stoppen', () => { tmp.stopVraag = false; stoppen(`Op je ${sp.leeftijd}e kies je zelf het moment. Je speelt je afscheidswedstrijd voor een uitverkocht stadion.`); }, 'klein', 'data-bevestig="Dit is meteen het einde van je spelerscarrière, zonder laatste seizoen." data-ja="Ja, ik stop nu"')}</p>` : knop('Mijn laatste seizoen aankondigen', () => { tmp.stopVraag = true; }, 'klein', 'data-blijf')}</div>` : ''}`;
}

// Na je carrière: trainer, commentator of clubeigenaar (wat je al gedaan hebt, kan niet nog een keer)
function vWatNu(){
  const kan = kanEigenaar(), opties = [];
  if (!(S.trainer && S.trainer.gestopt)) opties.push(keuzeKnop('📋 Trainer worden', 'Stel de opstelling op, koop en verkoop spelers en haal de eisen van het bestuur.', startTrainer));
  if (!(S.analist && S.analist.gestopt)) opties.push(keuzeKnop('🎙️ Commentator / tv-analist', 'Bespreek elke week een topwedstrijd. Goede voorspellingen en een pakkende stijl trekken kijkers.', startAnalist));
  if (!(S.eigenaar && S.eigenaar.gestopt)) opties.push(kan ? keuzeKnop('🏟️ Clubeigenaar', `Koop een club met je spaargeld (${geldTxt(S.sp.geld)}) en bepaal het beleid: budget, trainer, stadion en jeugd.`, startEigenaar)
    : `<button class="keuze" disabled title="Te weinig spaargeld"><span class="t">🏟️ Clubeigenaar</span><span class="s">Een club kopen en een eerste seizoen draaien kost minstens ${geldTxt(goedkoopste())}. Je hebt ${geldTxt(S.sp.geld)}.</span></button>`);
  return opties.length ? `<div class="paneel"><span class="label">Wat nu?</span><p>Je kent het spel als geen ander. Hoe blijf je erbij?</p><div class="keuzes" style="margin-top:6px">${opties.join('')}</div></div>` : '';
}
export function vEinde(){
  const sp = S.sp, C = S.car;
  const sc = carriereScore(), titel = eindTitel(sc), cijfer = clamp(4 + sc / 30, 4, 10), bs = besteSeizoen(), eer = S.einde.eer || [];
  return `<div class="verhaal"><span class="label">Einde carrière</span><h1>${esc(sp.naam)}</h1><p>${esc(S.einde.reden)}</p>
    <div class="groot" style="font-size:clamp(2.2rem,8vw,3.6rem)">${titel}</div>
    <p>Carrièrecijfer: <b>${fmt1(cijfer)}</b> <span class="muted">· op basis van je prijzen, goals, klasse en interlands</span></p>
    ${bs ? `<p class="muted">Beste seizoen: ${esc(bs.s)} bij ${esc(bs.club)} (${esc(bs.div)}): ${bs.wed} wedstrijden, ${bs.g} goals, ${bs.a} assists${bs.gem ? `, gemiddeld een ${fmt1(bs.gem)}` : ''}.</p>` : ''}</div>
    ${S.einde.afscheidWed ? `<div class="kampioen"><span class="label">Je afscheidswedstrijd</span><p>${esc(S.einde.afscheidWed.tekst)}</p>${S.einde.afscheidWed.log.map(l => `<p class="muted klein-tekst">${l.m ? esc(l.m) + ' ' : ''}${esc(l.t)}</p>`).join('')}</div>` : ''}
    ${eer.length ? `<div class="kampioen"><span class="label">Afscheid als clublegende</span>${eer.map(e => `<p>${e.soort === 'standbeeld' ? '🗿' : '👕'} ${esc(e.t)}</p>`).join('')}</div>` : ''}
    ${vRecords()}
    <div class="feiten" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">
      <div><span class="label">Wedstrijden</span><b>${C.wed}</b></div><div><span class="label">Goals</span><b>${C.g}</b></div>
      <div><span class="label">Assists</span><b>${C.a}</b></div><div><span class="label">Hoogste klasse</span><b>${C.maxOvr}</b></div>
      <div><span class="label">Hoogste waarde</span><b>${geldTxt(C.maxWaarde)}</b></div><div><span class="label">Spaargeld</span><b>${geldTxt(sp.geld)}</b></div><div><span class="label">Sponsorgeld</span><b>${geldTxt(C.sponsor || 0)}</b></div></div>
    ${Object.keys(C.int || {}).length ? `<div><span class="label">Interlands</span>${Object.entries(C.int).map(([n, st]) => `<p>${esc(n)}: ${st.caps} interlands, ${st.g} goals, ${st.a} assists</p>`).join('')}</div>` : ''}
    <div><span class="label">Prijzenkast</span><div class="prijzen" style="margin-top:6px">${C.prijzen.length ? C.prijzen.map(p => `<span class="prijs">${esc(p)}</span>`).join('') : '<span class="muted">Leeg. Maar de kantine was altijd gezellig.</span>'}</div></div>
    <div class="verhaal"><span class="label">Loopbaan</span>${C.hist.map(h => `<p class="muted">${esc(h)}</p>`).join('')}</div>
    ${S.trainer && S.trainer.gestopt ? vTrainerSamenvatting() + vTrainerNalatenschap() : ''}${vNaSamenvatting()}
    ${vWatNu()}
    ${vErfgenaamKeuze()}
    ${knop('Nieuwe carrière', () => { wis(); setS(null); resetTmp(); }, 'hoofd', 'data-bevestig="Je opgeslagen carrière wordt gewist." data-ja="Ja, opnieuw beginnen"')}`;
}
