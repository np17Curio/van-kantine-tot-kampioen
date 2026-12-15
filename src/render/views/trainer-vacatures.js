import { S, tmp } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { overstapNaar } from '../../game/trainer.js';
import { solliciteer, vacatureLijst } from '../../game/trainer/vacatures.js';

/* ===================== Trainer: de vacaturelijst (clubs die een nieuwe trainer zoeken) ===================== */
const WIL = {ja:['Ja', 'goedtxt'], misschien:['Misschien', ''], nee:['Nee', 'fouttxt']};
export const vacatureBadge = () => { const n = vacatureLijst().filter(r => r.k === 'ja' || r.v.aanbod).length; return n ? String(n) : null; };
// zonderClub: je bent ontslagen of zelf vertrokken (het scherm met aanbiedingen); anders: de tab in je trainersscherm
export function vVacatures(zonderClub = false){
  const l = vacatureLijst(), T0 = S.trainer, m = tmp.vacMelding ? `<p class="melding">${esc(tmp.vacMelding)}</p>` : '';
  const zeg = fn => () => { tmp.vacMelding = fn(); };
  const huidig = T0 && !T0.gestopt && !T0.vertrek && !zonderClub ? CLUBS[T0.club].n : null;
  const actie = r => {
    if (r.v.aanbod) return knop('Baan aannemen', () => { tmp.vacMelding = null; overstapNaar(r.id); }, 'klein', huidig ? `data-bevestig="Je vertrekt bij ${esc(huidig)} en wordt trainer van ${esc(r.c.n)}."` : '');
    if (r.v.gesol) return `<span class="muted klein-tekst">Afgewezen</span>`;
    if (r.k === 'nee') return `<span class="muted klein-tekst">-</span>`;
    return knop('Solliciteren', zeg(() => solliciteer(r.id)), 'klein tweede', 'data-blijf');
  };
  const rij = r => { const [w, kl] = WIL[r.v.aanbod ? 'ja' : r.k];
    return `<tr class="${r.v.aanbod ? 'mij' : ''}"><td><b>${esc(r.c.n)}</b><br><span class="muted klein-tekst">${esc(r.v.reden)}</span></td><td class="klein-tekst">${esc(r.div)}</td><td><b>${r.c.s}</b></td><td>${r.plek ? r.plek + 'e' : '-'}</td>
      <td class="${kl}" title="${esc(r.reden)}"><b>${w}</b><br><span class="klein-tekst muted">${esc(r.v.aanbod ? 'Ze bieden je de baan aan.' : r.reden)}</span></td><td class="klein-tekst muted">${r.nog} ${r.nog === 1 ? 'week' : 'weken'}</td><td>${actie(r)}</td></tr>`; };
  return `<div class="paneel"><span class="label">Vacatures · clubs die een nieuwe trainer zoeken</span>${m}
    <p class="klein-tekst">Of een club je wil, hangt af van je reputatie als trainer en hoe groot de club is. Je kunt één keer per club solliciteren. Wacht niet te lang: na een paar weken hebben ze iemand anders.${huidig ? ` Neem je een baan aan, dan vertrek je bij ${esc(huidig)}.` : ''}</p>
    ${l.length ? `<table class="tabel trsel"><thead><tr><th>Club</th><th>Divisie</th><th title="De sterkte van de club">Klasse</th><th>Plek</th><th>Willen ze je?</th><th>Open</th><th></th></tr></thead><tbody>${l.map(rij).join('')}</tbody></table>`
      : '<p class="muted">Op dit moment zoekt geen enkele club een trainer.</p>'}</div>`;
}
