import { S } from '../../core/state.js';
import { esc } from '../../core/utils.js';
import { dates, liefdesBijwerken, wekenTussen } from '../../game/prive/dates.js';
import { meer } from './sjablonen.js';

/* ===================== Liefdesgeschiedenis (Privé-tabblad) ===================== */
// Met wie had je allemaal een relatie, een affaire of een flirt (game/prive/dates.js), de nieuwste bovenaan.
// Per persoon: hoe lang, wanneer, hoe het eindigde, hoeveel dates en of jullie samen kinderen hebben.
// Daaronder (ingeklapt) al je losse dates.
const SOORT = {relatie:['❤️', 'Relatie'], affaire:['🔥', 'Affaire'], flirt:['😏', 'Flirt']};
const SOORT_DATE = {eerste:['💐', 'Eerste date'], partner:['❤️', 'Met je partner'], stiekem:['🤫', 'Stiekem']};
const HOE = {'uit elkaar':'Uit elkaar', gescheiden:'Gescheiden', 'werd je partner':'Werd je partner', voorbij:'Voorbij'};

const seizoen = j => `${j}/${String((j + 1) % 100).padStart(2, '0')}`;
const wanneer = d => d && d.jaar != null ? `${seizoen(d.jaar)} wk ${d.ronde + 1}` : '';
const duur = w => w == null ? '' : w < 1 ? 'minder dan een week' : w === 1 ? '1 week' : w < 60 ? `${w} weken` : `${Math.round(w / 38 * 10) / 10} jaar`;

export function vDateHistorie(){
  const l = liefdesBijwerken(), ds = dates();
  if (!l.length && !ds.length) return '';
  const kids = S.sp.kinderen || [];
  const tel = s => l.filter(x => x.soort === s).length;
  const rijen = l.slice().reverse().map(x => {
    const [ic, s] = x.soort === 'relatie' && x.getrouwd ? ['💍', 'Getrouwd'] : SOORT[x.soort] || ['💞', ''];
    const loopt = !x.eind, w = wekenTussen(x.start, loopt ? {jaar:S.jaar, ronde:S.ronde} : x.eind);
    const periode = x.start ? `${wanneer(x.start)} – ${loopt ? 'nu' : wanneer(x.eind) || '?'}` : '';
    const nDates = ds.filter(d => d.wie === x.naam).length, k = kids.filter(c => c.ouder === x.naam).map(c => esc(c.naam));
    const info = [s + (x.soort !== 'relatie' && x.metPartner ? ' (naast je relatie)' : ''), duur(w), loopt ? 'nu' : HOE[x.hoe] || '', nDates ? `${nDates} ${nDates === 1 ? 'date' : 'dates'}` : '', k.length ? `samen ${k.join(' en ')}` : ''].filter(Boolean);
    return `<li class="dh-rij${loopt ? ' dh-nu' : ''}"><span class="dh-ic" title="${s}">${ic}</span><span><b>${esc(x.naam)}</b> <small class="muted">${periode}</small><br><span class="muted klein-tekst">${info.map(esc).join(' · ')}</span></span></li>`;
  }).join('');
  const dateRijen = ds.slice().reverse().map(d => {
    const [ic, s] = SOORT_DATE[d.soort] || ['📅', 'Date'];
    return `<li class="dh-rij"><span class="dh-ic" title="${s}">${ic}</span><span><b>${esc(d.wie)}</b> · ${esc(d.wat)} <small class="muted">${seizoen(d.jaar)} · week ${d.ronde + 1}</small>${d.uit ? `<br><span class="muted klein-tekst">${esc(d.uit)}</span>` : ''}</span></li>`;
  }).join('');
  const kop = [tel('relatie') && `${tel('relatie')} ${tel('relatie') === 1 ? 'relatie' : 'relaties'}`, tel('affaire') && `${tel('affaire')} ${tel('affaire') === 1 ? 'affaire' : 'affaires'}`, tel('flirt') && `${tel('flirt')} ${tel('flirt') === 1 ? 'flirt' : 'flirts'}`].filter(Boolean).join(', ');
  return meer('liefdesleven', `💞 Je liefdesleven${kop ? ' · ' + kop : ''}`,
    (rijen ? `<ul class="dh-lijst">${rijen}</ul>` : '')
    + (dateRijen ? meer('datehistorie', `📖 Al je dates (${ds.length})`, `<ul class="dh-lijst">${dateRijen}</ul>`) : ''));
}
