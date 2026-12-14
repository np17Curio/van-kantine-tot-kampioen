import { S, tmp } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { CLUBS, DIVS } from '../../data/gegevens.js';
import { POS_NAAM } from '../../game/competitie/spelers.js';
import { metVoorletter } from '../../game/media/nieuws.js';
import { mijnSel } from '../../game/trainer/ploeg.js';
import { vensterOpen } from '../../game/trainer/transfers.js';
import { ROL_NAAM, accepteerHuur, duurTekst, haalTerug, huurBiedingen, huurCijfer, huurVergoeding, magTerughalen, terugVanHuur, verhuurLog, verhuurd, wijsHuurAf, wisselLeenlijst } from '../../game/trainer/verhuur.js';

/* ===================== Trainer: het verhuurpaneel (tab Transfers) ===================== */
// De leenlijst, de huurbiedingen en je uitgeleende spelers (met hun cijfers en groei bij de huurclub)
const pos = x => POS_NAAM[x.pos].toLowerCase();
const rolTag = rol => `<span class="risico ${rol === 'basis' ? 'r-veilig' : 'r-gem'}">${ROL_NAAM[rol]}</span>`;
const embleem = id => { const n = (CLUBS[id] || {}).n || '?', l = n.split(/\s+/).filter(w => /^[A-Z]/.test(w)).map(w => w[0]).join('').slice(0, 3) || n[0]; return `<span class="vh-embleem" aria-hidden="true">${esc(l)}</span>`; };
const clubRegel = (id, onder) => { const c = CLUBS[id] || {n:'?', t:1, s:50};
  return `<div class="vh-club">${embleem(id)}<div><b>${esc(c.n)}</b><span class="muted klein-tekst">${esc(onder || `${DIVS[c.t] || ''} · sterkte ${c.s}`)}</span></div></div>`; };
const cijferKlas = c => { const v = parseFloat(String(c).replace(',', '.')); return isNaN(v) ? '' : v >= 7 ? ' vh-goed' : v < 6 ? ' vh-slecht' : ''; };
// Wie komt in aanmerking? Jong, of weinig speeltijd: die zetten we bovenaan als suggestie
const suggestie = x => ((x.lft || 25) <= 21 ? 3 : (x.lft || 25) <= 23 ? 2 : 0) + (x.basis ? 0 : 2) + (x.eis === 'speeltijd' || x.ontevreden > 0 ? 2 : 0) - ((x.lft || 25) >= 30 ? 2 : 0);

export function vVerhuurPaneel(){
  const T0 = S.trainer; if (!T0 || T0.o23) return '';
  // de melding na een klik hier komt in dit paneel zelf (bovenaan de tab zie je hem niet: dit paneel staat helemaal onderaan)
  const zeg = fn => () => { tmp.vhMelding = fn() || null; tmp.trMelding = null; }, vm = tmp.vhMelding ? `<p class="melding" role="status">${esc(tmp.vhMelding)}</p>` : '';
  const open = vensterOpen(), sel = mijnSel(), B = huurBiedingen().filter(b => sel.some(y => y.n === b.n && y.leenlijst)), V = verhuurd(), op = sel.filter(x => x.leenlijst);

  // ---- huurbiedingen ----
  const bod = b => {
    const x = sel.find(y => y.n === b.n); if (!x) return '';
    const verg = huurVergoeding(b, x);
    return `<div class="vh-kaart vh-bod">
      <div class="vh-boven"><div class="vh-wie"><b>${esc(metVoorletter(x))}</b><span class="muted klein-tekst">${pos(x)} · ${x.lft || 25} jaar · klasse ${x.k}</span></div>${rolTag(b.rol)}</div>
      ${clubRegel(b.club)}
      <ul class="vh-feiten">
        <li><span class="label">Duur</span><span>${duurTekst(b)}</span></li>
        <li><span class="label">Salaris</span><span>${b.loonPct ? `${b.loonPct}% betaald (${geldTxt(verg)})` : 'Betalen niets'}</span></li>
        <li><span class="label">Koopoptie</span><span>${b.koopoptie ? geldTxt(b.koopoptie) : 'Geen'}</span></li>
      </ul>
      <div class="rij vh-knoppen">${knop('Accepteren', zeg(() => accepteerHuur(b.id)), 'klein aan', 'data-blijf')}${knop('Afwijzen', zeg(() => wijsHuurAf(b.id)), 'klein tweede', 'data-blijf')}</div>
    </div>`;
  };

  // ---- uitgeleend ----
  const leen = (L, i) => {
    const x = L.speler, st = L.stats, groei = x.k - L.kStart, c = huurCijfer(L);
    const tags = [];
    if (L.bles > 0) tags.push(`<span class="tag vh-bles">${L.bles === 1 ? 'Geblesseerd: nog 1 week' : `Geblesseerd: nog ${L.bles} weken`}</span>`);
    if (st.motm) tags.push(`<span class="tag">${st.motm === 1 ? '1× man van de wedstrijd' : `${st.motm}× man van de wedstrijd`}</span>`);
    if (L.koopoptie) tags.push(`<span class="tag">Koopoptie ${geldTxt(L.koopoptie)}</span>`);
    if (L.vergoeding) tags.push(`<span class="tag">Huurvergoeding ${geldTxt(L.vergoeding)}</span>`);
    return `<div class="vh-kaart vh-leen">
      <div class="vh-boven"><div class="vh-wie"><b>${esc(metVoorletter(x))}</b><span class="muted klein-tekst">${pos(x)} · ${x.lft || 25} jaar</span></div>${rolTag(L.rol)}</div>
      ${clubRegel(L.club, duurTekst(L))}
      <div class="vh-stats">
        <div><b>${st.wed}</b><span class="label">Wed</span></div>
        <div><b>${st.min}</b><span class="label">Min</span></div>
        <div><b>${st.g}</b><span class="label">Goals</span></div>
        <div><b>${st.a}</b><span class="label">Assists</span></div>
        <div class="vh-cijfer${cijferKlas(c)}"><b>${c}</b><span class="label">Cijfer</span></div>
      </div>
      <div class="vh-groei"><span class="label">Klasse</span><span class="vh-k">${L.kStart}</span><span class="muted">→</span><span class="vh-k${groei > 0 ? ' vh-goed' : ''}">${x.k}</span>${groei > 0 ? `<span class="eff plus">+${groei}</span>` : `<span class="muted klein-tekst">${st.min >= 270 || (x.lft || 25) > 23 ? 'stabiel' : 'nog geen groei'}</span>`}</div>
      ${tags.length ? `<div class="vh-tags">${tags.join('')}</div>` : ''}
      ${magTerughalen(L) ? `<div class="rij vh-knoppen">${knop('Terughalen', zeg(() => haalTerug(i)), 'klein', 'data-blijf title="Haal hem nu terug naar je selectie"')}</div>` : ''}
    </div>`;
  };

  // ---- de leenlijst: wie staat erop, en suggesties ----
  const rest = sel.filter(x => !x.leenlijst).sort((a, b) => suggestie(b) - suggestie(a) || (a.lft || 25) - (b.lft || 25));
  const alle = tmp.vhAlle, toon = op.concat(alle ? rest : rest.filter(x => suggestie(x) >= 3).slice(0, 6));
  const rij = x => {
    const lbl = [];
    if ((x.lft || 25) <= 21) lbl.push('<span class="tag vh-talent">talent</span>');
    if (x.eis === 'speeltijd' || x.ontevreden > 0) lbl.push('<span class="tag">wil spelen</span>');
    if (!x.basis) lbl.push('<span class="tag">bank</span>');
    return `<div class="vh-rij${x.leenlijst ? ' vh-op' : ''}">
      <div class="vh-wie"><b>${esc(metVoorletter(x))}</b><span class="muted klein-tekst">${pos(x)} · ${x.lft || 25} jaar · klasse ${x.k}</span></div>
      <div class="vh-tags">${lbl.join('')}</div>
      ${knop(x.leenlijst ? 'Van de leenlijst' : 'Op de leenlijst', zeg(() => wisselLeenlijst(x.n)), x.leenlijst ? 'klein actief' : 'klein', 'data-blijf')}
    </div>`;
  };

  const terug = terugVanHuur().filter(r => r.jaar >= S.jaar - 1).slice(0, 3), berichten = verhuurLog().slice(0, 4);
  return `<div class="paneel verhuur">
    <div class="vh-kop"><span class="label">Verhuur</span>
      <div class="vh-tellers"><span class="tag">Leenlijst <b>${op.length}</b></span><span class="tag">Uitgeleend <b>${V.length}</b></span>${B.length ? `<span class="tag vh-nieuw">Biedingen <b>${B.length}</b></span>` : ''}</div></div>${vm}
    <p class="muted klein-tekst">${open ? 'Het transfervenster is open: clubs kunnen een huurbod doen op spelers op je leenlijst.' : 'Zet spelers op de leenlijst. Zodra het transfervenster opengaat (winterstop en zomer), doen clubs een huurbod.'} Een jonge speler die veel speelt, groeit. Wie op de bank zit niet.</p>
    ${B.length ? `<span class="label">Huurbiedingen</span><div class="vh-grid">${B.map(bod).join('')}</div>` : ''}
    ${V.length ? `<span class="label">Uitgeleend</span><div class="vh-grid">${V.map(leen).join('')}</div>` : ''}
    <span class="label">Leenlijst</span>
    ${toon.length ? `<div class="vh-lijst">${toon.map(rij).join('')}</div>` : '<p class="muted klein-tekst">Geen spelers op de leenlijst.</p>'}
    ${rest.length ? `<div class="rij">${knop(alle ? 'Alleen suggesties' : 'Toon de hele selectie', () => { tmp.vhAlle = !alle; }, 'klein tweede', 'data-blijf')}</div>` : ''}
    ${terug.length ? `<span class="label">Terug van huur</span><ul class="vh-terug">${terug.map(r => `<li><b>${esc(metVoorletter(r))}</b><span class="muted klein-tekst">${r.verkocht ? `verkocht aan ${esc(CLUBS[r.club].n)} (koopoptie ${geldTxt(r.verkocht)})` : `${esc(CLUBS[r.club].n)} · ${r.wed} wed · ${r.g} G · ${r.a} A · cijfer ${r.cijfer} · klasse ${r.kVan} → ${r.kNaar}`}</span></li>`).join('')}</ul>` : ''}
    ${berichten.length ? `<span class="label">Laatste berichten</span><ul class="vh-log">${berichten.map(b => `<li><span class="muted klein-tekst">wk ${b.w}</span><span class="klein-tekst">${esc(b.t)}</span></li>`).join('')}</ul>` : ''}
  </div>`;
}
