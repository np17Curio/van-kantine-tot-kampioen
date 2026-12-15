import { S, tmp } from '../../core/state.js';
import { act, knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { kindInfo } from '../../game/prive/kinderen.js';
const kindInfoLand = k => kindInfo(k).land;
import { POS_NAAM, selectie } from '../../game/competitie/spelers.js';
import { metVoorletter } from '../../game/media/nieuws.js';
import { cijferTxt, gemCijfer, adviezen, kanOmlaag, omhoog, omlaag, volgAdvies, volgendTeam, wisselAuto } from '../../game/trainer/jeugd.js';
import { ACADEMIE, MAX_LFT_O23, MIN_LFT_EERSTE, TEAMS, academieKost, doorsturen, doorsturenMeer, grens, groeiKans, investeer, jeugd, kanNaarO23, klaar, laatGaanJeugd, naarO23, spelersVan, talentLabel, teamVan, terugNaarO23 } from '../../game/trainer/jeugd.js';
import { team } from '../../core/geslacht.js';
import { kansTekst, kinderenVoorJeugd, vraagKindNaarJeugd } from '../../game/trainer/zoon-jeugd.js';

/* ===================== Trainer: de tab Jeugdopleiding (O16 tot en met O23) ===================== */
// De trainer van het gekozen team en zijn advies (met een knop om het meteen op te volgen)
function vTrainerAdvies(J, t, zet){
  const A = adviezen(J).filter(a => a.van === t), tr = J.trainers[t], ICOON = {eerste:'⭐', omhoog:'⬆️', omlaag:'⬇️', wacht:'⏳'};
  const knopTekst = a => a.soort === 'eerste' ? 'Naar het 1e' : a.soort === 'omhoog' ? `Naar de ${a.naar}` : `Terug naar de ${a.naar}`;
  return `<div class="paneel"><span class="label">🧢 Trainer van de ${t}: ${esc(tr)}</span>
    ${A.length ? A.map(a => `<p class="klein-tekst">${ICOON[a.soort]} "${esc(a.tekst)}" ${a.soort === 'wacht' ? '' : knop(knopTekst(a), () => zet(volgAdvies(a.soort, a.x.n)), 'klein', 'data-blijf')}</p>`).join('') : `<p class="klein-tekst muted">"Niemand is nu te goed voor de ${t}. Ik laat het je weten als dat verandert."</p>`}
    <label class="klein-tekst"><input type="checkbox" data-blijf data-i="${act(() => zet(wisselAuto()))}" ${J.auto ? 'checked' : ''}> Laat de jeugdtrainers zelf spelers een team omhoog (of terug) zetten</label></div>`;
}
const POS_VOLG = {K:0, V:1, M:2, A:3};
// Je eigen kind speelt bij een andere club in de jeugd: vraag of het naar jouw jeugdopleiding komt (zoon-jeugd.js)
function vEigenKind(zet){
  const lijst = kinderenVoorJeugd(); if (!lijst.length) return '';
  const regel = ({k, V, lft, nee, buiten, team:t}) => {
    const hem = k.jongen ? 'hem' : 'haar', waar = V && V.sz ? `speelt in de ${V.sz.team} van ${V.club}` : 'voetbalt bij een andere club';
    return `<p>${k.jongen ? '👦' : '👧'} <b>${esc(k.naam)}</b> (${lft}) ${esc(waar)}${buiten ? ` en woont bij ${esc(k.ouder || 'de andere ouder')} in ${esc(kindInfoLand(k))}` : ''}.</p>
      ${nee ? `<p class="muted klein-tekst">${esc(nee)}</p>` : `<p class="klein-tekst">${esc(kansTekst(k, buiten))}${buiten ? ` Zegt ${k.jongen ? 'hij' : 'zij'} ja en gaat de andere ouder akkoord, dan komt ${k.jongen ? 'hij' : 'zij'} bij jou wonen.` : ''}</p>
        ${knop(`Vraag ${esc(k.naam)} naar je ${t} te komen`, () => zet(vraagKindNaarJeugd(k.naam)), 'klein', 'data-blijf')}`}`; };
  return `<div class="paneel"><span class="label">${S.wereld === 'v' ? 'Je dochter' : 'Je zoon'} naar jouw jeugd?</span>${lijst.map(regel).join('')}</div>`;
}
export function vJeugdTab(){
  const J = jeugd(); if (!J) return '';
  const T0 = S.trainer, g = grens(), m = tmp.trMelding ? `<p class="melding">${esc(tmp.trMelding)}</p>` : '', kost = academieKost();
  const zet = t => { tmp.trMelding = t; };
  const t = TEAMS.includes(tmp.jeugdTeam) ? tmp.jeugdTeam : 'O23', lijst = spelersVan(J, t).sort((a, b) => POS_VOLG[a.pos] - POS_VOLG[b.pos] || b.k - a.k);
  // meerdere tegelijk naar het eerste: vinkjes bij wie klaar is (in alle teams)
  const klaarAlle = J.spelers.filter(klaar), kies = tmp.jeugdKies = (tmp.jeugdKies || []).filter(n => klaarAlle.some(x => x.n === n));
  const wissel = n => { const i = kies.indexOf(n); if (i >= 0) kies.splice(i, 1); else kies.push(n); };
  // de teams als knoppen, met hun stand en een ! als er iemand klaar is
  const teamKnop = k => { const T = J.teams[k], n = spelersVan(J, k).length, klaarHier = spelersVan(J, k).some(klaar);
    return `<button class="keuze ${k === t ? 'aan' : ''}" data-i="${act(() => { tmp.jeugdTeam = k; })}" data-blijf><span class="t">${k}${klaarHier ? ' <span class="goedtxt">!</span>' : ''}</span><span class="s">${n} spelers · ${T.w}W ${T.gl}G ${T.v}V</span></button>`; };
  const T = J.teams[t];
  const rij = x => { const [tl, tc] = talentLabel(x), groei = x.k - (x.kStart ?? x.k), ok = klaar(x), jong = x.lft < MIN_LFT_EERSTE;
    const acties = [ok ? knop('Naar het 1e', () => zet(doorsturen(x.n)), 'klein', 'data-blijf') : jong ? `<span class="muted klein-tekst" title="Naar het eerste kan vanaf ${MIN_LFT_EERSTE} jaar">pas ${x.lft}</span>` : `<span class="muted klein-tekst" title="Nodig: klasse ${g}">nog ${g - x.k}</span>`,
      t !== 'O23' && volgendTeam(t) !== 'O23' ? knop(`↑ ${volgendTeam(t)}`, () => zet(omhoog(x.n)), 'klein tweede', `data-blijf title="Een team omhoog: naar de ${volgendTeam(t)}"`) : '',
      t !== 'O23' ? knop('Naar O23', () => zet(naarO23(x.n)), 'klein tweede', 'data-blijf') : '',
      kanOmlaag(x) ? knop(`↓ ${TEAMS[TEAMS.indexOf(t) - 1]}`, () => zet(omlaag(x.n)), 'klein tweede', `data-blijf title="Een team terug: naar de ${TEAMS[TEAMS.indexOf(t) - 1]}"`) : '',
      knop('Laten gaan', () => zet(laatGaanJeugd(x.n)), 'klein tweede', `data-blijf data-bevestig="${esc(metVoorletter(x))} vertrekt uit de ${t}. Er komt een nieuwe jongen voor in de plaats."`)].join(' ');
    return `<tr class="${ok ? 'mij' : ''}"><td>${ok ? `<input type="checkbox" aria-label="${esc(metVoorletter(x))} selecteren" data-blijf data-i="${act(() => wissel(x.n))}" ${kies.includes(x.n) ? 'checked' : ''}> ` : ''}${x.parel ? '⭐ ' : ''}${esc(metVoorletter(x))}${x.terug ? ' <span class="tag" title="Teruggestuurd uit het eerste">uit het 1e</span>' : ''}${x.kind ? ` <span class="tag">${S.wereld === 'v' ? 'je dochter' : 'je zoon'}</span>` : ''} <span class="muted klein-tekst">${POS_NAAM[x.pos].toLowerCase()}</span></td>
      <td>${x.lft}</td><td><b>${x.k}</b></td><td class="${groei >= 2 ? 'goedtxt' : ''}">${groei > 0 ? '+' + groei : '0'}</td><td class="klein-tekst ${tc}">${tl}</td>
      <td title="Dit seizoen (totaal ${x.tot.wed})">${x.wed}</td><td title="Dit seizoen (totaal ${x.tot.g})">${x.g}</td><td title="Dit seizoen (totaal ${x.tot.as})">${x.as}</td><td class="${gemCijfer(x) >= 7 ? 'goedtxt' : gemCijfer(x) != null && gemCijfer(x) < 6 ? 'fouttxt' : ''}" title="Gemiddeld cijfer dit seizoen${x.laatste != null ? ` (laatste wedstrijd: ${cijferTxt(x.laatste)})` : ''}">${cijferTxt(gemCijfer(x))}</td>
      <td>${acties}</td></tr>`; };
  // spelers van het eerste die terug kunnen naar de O23
  const eerste = selectie(T0.club).filter(kanNaarO23).sort((a, b) => a.lft - b.lft || b.k - a.k);
  const groeiTxt = Math.round(groeiKans() * 38);
  return `<div class="paneel"><span class="label">Jeugdopleiding van ${esc(CLUBS[T0.club].n)} · ${esc(ACADEMIE[J.niveau - 1].n)} · ${J.door} doorgestroomd</span>
    <p class="klein-tekst">Naar het 1e kan vanaf <b>${MIN_LFT_EERSTE} jaar</b>, als een speler minstens klasse <b>${g}</b> is (je zwakste basisspeler min 4). Jonger dan ${MIN_LFT_EERSTE}? Dan kan ${team.hij} wel alvast naar de O23. Ze groeien elke week een beetje (nu ongeveer <b>+${groeiTxt}</b> per seizoen), sneller als ze spelen. Wie 23 wordt en het niet haalde, vertrekt in de zomer; dan komt er een nieuwe lichting in de O16.</p>
    <div class="keuzes jeugd-teams">${TEAMS.map(teamKnop).join('')}</div>
    ${vTrainerAdvies(J, t, zet)}
    <span class="label">${t} · ${T.w}W ${T.gl}G ${T.v}V · doelsaldo ${T.dv}-${T.dt}</span>${m}
    <table class="tabel trsel"><thead><tr><th>Speler</th><th>Lft</th><th>Klasse</th><th>Groei</th><th>Talent</th><th title="Wedstrijden">Wed</th><th title="Goals">G</th><th title="Assists">A</th><th title="Gemiddeld cijfer">Cijfer</th><th></th></tr></thead><tbody>${lijst.map(rij).join('')}</tbody></table>
    ${klaarAlle.length > 1 ? `<div class="rij" style="gap:8px;flex-wrap:wrap;margin-top:8px">${knop(`Geselecteerde naar het 1e (${kies.length})`, () => { zet(doorsturenMeer(kies.slice())); tmp.jeugdKies = []; }, 'klein', `data-blijf ${kies.length ? '' : 'disabled title="Vink eerst talenten aan"'}`)}${knop(`Alle ${klaarAlle.length} klare talenten naar het 1e`, () => { zet(doorsturenMeer(klaarAlle.map(x => x.n))); tmp.jeugdKies = []; }, 'klein tweede', 'data-blijf')}</div>` : ''}</div>
    ${eerste.length ? `<div class="paneel"><span class="label">Uit het 1e terug naar de O23</span><p class="klein-tekst">Spelers tot en met ${MAX_LFT_O23} jaar die weinig spelen, kunnen in de O23 wedstrijden maken. Daarna haal je ze weer terug.</p>
      <table class="tabel trsel"><tbody>${eerste.map(x => `<tr class="${x.basis ? 'mij' : ''}"><td>${esc(metVoorletter(x))} <span class="muted klein-tekst">${POS_NAAM[x.pos].toLowerCase()}${x.basis ? ', basis' : ''}</span></td><td>${x.lft}</td><td><b>${x.k}</b></td>
        <td>${knop('Naar de O23', () => zet(terugNaarO23(x.n)), 'klein tweede', `data-blijf data-bevestig="${esc(metVoorletter(x))} gaat van het eerste naar de O23."`)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${vEigenKind(zet)}
    <div class="paneel"><span class="label">De academie</span><p>${esc(ACADEMIE[J.niveau - 1].d)}</p>
      ${kost != null ? `<p class="klein-tekst">Volgende stap: <b>${esc(ACADEMIE[J.niveau].n)}</b>. ${esc(ACADEMIE[J.niveau].d)}</p>${knop(`Investeren · ${geldTxt(kost)}`, () => zet(investeer()), 'klein', `data-blijf ${kost > (T0.budget || 0) ? 'disabled title="Niet genoeg budget"' : ''}`)}` : '<p class="muted klein-tekst">Beter dan dit wordt het niet.</p>'}</div>
    ${J.nieuws.length ? `<div class="paneel"><span class="label">Nieuws uit de jeugd</span>${J.nieuws.map(n => `<p class="klein-tekst">${esc(n.t)}</p>`).join('')}</div>` : ''}`;
}
