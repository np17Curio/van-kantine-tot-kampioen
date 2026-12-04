import { S } from '../../core/state.js';
import { clamp } from '../../core/utils.js';
import { metVoorletter } from '../media/nieuws.js';
import { mijnSel, opst } from './ploeg.js';

/* ===================== Trainer: de 1e, 2e en 3e aanvoerder ===================== */
// Een goede aanvoerder is een leider-type, ervaren, een vaste basisspeler en een van de betere spelers.
// Een keeper, verdediger of middenvelder ziet het hele veld; een ontevreden speler is een slecht voorbeeld.

// Leiderschap is een karaktertrek: vast per speler (uit zijn naam berekend en daarna bewaard)
export function leiderschap(x){
  if (x.leid == null){ let h = 7; for (const c of (x.v || '') + (x.n || '')) h = (h * 31 + c.charCodeAt(0)) % 1000003; x.leid = 15 + h % 81; }
  return x.leid;
}
// De geschiktheid (0-100) en de redenen, voor en tegen
export function geschiktheid(x, sel = mijnSel(), o = opst()){
  const voor = [], tegen = [], L = leiderschap(x), lft = x.lft || 25;
  let s = L * .45;
  if (L >= 75) voor.push('natuurlijke leider'); else if (L < 40) tegen.push('geen leider-type');
  const erv = lft >= 29 ? 22 : lft >= 26 ? 17 : lft >= 23 ? 9 : lft >= 21 ? 3 : 0; s += erv;
  if (lft >= 29) voor.push('veel ervaring'); else if (lft <= 21) tegen.push('nog erg jong');
  const rang = sel.slice().sort((a, b) => b.k - a.k).indexOf(x), st = rang < 4 ? 14 : rang < 9 ? 9 : rang < 15 ? 3 : 0; s += st;
  if (rang < 4) voor.push('een van de besten'); else if (rang >= 15) tegen.push('geen vaste waarde');
  const basis = (o.ids || []).includes(x.n); s += basis ? 10 : 0; if (basis) voor.push('basisspeler'); else tegen.push('zit op de bank');
  s += x.pos === 'A' ? 0 : 5;
  if (x.ontevreden > 0){ s -= 15; tegen.push('ontevreden'); }
  if (x.bles > 0){ s -= 5; tegen.push('geblesseerd'); }
  return {s:Math.round(clamp(s, 0, 100)), voor, tegen};
}
export const GESCHIKT = [
  {min:75, t:'Geboren leider', kl:'r-veilig'},
  {min:58, t:'Geschikt', kl:'r-veilig'},
  {min:42, t:'Twijfelachtig', kl:'r-gem'},
  {min:0, t:'Ongeschikt', kl:'r-riskant'},
];
export const geschiktLabel = s => GESCHIKT.find(g => s >= g.min);

// De drie aanvoerders van deze ploeg (namen). Nog niet gekozen of iemand vertrokken: de assistent vult aan met de geschiktsten
export function aanvoerders(){
  const T0 = S.trainer, sel = mijnSel(), sleutel = T0.o23 ? 'o23' : T0.club;
  if (!T0.aanv || T0.aanv.club !== sleutel) T0.aanv = {club:sleutel, ids:[]};
  const A = T0.aanv, vast = aanvVast();
  // vertrokken (verkocht, verhuurd)? Dan blijft zijn plek open; de assistent vult hem tijdelijk in, en die plek mag je wel zelf kiezen
  A.ids = A.ids.map(n => sel.some(x => x.n === n) ? n : null);
  if (A.ids.some(n => n == null) || A.ids.length < 3){
    const rest = sel.filter(x => !A.ids.includes(x.n)).map(x => ({x, s:geschiktheid(x, sel).s})).sort((a, b) => b.s - a.s);
    for (let i = 0; i < 3 && rest.length; i++) if (A.ids[i] == null){ A.ids[i] = rest.shift().x.n; if (vast) A.open = [...new Set([...(A.open || []), i])]; }
    A.ids = A.ids.filter(n => n != null);
  }
  return A.ids;
}
// Aanvoerders kies je voor een heel seizoen: na de eerste wedstrijd (bij deze club) liggen ze vast tot volgend seizoen
export const aanvVast = () => { const A = S.trainer && S.trainer.aanv; return !!(A && A.vast === S.jaar); };
// Mag deze plek nog gekozen worden? (niet vast, of de plek van een aanvoerder die vertrok)
export const aanvMagKiezen = plek => !aanvVast() || (S.trainer.aanv.open || []).includes(plek);
// Voor de aftrap (game/trainer.js): vanaf nu liggen ze vast
export function legAanvoerdersVast(){
  const T0 = S.trainer; if (!T0) return; aanvoerders();
  if (T0.aanv.vast !== S.jaar){ T0.aanv.vast = S.jaar; T0.aanv.open = []; }
}
// Een speler als 1e, 2e of 3e aanvoerder (stond hij al op een andere plek, dan ruilen ze).
// dwing: een gesprek met een speler die de band eist (eisen-spelers.js) mag het ook midden in het seizoen
export function zetAanvoerder(plek, naam, dwing = false){
  const T0 = S.trainer, ids = aanvoerders(), sel = mijnSel(), x = sel.find(y => y.n === naam); if (!x) return;
  const oud = ids.indexOf(naam), was = ids[plek]; if (oud === plek) return;
  if (!dwing && (!aanvMagKiezen(plek) || (aanvVast() && oud >= 0 && !aanvMagKiezen(oud)))){ T0.aanvMelding = 'De aanvoerders liggen vast tot volgend seizoen.'; return; }
  if (aanvVast()) T0.aanv.open = (T0.aanv.open || []).filter(i => i !== plek && i !== oud);
  if (oud >= 0) ids[oud] = was; ids[plek] = naam;
  // De band van de 1e aanvoerder doet iets met de groep
  if (plek === 0 || oud === 0){
    const eerste = sel.find(y => y.n === ids[0]), g = geschiktheid(eerste, sel).s;
    const d = g >= 75 ? 3 : g >= 58 ? 1 : g >= 42 ? -1 : -4;
    T0.moraal = clamp((T0.moraal ?? 60) + d, 0, 100);
    T0.aanvMelding = d > 0 ? `De groep staat achter ${metVoorletter(eerste)} als aanvoerder (moraal +${d}).`
      : `Niet iedereen begrijpt waarom ${metVoorletter(eerste)} de band krijgt (moraal ${d}).`;
  } else T0.aanvMelding = `${metVoorletter(x)} is nu je ${plek + 1}e aanvoerder.`;
}
// Wie draagt de band in deze elf? De 1e aanvoerder, anders de 2e of de 3e (en anders de oudste)
export function bandDrager(ids = opst().ids){
  const sel = mijnSel(), a = aanvoerders().find(n => ids.includes(n));
  return sel.find(x => x.n === a) || ids.map(n => sel.find(x => x.n === n)).filter(Boolean).sort((p, q) => (q.lft || 0) - (p.lft || 0))[0] || null;
}
// Effect op de wedstrijd: een echte leider met de band tilt de ploeg op, een verkeerde keuze kost iets
export function aanvoerderBonus(){
  const x = bandDrager(); if (!x) return 0;
  const s = geschiktheid(x).s, nr = aanvoerders().indexOf(x.n);
  return clamp((s - 55) / 45 * .8, -.8, .8) - (nr < 0 ? .3 : 0);
}
