import { S } from '../core/state.js';
import { esc, geldTxt } from '../core/utils.js';
import { CLUBS } from '../data/gegevens.js';
import { clubTenue } from '../data/tenues.js';
import { logoURL } from '../data/logos.js';
import { draaiLus, laadPlaatje, maakLaag } from './cutscene-basis.js';
import { P_DUUR, P_FPS, maakPresentatie } from './pixel/presentatie.js';
import { hashGetal, uiterlijkVoor } from './pixel/uiterlijk.js';
import { metVoorletter } from '../game/media/nieuws.js';
import { POS_NAAM } from '../game/competitie/spelers.js';
import { PRESENTATIE_QUOTES, hoogUitslag, nummerReactie, rondPresentatieAf, rugnummers, vindSpeler } from '../game/trainer/presentatie.js';

/* ===================== Cutscene: je presenteert je nieuwe speler (als trainer) ===================== */
// Een interactieve pixelscène (render/pixel/presentatie.js) in een vol stadion:
//  1. jij en je nieuwe speler komen uit de tunnel;  2. jij kiest zijn rugnummer;  3. hij tekent op jouw map, jullie geven elkaar
//  een hand;  4. samen het shirt omhoog (met zijn naam en nummer);  5. hooghouden voor het publiek: druk op Spatie (of klik) als de
//  bal bij zijn voet is;  6. wat zeg jij tegen de pers?  7. het overzicht. Overslaan (Esc) kan altijd: dan krijgt hij het voorgestelde nummer.

let BEZIG = null;
// o = {n (naam van de speler in je selectie), som (wat hij kostte), van (zijn oude club)}. Geeft een Promise die klaar is als de scène af is
export function speelPresentatie(o){
  if (BEZIG) return BEZIG;
  BEZIG = speel(o).catch(e => { console.warn('Presentatie kon niet spelen', e); }).finally(() => { BEZIG = null; });
  return BEZIG;
}

const HOOG = {g:150, v0:78, zone:14, max:30, tijd:30, wacht:.2}; // (wacht: wie te vroeg drukt, moet even wachten: zo helpt rammen niet) // zwaartekracht (px/s²), schop, de zone bij de voet (px), maximaal, seconden

async function speel(o){
  const T0 = S && S.trainer, sp = S && S.sp, x = vindSpeler(o.n); if (!T0 || !sp || !x) return;
  const c = CLUBS[T0.club], nrs = rugnummers(x);
  const keuze = {nr:null, hoog:null, quote:null}; let afgerond = false;
  const rond = () => { if (afgerond) return []; afgerond = true; return rondPresentatieAf(x.n, keuze); };
  const laag = maakLaag({tag:'Presentatie', label:`Animatie: de presentatie van ${metVoorletter(x)}`, interactief:true});
  try {
    const sleutel = sp.uitSleutel || sp.naam, uit = uiterlijkVoor('jij|' + sleutel, {...(sp.uiterlijk || {}), vrouw:!!sp.vrouw});
    const sc = maakPresentatie({uit, hemUit:uiterlijkVoor('speler|' + x.n + '|' + (x.v || '')), tenue:clubTenue(T0.club), clubNaam:c.n,
      achternaam:x.n, rugnaam:x.n, nr:nrs.voorstel, pak:hashGetal('pak' + sleutel) % 6});
    const logoImg = await laadPlaatje(logoURL(T0.club, 256));
    if (laag.weg) return;
    const cv = document.createElement('canvas'); cv.width = sc.W; cv.height = sc.H; cv.className = 'cs-pixel'; cv.setAttribute('aria-hidden', 'true');
    laag.vak.prepend(cv); const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const U = overlay(laag, logoImg);
    laag.geladen();

    // ---- de toestand ----
    let fase = 'loop', t0 = 0, nu = 0, gekozen = null;
    const s = {fase:'loop', f:0, bal:0, schop:0, gevallen:false, juich:false, snippers:false};
    const H = {h:0, v:0, n:0, schopTot:0, start:0, klaar:false, valT:0, blok:0, begon:false};
    if (import.meta.env && import.meta.env.DEV) window.__presentatieBal = H; // (om te testen)
    const naar = f => { fase = f; s.fase = f === 'quote' || f === 'slot' ? 'klaar' : f; t0 = nu; s.f = 0; };
    const schop = () => {
      if (fase !== 'hoog' || H.klaar) return;
      if (!H.begon){ H.begon = true; H.start = nu; H.v = HOOG.v0; H.schopTot = nu + .18; U.hud(0); U.uitleg(true, 'Druk op <kbd>Spatie</kbd> (of klik) als de bal bij zijn voet is!'); return; } // de eerste schop
      if (nu < H.blok) return;
      if (!(H.h < HOOG.zone && H.v < 0)){ H.blok = nu + HOOG.wacht; return; } // te vroeg
      { H.n++; H.v = HOOG.v0 * (1 + Math.min(.25, H.n * .012)); H.schopTot = nu + .18; U.hud(H.n);
        if (H.n % 5 === 0){ s.juich = true; U.melding(H.n >= 20 ? `${H.n}! Het stadion telt hardop mee!` : `${H.n}! De fans tellen mee.`); }
        if (H.n >= HOOG.max) stopHoog(); }
    };
    const stopHoog = (gevallen = false) => { H.klaar = true; s.gevallen = gevallen; H.valT = nu; keuze.hoog = H.n; U.hud(null);
      const r = hoogUitslag(H.n); s.juich = H.n >= 8; s.snippers = H.n >= 15; U.melding(r.t); };
    laag.opToets = e => {
      if (fase === 'nummer' && /^[1-9]$/.test(e.key)){ const i = Number(e.key) - 1; if (nrs.lijst[i] != null){ e.preventDefault(); kiesNr(nrs.lijst[i]); } }
      else if (fase === 'hoog' && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp')){ e.preventDefault(); schop(); }
      else if (fase === 'quote' && /^[1-3]$/.test(e.key)){ e.preventDefault(); kiesQuote(Number(e.key) - 1); }
      else if (fase === 'slot' && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); laag.sluit(); }
    };
    const kiesNr = nr => { if (fase !== 'nummer') return; gekozen = nr; keuze.nr = nr; sc.zetNummer(nr); U.verberg(); U.melding([`#${nr} · ${metVoorletter(x)}:`, nummerReactie(x, nr)]); naar('teken'); };
    const kiesQuote = i => { if (fase !== 'quote' || !PRESENTATIE_QUOTES[i]) return; keuze.quote = i; U.verberg(); naar('slot');
      U.slot(x, keuze.nr, rond(), o); };
    U.opKies((soort, i) => { if (soort === 'nr') kiesNr(nrs.lijst[i]); else if (soort === 'q') kiesQuote(i); else if (soort === 'klaar') laag.sluit(); });
    laag.el.addEventListener('pointerdown', e => { if (fase === 'hoog' && !e.target.closest('button')) schop(); });

    U.onder(`Presentatie van <b>${esc(metVoorletter(x))}</b>`, `${POS_NAAM[x.pos]}, ${x.lft} jaar${o.van ? ` · van ${o.van}` : ''}${o.som ? ` · ${geldTxt(o.som)}` : ''}`);
    U.melding(`Een vol stadion voor de nieuwe aanwinst van ${c.n}.`);
    let vorigF = -1, vorigFase = '';
    await draaiLus(laag, (tt, dt) => {
      nu = tt; const f = Math.floor((tt - t0) * P_FPS); s.f = f;
      if (fase === 'loop' && f >= P_DUUR.loop){ naar('nummer'); U.nummers(x, nrs); }
      else if (fase === 'teken' && f === 2 && vorigF !== 2) U.melding('✍️ Hij zet zijn handtekening op jouw map…');
      else if (fase === 'teken' && f >= P_DUUR.teken){ naar('hand'); U.melding('🤝 Een stevige hand. Welkom bij de club!'); laag.flits(); }
      else if (fase === 'hand' && f >= P_DUUR.hand){ naar('shirt'); U.titel(x, gekozen); laag.flits(); s.snippers = true; }
      else if (fase === 'shirt' && f >= P_DUUR.shirt){ s.snippers = false; U.titelUit(); naar('hoog'); H.start = nu;
        U.melding('Hij gaat hooghouden voor het publiek!'); U.uitleg(true, 'Druk op <kbd>Spatie</kbd> (of klik) om te beginnen'); }
      else if (fase === 'hoog'){
        // de bal: omhoog na een schop, dan weer naar beneden; op de grond = gevallen
        if (H.begon){ if (!H.klaar || !s.gevallen){ H.v -= HOOG.g * (1 + Math.min(.4, H.n * .015)) * dt; H.h = Math.max(0, H.h + H.v * dt); } }
        if (!H.klaar && H.begon && H.h <= 0 && H.v < 0){ H.v = 0; stopHoog(true); }
        if (!H.klaar && H.begon && nu - H.start > HOOG.tijd){ stopHoog(); }
        if (!H.begon && nu - H.start > 8) schop(); // (wie niets doet: na een tijdje begint hij zelf)
        s.bal = H.h; s.schop = nu < H.schopTot ? (nu < H.schopTot - .09 ? 2 : 1) : 0;
        if (H.klaar && nu - H.valT > 2.4){ U.uitleg(false); s.juich = false; s.snippers = false; naar('quote'); U.quotes(); }
      }
      if (f !== vorigF || fase !== vorigFase){ sc.teken(g, s); vorigF = f; vorigFase = fase; }
      else if (fase === 'hoog') sc.teken(g, s); // (de bal beweegt tussen de beelden door)
    });
  } finally {
    rond(); // (overgeslagen: het voorgestelde nummer, en wat er al gekozen was)
    laag.sluit();
  }
}

// ---------- de teksten en knoppen over de scène ----------
function overlay(laag, logoImg){
  laag.ui.innerHTML = `<div class="cs-melding" aria-live="polite"></div>
    <div class="cs-onder"><img class="cs-logo" alt=""><div><div class="cs-kop"></div><div class="cs-sub"></div></div></div>
    <div class="cs-titel"></div>
    <div class="pr-hud" aria-live="polite"></div>
    <div class="pr-uitleg"></div>
    <div class="pc-paneel">
      <div class="pc-vraag" aria-live="polite"><div class="pc-wie"></div><p class="pc-tekst"></p></div>
      <div class="pc-keuzes" role="group"></div>
    </div>
    <div class="pc-slot" role="status"></div>`;
  const $ = laag.$; let meldTimer = 0, kiesF = null;
  if (logoImg) $('.cs-logo').src = logoImg.src;
  laag.ui.addEventListener('click', e => { const b = e.target.closest('[data-soort]'); if (b && kiesF) kiesF(b.dataset.soort, Number(b.dataset.i)); });
  const vraag = (wie, tekst, knoppen, kolommen) => {
    $('.pc-wie').innerHTML = wie; $('.pc-tekst').textContent = tekst; $('.pc-vraag').classList.add('aan');
    const k = $('.pc-keuzes'); k.innerHTML = knoppen; k.style.gridTemplateColumns = `repeat(${kolommen},minmax(0,1fr))`; k.classList.add('aan');
    const eerste = k.querySelector('.pr-voorstel') || k.querySelector('button'); if (eerste) eerste.focus({preventScroll:true});
  };
  return {
    opKies(f){ kiesF = f; },
    melding(t){ const m = $('.cs-melding'); m.innerHTML = (Array.isArray(t) ? t : [t]).map(d => `<span>${esc(d)}</span>`).join(' '); m.classList.add('aan'); clearTimeout(meldTimer); meldTimer = setTimeout(() => m.classList.remove('aan'), 3000); },
    onder(kop, sub){ $('.cs-kop').innerHTML = kop; $('.cs-sub').textContent = sub; $('.cs-onder').classList.add('aan'); },
    verberg(){ $('.pc-vraag').classList.remove('aan'); $('.pc-keuzes').classList.remove('aan'); },
    nummers(x, nrs){ $('.cs-onder').classList.remove('aan');
      vraag(`<span class="pc-krant">Jij kiest</span> ${esc(metVoorletter(x))} · ${esc(POS_NAAM[x.pos].toLowerCase())}`, 'Welk rugnummer krijgt hij?',
        nrs.lijst.map((n, i) => `<button type="button" class="pc-keuze pr-nr${n === nrs.voorstel ? ' pr-voorstel' : ''}" data-soort="nr" data-i="${i}" style="--d:${60 + i * 50}ms"><span class="pr-getal">${n}</span>${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}</button>`).join(''),
        Math.min(8, nrs.lijst.length)); },
    quotes(){
      vraag('<span class="pc-krant">De pers</span> Na de presentatie', 'Wat verwacht je van je nieuwe speler?',
        PRESENTATIE_QUOTES.map((q, i) => `<button type="button" class="pc-keuze pc-${q.soort}" data-soort="q" data-i="${i}" style="--d:${120 + i * 90}ms">
          <span class="pc-k1"><span class="pc-icoon">${q.icoon}</span><kbd>${i + 1}</kbd></span><span class="pc-citaat">${esc(q.t)}</span><span class="pc-hint">${esc(q.hint)}</span></button>`).join(''), 3); },
    titel(x, nr){ $('.cs-onder').classList.remove('aan');
      $('.cs-titel').innerHTML = `${logoImg ? `<img src="${logoImg.src}" alt="">` : ''}<div class="cs-t1">${esc(metVoorletter(x))}${nr ? ` <span>#${nr}</span>` : ''}</div><div class="cs-t2">Welkom bij de club!</div>`;
      $('.cs-titel').classList.add('aan'); },
    titelUit(){ $('.cs-titel').classList.remove('aan'); },
    uitleg(aan, html){ if (html) $('.pr-uitleg').innerHTML = html; $('.pr-uitleg').classList.toggle('aan', aan); },
    hud(n){ const h = $('.pr-hud'); if (n == null){ h.classList.remove('aan'); return; } h.innerHTML = `<span>Hooghouden</span><b>${n}</b>`; h.classList.add('aan');
      h.classList.remove('tik'); void h.offsetWidth; h.classList.add('tik'); },
    slot(x, nr, regels, o){
      const el = $('.pc-slot');
      el.innerHTML = `${logoImg ? `<img src="${logoImg.src}" alt="">` : ''}<div class="pc-skop">${esc(metVoorletter(x))}${nr ? ` #${nr}` : ''}</div>
        <div class="pc-ssub">${esc(POS_NAAM[x.pos])}, ${x.lft} jaar${o.som ? ` · ${geldTxt(o.som)}` : ''}</div>
        <ul>${regels.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        <button type="button" class="pc-knop" data-soort="klaar" data-i="0">Klaar <kbd>↵</kbd></button>`;
      el.classList.add('aan'); const b = el.querySelector('button'); if (b) b.focus({preventScroll:true});
    },
  };
}
