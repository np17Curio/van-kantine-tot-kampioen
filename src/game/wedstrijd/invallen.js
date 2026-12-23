import { S } from '../../core/state.js';
import { pick, randInt, rnd } from '../../core/utils.js';
import { EV_VOLG } from './wedstrijd.js';

/* ===================== Invallen: alleen als het logisch is ===================== */
// Begin je op de bank, dan beslist de trainer pas op het moment zelf, naar de stand en jouw positie:
// - sta je achter of gelijk, dan zijn een spits en een middenvelder welkom; een verdediger juist bij een kleine voorsprong
// - staat het (voor jouw positie) al goed, dan kom je er alleen in als je ploeggenoot moe is of als je weinig speelde
// Anders kijkt de trainer later nog één keer (de stand kan veranderen), en daarna blijf je zitten: je rol wordt dan 'bank'.
// Interlands, en een invalbeurt die de trainer je beloofde (team/bankverzoek.js), gaan altijd door.
const REEKS = 4, WEINIG = 15; // (de laatste 4 wedstrijden, gemiddeld minder dan 15 minuten = weinig gespeeld)

// Je minuten van de laatste wedstrijden (competitie, beker en nacompetitie), één keer per wedstrijd geteld
export function telMinuten(M){
  if (!M || M.minGeteld || M.inter || M.o23 || M.selectie || M.proef) return; M.minGeteld = true;
  const inv = M.ev.find(e => e.type === 'inval'), van = M.rol === 'basis' ? 0 : M.rol === 'invaller' && inv ? inv.min : null;
  const m = van == null ? 0 : Math.max(0, (M.gewisseld ?? 90) - van);
  S.sp.minuten = [...(S.sp.minuten || []), m].slice(-REEKS);
}
export function weinigGespeeld(){ const l = S.sp.minuten || []; return l.length >= 2 && l.reduce((a, x) => a + x, 0) / l.length < WEINIG; }

// Waarom breng je hem? Een reden, of null (geen goede reden)
export function invalReden(M, laat = false){
  const pos = S.sp.pos, d = M.us - M.them;
  if (M.inter || M.selectie || M.proef || M.o23 || M.omkoping) return d > 0 ? 'minuten' : pos === 'VERD' ? 'moe' : d < 0 ? 'achter' : 'gelijk';
  if (S.week && S.week.bank === 'inval' && !M.beker && !M.po) return 'beloofd';
  if (pos === 'VERD'){ if (d === 1 || d === 2) return 'dicht'; }
  else { if (d < 0) return 'achter'; if (d === 0) return 'gelijk'; if (d === 1 && rnd() < (pos === 'MID' ? .7 : .45)) return pos === 'MID' ? 'controle' : 'counter'; }
  if (weinigGespeeld()) return 'minuten';
  return rnd() < (laat ? .3 : .4) ? 'moe' : null;
}
export function invalTekst(reden, M, naam){
  const coach = M.inter ? 'De bondscoach' : 'De trainer', voor = naam ? `, voor ${naam}` : '', wie = naam || 'Je ploeggenoot';
  switch (reden){
    case 'achter': return `${coach} roept je: jullie staan achter en er moet een goal komen. Je mag erin${voor}!`;
    case 'gelijk': return `${coach} wil deze wedstrijd winnen en zoekt frisse benen. Je mag erin${voor}!`;
    case 'dicht': return `${coach} wil de voorsprong vasthouden en zet achterin een frisse verdediger neer. Je mag erin${voor}!`;
    case 'controle': return `${coach} wil meer rust aan de bal om de voorsprong te bewaren. Je mag erin${voor}!`;
    case 'counter': return `De tegenstander moet komen en geeft ruimte weg. ${coach} wil jouw snelheid in de counter. Je mag erin${voor}!`;
    case 'beloofd': return `${coach} houdt zich aan de afspraak: je zou in de tweede helft spelen. Je mag erin${voor}!`;
    case 'moe': return `${wie} is op en vraagt om een wissel. Je mag erin!`;
    default: return M.us > M.them ? `Jullie staan voor, een mooi moment om je weer wat minuten te geven. Je mag erin${voor}!` : `Je hebt de laatste weken weinig gespeeld. ${coach} wil dat je weer wat minuten maakt. Je mag erin${voor}!`;
  }
}
// Het moment van de wissel. Geeft de reden terug, of null: dan is het verslag en de planning hier al bijgewerkt
export function invalBesluit(M, e){
  const reden = invalReden(M, !!e.laat); if (reden) return reden;
  const d = M.us - M.them, stand = d >= 2 ? 'Jullie staan ruim voor' : d > 0 ? 'Jullie staan voor' : d < 0 ? 'Jullie staan achter' : 'Het staat gelijk';
  const i = M.idx - 1, jouw = x => x.type === 'moment' || x.type === 'genegeerd' || x.type === 'rivaalPloeg';
  if (!e.laat){ // later nog een keer kijken; wat jij tot dan zou meemaken, schuift op naar daarna
    const min = randInt(Math.max(e.min + 5, 77), 83);
    M.log.push({m:e.min + "'", t:S.sp.pos === 'VERD' && d <= 0 ? `${stand}. De trainer heeft nu geen extra verdediger nodig: je blijft warmlopen.` : `${stand}. De trainer ziet geen reden om nu iets te veranderen: je blijft warmlopen.`, k:'info'});
    e.min = min; e.laat = true;
    let n = 0; const rest = M.ev.slice(M.idx).filter(x => !jouw(x) || x.min > min || (x.type === 'moment' && !n++) || rnd() < .5); // (minder tijd: minder momenten, maar altijd één)
    for (const x of rest) if (jouw(x) && x.min <= min) x.min = randInt(min + 1, 89);
    M.ev = [...M.ev.slice(0, i), ...[...rest, e].sort((a, b) => a.min - b.min || (EV_VOLG[a.type] ?? 2) - (EV_VOLG[b.type] ?? 2))]; M.idx = i;
    return null;
  }
  M.nietNodig = pick([`${stand} en op jouw plek is niemand moe. De trainer laat het zo: je blijft deze wedstrijd op de bank.`, `${stand}. De trainer gebruikt zijn laatste wissel ergens anders. Je blijft deze wedstrijd op de bank.`]);
  M.log.push({m:e.min + "'", t:M.nietNodig, k:'info'});
  M.ev = M.ev.filter((x, j) => j < i || (x !== e && !jouw(x))); M.idx = i;
  M.rol = 'bank'; M.cijfer = null; M.opdrachten = null;
  return null;
}
