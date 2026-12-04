import { S, tmp } from '../../core/state.js';
import { act, keuzeKnop, knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS, DIVS } from '../../data/gegevens.js';
import { clubLogo } from '../../data/logos.js';
import { stand } from '../../game/competitie/spelers.js';
import { verderSpelen } from '../../game/nacarriere/eigenaar.js';
import { BLOKKEN, DOELEN, doelAdvies, doelPlek, huidigMoment, kiesMoment, mijnPlek } from '../../game/nacarriere/eigenaar-seizoen.js';

/* ===================== Clubeigenaar: het doel, het seizoen in blokken, de momenten ===================== */
const BLOK_NAAM = ['Eerste kwart', 'Tot de winterstop', 'Derde kwart', 'Slotfase'];

// Het doel kiezen (in het voorbereidingsscherm, boven de knop 'Speel het seizoen')
export function vDoelKeuze(){
  const adv = doelAdvies(), huidig = DOELEN[tmp.eDoel] ? tmp.eDoel : adv;
  return `<div class="paneel e-doel"><span class="label">Het doel van dit seizoen</span>
    <p class="muted klein-tekst">Spreek een ambitie uit. Hoe hoger je mikt, hoe meer de fans erin geloven en hoe groter de beloning, maar ook hoe groter de druk. Halverwege kan het spannend worden…</p>
    <div class="keuzes">${Object.entries(DOELEN).map(([id, D]) => `<button class="keuze ${huidig === id ? 'aan' : ''}" data-i="${act(() => { tmp.eDoel = id; })}" data-blijf aria-pressed="${huidig === id}"><span class="t">${D.i} ${D.n}${id === adv ? ' <span class="tag">past bij je ploeg</span>' : ''}</span><span class="s">${D.d} (doel: ${doelPlek(id) === 1 ? 'de titel' : `top ${doelPlek(id)}`})</span></button>`).join('')}</div></div>`;
}
export const gekozenDoel = () => DOELEN[tmp.eDoel] ? tmp.eDoel : doelAdvies();

// Een stukje van de stand: de top, en de clubs rond jou
function miniStand(){
  const E = S.eigenaar, t = CLUBS[E.club].t, st = stand(t), mij = st.indexOf(E.club), d = doelPlek(E.loop.doel);
  const toon = new Set([0, 1, 2, mij - 1, mij, mij + 1, st.length - 1].filter(i => i >= 0 && i < st.length));
  let vorige = -1; const rijen = [];
  for (const i of [...toon].sort((a, b) => a - b)){
    if (i > vorige + 1) rijen.push('<tr><td colspan="4" class="muted">…</td></tr>');
    const id = st[i], T = S.tab[id] || {pt:0, w:0, gl:0, v:0};
    rijen.push(`<tr class="${id === E.club ? 'mij' : ''}${i + 1 === d ? ' e-doellijn' : ''}"><td>${i + 1}</td><td>${clubLogo(id, 16)} ${esc(CLUBS[id].n)}</td><td>${T.w}-${T.gl}-${T.v}</td><td><b>${T.pt}</b></td></tr>`);
    vorige = i;
  }
  return `<table class="tabel e-stand"><thead><tr><th>#</th><th>Club</th><th>W-G-V</th><th>Pt</th></tr></thead><tbody>${rijen.join('')}</tbody></table>`;
}
// De vier blokken: wat er al gespeeld is
function blokBalk(L){
  return `<div class="e-blokken">${Array.from({length:BLOKKEN}, (_, i) => { const b = L.blokken[i];
    return `<div class="e-blok${b ? ' klaar' : i === L.blok ? ' nu' : ''}"><span class="label">${BLOK_NAAM[i]}</span>${b ? `<b>${b.w}W ${b.g}G ${b.v}V</b><span class="klein-tekst">${b.pt} pt · ${b.plek}e</span>` : '<span class="muted klein-tekst">nog te spelen</span>'}</div>`; }).join('')}</div>`;
}
const vormBalk = v => `<span class="e-vorm ${v > 0 ? 'goedtxt' : v < 0 ? 'fouttxt' : 'muted'}">vorm ${v > 0 ? '+' : v < 0 ? '−' : ''}${String(Math.abs(v)).replace('.', ',')}</span>`;
export function vEigenaarLoop(){
  const E = S.eigenaar, L = E.loop; if (!L) return '<p class="muted">Geen seizoen bezig.</p>';
  const c = CLUBS[E.club], plek = mijnPlek(), d = doelPlek(L.doel), D = DOELEN[L.doel], b = L.blokken.at(-1), M = huidigMoment();
  const opKoers = plek <= d, verschil = plek - d;
  const koers = opKoers ? `<span class="goedtxt">op koers</span>` : `<span class="${verschil > 3 ? 'fouttxt' : ''}">${verschil} ${verschil === 1 ? 'plek' : 'plekken'} te laag</span>`;
  const moment = M ? `<div class="paneel e-moment"><span class="label">${M.icoon} Jij beslist</span><h3>${esc(M.titel)}</h3><p>${esc(M.tekst)}</p>
      <div class="keuzes">${M.opties.map((o, i) => keuzeKnop(esc(o.l), esc(o.s) + (o.kost && o.kost > S.sp.geld ? ' · <b class="fouttxt">te duur</b>' : ''), () => kiesMoment(i), `data-blijf${o.kost && o.kost > S.sp.geld ? ' disabled' : ''}`)).join('')}</div></div>`
    : L.uitslag ? `<div class="paneel"><span class="label">${esc((L.momenten.at(-1) || {}).icoon || '')} ${esc((L.momenten.at(-1) || {}).titel || '')}</span><p class="melding">${esc(L.uitslag)}</p></div>` : '';
  return `<div class="verhaal"><span class="label">Eigenaar van ${esc(c.n)} · ${DIVS[c.t]} · speelronde ${Math.min(L.r, AANTAL_RONDES)} van ${AANTAL_RONDES}</span>
    <h2>${clubLogo(E.club, 30)} ${plek}e plaats</h2>
    <p>${b ? `${esc(BLOK_NAAM[L.blok - 1])}: ${b.w} gewonnen, ${b.g} gelijk, ${b.v} verloren (${b.dv}-${b.dt}). ${L.blok === 1 ? '' : b.plek < b.plekVoor ? `Je stijgt van ${b.plekVoor} naar ${b.plek}.` : b.plek > b.plekVoor ? `Je zakt van ${b.plekVoor} naar ${b.plek}.` : 'Je blijft op dezelfde plek.'}` : ''}</p>
    <p class="klein-tekst">${D.i} Doel: <b>${esc(D.n.toLowerCase())}</b> (${d === 1 ? 'de titel' : `top ${d}`}) · ${koers} · ${vormBalk(L.vorm)} · fans ${Math.round(E.fans)} · trainer ${esc(E.trainer ? E.trainer.n : '–')} · je geld ${geldTxt(S.sp.geld)}</p></div>
    ${blokBalk(L)}
    ${moment}
    <div class="paneel"><span class="label">Stand</span>${miniStand()}</div>
    ${M ? '' : knop(L.blok >= BLOKKEN ? 'Naar de afrekening' : `Verder spelen: ${BLOK_NAAM[L.blok].toLowerCase()}`, verderSpelen)}`;
}
// Het overzicht aan het eind: het doel, en de beslissingen die je nam
export function vSeizoenTerug(L){
  if (!L.doel) return '';
  const D = DOELEN[L.doel.doel];
  return `<div class="paneel"><span class="label">${D ? D.i : ''} Het doel: ${esc(D ? D.n.toLowerCase() : '')}</span>${L.doel.regels.map(r => `<p class="${L.doel.ok ? 'goedtxt' : ''}">${esc(r)}</p>`).join('')}
    ${(L.blokken || []).length ? `<p class="muted klein-tekst">${L.blokken.map((b, i) => `${BLOK_NAAM[i]}: ${b.pt} pt (${b.plek}e)`).join(' · ')}</p>` : ''}</div>
    ${(L.momenten || []).length ? `<div class="paneel"><span class="label">Jouw beslissingen</span>${L.momenten.map(m => `<p class="klein-tekst">${esc(m.icoon || '')} <b>${esc(m.titel)}</b>: ${esc(m.keuze)}</p>`).join('')}</div>` : ''}`;
}
