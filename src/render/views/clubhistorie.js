import { S } from '../../core/state.js';
import { esc } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { thuisLand } from '../../data/landen.js';
import { VERLOOP, clubHist, clubStatus, wereldLog } from '../../game/competitie/clubverloop.js';
import '../../styles/clubhistorie.css';

/* ===================== Clubhistorie (game/competitie/clubverloop.js) ===================== */
// Wat er met je club gebeurde (overnames, geldproblemen, een gouden generatie) en het grote clubnieuws uit de wereld.
// id = een club in het huidige land (standaard je eigen club). Lege string zonder spel.
const regel = x => { const v = VERLOOP[x.soort] || {i:'📰'};
  return `<li class="ch-regel ch-${esc(x.soort)}"><span class="ch-jaar">${x.jaar}</span><span class="ch-icoon" aria-hidden="true">${v.i}</span><span class="ch-tekst"><b>${esc(x.kop)}</b>${x.tekst ? `<span class="muted klein-tekst">${esc(x.tekst)}</span>` : ''}</span></li>`; };
export function vClubHistorie(id){
  if (!S || !S.sp) return '';
  const land = thuisLand(), eigen = id == null ? (S.sp.clubloos ? null : S.sp.club) : id, c = eigen != null ? CLUBS[eigen] : null;
  const st = c ? clubStatus(eigen, land) : null, hist = c ? clubHist(eigen, land).slice().reverse() : [];
  const wereld = wereldLog(6).filter(x => !(c && x.land === land && x.id === eigen));
  const status = st && VERLOOP[st.soort] ? `<span class="tag ${VERLOOP[st.soort].cls}">${VERLOOP[st.soort].i} ${esc(VERLOOP[st.soort].n)} · tot ${st.tot}</span>` : '';
  return `<section class="paneel sectie clubhist"><h3 class="sectiekop">Clubhistorie${c ? ` · ${esc(c.n)}` : ''} ${status}</h3>
    ${c ? (hist.length ? `<ul class="ch-lijst">${hist.map(regel).join('')}</ul>` : `<p class="muted">Bij ${esc(c.n)} is de afgelopen jaren niets groots gebeurd. Rustig vaarwater.</p>`) : ''}
    <span class="label">Clubnieuws uit de wereld</span>
    ${wereld.length ? `<ul class="ch-lijst ch-wereld">${wereld.map(x => regel({...x, tekst:''})).join('')}</ul>` : '<p class="muted klein-tekst">Nog geen groot clubnieuws. Overnames, geldproblemen en gouden generaties komen aan het einde van een seizoen in de krant.</p>'}
  </section>`;
}
// Voor een tegel in de Carrière-tab: het belangrijkste in een paar woorden ({groot, zin, cls}) of null
export function clubHistorieTegel(){
  if (!S || !S.sp || S.sp.clubloos) return null;
  const id = S.sp.club, st = clubStatus(id), laatste = clubHist(id).slice(-1)[0], w = wereldLog(1)[0];
  if (st && VERLOOP[st.soort]) return {groot:`${VERLOOP[st.soort].i} ${VERLOOP[st.soort].n}`, zin:`Bij je club, tot ${st.tot}`, cls:st.soort === 'faillissement' ? 'r-riskant' : 'r-veilig'};
  if (laatste) return {groot:`${(VERLOOP[laatste.soort] || {i:'📰'}).i} ${laatste.jaar}`, zin:laatste.kop, cls:''};
  return {groot:'Rustig', zin:w ? `Laatste nieuws: ${w.kop}` : 'Nog geen groot clubnieuws', cls:''};
}
