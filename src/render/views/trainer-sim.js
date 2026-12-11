import { S } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { simuleerTrainer, trainerDuel } from '../../game/trainer/simuleer.js';
import { metIntro, speelTrainerIntro } from '../trainer-intro.js';

/* ===================== Trainer: simuleren tot het volgende belangrijke moment, en de opkomst ===================== */
export { metIntro };

// Bovenaan het wedstrijdscherm: is dit een belangrijke wedstrijd? (met een knop om de opkomst te zien)
export function vDuelMelding(fx){
  const D = trainerDuel(fx); if (!D) return '';
  return `<p class="melding">⭐ <b>${esc(D.kop)}</b>${D.tags && D.tags.length ? ` <span class="muted klein-tekst">(${D.tags.map(esc).join(' · ')})</span>` : ''}. ${esc(D.regel)} ${knop('🎬 Opkomst', () => { speelTrainerIntro(fx); }, 'klein', 'data-blijf')}</p>`;
}
// De knoppen onder Live en Snel spelen
export function vSimKnoppen(){
  return `<div class="rij" style="margin-top:8px">${knop('⏩ Simuleer tot het volgende belangrijke moment', () => simuleerTrainer('moment'), 'klein', 'title="Snel spelen, week na week, tot er een belangrijke wedstrijd komt, het transfervenster opengaat, er een bod ligt, een speler bij je aanklopt of er iets in je privéleven gebeurt."')}${knop('⏭ Rest van het seizoen', () => simuleerTrainer('seizoen'), 'klein', 'data-bevestig="Je assistent speelt alle wedstrijden tot het einde van het seizoen, ook de belangrijke. Problemen in de kleedkamer lost hij op de rustige manier op en in de winterstop doet hij geen transfers. Gebeurtenissen en appjes handel je af zoals een gewone trainer, en je maakt tijd voor je partner. Het simuleren stopt alleen als je ontslagen wordt." data-ja="Simuleren"')}</div>`;
}
// Na het simuleren: wat er gebeurde, en waarom het stopte
const STOP = {duel:'⭐', venster:'🔄', bod:'💰', drama:'🗣️', pers:'🎤', event:'📩', geboorte:'👶', ontslag:'⛔', seizoen:'🏁', opstelling:'🩹', vast:'⚠️', uitslag:'📋', anders:'⏸'};
export function vSimOverzicht(){
  const T0 = S.trainer, V = T0 && T0.sim; if (!V || V.jaar !== S.jaar) return '';
  const uitslag = w => { const res = w.a > w.b ? ['W', 'goedtxt'] : w.a < w.b ? ['V', 'fouttxt'] : ['G', 'muted'], zij = CLUBS[w.opp] ? CLUBS[w.opp].n : '?';
    return `<li><b class="${res[1]}">${res[0]}</b> ${w.thuis ? `${w.a}-${w.b} thuis` : `${w.b}-${w.a} uit`} tegen ${esc(zij)}${w.pens ? ` <span class="muted klein-tekst">(strafschoppen ${w.pens})</span>` : ''}${w.beker ? ` <span class="muted klein-tekst">· ${esc(w.beker)}</span>` : ''}</li>`; };
  const n = V.wed.length, w = V.wed.filter(x => x.a > x.b).length, g = V.wed.filter(x => x.a === x.b).length;
  const pt = V.ptNa != null && V.ptVoor != null ? V.ptNa - V.ptVoor : null, plek = V.plekVoor && V.plekNa && V.rondeVoor > 0 ? (V.plekNa < V.plekVoor ? ` · van de ${V.plekVoor}e naar de ${V.plekNa}e plek` : V.plekNa > V.plekVoor ? ` · gezakt van de ${V.plekVoor}e naar de ${V.plekNa}e plek` : ` · nog steeds ${V.plekNa}e`) : V.plekNa ? ` · nu ${V.plekNa}e` : '';
  return `<div class="paneel"><span class="label">Gesimuleerd · ${n} ${n === 1 ? 'wedstrijd' : 'wedstrijden'} · ${w}W ${g}G ${n - w - g}V${pt != null ? ` · +${pt} ${pt === 1 ? 'punt' : 'punten'}` : ''}${plek}</span>
    <p class="melding">${STOP[V.reden] || '⏸'} <b>Gestopt:</b> ${esc(V.uitleg)}</p>
    ${n ? `<ul class="klein-tekst" style="margin:6px 0 0 18px;columns:2 220px">${V.wed.map(uitslag).join('')}</ul>` : ''}
    ${V.aangevuld ? `<p class="muted klein-tekst">Je assistent verving ${V.aangevuld} keer een geblesseerde of geschorste speler in je opstelling.</p>` : ''}
    ${(V.prive || []).length ? `<p class="muted klein-tekst">Onderweg geregeld: ${V.prive.map(esc).join(' · ')}</p>` : ''}${V.auto && V.auto.length ? `<p class="muted klein-tekst">Je assistent regelde ${V.auto.length === 1 ? 'een kleinigheid' : V.auto.length + ' kleinigheden'} in de kleedkamer: ${V.auto.map(esc).join(' ')}</p>` : ''}
    ${V.krant.length ? `<p class="muted klein-tekst">In de krant: ${V.krant.slice(0, 5).map(esc).join(' · ')}</p>` : ''}
    ${knop('Sluiten', () => { T0.sim = null; }, 'klein', 'data-blijf')}</div>`;
}
