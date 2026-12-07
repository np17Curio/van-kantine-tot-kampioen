import { S, waarde } from '../../core/state.js';
import { clamp, esc, geldTxt } from '../../core/utils.js';
import { vPortret } from '../portret.js';

/* ===================== Dashboard ===================== */
// Een strook bovenaan het weekscherm (en bij een gebeurtenis) met in één oogopslag hoe je ervoor staat: fitheid, moraal, focus,
// vertrouwen als kleine meters, plus je marktwaarde en je contract. Hij scrolt gewoon mee (niet vast aan de bovenkant).
// Ga je met de muis over een keuze (of tab je ernaartoe), dan bewegen de meters alvast mee: een preview van wat die keuze doet.
// De effecten staan in data-fx op de knop (zie fxAttr in core/ui.js), gelezen uit de Nederlandse ondertitel vóór het vertalen.

export const DASH_METERS = [['fit', 'Fitheid'], ['moraal', 'Moraal'], ['focus', 'Focus'], ['vert', 'Vertrouwen']];
const kleur = v => v < 35 ? 'laag' : v < 60 ? 'mid' : 'goed';

function meter(k, naam){
  const v = Math.round(clamp(S.sp[k] ?? (k === 'focus' ? 65 : 50), 0, 100));
  return `<div class="dm dm-${kleur(v)}" data-dm="${k}" data-v="${v}" title="${naam} ${v}">
    <span class="dk">${naam}</span>
    <span class="db"><i class="dv" style="width:${v}%"></i><i class="dp"></i></span>
    <b class="dn">${v}</b><span class="dd" aria-live="polite"></span></div>`;
}

export function vDashboard(){
  if (!S || !S.sp) return '';
  const sp = S.sp, w = waarde(sp), w0 = S.ss && S.ss.waarde0, d = w0 ? w - w0 : 0, zichtbaar = d && Math.abs(d) >= w0 * .02;
  const contract = sp.clubloos ? `<b>Geen club</b><span class="ds muted">vrije speler</span>`
    : `<b class="${sp.contract <= 0 ? 'fouttxt' : sp.contract === 1 ? 'geeltxt' : ''}">nog ${Math.max(sp.contract, 0)} jaar</b><span class="ds muted">${geldTxt(sp.salaris)} per jaar</span>`;
  return `<section class="dash met-portret" aria-label="Hoe je ervoor staat">${vPortret('dash')}
    <div class="dmeters">${DASH_METERS.map(([k, n]) => meter(k, n)).join('')}</div>
    <div class="dgetal" title="Wat een club ongeveer voor je moet betalen"><span class="dk">Marktwaarde</span><b>${geldTxt(w)}</b>${zichtbaar ? `<span class="ds ${d > 0 ? 'goedtxt' : 'fouttxt'}">${d > 0 ? '▲ +' : '▼ −'}${geldTxt(Math.abs(d))} dit seizoen</span>` : `<span class="ds muted">${esc('stabiel')}</span>`}</div>
    <div class="dgetal"><span class="dk">Contract</span>${contract}</div>
  </section>`;
}

// ---------- de preview bij hover ----------
// data-fx="fit:-8,focus:+8": op elke meter een spookbalk (groen erbij, rood eraf) en "62 → 70" erachter
function toon(knopEl){
  const dash = document.querySelector('.dash'); if (!dash) return;
  const fx = {}; for (const p of (knopEl.dataset.fx || '').split(',')){ const [k, n] = p.split(':'); if (k) fx[k] = (fx[k] || 0) + Number(n); }
  dash.classList.add('preview');
  for (const el of dash.querySelectorAll('[data-dm]')){
    const k = el.dataset.dm, v = Number(el.dataset.v), n = fx[k] || 0, na = clamp(v + n, 0, 100), dp = el.querySelector('.dp'), dd = el.querySelector('.dd'), dv = el.querySelector('.dv');
    el.classList.toggle('plus', na > v); el.classList.toggle('min', na < v); el.classList.toggle('stil', na === v);
    if (na > v){ dv.style.width = v + '%'; dp.style.left = v + '%'; dp.style.width = (na - v) + '%'; }
    else if (na < v){ dv.style.width = na + '%'; dp.style.left = na + '%'; dp.style.width = (v - na) + '%'; }
    else dp.style.width = '0';
    dd.textContent = na !== v ? `→ ${na}` : '';
  }
}
function wis(){
  const dash = document.querySelector('.dash.preview'); if (!dash) return;
  dash.classList.remove('preview');
  for (const el of dash.querySelectorAll('[data-dm]')){
    el.classList.remove('plus', 'min', 'stil');
    el.querySelector('.dv').style.width = el.dataset.v + '%'; el.querySelector('.dp').style.width = '0'; el.querySelector('.dd').textContent = '';
  }
}
if (typeof document !== 'undefined'){
  const over = e => { const k = e.target.closest && e.target.closest('[data-fx]'); if (k && !k.disabled) toon(k); };
  const uit = e => { const k = e.target.closest && e.target.closest('[data-fx]'); if (k && !(e.relatedTarget && k.contains(e.relatedTarget))) wis(); };
  document.addEventListener('mouseover', over); document.addEventListener('focusin', over);
  document.addEventListener('mouseout', uit); document.addEventListener('focusout', uit);
  document.addEventListener('click', wis, true); // (na een klik wordt alles opnieuw getekend)
}
