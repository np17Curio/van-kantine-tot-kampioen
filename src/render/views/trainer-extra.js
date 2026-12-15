import { S, seizoenLabel } from '../../core/state.js';
import { act, keuzeKnop, knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { POS_NAAM } from '../../game/competitie/spelers.js';
import { metVoorletter } from '../../game/media/nieuws.js';
import { geefNaam } from '../../game/prive/gezin.js';
import { TOON } from '../../game/speler/journey.js';
import { MAX_WISSELS, PEPTALK, SLOT, TACTIEK, liveBank, liveEff, liveKies, liveMoment, liveTactiek, liveWissel, slotKeuze, tweedeHelft } from '../../game/trainer.js';
import { inVeld, nuFit } from '../../game/trainer/live.js';
import { BORD, INSTRUCTIES, bordTip, wisselInstructie, zetBord } from '../../game/trainer/tactiekbord.js';
import { dramaKeuze, dramaOpties, dramaTekst } from '../../game/trainer/drama.js';
import { accepteerBod, interesse, interesseWoord, koperNaam, prijs, vraagMeer, weigerBod } from '../../game/trainer/transfers.js';
import { DIPLOMAS, heeftDiploma } from '../../game/trainer/loopbaan.js';
import { persAntwoord, persOpenTrainer, persVragenTrainer, rivaalClub, trainerVan } from '../../game/trainer/pers.js';
import { fit, mijnSel, opst } from '../../game/trainer/ploeg.js';
import { vPitch } from '../pitch.js';
import { vBuiten } from './week.js';

/* ===================== Trainer: live coachen, kleedkamer, pers, prijzenkast en privé ===================== */
const fitKl = f => f < 60 ? 'fouttxt' : f < 80 ? '' : 'goedtxt';
// Live coachen: jij langs de lijn. Momenten tijdens de wedstrijd (live.js), de rust (peptalk, wissels, tactiek) en rond de 70e minuut het slot
export function vTrainerLive(){
  const T0 = S.trainer, L = T0.live, M = S.M; if (!L || !M) return '';
  const [th, tu, sh, su] = M.thuis ? [M.wij, M.zij, L.a, L.b] : [M.zij, M.wij, L.b, L.a], rust = L.fase === 'rust', mom = L.fase === 'moment' && L.moment;
  const stand = `${L.a}-${L.b}`, voor = L.a > L.b ? 'voor' : L.a < L.b ? 'achter' : 'gelijk';
  const score = `<div class="score"><div class="team ${M.thuis ? 'mij' : ''}">${esc(th)}</div><div class="stand">${sh}-${su}<span class="min">${rust ? 'RUST' : `${L.min ?? 70}'`}</span></div><div class="team r ${!M.thuis ? 'mij' : ''}">${esc(tu)}</div></div>`;
  const keuzes = rust
    ? `<span class="label">Je peptalk in de kleedkamer (je staat ${voor === 'gelijk' ? 'gelijk' : voor === 'voor' ? 'voor' : 'achter'}, ${stand})</span><div class="keuzes">${Object.entries(PEPTALK).map(([k, x]) => keuzeKnop(esc(x.n), esc(x.d), () => tweedeHelft(k))).join('')}</div>`
    : mom ? `<span class="label">${mom.soort === 'blessure' ? 'Wie komt erin?' : 'Wat doe je?'}</span><div class="keuzes">${mom.opts.map(o => keuzeKnop(esc(o.n), esc(o.d), () => liveMoment(o.k))).join('')}</div>`
    : `<span class="label">Nog 20 minuten, ${stand}. Wat doe je?</span><div class="keuzes">${Object.entries(SLOT).map(([k, x]) => keuzeKnop(esc(x.n), esc(x.d), () => slotKeuze(k))).join('')}</div>`;
  const tekst = rust ? 'Rust. Je spelers zitten in de kleedkamer en kijken naar jou.' : mom ? mom.tekst : 'De 70e minuut. Het kan nog alle kanten op. Je staat aan de rand van je vak.';
  // bij een blessure kies je de invaller in de keuzes hierboven (stap 1 is al gedaan: hij moet eruit)
  return `${score}${vPitch()}<div class="verhaal"><span class="label">${L.beker ? `${esc(L.beker.naam)} · ${esc(L.beker.ronde)}` : 'Live coachen'} · langs de lijn</span>
    <p${mom ? ' class="moment"' : ''}>${esc(tekst)}</p></div>
    ${mom && mom.soort === 'blessure' ? '' : vTactiekBord(L)}${rust ? '' : keuzes}${vLangsDeLijn(L)}${mom && mom.soort === 'blessure' ? '' : vLiveWissels(L)}${rust ? keuzes : ''}`;
}
// Wat je vanaf de bank ziet: balbezit, schoten, de conditie van je elf en de laatste gebeurtenissen (de nieuwste bovenaan)
const TIK_KL = {goal:'goedtxt', tegen:'fouttxt', kaart:'fouttxt', jij:'', bord:'muted', kans:'muted'};
function vLangsDeLijn(L){
  const veld = inVeld(L), moeist = veld.filter(x => x.pos !== 'K').sort((a, b) => nuFit(L, a) - nuFit(L, b))[0];
  const gem = veld.length ? Math.round(veld.reduce((t, x) => t + nuFit(L, x), 0) / veld.length) : 0;
  const regels = (L.tik || []).map((r, i) => ({...r, i})).sort((a, b) => b.m - a.m || b.i - a.i).slice(0, 7);
  const tien = (L.weg || []).length ? ` · <span class="fouttxt">${11 - L.weg.length} man</span>` : '';
  return `<div class="paneel"><span class="label">Langs de lijn</span>
    <p class="klein-tekst">Balbezit <b>${L.bal ?? 50}%</b> · Schoten <b>${(L.schot || [0, 0])[0]}-${(L.schot || [0, 0])[1]}</b> · Conditie van je elf <b class="${fitKl(gem)}">${gem}</b>${moeist ? ` · Het moeist: ${esc(metVoorletter(moeist))} (<span class="${fitKl(nuFit(L, moeist))}">${Math.round(nuFit(L, moeist))}</span>)` : ''}${tien}</p>
    ${regels.map(r => `<p class="klein-tekst ${TIK_KL[r.s] || ''}"><b>${r.m}'</b> ${esc(r.t)}</p>`).join('')}</div>`;
}
// De wissels in twee stappen: eerst wie eruit gaat, dan wie erin komt (van de bank, dezelfde linie). Wie eruit ging, mag niet meer terug
const LIJN = {K:0, V:1, M:2, A:3};
function vLiveWissels(L){
  const sel = mijnSel(), o = opst(), over = MAX_WISSELS - L.wissels.length, eruit = L.eruit || [], erin = L.erin || [];
  const lf = x => L.moe && L.moe[x.n] != null ? L.moe[x.n] : fit(x), pos = x => POS_NAAM[x.pos].toLowerCase();
  const gedaan = L.wissels.length ? `<div class="wisselrij">${L.wissels.map(w => `<span class="wisselchip"><b class="goedtxt">▲ ${esc(w.in)}</b> <b class="fouttxt">▼ ${esc(w.uit)}</b></span>`).join('')}</div>` : '';
  const kop = `<span class="label">Wissels · ${L.wissels.length} van ${MAX_WISSELS} gebruikt</span>${gedaan}`;
  const weg = eruit.length ? `<p class="muted klein-tekst">Mogen niet meer terug het veld in: ${eruit.map(n => sel.find(x => x.n === n)).filter(Boolean).map(x => esc(metVoorletter(x))).join(', ')}.</p>` : '';
  if (over <= 0) return `<div class="paneel">${kop}<p class="muted klein-tekst">Je hebt al je wissels gebruikt.</p>${weg}</div>`;
  const x = L.kies && o.ids.includes(L.kies) ? sel.find(y => y.n === L.kies) : null;
  if (x){ // stap 2: wie komt erin?
    const bank = liveBank(x, L).map(y => ({y, d:liveEff(y, {moe:{}}) - liveEff(x, L)})).sort((a, b) => b.d - a.d);
    const rij = ({y, d}, i) => `<tr><td>${esc(metVoorletter(y))}${i === 0 && d > 0 ? ' <span class="goedtxt klein-tekst">beste keus</span>' : ''}</td><td>${y.k}</td><td class="${fitKl(fit(y))}">${Math.round(fit(y))}</td><td class="${d > .3 ? 'goedtxt' : d < -.3 ? 'fouttxt' : 'muted'}">${d > .3 ? 'sterker' : d < -.3 ? 'zwakker' : 'even sterk'}</td><td>${knop('▲ Erin', () => liveWissel(x.n, y.n), d > .3 ? 'klein aan' : 'klein', 'data-blijf')}</td></tr>`;
    return `<div class="paneel">${kop}<p><b>Stap 2:</b> wie komt erin voor <b class="fouttxt">▼ ${esc(metVoorletter(x))}</b> (${pos(x)}, klasse ${x.k}, fit ${Math.round(lf(x))})?</p>
      ${bank.length ? `<table class="tabel trsel"><thead><tr><th>Op de bank (${pos(x)})</th><th>Klasse</th><th>Fit</th><th>Na de wissel</th><th></th></tr></thead><tbody>${bank.map(rij).join('')}</tbody></table>` : `<p class="melding">Er zit geen fitte ${pos(x)} meer op de bank. Kies een andere speler.</p>`}
      <p class="muted klein-tekst">Je kunt alleen iemand van dezelfde linie inbrengen, zodat je formatie blijft kloppen.</p>
      ${knop('← Andere speler kiezen', () => liveKies(x.n), 'klein tweede', 'data-blijf')}${weg}</div>`;
  }
  // stap 1: wie gaat eruit?
  const veld = o.ids.filter(n => !(L.weg || []).includes(n)).map(n => sel.find(y => y.n === n)).filter(Boolean).sort((a, b) => LIJN[a.pos] - LIJN[b.pos] || lf(a) - lf(b));
  const rij = y => { const bank = liveBank(y, L), moe = lf(y) < 60;
    return `<tr><td>${esc(metVoorletter(y))}${erin.includes(y.n) ? ' <span class="goedtxt klein-tekst">▲ ingevallen</span>' : ''}${moe ? ' <span class="fouttxt klein-tekst">moe</span>' : ''}</td><td class="muted klein-tekst">${pos(y)}</td><td>${y.k}</td><td class="${fitKl(lf(y))}">${Math.round(lf(y))}</td><td>${bank.length ? knop('▼ Eruit', () => liveKies(y.n), moe ? 'klein aan' : 'klein', 'data-blijf') : '<span class="muted klein-tekst">niemand op de bank</span>'}</td></tr>`; };
  return `<div class="paneel">${kop}<p><b>Stap 1:</b> kies wie eruit gaat. Daarna kies je wie erin komt.</p>
    <p class="muted klein-tekst">Je spelers worden in de loop van de wedstrijd moe: hoe lager de fitheid, hoe slechter ze spelen. Een frisse invaller helpt dan.</p>
    <table class="tabel trsel"><thead><tr><th>In het veld</th><th>Positie</th><th>Klasse</th><th>Fit</th><th></th></tr></thead><tbody>${veld.map(rij).join('')}</tbody></table>${weg}</div>`;
}
// Het tactiekbord: bij elke stilstand aan te passen; het geldt zodra de wedstrijd weer begint (tactiekbord.js)
function vTactiekBord(L){
  const B = L.bord; if (!B) return '';
  const rij = s => `<div class="rij" style="gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0"><span class="klein-tekst" style="min-width:92px"><b>${BORD[s].n}</b></span>${Object.entries(BORD[s].opts).map(([k, x]) => knop(x.n, () => zetBord(s, k), `klein${B[s] === k ? ' aan' : ' tweede'}`, `data-blijf title="${esc(x.d)}"`)).join('')}</div>`;
  const instr = `<div class="rij" style="gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0"><span class="klein-tekst" style="min-width:92px"><b>Instructies</b></span>${Object.entries(INSTRUCTIES).map(([k, x]) => knop(`${B.instr[k] ? '✓ ' : ''}${x.n}`, () => wisselInstructie(k), `klein${B.instr[k] ? ' aan' : ' tweede'}`, `data-blijf title="${esc(x.d)}"`)).join('')}</div>`;
  const uitleg = [...Object.keys(BORD).map(s => `${BORD[s].opts[B[s]].n}: ${BORD[s].opts[B[s]].d}`), ...Object.keys(B.instr).filter(k => B.instr[k]).map(k => `${INSTRUCTIES[k].n}: ${INSTRUCTIES[k].d}`)];
  return `<div class="paneel"><span class="label">Tactiekbord · geldt zodra de wedstrijd weer begint</span>
    ${Object.keys(BORD).map(rij).join('')}${instr}
    <p class="klein-tekst">Je assistent: ${esc(bordTip(L))}</p>
    <details><summary class="klein-tekst muted">Wat doet je huidige tactiek?</summary>${uitleg.map(t => `<p class="klein-tekst muted">${esc(t)}</p>`).join('')}</details></div>`;
}
function vLiveTactiek(L){
  return `<div class="paneel"><span class="label">Tactiek voor de tweede helft</span><div class="rij" style="gap:6px;flex-wrap:wrap">${Object.entries(TACTIEK).map(([k, x]) => knop(x.n, () => liveTactiek(k), `klein${L.tk === k ? ' aan' : ''}`, 'data-blijf')).join('')}</div></div>`;
}
// Het drama van deze week, bovenaan de tab Wedstrijd
// Een bod op een van je spelers (in het transfervenster): accepteren, meer vragen of weigeren
export function vBodKeuze(zeg = fn => () => fn()){
  const T0 = S.trainer, b = T0.bod; if (!b) return '';
  const x = mijnSel().find(y => y.n === b.naam) || {v:'', n:b.naam}, wil = x.wilWeg ? (x.wegMag ? ' Hij mag van jou vertrekken.' : ' Hij wil zelf graag weg.') : '';
  return `<div class="melding">${esc(koperNaam(b))} biedt <b>${geldTxt(b.som)}</b> voor ${esc(metVoorletter(x))}${b.ongevraagd && x.k ? ` (${POS_NAAM[x.pos].toLowerCase()}, klasse ${x.k}, marktwaarde ${geldTxt(prijs(x))})` : ''}.${esc(wil)} ${(T0.bodQ || []).length ? `<span class="muted klein-tekst">(nog ${T0.bodQ.length} ${T0.bodQ.length === 1 ? 'bod' : 'biedingen'})</span> ` : ''}${x.k ? vInteresse(b, x) : ''}${knop('Accepteren', zeg(accepteerBod), 'klein', 'data-blijf')}${b.ongevraagd && !b.tegen ? knop('Meer vragen', zeg(vraagMeer), 'klein', 'data-blijf') : ''}${knop('Weigeren', zeg(weigerBod), 'klein', 'data-blijf')}</div>`;
}
// Hoe graag wil de speler zelf? Een balk van 0 tot 100, met de redenen
function vInteresse(b, x){
  const I = interesse(b, x), kl = I.v >= 60 ? 'goedtxt' : I.v < 40 ? 'fouttxt' : '', kleur = I.v >= 60 ? '#3fae5a' : I.v < 40 ? '#d9534f' : '#e0a030';
  const gevolg = I.v >= 75 ? 'Weiger je, dan is hij teleurgesteld.' : I.v < 40 ? 'Accepteer je, dan kan hij zelf nog weigeren.' : '';
  return `<div style="margin:6px 0"><span class="klein-tekst">Interesse van ${esc(metVoorletter(x))}: <b class="${kl}">${esc(interesseWoord(I.v))} (${I.v})</b></span>
    <div style="height:8px;background:rgba(128,128,128,.25);border-radius:4px;max-width:260px;margin:3px 0"><div style="height:8px;width:${I.v}%;background:${kleur};border-radius:4px"></div></div>
    ${I.redenen.length ? `<p class="klein-tekst muted" style="margin:2px 0">${I.redenen.map(r => `<span class="${r.d > 0 ? 'goedtxt' : 'fouttxt'}">${r.d > 0 ? '▲' : '▼'}</span> ${esc(r.t)}`).join(' · ')}</p>` : ''}
    ${gevolg ? `<p class="klein-tekst muted" style="margin:2px 0">${esc(gevolg)}</p>` : ''}</div>`;
}
function vBodPaneel(){
  const T0 = S.trainer, b = T0.bod;
  if (b && b.ongevraagd) return `<div class="paneel"><span class="label">Een bod op je speler · het transfervenster is open</span>${vBodKeuze()}<p class="muted klein-tekst">Beslis je niet voor de wedstrijd, dan vervalt het bod.</p></div>`;
  return T0.bodUit ? `<div class="paneel"><span class="label">Transfers</span><p class="melding">${esc(T0.bodUit)}</p></div>` : '';
}
export function vKleedkamerPaneel(){
  const D = S.trainer.drama, bod = vBodPaneel(); if (!D) return bod;
  if (D.klaar) return `${bod}<div class="paneel"><span class="label">In de kleedkamer</span><p class="melding">${esc(D.uit)}</p></div>`;
  return `${bod}<div class="paneel"><span class="label">In de kleedkamer · eerst dit</span><p class="moment">${esc(dramaTekst(D))}</p>
    <div class="keuzes">${dramaOpties(D).map((o, i) => `<button class="keuze" data-i="${act(() => dramaKeuze(i))}" data-blijf><span class="t">${TOON[o.toon].i} ${esc(o.l)}</span><span class="s">${TOON[o.toon].n}</span></button>`).join('')}</div></div>`;
}
export const dramaOpen = () => !!(S.trainer.drama && !S.trainer.drama.klaar);
// De persconferentie voor de wedstrijd (niet verplicht)
export function vPersPaneel(){
  const P = S.trainer.pers; if (!P) return '';
  const V = persVragenTrainer(P), open = persOpenTrainer(P);
  const gedaan = V.filter(v => v.keuze != null).map(v => `<p class="muted">🎤 ${esc(v.vraag)}</p><p><b>Jij:</b> ${esc(v.opts[v.keuze].l)}</p><p class="melding">${esc(v.uit)}</p>`).join('');
  if (open < 0) return `<div class="paneel"><span class="label">Persconferentie</span>${gedaan}</div>`;
  const v = V[open];
  return `<div class="paneel"><span class="label">${P.soort === 'nieuw' ? 'Je eerste persconferentie als nieuwe trainer (niet verplicht)' : 'Persconferentie voor de wedstrijd (niet verplicht)'}${V.length > 1 ? ` · vraag ${open + 1} van ${V.length}` : ''}</span>${gedaan}<p class="moment">🎤 ${esc(v.vraag)}</p>
    <div class="keuzes">${v.opts.map((o, i) => `<button class="keuze" data-i="${act(() => persAntwoord(i, open))}" data-blijf><span class="t">${TOON[o.toon].i} ${esc(o.l)}</span><span class="s">${esc(o.s)}</span></button>`).join('')}</div></div>`;
}
// De prijzenkast: prijzen, diploma's, duels met andere trainers, je loopbaan
const icoon = p => /Trainer van het Jaar|Jeugdtrainer/.test(p) ? '⭐' : /^Kampioen/.test(p) ? '🏆' : '🥇';
export function vPrijzenkast(){
  const T0 = S.trainer, r = rivaalClub(), duels = Object.entries(T0.duels || {}).sort((a, b) => (b[1].w + b[1].g + b[1].v) - (a[1].w + a[1].g + a[1].v)).slice(0, 8);
  const rivN = r != null ? trainerVan(r) : null, f = Math.round(T0.fans ?? 50);
  return `<div class="paneel"><span class="label">Prijzenkast</span>${T0.prijzen.length ? `<div class="prijzen">${T0.prijzen.map(p => `<span class="prijs">${icoon(p)} ${esc(p)}</span>`).join('')}</div>` : '<p class="muted">Nog leeg. Daar gaan we wat aan doen.</p>'}
    <p>${Object.entries(DIPLOMAS).filter(([k]) => heeftDiploma(k)).map(([, x]) => `🎓 ${x.n}`).join(' · ')}</p>
    <p class="muted klein-tekst">${T0.totWed} wedstrijden als trainer, ${T0.totW} gewonnen (${T0.totWed ? Math.round(100 * T0.totW / T0.totWed) : 0}%). Reputatie ${Math.round(T0.rep)}.</p></div>
    <div class="paneel"><span class="label">De fans · ${f} van 100</span><p>${f >= 80 ? 'Ze zingen je naam. Je kunt bijna niets fout doen.' : f >= 55 ? 'De fans staan achter je.' : f >= 35 ? 'De fans twijfelen. Een paar goede resultaten helpen.' : 'De fans keren zich tegen je. Er hangen spandoeken.'}</p></div>
    <div class="paneel"><span class="label">Duels met andere trainers</span>${rivN ? `<p>Je aartsrivaal: <b>${esc(rivN)}</b> (${esc(CLUBS[r].n)}).</p>` : ''}
    ${duels.length ? `<table class="tabel"><thead><tr><th>Trainer</th><th>Club</th><th>W</th><th>G</th><th>V</th></tr></thead><tbody>${duels.map(([n, d]) => `<tr class="${n === rivN ? 'mij' : ''}"><td>${esc(n)}</td><td class="klein-tekst">${esc(d.club)}</td><td>${d.w}</td><td>${d.g}</td><td>${d.v}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nog geen duels gespeeld.</p>'}</div>
    <div class="paneel"><span class="label">Je loopbaan</span>${T0.hist.slice().reverse().map(h => `<p class="muted klein-tekst">${esc(h)}</p>`).join('')}</div>`;
}
// Je privéleven: net als toen je speelde
export function vPriveTab(){
  const sp = S.sp, T0 = S.trainer, w = S.week || {tekst:[]}, G = sp.geboorte;
  return `<div class="paneel"><span class="label">Privé · ${seizoenLabel()}</span><p>Je salaris als trainer: <b>${geldTxt(T0.salaris || 0)}</b> per seizoen. Op je rekening: <b>${geldTxt(sp.geld)}</b>.</p>
    ${(w.tekst || []).map(t => `<p class="muted">${esc(t)}</p>`).join('')}
    ${G && G.opties ? `<p class="moment">Je ${G.jongen ? 'zoon' : 'dochter'} is geboren! Hoe gaat ${G.jongen ? 'hij' : 'zij'} heten?</p><div class="rij" style="gap:6px;flex-wrap:wrap">${G.opties.map(n => knop(esc(n), () => geefNaam(n), 'klein', 'data-blijf')).join('')}</div>` : ''}</div>
    ${S.week ? vBuiten() : ''}`;
}
