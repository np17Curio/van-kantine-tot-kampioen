import { S } from '../core/state.js';
import { clubTenue } from '../data/tenues.js';
import { instel } from './pitch.js';
import { frame, frameOp, lookVan } from './pixel/atlas.js';
import { uiterlijkVoor } from './pixel/uiterlijk.js';
import { laadLogoBron, logoBron, logoGeladen, logoOpBorst } from './pixel/clublogo.js';

/* ===================== Jouw speler, altijd in beeld ===================== */
// Een klein pixelportret van je eigen speler (in de zijbalk, en op een smal scherm ook in het dashboard), zoals hij er nu bij
// staat: het tenue van je club (zonder club: vrijetijdskleding), je kapsel, je spieren (de sportschool), je tattoos en je leeftijd
// (grijs haar, een bril, een baard: pixel/leeftijd.js gaat via uiterlijkVoor('jij|…')). Hij staat rustig te ademen (de animatie 'sta').
// vPortret geeft een leeg <canvas data-portret>; portretNaRender (core/ui.js, na elke weergave) tekent erin. Eén timer voor alle
// portretten, die vanzelf stopt als er geen portret meer in de pagina staat. Animaties uit of "minder beweging": één stilstaand frame.

const ANIM = 'sta', Z = 4; // (4× zo groot getekend: dan is het clublogo op je shirt scherp)
let timer = null, t0 = 0, laatste = '', cache = {sleutel:null, look:null, vak:null};

export function vPortret(plek = 'zij'){
  if (!S || !S.sp) return '';
  return `<canvas class="portret portret-${plek}" data-portret width="1" height="1" role="img" aria-label="Jouw speler"></canvas>`;
}

// Het uiterlijk van nu (in een cache: alleen opnieuw als er iets verandert, zoals een nieuw kapsel, club of spierniveau)
function jouwLook(){
  const sp = S.sp, sleutel = sp.uitSleutel || sp.naam, keeper = sp.pos === 'KEEPER', los = !!sp.clubloos;
  const uit = uiterlijkVoor('jij|' + sleutel, {...(sp.uiterlijk || {}), vrouw:!!sp.vrouw});
  const sl = JSON.stringify([sleutel, uit, los ? null : sp.club, keeper]);
  if (cache.sleutel !== sl){
    const look = los ? lookVan(uit, null, {kleding:'casual'}) : lookVan(uit, clubTenue(sp.club), {handschoen:keeper});
    cache = {sleutel:sl, look, vak:null};
  }
  return cache.look;
}
// Het stukje van het frame waar de speler staat (over alle frames van de animatie samen, plus een randje), één keer gemeten
function vakVan(look){
  if (cache.vak) return cache.vak;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < 4; i++){
    const f = frame(look, ANIM, i), g = f.getContext('2d'), d = g.getImageData(0, 0, f.width, f.height).data;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (d[(y * f.width + x) * 4 + 3] > 0){ if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0){ const f = frame(look, ANIM, 0); x0 = y0 = 0; x1 = f.width - 1; y1 = f.height - 1; }
  const m = 2; cache.vak = {x:Math.max(0, x0 - m), y:Math.max(0, y0 - m), w:x1 - x0 + 1 + m * 2, h:y1 - y0 + 1 + m * 2};
  return cache.vak;
}
const stil = () => { try { return instel().anim === 'uit' || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e){ return false; } };

function tekenAlles(altijd){
  const doeken = document.querySelectorAll('canvas[data-portret]');
  if (!doeken.length || !S || !S.sp){ stop(); return; }
  const look = jouwLook(), vak = vakVan(look), i = stil() ? 0 : frameOp(ANIM, (performance.now() - t0) / 1000), f = frame(look, ANIM, i);
  const cid = S.sp.clubloos ? null : S.sp.club, logo = logoBron(cid); if (!logoGeladen(cid)) laadLogoBron(cid).then(() => tekenAlles(true));
  const nu = cache.sleutel + '#' + i; if (!altijd && nu === laatste) return; laatste = nu; // (alleen tekenen als er een ander frame komt)
  for (const cv of doeken){
    if (cv.width !== vak.w * Z || cv.height !== vak.h * Z){ cv.width = vak.w * Z; cv.height = vak.h * Z; }
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    g.setTransform(Z, 0, 0, Z, 0, 0); g.clearRect(0, 0, vak.w, vak.h); g.drawImage(f, vak.x, vak.y, vak.w, vak.h, 0, 0, vak.w, vak.h);
    logoOpBorst(g, f, logo, -vak.x, -vak.y);
  }
}
function stop(){ if (timer){ clearInterval(timer); timer = null; } }

export function portretNaRender(){
  if (typeof document === 'undefined') return;
  if (!S || !S.sp || !document.querySelector('canvas[data-portret]')){ stop(); return; }
  if (!t0) t0 = performance.now();
  tekenAlles(true);
  if (stil()) stop(); else if (!timer) timer = setInterval(() => tekenAlles(false), 110); // (de animatie loopt op 3 frames per seconde; vaker kijken houdt het ritme strak)
}
