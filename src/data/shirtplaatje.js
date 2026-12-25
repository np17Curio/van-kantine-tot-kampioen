import { MERKEN } from './merken.js';
import { clubLogo } from './logos.js';
import { HALZEN, MOUW_ACCENT, MOUW_HALF } from './patronen.js';
import { clubTenue, clubTenues, kleurAfstand, tenuesVoor } from './tenues.js';

/* ===================== Een voetbalshirt als plaatje ===================== */
// Een scherp shirt (SVG) in het design van het tenue: het patroon, de kraag (v, rond of polo), de boorden, het merk en het echte
// clublogo op de borst. Met achter:true de rug, met naam en nummer. Voor de aanbiedingen, je selectie, de prijzenkast en het contract.
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
const helder = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114; };
const LIJF = 'M38 13Q60 25 82 13L92 18L89 46L91 108Q60 115 29 108L31 46L28 18Z', MOUW_L = 'M38 13L28 18Q15 25 6 46L25 55L31 46L30 24Z', MOUW_R = 'M82 13L92 18Q105 25 114 46L95 55L89 46L90 24Z';
// De patronen in een vak van x 29-91 en y 13-112 (het lijf)
const rij = (n, f) => Array.from({length:n}, (_, i) => f(i)).join('');
const baan = (x, w) => `<rect x="${x}" y="8" width="${w}" height="108"/>`, dwars = (y, h) => `<rect x="26" y="${y}" width="68" height="${h}"/>`;
const zaag = (y, h) => { const p = rij(9, i => `${i ? 'L' : 'M'}${26 + i * 8.5} ${y + (i % 2 ? 9 : 0)}`); return `<path d="${p}" fill="none" stroke="currentColor" stroke-width="${h}" stroke-linejoin="miter"/>`; };
const DESIGN = {
  strepen:() => baan(38, 8.6) + baan(55.7, 8.6) + baan(73.4, 8.6),
  banen:() => rij(4, i => dwars(29 + i * 22, 11)),
  helften:() => baan(60, 40),
  sjerp:() => '<path d="M28 14L48 10L95 88V112H84Z"/>',
  blokken:() => rij(9, r => rij(6, k => (r + k) % 2 ? `<rect x="${27 + k * 11}" y="${12 + r * 11.4}" width="11" height="11.4"/>` : '')),
  bies:() => '<path d="M28 14L34 14L36 46L35 112H26ZM92 14L86 14L84 46L85 112H94Z"/>',
  krijt:() => rij(8, i => baan(33 + i * 7.4, 1.5)),
  midden:() => baan(49.5, 21),
  dubbel:() => baan(44, 6) + baan(70, 6),
  borstband:() => dwars(52, 20),
  kwart:() => '<rect x="60" y="8" width="36" height="52"/><rect x="24" y="60" width="36" height="56"/>',
  punt:() => '<path d="M26 40L60 66L94 40V55L60 81L26 55Z"/>',
  ruiten:() => rij(5, r => rij(5, k => `<path d="M${32 + k * 14} ${14 + r * 23}l6 10l-6 10l-6-10z"/>`)),
  zijkant:() => '<path d="M26 14H33Q42 60 39 114H26ZM94 14H87Q78 60 81 114H94Z"/>',
  zigzag:() => zaag(54, 7) + zaag(72, 3.4),
  schouders:() => '<path d="M26 8H94V29Q60 38 26 29Z"/>',
  verloop:() => rij(7, r => rij(10, k => { const s = 1 + r * .95; return `<rect x="${31 + k * 6.6 - s / 2 + (r % 2 ? 3.3 : 0)}" y="${66 + r * 6 - s / 2}" width="${s}" height="${s}"/>`; })) + '<path d="M26 106H94V116H26Z"/>',
};
let TEL = 0;
// t = een tenue; o = {id (club, voor het logo), maat, achter, naam, nr}
export function shirtSvg(t, o = {}){
  if (!t) return '';
  const maat = o.maat || 56, a = t.shirt, b = kleurAfstand(t.accent || a, a) > 90 ? t.accent : helder(a) > 150 ? '#16171c' : '#f2f2f2', p = t.patroon || 'effen', id = 'sh' + (++TEL);
  const mL = MOUW_ACCENT.has(p) ? b : a, mR = MOUW_ACCENT.has(p) || MOUW_HALF.has(p) ? b : a, hals = HALZEN.includes(t.hals) ? t.hals : 'v', rand = '#10121b';
  const boord = (m, d) => `<path d="${d}" fill="none" stroke="${m === a ? b : a}" stroke-width="4"/>`;
  // de kraag: achter in de hals zie je de binnenkant van het shirt
  const kraag = o.achter ? `<path d="M38 13Q60 22 82 13" fill="none" stroke="${b}" stroke-width="5"/>`
    : `<path d="M39 13Q60 5 81 13L${hals === 'v' ? '60 33' : '72 23Q60 30 48 23'}Z" fill="${rand}"/><path d="M40 12Q60 6 80 12Q60 18 40 12Z" fill="${b}" opacity=".75"/>`
    + (hals === 'polo' ? `<path d="M58 24H62V42H58Z" fill="${b}"/><circle cx="60" cy="31" r="1" fill="${rand}"/><circle cx="60" cy="37" r="1" fill="${rand}"/><path d="M38 12L60 26L50 36L34 17ZM82 12L60 26L70 36L86 17Z" fill="${b}" stroke="${rand}" stroke-width="1.2" stroke-linejoin="round"/>`
      : `<path d="${hals === 'v' ? 'M38 12L60 34L82 12' : 'M38 12Q44 28 60 28Q76 28 82 12'}" fill="none" stroke="${b}" stroke-width="5" stroke-linejoin="round"/>`);
  let op = '';
  if (o.achter){
    const inkt = p === 'effen' || p === 'mouwen' ? b : helder(a) > 150 ? '#16171c' : '#ffffff', om = helder(inkt) > 150 ? '#16171c' : '#ffffff', L = `text-anchor="middle" font-family="'Arial Black',Arial,sans-serif" font-weight="900" fill="${inkt}" stroke="${om}" paint-order="stroke" stroke-linejoin="round"`;
    const naam = String(o.naam || '').toUpperCase(), fs = Math.min(9, 66 / Math.max(1, naam.length));
    op = (naam ? `<text x="60" y="38" ${L} stroke-width="1.6" font-size="${fs.toFixed(1)}">${esc(naam)}</text>` : '') + (o.nr != null && o.nr !== '' ? `<text x="60" y="80" ${L} stroke-width="3" font-size="40">${esc(o.nr)}</text>` : '');
  } else {
    const m = MERKEN[t.merk]; // het merk (rechts op de borst van de speler), in blokjes
    if (m){ const s = 2, kl = helder(a) > 150 ? '#16171c' : m.goud ? '#ffd23a' : '#ffffff', w = m.logo[0].length * s, h = m.logo.length * s;
      op += `<rect x="${44 - w / 2 - 1.5}" y="${43 - h / 2 - 1.5}" width="${w + 3}" height="${h + 3}" rx="1.5" fill="${a}"/>` + m.logo.map((r, y) => [...r].map((k, x) => k === '1' ? `<rect x="${44 - w / 2 + x * s}" y="${43 - h / 2 + y * s}" width="${s}" height="${s}" fill="${kl}"/>` : '').join('')).join(''); }
    const rl = helder(a) > 150 ? '#16171c' : '#ffffff'; // (een dun randje om het logo: ook op een shirt in dezelfde kleur goed te zien)
    if (o.id != null){ const L = clubLogo(o.id, maat >= 90 ? 40 : 30); if (L) op += L.replace(/^<svg class="logo" role="img" aria-label="[^"]*"/, `<svg x="65" y="32" style="filter:drop-shadow(0 0 .7px ${rl}) drop-shadow(0 0 .7px ${rl})"`).replace(/width="\d+" height="\d+">/, 'width="22" height="22">'); }
  }
  return `<svg class="shirtje" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${maat}" height="${maat}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${LIJF}"/></clipPath></defs>`
    + `<path d="${MOUW_L}" fill="${mL}"/><path d="${MOUW_R}" fill="${mR}"/>${boord(mL, 'M8.5 42L26 50.5')}${boord(mR, 'M111.5 42L94 50.5')}`
    + `<path d="${LIJF}" fill="${a}"/><g clip-path="url(#${id})"><g fill="${b}" color="${b}">${DESIGN[p] ? DESIGN[p]() : ''}</g>`
    // vouwen en schaduw: dan hangt het echt
    + `<path d="M76 40Q80 80 74 116H96V10Z" fill="#000" opacity=".13"/><path d="M34 50Q42 78 36 112M50 92Q56 102 54 114" fill="none" stroke="#000" stroke-width="2.4" opacity=".1" stroke-linecap="round"/><path d="M36 24Q34 60 37 100" fill="none" stroke="#fff" stroke-width="2.4" opacity=".16" stroke-linecap="round"/></g>`
    + `<path d="M92 18Q105 25 114 46L95 55Z" fill="#000" opacity=".13"/><path d="${LIJF}" fill="none" stroke="${rand}" stroke-width="2.4" stroke-linejoin="round"/><path d="${MOUW_L}" fill="none" stroke="${rand}" stroke-width="2.4" stroke-linejoin="round"/><path d="${MOUW_R}" fill="none" stroke="${rand}" stroke-width="2.4" stroke-linejoin="round"/>`
    + kraag + op + '</svg>';
}
export const clubShirt = (id, o = {}) => shirtSvg(clubTenue(id), {...o, id});
// Het shirt dat club id (eigen) of de tegenstander in wedstrijd fx ({opp, thuis, beker}) draagt, met de naam ervan in de tooltip
export const SHIRTNAAM = ['Thuisshirt', 'Uitshirt', 'Derde shirt'];
export function duelShirt(fx, id, vanMij, maat = 40){
  const t = (tenuesVoor(fx, id) || {})[vanMij ? 'wij' : 'zij'], c = vanMij ? id : fx.opp; if (!t) return '';
  const i = clubTenues(c).findIndex(x => x.shirt === t.shirt && x.accent === t.accent && x.patroon === t.patroon);
  return `<span class="duelshirt" title="${SHIRTNAAM[i] || 'Uitshirt'}">${shirtSvg(t, {id:c, maat})}</span>`;
}
