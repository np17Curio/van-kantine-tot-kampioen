import { S, tmp } from '../../core/state.js';
import { pa } from '../../core/geslacht.js';
import { contactBand, isContact } from '../../game/telefoon-contact.js';
import { clamp, esc, geldTxt } from '../../core/utils.js';
import { keuzeKnop, knop } from '../../core/ui.js';
import { kindLeeftijd } from '../../game/prive/gezin.js';
import { bandTekst, belKind, bezoekGroep, bezoekKind, bezoekMetWedstrijd, bezoekPrijs, kindIcoon, kindInfo, kinderenDichtbij, laatOverkomen, overkomPrijs,
  tijdSamen, tijdSamenAlle, waaromNiet, waarTekst, mogelijkeOuders, zetOuderZelf } from '../../game/prive/kinderen.js';
import '../../styles/kinderen.css';

/* ===================== Je kinderen (Privé-tabblad) ===================== */
// Per kind: waar het woont, een relatiebalk (pixelstijl zoals de gevoelensmeter) en de knoppen die nu kunnen.
// tussen: extra html onder de lijst (de hoofdsessie geeft vKindVoetbal(kinds, w) mee uit week.js).

const klasse = v => v >= 70 ? 'kb-goed' : v >= 40 ? 'kb-gem' : 'kb-slecht';
const uit = reden => `data-blijf ${reden ? `disabled title="${esc(reden)}"` : ''}`;
const sub = (effect, reden) => reden ? reden : effect;

export function vKindBalk(k){
  const i = kindInfo(k), v = clamp(Math.round(i.band), 0, 100), n = esc(k.naam);
  return `<div class="kb-rij ${klasse(v)}" title="${n} ${v}">
    <span class="kb-balk" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="Band met ${n}"><i style="width:${v}%"></i></span>
    <b class="kb-getal">${v}</b><span class="kb-tekst">${esc(bandTekst(v, k))}</span></div>`;
}

function vKind(k){
  const i = kindInfo(k), n = esc(k.naam), lft = kindLeeftijd(k);
  const rS = waaromNiet(k, 'samen'), rB = waaromNiet(k, 'bel'), rV = waaromNiet(k, 'bezoek'), rO = waaromNiet(k, 'overkomen');
  const knoppen = [];
  if (i.bijJou || i.zelfdeLand) knoppen.push(keuzeKnop(`Tijd met ${n}`, sub(i.bijJou ? 'band +4 · moraal +5 · focus +2' : 'band +7 · moraal +5 · focus +2', rS), () => tijdSamen(k.naam), uit(rS)));
  if (!i.bijJou) knoppen.push(keuzeKnop(lft < 2 ? `Videobellen met ${esc(i.ouder || 'de andere ouder')}` : `${n} bellen`, sub(lft < 2 ? 'band +1' : 'band +3 · moraal +1', rB), () => belKind(k.naam), uit(rB)));
  if (!i.bijJou && !i.zelfdeLand){
    const groep = rV ? [k] : bezoekGroep(k), met = groep.length > 1 ? ` (ook ${groep.slice(1).map(x => esc(x.naam)).join(' en ')})` : '';
    knoppen.push(keuzeKnop(`Naar ${esc(i.land)} vliegen${met} · ${geldTxt(bezoekPrijs(k))}`, sub(`band +14 · moraal +6 · fitheid −6 · focus −4${bezoekMetWedstrijd() ? ' · je mist een training: vertrouwen −6' : ''}`, rV), () => bezoekKind(k.naam), uit(rV)));
    knoppen.push(keuzeKnop(`${n} laten overkomen · ${geldTxt(overkomPrijs(k))}`, sub('band +12 · moraal +6 · alleen in de vakantie', rO), () => laatOverkomen(k.naam), uit(rO)));
  }
  const gedaan = ((S.week && S.week.kids) || {})[k.naam];
  return `<div class="kk-kind">
    <p class="kk-kop"><span class="kk-icoon" aria-hidden="true">${kindIcoon(k)}</span><b>${n}</b> <span class="muted">· ${lft} jaar · ${esc(waarTekst(k))}${i.afstand === 'buitenland' ? ' 🌍' : ''}</span></p>
    ${vOuder(k)}${vKindBalk(k)}
    ${gedaan ? `<p class="muted klein-tekst">Deze week al contact gehad.</p>` : ''}
    <div class="keuzes">${knoppen.join('')}</div></div>`;
}

// Wie de andere ouder is (je partner, je ex of iemand van een affaire), jullie band en een knop om te appen
function vOuder(k){
  const o = k.ouder;
  // onbekend (oude opslag): zelf kiezen wie de andere ouder is
  if (!o){ const l = mogelijkeOuders(); return `<p class="kk-ouder muted klein-tekst">${pa.Vader}: <b>onbekend</b>${l.length ? ` · wie is het? ${l.slice(0, 6).map(n => knop(esc(n), () => zetOuderZelf(k.naam, n), 'klein kk-app', 'data-blijf')).join(' ')}` : ''}</p>`; }
  const sp = S.sp, r = sp.relatie, wie = r && !r.uit && r.naam === o ? (r.getrouwd ? `je ${pa.man}` : `je ${pa.vriend}`) : (sp.exen || []).includes(o) ? 'je ex' : 'jullie hadden een affaire';
  const b = contactBand(o), app = isContact(o) ? knop('💬 Appen', () => { tmp.telefoon = true; tmp.telChat = o; }, 'klein kk-app') : '';
  return `<p class="kk-ouder muted klein-tekst">${pa.Vader}: <b>${esc(o)}</b> · ${esc(wie)}${b != null ? ` · jullie band ${b}` : ''} ${app}</p>`;
}

export function vKinderen(tussen = ''){
  const kinds = (S.sp && S.sp.kinderen) || []; if (!kinds.length) return '';
  const dicht = kinderenDichtbij();
  const alle = kinds.length > 1 && dicht.length > 1 ? `<div class="keuzes">${keuzeKnop('Tijd met je kinderen', `${dicht.map(k => esc(k.naam)).join(', ')} · band +7 · moraal +5 · focus +2`, tijdSamenAlle, 'data-blijf')}</div>` : '';
  return `<span class="label winkelkop">Je kinderen</span>
    <p class="muted klein-tekst">Eén keer per week per kind. Woont een kind ver weg, dan zakt jullie band sneller: bel of ga langs.</p>
    <div class="kk">${kinds.map(vKind).join('')}</div>${alle}${tussen}`;
}
