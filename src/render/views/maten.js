import { S } from '../../core/state.js';
import { knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { clubTenue } from '../../data/tenues.js';
import { frame, lookVan } from '../pixel/atlas.js';
import { hashGetal, uiterlijkVoor } from '../pixel/uiterlijk.js';
import { bandLabel } from '../../game/team/kleedkamer.js';
import { POS_NAAM, accepteerMaat, clubVan, isActief, maten, naamVan, samen, waarNu, weigerMaat } from '../../game/team/maten.js';
import '../../styles/maten.css';

/* ===================== Je maten (scherm) ===================== */
// vMaten(): per vaste teamgenoot een kaartje met een pixelportret, waar hij nu is, jullie band en een korte tijdlijn van zijn leven.
// vMatenTrainer(): als jij trainer bent, het aanbod van een maat (als speler of als assistent) met twee knoppen.

const PORTRET = new Map();
function portret(m){
  const club = clubVan(m), sl = `maat|${m.n}|${m.voor}`, sleutel = `${sl}|${club ?? '-'}|${m.lft}|${isActief(m) ? 'a' : 'g'}`;
  if (PORTRET.has(sleutel)) return PORTRET.get(sleutel);
  let url = null;
  try {
    const uit = {...uiterlijkVoor(sl), leeftijd:m.lft, ouderZaad:hashGetal('ouder|' + sl)};
    const f = frame(lookVan(uit, club != null ? clubTenue(club) : null, {kleding:isActief(m) ? 'tenue' : 'casual', handschoen:isActief(m) && m.pos === 'K'}), 'sta', 0);
    const g = f.getContext('2d'), d = g.getImageData(0, 0, f.width, f.height).data;
    let x0 = 1e9, y0 = 1e9, x1 = -1;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (d[(y * f.width + x) * 4 + 3] > 0){ if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
    if (x1 >= 0){
      const w = x1 - x0 + 3, h = Math.min(f.height - y0 + 1, Math.round(w * 1.05)), Z = 2, cv = document.createElement('canvas');
      cv.width = w * Z; cv.height = h * Z; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      c.drawImage(f, x0 - 1, y0 - 1, w, h, 0, 0, w * Z, h * Z); url = cv.toDataURL();
    }
  } catch (e){ url = null; }
  PORTRET.set(sleutel, url); if (PORTRET.size > 60) PORTRET.delete(PORTRET.keys().next().value);
  return url;
}

function kaart(m){
  const url = portret(m), [bl, cls] = bandLabel(m.band ?? 50), nu = waarNu(m);
  const tags = [samen(m) ? '<span class="tag omhoog">Teamgenoot</span>' : '', !isActief(m) ? '<span class="tag">Gestopt</span>' : '', m.getrouwd ? '<span class="tag">💍 Getrouwd</span>' : '',
    m.kinderen ? `<span class="tag">👶 ${m.kinderen}</span>` : ''].join('');
  const tijd = m.hist.slice(-5).reverse().map(x => `<li><span class="mt-jaar">${x.jaar}</span>${esc(x.t)}</li>`).join('');
  return `<article class="mt-kaart${samen(m) ? ' mt-samen' : ''}${isActief(m) ? '' : ' mt-gestopt'}">
    <div class="mt-kop">
      <span class="mt-foto">${url ? `<img src="${url}" alt="">` : '<span class="mt-leeg" aria-hidden="true">⚽</span>'}</span>
      <div class="mt-wie"><b>${esc(naamVan(m))}</b><span class="muted klein-tekst">${POS_NAAM[m.pos] || ''} · ${m.lft} jaar${isActief(m) ? ` · klasse ${m.k}` : ''}</span>
        <span class="mt-nu">${esc(nu)}</span></div>
    </div>
    <div class="rij mt-tags"><span class="risico ${cls}">Band ${Math.round(m.band ?? 50)} · ${bl}</span>${tags}</div>
    ${tijd ? `<ol class="mt-tijd">${tijd}</ol>` : ''}
  </article>`;
}

export function vMaten(){
  if (!S || !S.sp) return '';
  let M = null; try { M = maten(); } catch (e){ M = null; }
  if (!M || !M.lijst.length) return '';
  const tegen = M.tegen && M.tegen.jaar === S.jaar && M.tegen.ronde === S.ronde ? M.lijst.filter(m => M.tegen.namen.includes(m.id)) : [];
  const melding = tegen.length ? `<p class="melding">⚔️ Deze week speel je tegen ${tegen.map(m => `<b>${esc(naamVan(m))}</b>`).join(' en ')} (${esc(CLUBS[M.tegen.opp] ? CLUBS[M.tegen.opp].n : '')}).</p>` : '';
  return `<section class="paneel maten"><span class="label">Je maten</span>
    <p class="muted klein-tekst">De teamgenoten met wie het bij je eerste club meteen klikte. Je volgt ze je hele carrière: waar ze spelen, wat ze meemaken en waar je ze weer tegenkomt.</p>
    ${melding}<div class="mt-kaarten">${M.lijst.map(kaart).join('')}</div></section>`;
}

// Als jij trainer bent: een maat die bij je wil komen (speler) of je assistent wil worden
export function vMatenTrainer(){
  const M = S && S.maten; if (!M || !S.trainer || !M.aanbod) return '';
  const m = M.lijst.find(x => x.id === M.aanbod.id); if (!m) return '';
  const speler = M.aanbod.soort === 'speler';
  return `<section class="paneel maten"><span class="label">Een oude maat klopt aan</span>${kaart(m)}
    <p>${speler ? `${esc(naamVan(m))} (${m.lft}, klasse ${m.k}) wil transfervrij bij je komen spelen.` : `${esc(naamVan(m))} wil je assistent-trainer worden.`}</p>
    <div class="rij">${knop(speler ? 'Contracteren' : 'Aannemen als assistent', () => { accepteerMaat(); }, 'klein', 'data-blijf')}
      ${knop('Nee, bedankt', () => weigerMaat(), 'klein', 'data-blijf')}</div></section>`;
}
