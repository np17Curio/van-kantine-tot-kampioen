import { mijnPlek } from '../../data/plekken.js';
import { taal } from '../../core/taal.js';
import { muziekAan } from '../../core/muziek.js';
import { S, club, ovr, seizoenLabel } from '../../core/state.js';
import { clamp, esc, geldTxt } from '../../core/utils.js';
import { AANTAL_RONDES, NIVEAU, POS } from '../../data/gegevens.js';
import { statusNaam, statusNiveau } from '../../game/speler/status.js';
import { rugnummer } from '../../game/team/rugnummers.js';
import { huurOuder } from '../../game/speler/o23.js';
import { vTelefoonKnop } from './telefoon.js';

// Kleine meter in de HUD: rood onder 35, geel tot 60, groen daarboven (focus vanaf 80: flow)
function meter(kort, lang, v, flow){
  v = Math.round(v ?? 0);
  const cls = v < 35 ? 'laag' : v < 60 ? 'mid' : flow && v >= 80 ? 'flow' : 'goed';
  return `<div class="meter m-${cls}" title="${lang} ${v}${cls === 'flow' ? ' · in de flow' : cls === 'laag' ? ' · te laag!' : ''}"><span class="mk">${kort}</span><span class="b"><i style="width:${clamp(v, 0, 100)}%"></i></span><b>${v}</b></div>`;
}

export function vHud(inSpel){
  const merk = `<div class="merk">Het Grote Doorbreken<small>VAN TALENT NAAR DE WERELDTOP</small></div>`;
  const hulp = `<button class="hudknop muziekknop${muziekAan() ? '' : ' uit'}" data-muziek aria-label="${muziekAan() ? 'Muziek uit' : 'Muziek aan'}" title="${muziekAan() ? 'Muziek uit' : 'Muziek aan'}">${muziekAan() ? '🎵' : '🔇'}</button><button class="hudknop taalknop" data-taal aria-label="${taal() === 'en' ? 'Nederlands' : 'English'}" title="Taal / Language">${taal() === 'en' ? 'NL' : 'EN'}</button><button class="hudknop" data-hulp aria-label="Hulp, sneltoetsen en instellingen" title="Hulp en instellingen">?</button>`;
  // (als trainer of clubeigenaar heb je nog steeds je telefoon)
  const naCar = S && S.sp && S.fase !== 'einde' && ((S.trainer && !S.trainer.gestopt) || (S.eigenaar && !S.eigenaar.gestopt));
  if (!inSpel) return `${merk}<div class="hudrechts">${naCar ? vTelefoonKnop() : ''}${hulp}</div>`;
  const sp = S.sp, c = club();
  const status = sp.clubloos ? 'Zonder club' : sp.o23 ? 'Bij de O23' : statusNaam(statusNiveau());
  return `<div class="hudspeler">
      <div class="hudovr" title="Klasse (overall)">${ovr(sp)}</div>
      <div class="hudnaam"><b>${sp.o23 || sp.clubloos ? '' : `<span class="muted">#${rugnummer()}</span> `}${esc(sp.naam)}</b>
        <span class="niv">${POS[sp.pos].n}${sp.pos === 'KEEPER' ? '' : ` (${mijnPlek()})`} · ${sp.leeftijd} jr · ${sp.clubloos ? 'zonder club' : esc(c.n)}${sp.o23 ? ' O23' : ''}${sp.huur ? ` · gehuurd van ${esc(huurOuder().n)}` : ''}</span></div>
    </div>
    <div class="hudmeters">${meter('FIT', 'Fitheid', sp.fit)}${meter('FOC', 'Focus', sp.focus ?? 65, true)}${meter('MOR', 'Moraal', sp.moraal)}</div>
    <div class="hudinfo">
      <span class="chip">${seizoenLabel()} · <b>wk ${Math.min(S.ronde + 1, AANTAL_RONDES)}/${AANTAL_RONDES}</b></span>
      <span class="chip">${sp.clubloos ? '' : `${NIVEAU[c.t]} · `}<b>${status}</b></span>
      <span class="chip geld"><b>${geldTxt(sp.geld)}</b></span>
      ${sp.blessure > 0 ? `<span class="chip alarm">${sp.verlof ? 'Zwangerschapsverlof' : 'Geblesseerd'} · ${sp.blessure} wk</span>` : ''}${sp.geschorst > 0 ? `<span class="chip alarm">Geschorst</span>` : ''}
    </div>
    <div class="hudrechts">${vTelefoonKnop()}${hulp}</div>`;
}
