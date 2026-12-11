import { S, tmp } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { POS_NAAM } from '../../game/competitie/spelers.js';
import { metVoorletter } from '../../game/media/nieuws.js';
import { loon } from '../../game/trainer/eisen-spelers.js';
import { BOD_STAPPEN_C, accepteer, actief, aflopend, biedLager, cStatus, eisVan, icoon, jarenOver, laatGaan, oud, publiekslieveling, topBod, verkoopNu, verlengKost, zorgContract } from '../../game/trainer/contracten.js';
import { mijnSel } from '../../game/trainer/ploeg.js';
import { isSter, vensterOpen } from '../../game/trainer/transfers.js';
import { vBodKeuze } from './trainer-extra.js';

/* ===================== Trainer: de contracten van je spelers ===================== */
// Bovenaan de aflopende contracten (met de eis en je keuzes), daaronder de hele selectie: contract tot, salaris.
// zeg: fn => () => { tmp.trMelding = fn(); } (zoals in de tab Transfers); zonder zeg een eigen melding
const STATUS = {
  open:['loopt af', 'fouttxt'], verlengd:['verlengd', 'goedtxt'], weg:['vertrekt transfervrij', 'fouttxt'],
  weigert:['weigert te verlengen', 'fouttxt'], stopt:['stopt na dit seizoen', 'muted'], loopt:['', ''],
};
const pos = x => POS_NAAM[x.pos].toLowerCase();
const tags = x => `${isSter(x) ? ' <span class="tag">ster</span>' : ''}${icoon(x) ? ' <span class="tag">clubicoon</span>' : ''}${x.cAzen === S.jaar ? ' <span class="tag fouttxt">clubs azen</span>' : ''}`;

function vAflopend(x, zeg){
  const st = cStatus(x), [sl, sk] = STATUS[st];
  const kop = `<div class="rij"><b>${esc(metVoorletter(x))}</b> <span class="muted klein-tekst">${pos(x)} · ${x.lft || 25} jaar · klasse ${x.k} · nu ${geldTxt(loon(x))} per seizoen</span>${tags(x)} <span class="tag ${sk}">${sl}</span></div>`;
  if (st !== 'open'){
    const verkoop = st === 'weg' || st === 'weigert' ? (vensterOpen() ? knop('Nu nog verkopen', zeg(() => verkoopNu(x.n)), 'klein', 'data-blijf') : '<span class="muted klein-tekst">Verkopen kan als het transfervenster open is.</span>') : '';
    return `<div class="paneel">${kop}${verkoop ? `<div class="rij">${verkoop}</div>` : ''}</div>`;
  }
  const E = eisVan(x);
  const eis = E.nee
    ? `<p class="klein-tekst">Hij wil niet praten over een nieuw contract. Zijn zaakwaarnemer zoekt een andere club.</p>`
    : `<p class="klein-tekst">${E.groot ? '<b>Hij wil eerst een groot contract.</b> ' : ''}${oud(x) ? 'Op zijn leeftijd: alleen nog een eenjarig contract. ' : ''}Zijn eis: <b>${geldTxt(E.loon)}</b> per seizoen, ${E.jaren} jaar (kost ${geldTxt(verlengKost(x))} van je budget).${E.geduld === 1 && E.ronde ? ' Nog één kans.' : ''}</p>`;
  const knoppen = E.nee
    ? [E.top ? '' : knop(`Topbod: ${geldTxt(Math.round(E.loon * 1.15 / 1000) * 1000)}`, zeg(() => topBod(x.n)), 'klein', 'data-blijf')]
    : [knop('Verlengen', zeg(() => accepteer(x.n)), 'klein aan', 'data-blijf'), ...BOD_STAPPEN_C.map(([s, l]) => knop(`Bod ${l}`, zeg(() => biedLager(x.n, s)), 'klein', 'data-blijf'))];
  knoppen.push(knop(oud(x) ? 'Afscheid' : 'Laten gaan', zeg(() => laatGaan(x.n)), 'klein tweede', 'data-blijf'));
  if (vensterOpen()) knoppen.push(knop('Nu verkopen', zeg(() => verkoopNu(x.n)), 'klein', 'data-blijf'));
  const opLet = publiekslieveling(x) ? '<p class="muted klein-tekst">Een publiekslieveling: laat je hem gaan, dan reageren de fans.</p>' : '';
  return `<div class="paneel">${kop}${eis}${opLet}<div class="rij">${knoppen.join('')}</div></div>`;
}

export function vContracten(zeg){
  if (!actief()) return '';
  if (!zeg) zeg = fn => () => { tmp.cMelding = fn(); };
  const T0 = S.trainer, sel = mijnSel(); sel.forEach(zorgContract);
  const af = aflopend().sort((a, b) => b.k - a.k), m = tmp.cMelding ? `<p class="melding">${esc(tmp.cMelding)}</p>` : '';
  const rij = x => { const st = cStatus(x), [sl, sk] = STATUS[st];
    return `<tr class="${x.basis ? 'mij' : ''}"><td>${esc(metVoorletter(x))} <span class="muted klein-tekst">${pos(x)}</span>${tags(x)}</td><td>${x.lft ?? ''}</td><td><b>${x.k}</b></td><td>${geldTxt(loon(x))}</td><td>zomer ${x.contractTot}${jarenOver(x) > 1 ? ` <span class="muted klein-tekst">(${jarenOver(x)} jaar)</span>` : ''}</td><td class="klein-tekst ${sk}">${sl}</td></tr>`; };
  const totaal = sel.reduce((a, x) => a + loon(x), 0);
  return `<div class="paneel"><span class="label">Aflopende contracten · deze zomer · budget ${geldTxt(T0.budget)}</span>${m}
    <p class="klein-tekst">${af.length ? 'Verleng je niet, dan vertrekt hij aan het eind van het seizoen transfervrij. Een loonsverhoging betaal je uit je transferbudget.' : 'Er lopen deze zomer geen contracten af.'}</p>${T0.bod && vensterOpen() ? vBodKeuze(zeg) : ''}</div>
    ${af.map(x => vAflopend(x, zeg)).join('')}
    <div class="paneel"><span class="label">Contracten van je selectie · salarissen samen ${geldTxt(totaal)} per seizoen</span><table class="tabel trsel"><thead><tr><th>Speler</th><th>Lft</th><th>Klasse</th><th>Salaris</th><th>Contract tot</th><th></th></tr></thead><tbody>${sel.slice().sort((a, b) => a.contractTot - b.contractTot || b.k - a.k).map(rij).join('')}</tbody></table></div>`;
}
// Voor een badge op de tab: hoeveel aflopende contracten wachten nog op een besluit?
export const contractenBadge = () => { if (!actief()) return null; const n = aflopend().filter(x => cStatus(x) === 'open').length; return n ? String(n) : null; };
