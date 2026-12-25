import { esc } from '../../core/utils.js';
import { CLUBS, DIVS } from '../../data/gegevens.js';
import { clubShirt } from '../../data/shirtplaatje.js';
import { huidigeClub } from '../../core/clubkleur.js';

/* ===================== Clubbanner ===================== */
// Een smalle pixelbanner bovenaan het weekscherm met het shirt van je club,
// met de naam van de club en de divisie. Leeg zonder club.
export function vClubBanner(){
  const id = huidigeClub(); if (id == null || !CLUBS[id]) return '';
  const c = CLUBS[id], shirtje = clubShirt(id, {maat:34});
  return `<div class="clubbanner" aria-hidden="true">${shirtje}<span class="cb-naam">${esc(c.n)}</span>${DIVS[c.t] ? `<span class="cb-div">${esc(DIVS[c.t])}</span>` : ''}<span class="cb-rechts">${shirtje}</span></div>`;
}
