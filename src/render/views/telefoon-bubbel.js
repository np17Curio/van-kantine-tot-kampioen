import { esc } from '../../core/utils.js';
import '../../styles/telefoon-bubbel.css';

/* ===================== Chatbubbels (Berichten-app) ===================== */
// vBubbel(b, {laatsteEigen}): één bubbel. b.eigen = jouw bericht (rechts), anders van de ander (links).
// b.media = {soort:'foto'|'spraak', tekst, duur?}: een fotokadertje of een spraakbericht met ▶.
// Eigen berichten krijgen vinkjes: ✓✓ blauw = gelezen (de ander stuurde daarna nog iets);
// laatsteEigen = true: er kwam daarna niks meer van de ander, dan grijze vinkjes.
// (Voor een gekozen antwoord: vBubbel({eigen:true, tekst:antw.l, ronde:b.ronde}, {laatsteEigen}).)
function vMedia(m){
  if (!m) return '';
  if (m.soort === 'foto') return `<div class="bub-foto"><span class="bub-foto-icoon">📷</span><i>${esc(String(m.tekst || '').replace(/^📷\s*/, ''))}</i></div>`;
  if (m.soort === 'spraak') return `<div class="bub-spraak"><span class="bub-play">▶</span><span class="bub-golf">${'<i></i>'.repeat(14)}</span><small>${esc(m.duur || '0:10')}</small></div>`
    + (m.tekst ? `<em class="bub-transcript">${esc(m.tekst)}</em>` : '');
  return '';
}
export function vBubbel(b, {laatsteEigen = false} = {}){
  const uit = !!b.eigen;
  const wk = b.ronde != null ? `wk ${b.ronde + 1}` : '';
  const vink = uit ? `<span class="bub-vink${laatsteEigen ? '' : ' gelezen'}" title="${laatsteEigen ? 'Afgeleverd' : 'Gelezen'}">✓✓</span>` : '';
  const tekst = b.tekst ? `<p>${esc(b.tekst)}</p>` : '';
  return `<div class="bubbel ${uit ? 'uit' : 'in'}${b.media ? ' met-media' : ''}">${vMedia(b.media)}${tekst}<small>${wk}${vink}</small></div>`;
}

// "Naam typt…" met drie dansende puntjes
export function vTypt(naam){
  return `<div class="bubbel in bub-typt" aria-label="${esc(naam)} typt"><small>${esc(naam)} typt…</small><span class="bub-puntjes"><i></i><i></i><i></i></span></div>`;
}
