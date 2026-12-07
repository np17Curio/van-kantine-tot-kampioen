import { esc } from '../../core/utils.js';
import { CLUBS, DIVS } from '../../data/gegevens.js';
import { clubTenue } from '../../data/tenues.js';
import { huidigeClub } from '../../core/clubkleur.js';

/* ===================== Clubbanner ===================== */
// Een smalle pixelbanner bovenaan het weekscherm in het tenue van je club (het patroon van het shirt als blokjes),
// met de naam van de club en de divisie. Leeg zonder club.
function patroon(t){
  const a = t.shirt, b = t.accent || t.shirt;
  switch (t.patroon){
    case 'strepen': return `repeating-linear-gradient(90deg,${a} 0 12px,${b} 12px 24px)`;
    case 'banen': return `repeating-linear-gradient(0deg,${a} 0 6px,${b} 6px 12px)`;
    case 'helften': return `linear-gradient(90deg,${a} 0 50%,${b} 50% 100%)`;
    case 'sjerp': return `linear-gradient(115deg,${a} 0 42%,${b} 42% 58%,${a} 58% 100%)`;
    case 'blokken': return `repeating-conic-gradient(${a} 0 25%,${b} 0 50%) 0 0/16px 16px`;
    case 'bies': return `linear-gradient(0deg,${a} 0 70%,${b} 70% 100%)`;
    default: return `linear-gradient(90deg,${a},${a})`;
  }
}
export function vClubBanner(){
  const id = huidigeClub(); if (id == null || !CLUBS[id]) return '';
  const c = CLUBS[id], t = clubTenue(id);
  return `<div class="clubbanner" aria-hidden="true"><span class="cb-vlag" style="background:${patroon(t)}"></span><span class="cb-naam">${esc(c.n)}</span>${DIVS[c.t] ? `<span class="cb-div">${esc(DIVS[c.t])}</span>` : ''}<span class="cb-vlag cb-rechts" style="background:${patroon(t)}"></span></div>`;
}
