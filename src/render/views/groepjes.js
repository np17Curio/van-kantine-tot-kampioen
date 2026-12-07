import { S } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { band, bandLabel } from '../../game/team/kleedkamer.js';
import { GROEPEN, aanvoerder, gemBand, groepjes, leden, sluitAan } from '../../game/team/groepjes.js';
import { isAanvoerder } from '../../game/team/aanvoerder.js';
import '../../styles/groepjes.css';

/* ===================== Team-tab: de groepjes in de kleedkamer ===================== */
// Drie groepjes met hun leden en jouw band met ze, bij wie jij hoort (aansluiten / neutraal), je concurrent en een lopende ruzie
export function vGroepjes(){
  const sp = S && S.sp; if (!sp || sp.o23 || sp.clubloos) return '';
  const g = groepjes(), kant = g.kant, magWisselen = !(g.gewisseld === S.jaar && kant);
  const kaart = ([k, G]) => {
    const l = leden(k), gb = gemBand(k), [bl, cls] = bandLabel(gb), mij = kant === k;
    const namen = l.slice(0, 6).map(x => `<span class="gr-lid" title="Band ${Math.round(band(x.n))}">${esc(x.v ? x.v + '. ' : '')}${esc(x.n)}</span>`).join('') + (l.length > 6 ? `<span class="gr-lid muted">+${l.length - 6}</span>` : '');
    return `<div class="gr-kaart${mij ? ' gr-mij' : ''}" style="--gr:${G.kleur}">
      <div class="gr-kop"><span class="gr-i" aria-hidden="true">${G.i}</span><b>${G.n}</b>${mij ? '<span class="tag omhoog">Jouw groepje</span>' : ''}</div>
      <p class="muted klein-tekst">${G.d}</p>
      <div class="gr-leden">${namen || '<span class="muted klein-tekst">Niemand</span>'}</div>
      <div class="gr-voet"><span class="risico ${cls}">Band ${gb} · ${bl}</span>${mij ? '' : magWisselen ? knop('Aansluiten', () => { sluitAan(k); }, 'klein', `data-blijf title="${esc(G.voordeel)}"`) : ''}</div>
      <p class="gr-voordeel klein-tekst">${G.voordeel}</p></div>`;
  };
  const c = g.conc, aanv = isAanvoerder() ? null : aanvoerder();
  const conc = c ? `<div class="gr-rij"><span class="label">Jouw concurrent</span><p><b>${esc(c.n)}</b> wil jouw plek. ${c.maat ? '<span class="goedtxt">Inmiddels zijn jullie maatjes.</span>' : `Band ${Math.round(band(c.n))} · ${bandLabel(band(c.n))[0].toLowerCase()}.`}</p></div>` : '';
  const ruzie = g.ruzie ? `<p class="melding">Er hangt nog spanning tussen ${esc(g.ruzie.aanv)} en ${GROEPEN[g.ruzie.met].n.toLowerCase()}.</p>` : '';
  const aanvRij = aanv ? `<div class="gr-rij"><span class="label">Aanvoerder</span><p>${esc(aanv.n)} <span class="muted">· band ${Math.round(band(aanv.n))}</span></p></div>` : '';
  return `<section class="paneel groepjes"><span class="label">Groepjes in de kleedkamer</span>
    <p class="muted klein-tekst">Bij wie hoor jij? Je groepje helpt je, maar de anderen merken het ook. Wisselen kan één keer per seizoen.</p>
    <div class="gr-kaarten">${Object.entries(GROEPEN).map(kaart).join('')}</div>
    <div class="gr-onder">${kant ? knop('Neutraal blijven', () => { sluitAan(null); }, 'klein', 'data-blijf') : '<span class="muted klein-tekst">Je bent nu neutraal.</span>'}</div>
    ${ruzie}<div class="gr-info">${conc}${aanvRij}</div></section>`;
}
