import { esc } from '../../core/utils.js';
import { lopendeZaken } from '../../game/lopend.js';
import { blok } from './sjablonen.js';

/* ===================== Lopende zaken (weekoverzicht) ===================== */
// Een klein lijstje van alles wat nog loopt (game/lopend.js). Wat aandacht vraagt bovenaan; meer dan 4 regels: de rest ingeklapt
const ZICHTBAAR = 4;
const rij = x => `<li class="lz-rij${x.soort === 'let op' ? ' lz-letop' : x.soort === 'goed' ? ' lz-goed' : ''}"><span class="lz-i">${x.i}</span><span class="lz-t">${esc(x.t)}</span>${x.d ? `<span class="tag lz-d">${esc(x.d)}</span>` : ''}</li>`;
const lijst = l => `<ul class="lz-lijst">${l.map(rij).join('')}</ul>`;

export function vLopend(){
  let l; try { l = lopendeZaken(); } catch (e){ return ''; }
  if (!l.length) return '';
  l = [...l.filter(x => x.soort === 'let op'), ...l.filter(x => x.soort !== 'let op')];
  const kort = l.length <= ZICHTBAAR + 1; // (één regel inklappen heeft geen zin)
  return blok({label:`Lopende zaken · ${l.length}`, cls:'lz-blok', sleutel:'lopend',
    inhoud:lijst(kort ? l : l.slice(0, ZICHTBAAR)), meer:kort ? '' : lijst(l.slice(ZICHTBAAR)), meerLabel:`nog ${l.length - ZICHTBAAR} ▾`});
}
