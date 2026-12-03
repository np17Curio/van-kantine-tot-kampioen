import { S, tmp } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { POS_NAAM } from '../../game/competitie/spelers.js';
import { metVoorletter } from '../../game/media/nieuws.js';
import { SCOUT_LANDEN, SCOUT_NIVEAU, SCOUT_SOORT, duurVan, neemScout, ontslaScout, scoutPrijs, scoutRapporten, scouts, verwijderRapport, zetOpdracht } from '../../game/trainer/scouting.js';
import { vensterOpen } from '../../game/trainer/transfers.js';
import { afgehaakt, onderh, onderhandelScout } from '../../game/trainer/onderhandeling.js';
import { thuisLand } from '../../data/landen.js';

/* ===================== Trainer: het scoutingpaneel (tab Transfers) ===================== */
const POS_KEUZE = [['alle', 'Alle posities'], ['K', 'Keeper'], ['V', 'Verdediger'], ['M', 'Middenvelder'], ['A', 'Aanvaller']];
const LFT_KEUZE = [[0, 'Maakt niet uit'], [23, 'Tot 23'], [27, 'Tot 27'], [30, 'Tot 30']];
const opdrachtTekst = (soort, o) => `${o.pos === 'alle' ? 'alle posities' : POS_NAAM[o.pos].toLowerCase()} · ${o.land}${soort === 'senior' && o.lft ? ` · tot ${o.lft} jaar` : ''}${o.prijs ? ` · max ${geldTxt(o.prijs)}` : ''}`;

export function vScoutPaneel(zeg){
  const T0 = S.trainer; if (!T0 || T0.o23) return '';
  const sc = scouts(), R = scoutRapporten(), open = vensterOpen(), O = onderh();
  const kaart = soort => {
    const s = sc[soort], info = SCOUT_SOORT[soort];
    if (!s) return `<div class="scoutkaart"><span class="label">${info.n}</span><p class="klein-tekst muted">${esc(info.d)}</p>
      <div class="keuzes">${SCOUT_NIVEAU.map(nv => knop(`${'★'.repeat(nv.q)} ${nv.n} · ${geldTxt(scoutPrijs(nv.q))}/seizoen`, zeg(() => neemScout(soort, nv.q)), 'klein', `data-blijf title="${esc(nv.d)}"`)).join('')}</div></div>`;
    const bewerk = tmp.scoutBewerk === soort || !s.opdracht, o = s.opdracht || {pos:'alle', land:thuisLand(), lft:0, prijs:0};
    const rij = (label, opties, sleutel) => `<p class="klein-tekst"><b>${label}</b></p><div class="rij scoutkeuze">${opties.map(([v, l]) => knop(l, () => { zetOpdracht(soort, {...o, [sleutel]:v}); tmp.scoutBewerk = soort; }, `klein${(s.opdracht ? s.opdracht[sleutel] : o[sleutel]) === v ? ' actief' : ''}`, 'data-blijf')).join('')}</div>`;
    const b = T0.budget || 0, prijzen = [[0, 'Maakt niet uit'], [Math.round(b / 8 / 1000) * 1000, `Tot ${geldTxt(b / 8)}`], [Math.round(b / 4 / 1000) * 1000, `Tot ${geldTxt(b / 4)}`], [Math.round(b / 2 / 1000) * 1000, `Tot ${geldTxt(b / 2)}`]].filter(([v], i) => i === 0 || v > 0);
    return `<div class="scoutkaart"><span class="label">${info.n} · ${esc(s.naam)} ${'★'.repeat(s.q)}</span>
      ${s.opdracht && !bewerk ? `<p class="klein-tekst">Zoekt nu: <b>${esc(opdrachtTekst(soort, s.opdracht))}</b>. Volgend rapport over ${Math.max(1, duurVan(s) - s.weken)} ${duurVan(s) - s.weken === 1 ? 'week' : 'weken'}.</p>
        <div class="rij">${knop('Opdracht wijzigen', () => { tmp.scoutBewerk = soort; }, 'klein', 'data-blijf')}${knop('Ontslaan', zeg(() => ontslaScout(soort)), 'klein tweede', 'data-blijf')}</div>`
      : `<p class="klein-tekst">${s.opdracht ? 'Pas de opdracht aan:' : 'Wat moet hij zoeken?'}</p>
        ${rij('Positie', POS_KEUZE, 'pos')}
        ${rij('Land', SCOUT_LANDEN.map(l => [l, l]), 'land')}
        ${soort === 'senior' ? rij('Leeftijd', LFT_KEUZE, 'lft') : ''}
        ${rij('Maximale prijs', prijzen, 'prijs')}
        ${knop(s.opdracht ? '✓ Klaar' : '✓ Opdracht geven', () => { if (!s.opdracht) zetOpdracht(soort, o); tmp.scoutBewerk = null; }, 'klein aan', 'data-blijf')}`}</div>`;
  };
  const rapport = r => {
    const pot = r.pLo != null ? `<br><span class="klein-tekst">potentie ${r.pLo}-${r.pHi}</span>` : '';
    return `<tr><td>${esc(metVoorletter(r))} <span class="muted klein-tekst">${POS_NAAM[r.pos].toLowerCase()}${r.soort === 'jeugd' ? ', talent' : ''}</span><br><span class="muted klein-tekst">"${esc(r.typering)}" · ${esc(r.scout)}</span></td>
      <td class="klein-tekst">${esc(r.club)}<br><span class="muted">${esc(r.land)}</span></td><td>${r.lft}</td><td><b>${r.kLo === r.kHi ? r.kLo : `${r.kLo}-${r.kHi}`}</b>${pot}</td><td>${geldTxt(r.prijs)}</td>
      <td>${!open ? '' : afgehaakt(r) ? '<span class="tag fouttxt">afgehaakt</span>' : O && O.id === r.id ? '<span class="tag">in gesprek</span>' : knop('Kopen', zeg(() => { tmp.scrollNaar = '.onderh'; return onderhandelScout(r.id); }), 'klein', 'data-blijf')}${knop('✕', zeg(() => { verwijderRapport(r.id); return null; }), 'klein tweede', 'data-blijf title="Rapport weggooien"')}</td></tr>`;
  };
  return `<div class="paneel"><span class="label">Scouting</span>
    <p class="muted klein-tekst">Neem een scout en een jeugdscout in dienst en zeg wat ze moeten zoeken. Elke paar weken krijg je een rapport. Hoe beter je scout, hoe preciezer zijn inschatting van de klasse: de echte klasse zie je pas als de speler bij je is.</p>
    <div class="scoutrij">${kaart('senior')}${kaart('jeugd')}</div>
    ${R.length ? `<span class="label">Rapporten van je scouts</span>${open ? '' : '<p class="muted klein-tekst">Kopen kan als het transfervenster open is (winterstop en zomer).</p>'}
      <table class="tabel trsel"><thead><tr><th>Speler</th><th>Club</th><th>Lft</th><th>Klasse (schatting)</th><th>Prijs</th><th></th></tr></thead><tbody>${R.map(rapport).join('')}</tbody></table>` : ''}</div>`;
}
