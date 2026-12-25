import { S, attr } from '../../core/state.js';
import { esc } from '../../core/utils.js';
import { shirtWaarom } from '../../game/speler/shirts.js';
import { GAME } from '../../game/speler/game-rating.js';
import { jaarTxt } from '../../game/seizoen/historie.js';
import { CLUBS } from '../../data/gegevens.js';
import { shirtSvg } from '../../data/shirtplaatje.js';
import '../../styles/prijzenkast.css';

/* ===================== Je prijzenkast: shirts, matchballen, prijzen en je cijfers in de game ===================== */
// Een wand met de geruilde shirts (in de clubkleuren), je matchballen, je prijzen (S.car.prijzen) en je cijfers in Pixel Pro Football.

// Het shirt als plaatje; het clublogo erop als de club er nog is (oude shirts zonder accentkleur: wit met zwart)
function shirtBeeld(x){
  const k = x.kleur || {}, id = CLUBS.findIndex(c => c && c.n === x.club);
  return shirtSvg({...k, shirt:k.shirt || '#f2f2f2', accent:k.accent || '#16171c'}, {id:id >= 0 ? id : null, maat:76});
}
const ICOON = p => /^Kampioen/.test(p) ? '🏆' : /Beker|Cup|League|Schaal|Supercup/i.test(p) ? '🏆' : /Gouden Bal|Topscorer|Beste|Talent|Speler van/i.test(p) ? '🏅' : /interlands|WK|EK|Wereldkampioen|Europees/i.test(p) ? '🎖️' : /cover/i.test(p) ? '🎮' : '⭐';

const MAX_SHIRTS = 24; // (de rest ligt in een doos)
export function vMijnPrijzenkast(){
  const sp = S.sp; if (!sp) return '';
  const sh = sp.shirts || [], bl = sp.ballen || [], pr = (S.car && S.car.prijzen) || [], gr = sp.gameRatings || [];
  const shirtsHtml = sh.length ? `<div class="pk-wand">${sh.slice(-MAX_SHIRTS).reverse().map(x => {
    return `<figure class="pk-shirt" title="${esc(shirtWaarom(x))}">${shirtBeeld(x)}
      <figcaption><b>${esc(x.van)}</b><span>${esc(x.club)} · ${jaarTxt(x.jaar)}</span>${shirtWaarom(x) ? `<i>${esc(shirtWaarom(x))}</i>` : ''}</figcaption></figure>`; }).join('')}</div>${sh.length > MAX_SHIRTS ? `<p class="muted klein-tekst">En nog ${sh.length - MAX_SHIRTS} oudere shirts in een doos op zolder.</p>` : ''}`
    : '<p class="muted klein-tekst">Nog geen geruilde shirts. Na een grote wedstrijd vraagt misschien iemand om het jouwe.</p>';
  const ballenHtml = bl.length ? `<div class="pk-ballen">${bl.slice(-12).reverse().map(b => `<div class="pk-bal"><span class="pk-bol">⚽</span><span><b>${b.goals} goals</b> tegen ${esc(b.tegen)}<br><span class="muted klein-tekst">${jaarTxt(b.jaar)} · ${esc(b.uitslag || '')}</span></span></div>`).join('')}</div>`
    : '<p class="muted klein-tekst">Nog geen matchbal. Daarvoor heb je een hattrick nodig.</p>';
  const prijzenHtml = pr.length ? `<div class="prijzen">${pr.map(p => `<span class="prijs">${ICOON(p)} ${esc(p)}</span>`).join('')}</div>` : '<p class="muted klein-tekst">Nog leeg. De eerste beker krijgt hier een mooi plekje.</p>';
  const gameHtml = gr.length ? `<ul class="pk-game">${gr.slice(-8).reverse().map(g => `<li><span>${jaarTxt(g.jaar)}</span><b>${g.cijfer}</b>${g.cover ? '<em>cover</em>' : ''}${g.top && g.top[0] ? `<span class="muted klein-tekst">${g.top.map(([k, v]) => `${esc(attr(k))} ${v}`).join(' · ')}</span>` : ''}</li>`).join('')}</ul>`
    : '<p class="muted klein-tekst">Je staat nog niet in de game.</p>';
  return `<div class="paneel prijzenkast"><span class="label">Mijn prijzenkast</span>
    <h4>Shirts (${sh.length})</h4>${shirtsHtml}
    <h4>Matchballen (${bl.length})</h4>${ballenHtml}
    <h4>Bekers en prijzen</h4>${prijzenHtml}
    <h4>${GAME}</h4>${gameHtml}
  </div>`;
}
