import { S, ovr, waarde, waardeVoorKlasse, rondSom } from '../../core/state.js';
import { clamp, esc, geldTxt } from '../../core/utils.js';
import { hoofdRivaal, rivaalNaam, rivaalStats } from '../../game/speler/rivaal.js';
import { vriendKlasse, vriendStats } from '../../game/speler/journey.js';

/* ===================== Head-to-head na de wedstrijd ===================== */
// Een klein kaartje op het eindscherm: jij tegen je rivaal en je jeugdvriend. Goals en assists dit seizoen, je gemiddelde
// cijfer en je marktwaarde. Wie voor staat, wordt groen. Van de anderen houdt het spel geen cijfers per wedstrijd bij:
// hun cijfer en waarde zijn een schatting uit hun klasse, leeftijd en productie (met ≈ ervoor).

// Hetzelfde als waarde() in core/state.js, maar voor iemand van wie we alleen klasse, talent en leeftijd kennen
const leeftijdF = l => l < 21 ? 1.2 : l < 24 ? 1.1 : l < 28 ? 1 : l < 30 ? .8 : l < 31 ? .65 : l < 33 ? .45 : .25;
const kAdj = (o, pot, l) => l < 24 ? o + Math.max(0, (pot ?? o) - o) * (l <= 19 ? .45 : l <= 21 ? .35 : .2) : o;
function schatWaarde(k, pot, lft){
  const sp = S.sp, basis = waardeVoorKlasse(kAdj(ovr(sp), sp.pot ?? ovr(sp), sp.leeftijd)) * leeftijdF(sp.leeftijd) * (sp.contract === 1 ? .75 : 1);
  const geld = basis > 0 ? waarde(sp) / basis : 1; // (de prijsfactor van jouw land en tijd)
  const l = lft || sp.leeftijd;
  return rondSom(waardeVoorKlasse(kAdj(k, pot, l)) * leeftijdF(l) * geld);
}
// Een seizoenscijfer schatten: klasse ten opzichte van jou, plus wat hij per gespeelde ronde produceert
function schatCijfer(k, g, a){
  const rondes = Math.max(1, S.ronde || 1), jouwK = ovr(S.sp);
  return clamp(6.4 + (k - jouwK) * .03 + (g + a * .7) / rondes * .9, 5.4, 8.4);
}
const fmt = c => c == null ? '–' : c.toFixed(1).replace('.', ',');

function mijnRij(){
  const sp = S.sp, c = (S.ss && S.ss.c) || [];
  return {naam:'Jij', g:(S.ss && S.ss.g) || 0, a:(S.ss && S.ss.a) || 0, cijfer:c.length ? c.reduce((t, x) => t + x, 0) / c.length : null, waarde:waarde(sp), schat:false, jij:true};
}
function rivaalRij(){
  const R = hoofdRivaal(); if (!R || R.gestopt) return null;
  const st = rivaalStats(R);
  return {naam:rivaalNaam(R), kort:R.n || rivaalNaam(R), soort:R.exVriend ? 'Rivaal · ex-vriend' : 'Rivaal', g:st.g, a:st.a, cijfer:schatCijfer(R.k, st.g, st.a), waarde:schatWaarde(R.k, R.pot, R.lft), schat:true,
    onderling:R.onderling && (R.onderling.w + R.onderling.g + R.onderling.v) > 0 ? R.onderling : null};
}
function vriendRij(){
  const sp = S.sp, v = sp.vriend; if (!v || v.gestopt) return null;
  if (v.weg && sp.rivaal && sp.rivaal.exVriend) return null; // (hij is je rivaal geworden: die staat er al)
  const k = vriendKlasse(); if (k == null) return null;
  const st = vriendStats();
  return {naam:v.voornaam || v.v || 'Je vriend', kort:v.voornaam || v.v, soort:'Jeugdvriend', g:st.g, a:st.a, cijfer:schatCijfer(k, st.g, st.a), waarde:schatWaarde(k, v.pot, v.lft), schat:true};
}

// "Je staat 2 goals voor op Kevin" (goals voor spitsen, assists voor de rest; net als de race met je rivaal)
function zin(jij, hij){
  const d = S.sp.pos === 'SPITS' ? 'g' : 'a', woord = d === 'g' ? 'goals' : 'assists', v = jij[d] - hij[d], n = esc(hij.kort);
  const M = S.M, vandaag = M ? (d === 'g' ? M.goals : M.assists) || 0 : 0;
  if (v > 0) return vandaag > 0 && v <= vandaag ? `Vandaag kwam je langszij en voorbij: je staat ${v} ${woord} voor op ${n}.` : `Je staat ${v} ${woord} voor op ${n}.`;
  if (v < 0) return vandaag > 0 ? `Je loopt ${vandaag} ${woord} in op ${n}. Nog ${-v} te gaan.` : `${n} staat ${-v} ${woord} voor op jou.`;
  return vandaag > 0 ? `Gelijk! Je hebt ${n} vandaag bijgehaald in ${woord}.` : `Jij en ${n} staan gelijk in ${woord}.`;
}

function kaart(jij, hij){
  const cel = (x, y, tekst, schat) => `<td class="${x != null && y != null && x > y ? 'h2h-voor' : ''}">${schat ? '<span class="muted">≈</span>' : ''}${tekst}</td>`;
  const rij = (label, k, f) => `<tr><th scope="row">${label}</th>${cel(jij[k], hij[k], f(jij[k]), false)}${cel(hij[k], jij[k], f(hij[k]), hij.schat && k !== 'g' && k !== 'a')}</tr>`;
  const o = hij.onderling;
  return `<div class="h2h-kaart">
    <div class="h2h-kop"><span class="label">${hij.soort}</span><span class="h2h-vs"><b>Jij</b> <i>VS</i> <b>${esc(hij.naam)}</b></span></div>
    <table class="h2h-tabel"><thead><tr><th></th><th>Jij</th><th>${esc(hij.kort)}</th></tr></thead><tbody>
      ${rij('Goals', 'g', x => x)}${rij('Assists', 'a', x => x)}${rij('Gem. cijfer', 'cijfer', fmt)}${rij('Marktwaarde', 'waarde', geldTxt)}
    </tbody></table>
    ${o ? `<p class="muted klein-tekst">Onderling: ${o.w} gewonnen · ${o.g} gelijk · ${o.v} verloren</p>` : ''}
    <p class="h2h-zin">${zin(jij, hij)}</p></div>`;
}

export function vH2H(){
  if (!S || !S.sp || S.trainer || !S.M) return '';
  try {
    const jij = mijnRij(), anderen = [rivaalRij(), vriendRij()].filter(Boolean);
    if (!anderen.length) return '';
    return `<section class="h2h" aria-label="Head-to-head">${anderen.map(h => kaart(jij, h)).join('')}</section>`;
  } catch (e){ console.warn('h2h', e); return ''; }
}
