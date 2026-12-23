import { S, club } from '../../core/state.js';
import { CLUBS, rondeInWeek } from '../../data/gegevens.js';
import { rondeParen, simGoals, speelLijst } from '../competitie/competitie.js';

/* ===================== De O23-competitie (als speler) ===================== */
// Speel je in de O23, dan speel je een eigen competitie: de O23-teams van de clubs uit de divisie van je eerste elftal,
// met hetzelfde speelschema (zelfde tegenstander, thuis of uit). Jouw uitslag komt uit je eigen O23-wedstrijd (o23.js),
// de rest wordt gesimuleerd. Alles staat in S.ss.o23c, dus elk seizoen begint de stand vanzelf weer bij nul.
// {t, tab:{id:{g,w,gl,v,pt,dv,dt,vorm}}, res:[[[h, u, gh, gu], ...] per speelronde]}

const kracht = id => (CLUBS[id] ? CLUBS[id].s : 60) - 10; // (een O23 is ongeveer tien punten zwakker dan het eerste elftal)
const leeg = () => ({g:0, w:0, gl:0, v:0, pt:0, dv:0, dt:0, vorm:[]});

export function o23Comp(){
  const t = club().t; let C = S.ss.o23c;
  if (!C || C.t !== t){ C = S.ss.o23c = {t, tab:{}, res:[]}; for (const id of speelLijst(t)) C.tab[id] = leeg(); }
  inhalen(C);
  return C;
}
// Weken waarin jij niet speelde (geblesseerd, geschorst, of je zat toen nog in het eerste): die ronde wordt alsnog gesimuleerd,
// zodat iedereen even vaak gespeeld heeft
function inhalen(C){
  for (let w = 0; w < S.ronde; w++){ const r = rondeInWeek(C.t, w); if (r == null || C.res[r]) continue; speelRondeSim(C, r, null); }
}
function speelRondeSim(C, r, mijn){
  const lijst = speelLijst(C.t), ik = S.sp.club, ronde = [];
  for (const [h, u] of rondeParen(C.t, r)){
    const H = lijst[h], U = lijst[u]; let gh, gu;
    if (mijn && (H === ik || U === ik)) [gh, gu] = H === ik ? [mijn.wij, mijn.zij] : [mijn.zij, mijn.wij];
    else [gh, gu] = simGoals(kracht(H), kracht(U), true);
    uitslag(C, H, gh, gu); uitslag(C, U, gu, gh); ronde.push([H, U, gh, gu]);
  }
  C.res[r] = ronde; return ronde;
}
function uitslag(C, id, v, t){
  const r = C.tab[id] = C.tab[id] || leeg(); r.g++; r.dv += v; r.dt += t;
  const u = v > t ? 'W' : v === t ? 'G' : 'V'; if (u === 'W'){ r.w++; r.pt += 3; } else if (u === 'G'){ r.gl++; r.pt++; } else r.v++;
  r.vorm = (r.vorm || []).concat(u).slice(-5);
}
// Een speelronde: jouw O23-wedstrijd (wij/zij vanuit jouw club) en de andere wedstrijden van die week
export function o23CompRonde(opp, wij, zij, thuis){
  const C = o23Comp(), r = rondeInWeek(C.t, S.ronde);
  if (r == null || C.res[r]) return; // (geen speelronde deze week, of al gespeeld)
  speelRondeSim(C, r, {wij, zij});
}
export function o23CompStand(){
  const T = o23Comp().tab;
  return Object.keys(T).map(Number).sort((a, b) => T[b].pt - T[a].pt || (T[b].dv - T[b].dt) - (T[a].dv - T[a].dt) || T[b].dv - T[a].dv);
}
export const o23CompRondes = () => (o23Comp().res || []).filter(Boolean);
