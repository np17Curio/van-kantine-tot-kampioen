import { S } from './state.js';
import { clubTenue } from '../data/tenues.js';

/* ===================== De kleuren van je club in de UI ===================== */
// Het accent van de interface (HUD-randje, actieve tab, de rand van het dashboard, de hover van keuzes) krijgt de kleuren van
// je huidige club, zodat een transfer ook voelt als een nieuw hoofdstuk. De basis blijft paars: de club is een accent.
// Zet op <html>: --club (hoofdkleur), --club-2 (tweede kleur), --club-rgb ("r,g,b", voor rgba()), --op-club (tekst op het accent).
// Zonder club (startscherm, clubloos, trainer, eigenaar, analist, einde) gaan ze weg en geldt het standaardthema (--lamp).
// styles/clubkleur.css: de regels die deze variabelen gebruiken, en een fade van ±0,6 s als de kleur wisselt.

const PANEEL = '#2a1f5c', DIEP = '#140f33';
const rgb = h => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const meng = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
// relatieve luminantie en contrast (WCAG)
const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
// HSL (h 0-360, s en l 0-1): oplichten met behoud van de tint, zodat marineblauw helderblauw wordt en niet grijs
function hsl(h){ const [r, g, b] = rgb(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), t = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(t * 60 + 360) % 360, s, l]; }
function vanHsl([h, s, l]){ const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return hex([r, g, b].map(v => (v + m) * 255)); }
// kleurigheid: het verschil tussen het sterkste en het zwakste kanaal (zwart, wit en grijs: bijna 0)
const chroma = h => { const a = rgb(h); return Math.max(...a) - Math.min(...a); };
const neutraal = h => chroma(h) < 40;
// hoe goed een kleur werkt als accent: kleurig, en niet te donker (marine verliest van geel, rood wint van zwart)
const score = h => chroma(h) * (.45 + Math.min(1, lum(h) * 4));

// Een kleur leesbaar maken op het paarse paneel: lichter (met behoud van tint en verzadiging) tot het contrast minstens `min` is
function opPaneel(h, min = 3.6){
  if (contrast(h, PANEEL) >= min) return h;
  const [t, s, l] = hsl(h);
  for (let n = l + .04; n <= .97; n += .03){ const k = vanHsl([t, Math.min(1, s * 1.05), n]); if (contrast(k, PANEEL) >= min) return k; }
  return '#ffffff';
}
// Uit een tenue: welke kleur is het accent? De kleurigste van shirt en accent; wit/zwart alleen als er niks anders is
export function clubKleuren(tenue){
  if (!tenue || !tenue.shirt) return null;
  const sh = tenue.shirt, ac = tenue.accent || tenue.shirt;
  let hoofd, tweede;
  if (!neutraal(sh) || !neutraal(ac)){ [hoofd, tweede] = neutraal(ac) || (!neutraal(sh) && score(sh) >= score(ac)) ? [sh, ac] : [ac, sh]; }
  else { // wit en zwart (of grijs): een nette zilveren variant
    hoofd = lum(sh) > lum(ac) ? '#e6e8f0' : '#c9ccd8'; tweede = lum(sh) > lum(ac) ? '#9aa0b4' : '#e6e8f0';
  }
  // de tweede kleur: zwart wordt zilver (anders zie je hem niet op het paarse paneel)
  const t2 = tweede === hoofd ? meng(hoofd, '#ffffff', .35) : neutraal(tweede) && lum(tweede) < .2 ? '#c9ccd8' : tweede;
  const club = opPaneel(hoofd), club2 = opPaneel(t2, 2.6);
  // tekst op het accent: donker (de achtergrondkleur) of wit, wat het beste leest
  const op = contrast(club, DIEP) >= contrast(club, '#ffffff') ? DIEP : '#ffffff';
  return {club, club2, rgb:rgb(club).join(','), op, ruw:[sh, ac]};
}

// Staat er een club in beeld? Alleen als speler met een club (niet clubloos, niet als trainer/eigenaar/analist, niet aan het einde)
export function huidigeClub(){
  if (!S || !S.sp || S.sp.clubloos || S.sp.club == null) return null;
  if (S.selectie || /^(trainer|analist|eigenaar)/.test(S.fase || '') || S.fase === 'einde') return null;
  if (S.trainer && !S.trainer.gestopt) return null;
  return S.sp.club;
}

let vorige; // (de club van de vorige keer: alleen iets doen als hij verandert)
const VARS = ['--club', '--club-2', '--club-rgb', '--op-club'];
export function zetClubKleur(){
  if (typeof document === 'undefined' || !document.documentElement) return;
  const id = huidigeClub();
  if (id === vorige) return;
  const el = document.documentElement, st = el.style, was = vorige; vorige = id;
  const k = id != null ? clubKleuren(clubTenue(id)) : null;
  if (!k){ VARS.forEach(v => st.removeProperty(v)); delete el.dataset.club; return; }
  st.setProperty('--club', k.club); st.setProperty('--club-2', k.club2); st.setProperty('--club-rgb', k.rgb); st.setProperty('--op-club', k.op);
  el.dataset.club = '1';
  // van club gewisseld (niet bij het laden van een save): de HUD flitst even in de nieuwe kleuren
  if (was != null && was !== id){ el.classList.remove('clubwissel'); void el.offsetWidth; el.classList.add('clubwissel'); setTimeout(() => el.classList.remove('clubwissel'), 1400); }
}
