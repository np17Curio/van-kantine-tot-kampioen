import { S, tmp } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { POS_NAAM } from '../../game/competitie/spelers.js';
import { metVoorletter } from '../../game/media/nieuws.js';
import { act } from '../../core/ui.js';
import { ACADEMIE, academieKost, doorsturen, doorsturenMeer, grens, groeiKans, investeer, jeugd, klaar, laatGaanJeugd, talentLabel } from '../../game/trainer/jeugd.js';
import { team } from '../../core/geslacht.js';

/* ===================== Trainer: de tab Jeugdopleiding ===================== */
const POS_VOLG = {K:0, V:1, M:2, A:3};
export function vJeugdTab(){
  const J = jeugd(); if (!J) return '';
  const T0 = S.trainer, g = grens(), m = tmp.trMelding ? `<p class="melding">${esc(tmp.trMelding)}</p>` : '', kost = academieKost();
  const zet = t => { tmp.trMelding = t; };
  // meerdere tegelijk: vinkjes bij wie klaar is (alleen wie nog in de jeugd zit en klaar is, blijft aangevinkt)
  const klaarLijst = J.spelers.filter(klaar), kies = tmp.jeugdKies = (tmp.jeugdKies || []).filter(n => klaarLijst.some(x => x.n === n));
  const wissel = n => { const i = kies.indexOf(n); if (i >= 0) kies.splice(i, 1); else kies.push(n); };
  const rij = x => { const [tl, tc] = talentLabel(x), groei = x.k - (x.kStart ?? x.k), ok = klaar(x);
    return `<tr class="${ok ? 'mij' : ''}"><td>${ok ? `<input type="checkbox" aria-label="${esc(metVoorletter(x))} selecteren" data-blijf data-i="${act(() => wissel(x.n))}" ${kies.includes(x.n) ? 'checked' : ''}> ` : ''}${x.parel ? '⭐ ' : ''}${esc(metVoorletter(x))} <span class="muted klein-tekst">${POS_NAAM[x.pos].toLowerCase()}</span></td><td>${x.lft}</td><td><b>${x.k}</b></td>
      <td class="${groei >= 2 ? 'goedtxt' : ''}">${groei > 0 ? '+' + groei : '0'}</td><td class="klein-tekst ${tc}">${tl}</td>
      <td>${ok ? knop('Naar het eerste', () => zet(doorsturen(x.n)), 'klein', 'data-blijf') : `<span class="muted klein-tekst">nog ${g - x.k}</span>`}
      ${knop('Laten gaan', () => zet(laatGaanJeugd(x.n)), 'klein tweede', `data-blijf data-bevestig="${esc(metVoorletter(x))} vertrekt uit de jeugd. Er komt een nieuw talent voor in de plaats."`)}</td></tr>`; };
  const lijst = J.spelers.slice().sort((a, b) => POS_VOLG[a.pos] - POS_VOLG[b.pos] || b.k - a.k);
  const groeiTxt = Math.round(groeiKans() * 38);
  return `<div class="paneel"><span class="label">Jeugdopleiding van ${esc(CLUBS[T0.club].n)} · ${esc(ACADEMIE[J.niveau - 1].n)} · ${J.door} doorgestroomd</span>${m}
    <p class="klein-tekst">Een talent mag naar het eerste als ${team.hij} minstens klasse <b>${g}</b> is (je zwakste basisspeler min 4). Ze groeien elke week een beetje: nu ongeveer <b>+${groeiTxt}</b> per seizoen. Sneller met een betere academie, een jeugdtrainer in je staf en de training "Jeugd ontwikkelen". Wie 20 wordt en het niet haalde, vertrekt in de zomer; dan komt er een nieuwe lichting.</p>
    <table class="tabel trsel"><thead><tr><th>Speler</th><th>Lft</th><th>Klasse</th><th>Groei</th><th>Talent</th><th></th></tr></thead><tbody>${lijst.map(rij).join('')}</tbody></table>
    ${klaarLijst.length > 1 ? `<div class="rij" style="gap:8px;flex-wrap:wrap;margin-top:8px">${knop(`Geselecteerde naar het eerste (${kies.length})`, () => { zet(doorsturenMeer(kies.slice())); tmp.jeugdKies = []; }, 'klein', `data-blijf ${kies.length ? '' : 'disabled title="Vink eerst talenten aan"'}`)}${knop(`Alle ${klaarLijst.length} klare talenten naar het eerste`, () => { zet(doorsturenMeer(klaarLijst.map(x => x.n))); tmp.jeugdKies = []; }, 'klein tweede', 'data-blijf')}</div>` : ''}</div>
    <div class="paneel"><span class="label">De academie</span><p>${esc(ACADEMIE[J.niveau - 1].d)}</p>
      ${kost != null ? `<p class="klein-tekst">Volgende stap: <b>${esc(ACADEMIE[J.niveau].n)}</b>. ${esc(ACADEMIE[J.niveau].d)}</p>${knop(`Investeren · ${geldTxt(kost)}`, () => zet(investeer()), 'klein', `data-blijf ${kost > (T0.budget || 0) ? 'disabled title="Niet genoeg budget"' : ''}`)}` : '<p class="muted klein-tekst">Beter dan dit wordt het niet.</p>'}</div>
    ${J.nieuws.length ? `<div class="paneel"><span class="label">Nieuws uit de jeugd</span>${J.nieuws.map(n => `<p class="klein-tekst">${esc(n.t)}</p>`).join('')}</div>` : ''}`;
}
