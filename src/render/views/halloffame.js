import { S, tmp } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { clubTenue } from '../../data/tenues.js';
import { frame, lookVan } from '../pixel/atlas.js';
import { hashGetal, uiterlijkVoor } from '../pixel/uiterlijk.js';
import { HOF_MAX, POS_KORT, hofClubs, hofLijst, hofVolgende } from '../../game/seizoen/halloffame.js';
import '../../styles/halloffame.css';

/* ===================== Hall of fame (scherm) ===================== */
// vHallOfFame(clubId): de tien grootste legendes van een club, met een pixelportretje, hun jaren, wedstrijden, goals, assists,
// prijzen en de legendescore; jij staat ertussen (gemarkeerd) zodra je er gespeeld hebt, met wat je nog nodig hebt om te stijgen.

// Een pixelportret als data-URL (in de cache): het hoofd en bovenlijf uit het eerste frame van 'sta', 2× vergroot.
// Oude legendes zijn grijs (de leeftijd gaat via uit.leeftijd in lookVan). Zonder canvas (node) geeft het null.
const PORTRET = new Map();
function portretURL(sleutel, maak){
  if (PORTRET.has(sleutel)) return PORTRET.get(sleutel);
  let url = null;
  try {
    const f = frame(maak(), 'sta', 0), g = f.getContext('2d'), d = g.getImageData(0, 0, f.width, f.height).data;
    let x0 = 1e9, y0 = 1e9, x1 = -1;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (d[(y * f.width + x) * 4 + 3] > 0){ if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
    if (x1 >= 0){
      const w = x1 - x0 + 3, h = Math.min(f.height - y0 + 1, Math.round(w * 1.05)), Z = 2, cv = document.createElement('canvas');
      cv.width = w * Z; cv.height = h * Z; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      c.drawImage(f, x0 - 1, y0 - 1, w, h, 0, 0, w * Z, h * Z); url = cv.toDataURL();
    }
  } catch (e){ url = null; }
  PORTRET.set(sleutel, url); if (PORTRET.size > 300) PORTRET.delete(PORTRET.keys().next().value);
  return url;
}
function legendePortret(x, id){
  const sl = x.jij ? 'jij|' + (S.sp.uitSleutel || S.sp.naam) : x.sleutel;
  return portretURL(sl + '|' + id + (x.jij ? '|' + JSON.stringify(S.sp.uiterlijk || {}) + (S.sp.leeftijd || '') : ''), () => {
    const uit = x.jij ? uiterlijkVoor(sl, {...(S.sp.uiterlijk || {}), vrouw:!!S.sp.vrouw}) : {...uiterlijkVoor(sl), leeftijd:x.leeftijd, ouderZaad:hashGetal('ouder|' + sl)};
    return lookVan(uit, clubTenue(id), {handschoen:x.pos === 'KEEPER'});
  });
}

const jaren = x => `${x.j0}–${x.j1 == null ? 'nu' : x.j1}`;
function rij(x, i, id, max){
  const url = legendePortret(x, id), breed = Math.max(4, Math.round(x.score / max * 100));
  const medaille = i === 0 ? 'goud' : i === 1 ? 'zilver' : i === 2 ? 'brons' : '';
  return `<li class="hof-rij${x.jij ? ' jij' : ''}${medaille ? ' ' + medaille : ''}">
    <span class="hof-nr">${i + 1}</span>
    <span class="hof-foto">${url ? `<img src="${url}" alt="" loading="lazy">` : `<span class="hof-leeg" aria-hidden="true">${x.jij ? '★' : '⚽'}</span>`}</span>
    <span class="hof-wie"><b>${esc(x.n)}</b>${x.jij ? ' <span class="tag omhoog">Jij</span>' : ''}${x.legende ? ' <span class="hof-ster" title="Clublegende">★</span>' : ''}
      <span class="hof-sub muted">${POS_KORT[x.pos] || esc(x.pos || '')} · ${jaren(x)}</span></span>
    <span class="hof-cijfers"><span title="Wedstrijden">${x.wed} wed</span><span title="Goals">⚽ ${x.g}</span><span title="Assists">🅰️ ${x.a}</span><span title="Prijzen">🏆 ${x.prijzen}</span></span>
    <span class="hof-score" title="Legendescore"><b>${x.score}</b><span class="hof-balk"><i style="width:${breed}%"></i></span></span>
  </li>`;
}

export function vHallOfFame(clubId){
  if (!S || !S.sp) return '';
  const clubs = hofClubs(), id = clubId ?? (clubs.includes(tmp.hofClub) ? tmp.hofClub : clubs[0] ?? S.sp.club);
  const c = CLUBS[id]; if (!c) return '';
  let h; try { h = hofLijst(id); } catch (e){ console.error('hall of fame', e); return ''; }
  const max = Math.max(1, ...h.lijst.map(x => x.score), h.jij ? h.jij.score : 0);
  const kies = clubs.length > 1 && clubId == null ? `<div class="rij hof-clubs">${clubs.map(k => knop(esc(CLUBS[k].n), () => { tmp.hofClub = k; }, 'klein' + (k === id ? ' aan' : ''), 'data-blijf')).join('')}</div>` : '';
  const volg = h.jij ? hofVolgende(id) : null;
  const buiten = h.jij && h.rang > HOF_MAX ? `<ol class="hof-lijst hof-buiten" start="${h.rang}">${rij(h.jij, h.rang - 1, id, max)}</ol>` : '';
  const voet = volg ? `<p class="hof-volg${volg.rang === 1 ? ' top' : ''}">${esc(volg.tekst)}</p>` : `<p class="muted klein-tekst">Speel bij ${esc(c.n)} en verdien je plek tussen de legendes.</p>`;
  return `<section class="hof paneel" aria-label="Hall of fame van ${esc(c.n)}">
    <div class="hof-kop"><span class="label">Hall of fame</span><h3>🏛️ ${esc(c.n)}</h3><span class="muted klein-tekst">De ${HOF_MAX} grootste spelers uit de clubgeschiedenis</span></div>
    ${kies}
    <ol class="hof-lijst">${h.lijst.map((x, i) => rij(x, i, id, max)).join('')}</ol>${buiten}
    ${voet}
  </section>`;
}
