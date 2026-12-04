import { S, tmp } from '../core/state.js';
import { esc } from '../core/utils.js';
import { muziekAan, muziekVolume } from '../core/muziek.js';
import { attrNaam } from '../data/gegevens.js';
import { clubTenue } from '../data/tenues.js';
import { instel, openAnims, ploegen } from './pitch.js';
import { frame, lookVan } from './pixel/atlas.js';
import { spierVan } from './pixel/rig.js';
import { uiterlijkVoor } from './pixel/uiterlijk.js';

/* ===================== Pop-up bij groei ===================== */
// Gaat een eigenschap omhoog of word je gespierder (de wachtrij tmp.groei, gevuld door game/speler/groei-melding.js),
// dan verschijnt kort een kaartje: het oude getal springt om naar het nieuwe, met een flits, sterretjes en een bliepje.
// Een nieuw spierniveau laat je speler zonder shirt zien, voor en na. Alles van één klik staat in één pop-up.
// Hij speelt pas na de trainingsanimatie (core/ui.js) en niet tijdens een wedstrijd of het simuleren.
// Klikken (ook ernaast) of Esc sluit hem; het spel eronder blijft gewoon bruikbaar.

export const SPIER_ZIN = ['', 'Je ziet het in de spiegel: je wordt steviger.', 'Je armen worden breder en je buikspieren zijn te zien!', 'Een sixpack en een brede borst: je bent een beer geworden.']; // (dezelfde zinnen als game/week.js: gym)
const SPIER_NAAM = ['Gewoon', 'Steviger', 'Gespierd', 'Beer'];

let WACHT = null, OPEN = null, opnieuw = 0;
const rustig = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const sceneOpen = () => !!document.querySelector('body > .cutscene:not(.uit)');
// (een wedstrijd bezig, of de laatste actie wordt op het eindscherm nog uitgespeeld)
let eindSinds = 0; // (op het eindscherm hooguit 6 seconden wachten)
const wedstrijdBezig = () => { if (S.fase === 'match') return true;
  if (!(S.fase === 'matchEnd' && S.M && openAnims(S.M).length && instel().anim !== 'uit')){ eindSinds = 0; return false; }
  eindSinds = eindSinds || Date.now(); return Date.now() - eindSinds < 6000; };

// Na elke weergave (core/ui.js). wacht = de Promise van de trainingsanimatie die net begint (of niets)
export function groeiNaRender(wacht){
  if (wacht){ const w = WACHT = Promise.resolve(wacht).catch(() => {}).then(() => new Promise(r => setTimeout(r, 300))); w.then(() => { if (WACHT === w){ WACHT = null; groeiNaRender(); } }); return; }
  if (!S || !tmp.groei || !tmp.groei.length || WACHT || OPEN) return;
  if (tmp.simBezig || instel().trainAnim === 'uit'){ tmp.groei = []; return; } // (animaties uit: de zin in de weektekst is genoeg)
  // midden in een wedstrijd, in de bewegingseditor of terwijl er een filmpje loopt: later nog eens kijken
  if (wedstrijdBezig() || tmp.beweging || tmp.vrijTrainen || tmp.stats || sceneOpen()){ clearTimeout(opnieuw); opnieuw = setTimeout(() => groeiNaRender(), 900); return; }
  // (een filmpje dat net begint wordt eerst geladen: heel even wachten of er een verschijnt)
  clearTimeout(opnieuw);
  opnieuw = setTimeout(() => {
    if (!S || !tmp.groei || !tmp.groei.length || OPEN || WACHT) return;
    if (wedstrijdBezig() || sceneOpen()){ groeiNaRender(); return; }
    const rij = tmp.groei; tmp.groei = [];
    try { toon(rij); } catch (e){ console.warn('groeipop-up', e); OPEN = null; }
  }, 250);
}

// ---------- geluid: een paar oplopende bliepjes (WebAudio); stil als de muziek uit staat ----------
let AC = null;
function bliep(stappen, start = 0){
  if (!muziekAan()) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const vol = .04 + muziekVolume() * .1, t0 = AC.currentTime + start;
    stappen.forEach(([hz, dt, lang = .09, vorm = 'square'], i) => {
      const o = AC.createOscillator(), g = AC.createGain(), t = t0 + dt;
      o.type = vorm; o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + lang);
      o.connect(g).connect(AC.destination); o.start(t); o.stop(t + lang + .02);
    });
  } catch (e){}
}
const NOOT = [523.3, 659.3, 784, 1046.5, 1318.5, 1568];
const tingel = (i, start) => bliep([[NOOT[i % 4], 0], [NOOT[i % 4 + 2], .07, .16, 'triangle']], start);
const fanfare = start => bliep([[392, 0, .1], [523.3, .1, .1], [659.3, .2, .1], [784, .3, .3, 'triangle'], [1046.5, .3, .3, 'triangle']], start);

// ---------- de pixelspeler zonder shirt, op een bepaald spierniveau ----------
function figuur(spier){
  const sp = S.sp; let sleutel = sp.naam; try { sleutel = ploegen().jij || sleutel; } catch (e){}
  const uit = uiterlijkVoor('jij|' + sleutel, {...(sp.uiterlijk || {}), vrouw:!!sp.vrouw, spier});
  return lookVan(uit, clubTenue(sp.club), {kleding:'bloot'});
}
// Een eigen canvas (de frames uit atlas.js zitten in een cache en mogen niet zelf in de pagina)
function figuurCanvas(look, anim){
  const f0 = frame(look, anim, 0), cv = document.createElement('canvas'); cv.width = f0.width; cv.height = f0.height; cv.className = 'gp-fig';
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const teken = i => { g.clearRect(0, 0, cv.width, cv.height); g.drawImage(frame(look, anim, i), 0, 0); };
  teken(0); return {cv, teken};
}

// ---------- sterretjes en confetti: kleine pixelblokjes die wegspatten ----------
const KLEUR = ['#19e3c4', '#ffd23a', '#ffffff', '#ff7ab6', '#8be36a'];
function spat(doel, n = 10){
  if (rustig()) return;
  for (let i = 0; i < n; i++){
    const s = document.createElement('i'), h = Math.random() * Math.PI * 2, r = 28 + Math.random() * 46;
    s.className = 'gp-ster' + (i % 3 ? '' : ' groot');
    s.style.setProperty('--dx', (Math.cos(h) * r).toFixed(0) + 'px'); s.style.setProperty('--dy', (Math.sin(h) * r - 12).toFixed(0) + 'px');
    s.style.background = KLEUR[i % KLEUR.length]; s.style.animationDelay = (Math.random() * .08).toFixed(2) + 's';
    doel.appendChild(s); setTimeout(() => s.remove(), 900);
  }
}

function toon(rij){
  const sp = S.sp, attrs = rij.filter(x => x.soort === 'attr'), sp1 = rij.find(x => x.soort === 'spier');
  const nv = sp1 ? spierVan(sp1.naar) : 0, ov = sp1 ? spierVan(sp1.van) : 0;
  const kop = sp1 ? 'Gespierder!' : attrs.length > 1 ? 'Je wordt beter!' : 'Omhoog!';
  const el = document.createElement('div'); el.className = 'gp-laag'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<div class="gp-kaart${sp1 ? ' gp-breed' : ''}"><div class="gp-glans"></div>
    <div class="gp-kop">${kop}</div>
    ${sp1 ? `<div class="gp-spier"><div class="gp-voor"><div class="gp-vak"></div><span>${SPIER_NAAM[ov]}</span></div><div class="gp-pijl">➜</div><div class="gp-na"><div class="gp-vak"></div><span>${SPIER_NAAM[nv]}</span></div></div>
      <div class="gp-zin">${esc(SPIER_ZIN[nv])}</div>` : ''}
    ${attrs.length ? `<ul class="gp-lijst">${attrs.map(a => `<li><span class="gp-naam">${esc(attrNaam(a.k, sp.pos))}</span><span class="gp-getal"><b>${a.van}</b></span><span class="gp-plus">+${a.naar - a.van}</span></li>`).join('')}</ul>` : ''}
    <div class="gp-tip">Klik of Esc om te sluiten</div></div>`;
  document.body.appendChild(el);
  const kaart = el.querySelector('.gp-kaart'), timers = [], rust = rustig();
  const later = (f, ms) => timers.push(setTimeout(f, rust ? 0 : ms));
  let lus = 0;

  // de voor-en-na-figuren: links staan, rechts de spieren laten zien
  if (sp1){
    const [vVak, nVak] = el.querySelectorAll('.gp-vak');
    const voor = figuurCanvas(figuur(sp1.van), 'sta'), na = figuurCanvas(figuur(sp1.naar), 'kracht');
    vVak.appendChild(voor.cv); nVak.appendChild(na.cv);
    let i = 0; lus = setInterval(() => { i++; na.teken(i % 2); voor.teken([0, 1, 2, 1][i % 4]); }, 260);
    later(() => { el.querySelector('.gp-na').classList.add('aan'); spat(nVak, 14); fanfare(0); }, 450);
  }
  // elk getal telt om naar het nieuwe, één voor één
  const start = sp1 ? 900 : 300;
  attrs.forEach((a, r) => {
    const li = el.querySelectorAll('.gp-lijst li')[r], b = li.querySelector('.gp-getal b');
    const stappen = a.naar - a.van;
    for (let s = 1; s <= stappen; s++) later(() => {
      b.textContent = a.van + s; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      if (s === stappen){ li.classList.add('aan'); spat(li.querySelector('.gp-getal'), 9); tingel(r); }
    }, start + r * 220 + (s - 1) * 120);
  });
  requestAnimationFrame(() => el.classList.add('aan'));

  // hoe lang: genoeg om alles te zien omspringen (de muis erop houdt hem open)
  const duur = Math.min(4200, (sp1 ? 2800 : 1900) + attrs.length * 220);
  let dicht = null;
  const sluit = () => {
    if (!OPEN) return; OPEN = null;
    timers.forEach(clearTimeout); clearInterval(lus); clearTimeout(dicht);
    removeEventListener('pointerdown', sluit, true); removeEventListener('keydown', toets, true);
    el.classList.remove('aan'); el.classList.add('uit'); setTimeout(() => el.remove(), 350);
    setTimeout(() => groeiNaRender(), 400); // (nog iets in de rij gekomen terwijl hij open stond?)
  };
  const toets = e => { if (e.key === 'Escape'){ e.stopImmediatePropagation(); e.preventDefault(); sluit(); } };
  const tel = ms => { clearTimeout(dicht); dicht = setTimeout(sluit, ms); };
  kaart.addEventListener('mouseenter', () => clearTimeout(dicht));
  kaart.addEventListener('mouseleave', () => tel(900));
  // (klikken sluit hem, maar de klik gaat gewoon door naar het spel eronder: niet blokkerend)
  setTimeout(() => { if (OPEN === el){ addEventListener('pointerdown', sluit, true); } }, 120);
  addEventListener('keydown', toets, true);
  OPEN = el; tel(duur);
}
