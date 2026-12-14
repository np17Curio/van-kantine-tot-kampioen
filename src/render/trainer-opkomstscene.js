import { S, seizoenLabel } from '../core/state.js';
import { CLUBS } from '../data/gegevens.js';
import { clubTenue, wedstrijdTenues } from '../data/tenues.js';
import { maakLaag, speelLus } from './cutscene-basis.js';
import { T_FPS, T_MOMENT, maakTrainerOpkomst } from './pixel/trainer-opkomst.js';
import { hashGetal, uiterlijkVoor } from './pixel/uiterlijk.js';
import { trainerVan } from '../game/trainer/pers.js';

/* ===================== Cutscene: de trainer komt het stadion in (belangrijke wedstrijden als trainer) ===================== */
// Een pixelanimatie (render/pixel/trainer-opkomst.js): jij komt in pak uit de tunnel en loopt naar de dug-out, het publiek
// springt op, de camera zoomt in op jou, dan op het bestuur in de loge, en de trainer van de tegenstander geeft je een hand.
// Boven de tribune hangt een spandoek met wat er op het spel staat. Overslaan kan altijd (Esc, Enter, Spatie of de knop).

let BEZIG = null;
// W = volgendeWedstrijd() (trainer.js), D = trainerDuel(W) (game/trainer/simuleer.js). Geeft een Promise die klaar is als de scène af is
export function speelTrainerOpkomst(W, D){
  if (BEZIG) return BEZIG;
  BEZIG = speel(W, D).catch(e => { console.warn('Opkomst trainer kon niet spelen', e); }).finally(() => { BEZIG = null; });
  return BEZIG;
}
// Wat het bestuur en de fans van je vinden, in één zin
const bestuurZin = b => b < 35 ? 'Het bestuur zit in de loge. Je krediet raakt op.' : b >= 70 ? 'Het bestuur zit in de loge, en staat achter je.' : 'Het bestuur kijkt mee vanuit de loge.';

async function speel(W, D){
  const T0 = S && S.trainer, sp = S && S.sp; if (!T0 || !sp || !W || !CLUBS[W.opp] || !CLUBS[T0.club]) return;
  const c = CLUBS[T0.club], opp = CLUBS[W.opp], o23 = !!T0.o23, wij = o23 ? `${c.n} O23` : c.n, zij = o23 ? `${opp.n} O23` : opp.n;
  const laag = maakLaag({tag:'Trainer', label:`Animatie: de trainer komt het stadion in voor ${D ? D.kop : 'de wedstrijd'}`});
  try {
    const sleutel = sp.uitSleutel || sp.naam, uit = uiterlijkVoor('jij|' + sleutel, {...(sp.uiterlijk || {}), vrouw:!!sp.vrouw});
    const vt = sp.vriend, isVriend = !!(vt && vt.gestopt && vt.gestopt.rol === 'trainer' && vt.trainerClub === W.opp && !vt.weg); // (je beste vriend: zijn eigen gezicht)
    const tegenUit = isVriend ? uiterlijkVoor('vriend|' + vt.voornaam, {vrouw:!!vt.vrouw}) : uiterlijkVoor('trainer|' + W.opp), tn = wedstrijdTenues(clubTenue(T0.club), clubTenue(W.opp), true);
    const sc = maakTrainerOpkomst({uit, tegenUit, tenue:tn.wij, tegenTenue:tn.zij, clubNaam:wij, tegenNaam:zij, naam:sp.naam,
      spandoek:D ? D.spandoek : '', nr:hashGetal('pak' + sleutel) % 6, tegenNr:hashGetal('tr' + W.opp) % 6});
    if (laag.weg) return;
    const cv = document.createElement('canvas'); cv.width = sc.W; cv.height = sc.H; cv.className = 'cs-pixel'; cv.setAttribute('aria-hidden', 'true');
    laag.vak.prepend(cv); const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    laag.ui.innerHTML = `<div class="cs-melding" aria-live="polite"></div><div class="cs-onder"><div><div class="cs-kop"></div><div class="cs-sub"></div></div></div>`;
    const $ = laag.$; let meldTimer = 0;
    const melding = t => { const m = $('.cs-melding'); m.textContent = t; m.classList.add('aan'); clearTimeout(meldTimer); meldTimer = setTimeout(() => m.classList.remove('aan'), 2600); };
    const tegenTrainer = trainerVan(W.opp), fansZin = (T0.fans ?? 50) >= 70 ? 'De fans zingen je naam.' : (T0.fans ?? 50) < 35 ? 'Er klinkt ook wat gefluit. De fans willen resultaat zien.' : 'Het publiek staat op de banken.';
    laag.geladen();
    const momenten = [
      [.2, () => { $('.cs-kop').textContent = D ? D.kop : 'De wedstrijd'; $('.cs-sub').textContent = `${W.thuis ? `${wij} – ${zij}` : `${zij} – ${wij}`} · ${seizoenLabel()}${D && D.tags && D.tags.length ? ' · ' + D.tags.join(' · ') : ''}`; $('.cs-onder').classList.add('aan'); }],
      [(T_MOMENT.loop + 6) / T_FPS, () => melding(D ? D.regel : 'Alle ogen op jou, trainer.')],
      [T_MOMENT.zoom / T_FPS, () => { $('.cs-onder').classList.remove('aan'); melding(fansZin); }],
      [T_MOMENT.bestuur / T_FPS, () => melding(bestuurZin(T0.bestuur ?? 60))],
      [T_MOMENT.tegen / T_FPS, () => melding(`${tegenTrainer}, de trainer van ${zij}, komt naar je toe.`)],
      [T_MOMENT.schud / T_FPS, () => melding('Een stevige hand. Nu is het aan jou, trainer.')],
    ];
    let volgende = 0, vorig = -1;
    await speelLus(laag, sc.frames / T_FPS, tt => {
      while (volgende < momenten.length && momenten[volgende][0] <= tt) momenten[volgende++][1]();
      const f = Math.max(0, Math.min(sc.frames - 1, Math.floor(tt * T_FPS)));
      if (f === vorig) return;
      sc.teken(g, f); vorig = f;
      if (sc.flitsen(f)) laag.flits();
    });
    clearTimeout(meldTimer);
  } finally {
    laag.sluit();
  }
}
