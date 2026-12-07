import { S } from '../../core/state.js';
import { esc } from '../../core/utils.js';
import { knop } from '../../core/ui.js';
import { blok, meer } from './sjablonen.js';

/* ===================== Verslag van het simuleren ===================== */
// Wat er gebeurde terwijl het spel voor je speelde (game/seizoensim.js zet S.simVerslag): je privéleven, de gebeurtenissen
// met de keuze die het spel maakte, en je appjes met het antwoord dat het spel terugstuurde. Weg zodra je zelf een week speelt.
export function vSimVerslag(){
  const v = S.simVerslag; if (!v) return '';
  const wk = w => `<span class="muted klein-tekst">week ${w}</span>`;
  const prive = v.prive.length ? v.prive.map(t => `<p class="moment">${esc(t)}</p>`).join('') : '<p class="muted klein-tekst">Niets bijzonders in je privéleven.</p>';
  const ev = v.ev.map(e => `<div class="sv-ev"><p>${wk(e.w)} ${esc(e.tekst)}</p><p class="sv-keuze">➜ <b>${esc(e.keuze)}</b>${e.uit ? ` ${esc(e.uit)}` : ''}</p></div>`).join('');
  const tel = v.tel.map(b => `<div class="sv-app"><p>${wk(b.w)} ${b.icoon ? esc(b.icoon) + ' ' : ''}<b>${esc(b.van)}</b>: ${esc(b.tekst)}</p>${b.antw ? `<p class="sv-keuze">↪ Jij: ${esc(b.antw)}</p>` : ''}</div>`).join('');
  const beantwoord = v.tel.filter(b => b.antw).length;
  return blok({label:'📋 Terwijl je simuleerde', cls:'sim-verslag',
    rechts:knop('✕', () => { S.simVerslag = null; }, 'klein', 'title="Verslag sluiten" aria-label="Verslag sluiten"'),
    inhoud:`<p>${esc(v.kop)}</p>${prive}`
      + meer('sv-ev-' + v.jaar + '-' + v.ronde, `🎬 ${v.ev.length} ${v.ev.length === 1 ? 'gebeurtenis' : 'gebeurtenissen'} ▾`, ev)
      + meer('sv-tel-' + v.jaar + '-' + v.ronde, `📱 ${v.tel.length} ${v.tel.length === 1 ? 'appje' : 'appjes'} (${beantwoord} beantwoord) ▾`, tel)});
}
