/* ===================== Overgangen tussen schermen ===================== */
// Wissel je van scherm (week → wedstrijd → gebeurtenis → eindstand), dan ligt het nieuwe scherm eerst onder een raster van
// pixelblokken die schuin van linksboven naar rechtsonder wegklappen. Kort (±0,4 s), en niet bij "minder beweging" of als
// animaties uit staan. Binnen hetzelfde scherm (elke klik tekent opnieuw) gebeurt er niks.
const SCHERMEN = new Set(['bondscoach', 'week', 'event', 'match', 'matchEnd', 'venster', 'oproep', 'seizoenEinde', 'ontwikkeling', 'toernooi', 'toernooiEinde', 'clubloos',
  'trainer', 'trainerLive', 'trainerUitslag', 'trainerSeizoen']);
const KLEUR = {match:'wedstrijd', trainerLive:'wedstrijd', event:'event', seizoenEinde:'einde', toernooiEinde:'einde'};
let vorige = null, bezig = null;

export function overgang(fase, aan = true){
  const was = vorige; vorige = fase;
  if (!aan || !was || was === fase || !SCHERMEN.has(was) || !SCHERMEN.has(fase)) return;
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (bezig) bezig.remove();
  const K = 16, R = 9, stap = 18, el = document.createElement('div');
  el.className = 'overgang ' + (KLEUR[fase] || ''); el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--k', K); el.style.setProperty('--r', R);
  let html = '';
  for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) html += `<i style="--d:${(k + r) * stap}ms"></i>`;
  el.innerHTML = html; document.body.appendChild(el); bezig = el;
  const veld = document.getElementById('veld'); if (veld){ veld.classList.remove('ov-in'); void veld.offsetWidth; veld.classList.add('ov-in'); }
  setTimeout(() => { el.remove(); if (bezig === el) bezig = null; }, (K + R) * stap + 320);
}
