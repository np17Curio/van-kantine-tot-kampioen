import { clamp, esc } from '../../core/utils.js';
import { gevoelens } from '../../game/prive/flirt.js';
import { argwaan } from '../../game/prive/argwaan.js';
import '../../styles/gevoelens.css';

/* ===================== Gevoelensmeter ===================== */
// Hoeveel houd je nog van je partner, en hoeveel voel je voor je flirt? Twee pixelbalkjes in de stijl van het dashboard.
// Komt de flirt hoger dan je partner, dan ben je verliefd op iemand anders: een rode gloed en een kloppend hartje.
// De gegevens komen uit gevoelens() in game/prive/flirt.js: {partner:{naam, v} | null, flirt:{naam, v, fase} | null, verliefd}.
// opties.compact: twee dunne balkjes zonder tekst eromheen, voor in de kop van een chat op je telefoon.
// Meerdere affaires tegelijk (g.alle): in de grote meter een balk per persoon; compact met opties.naam alleen die persoon.

const FASE = {appen:'jullie appen', afspreken:'jullie spreken af', affaire:'affaire', voorbij:'voorbij'};

const partnerTekst = (v, naam) => v >= 80 ? 'Smoorverliefd' : v >= 60 ? `Je houdt van ${naam}` : v >= 40 ? 'Het is gewoon' : v >= 20 ? 'De vonk is weg' : 'Je voelt bijna niks meer';
const flirtTekst = (v, naam) => v >= 70 ? `Je denkt de hele dag aan ${naam}` : v >= 45 ? 'Vlinders' : v >= 20 ? 'Spannend' : 'Een leuk contact';

const argwaanTekst = (v, naam) => v >= 80 ? `${naam} vertrouwt je voor geen meter` : v >= 50 ? `${naam} begint iets te vermoeden` : v >= 20 ? `${naam} kijkt soms even raar` : `${naam} heeft niks door`;

const waarde = v => Math.round(clamp(+v || 0, 0, 100));

function balk(soort, icoon, naam, v, tekst, extra = ''){
  return `<div class="gv-rij gv-${soort}" title="${naam} ${v}">
    <span class="gv-icoon" aria-hidden="true">${icoon}</span>
    <span class="gv-naam"><b>${naam}</b>${extra}</span>
    <span class="gv-balk" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${naam}"><i style="width:${v}%"></i></span>
    <b class="gv-getal">${v}</b>
    <span class="gv-tekst">${tekst}</span></div>`;
}

export function vGevoelensMeter(opties = {}){
  let g;
  try { g = gevoelens(); } catch { return ''; }
  if (!g || (!g.partner && !g.flirt)) return '';
  const p = g.partner, alle = g.alle || (g.flirt ? [g.flirt] : []), f = (opties.naam && alle.find(x => x.naam === opties.naam)) || g.flirt;
  const verliefd = !!(p && f && f.v > p.v);
  const pn = p ? esc(p.naam) : '', fn = f ? esc(f.naam) : '', pv = p ? waarde(p.v) : 0, fv = f ? waarde(f.v) : 0;
  const klas = `gv${verliefd ? ' gv-verliefd' : ''}${f && f.fase === 'voorbij' ? ' gv-flirt-voorbij' : ''}`;

  if (opties.compact){
    const dun = (soort, icoon, naam, v) => `<span class="gvc-rij gv-${soort}" title="${naam} ${v}"><span aria-hidden="true">${icoon}</span><span class="gv-balk"><i style="width:${v}%"></i></span></span>`;
    return `<span class="${klas} gv-compact" role="img" aria-label="${[p ? `${pn} ${pv}` : '', f ? `${fn} ${fv}` : ''].filter(Boolean).join(' · ')}${verliefd ? ' · verliefd' : ''}">
      ${p ? dun('partner', verliefd ? '💔' : '❤️', pn, pv) : ''}${f ? dun('flirt', '💋', fn, fv) : ''}</span>`;
  }

  const fase = f && FASE[f.fase] ? ` <span class="gv-fase">${FASE[f.fase]}</span>` : '';
  return `<div class="${klas}">
    ${p ? balk('partner', '❤️', pn, pv, partnerTekst(pv, pn)) : ''}
    ${p && alle.length ? (a => balk('argwaan', '🔍', `Argwaan`, a, argwaanTekst(a, pn)))(waarde(argwaan())) : ''}
    ${alle.map(x => { const n = esc(x.naam), v = waarde(x.v); return balk('flirt', '💋', n, v, flirtTekst(v, n), FASE[x.fase] ? ` <span class="gv-fase">${FASE[x.fase]}</span>` : ''); }).join('')}
    ${alle.length > 1 ? `<p class="gv-meer muted klein-tekst">${alle.length} geheime contacten tegelijk. Spannend, maar het kan zo misgaan.</p>` : ''}
    ${verliefd ? `<p class="gv-waarschuwing" role="status"><span class="gv-hart" aria-hidden="true">💘</span> Je voelt meer voor <b>${fn}</b> dan voor <b>${pn}</b>.</p>` : ''}
  </div>`;
}

// Voor in het Privé-tabblad, bij je relatie
export function vGevoelensKaart(){
  const meter = vGevoelensMeter();
  if (!meter) return '';
  return `<section class="gv-kaart" aria-label="Je gevoelens"><h4 class="gv-kop">💞 Je gevoelens</h4>${meter}</section>`;
}
