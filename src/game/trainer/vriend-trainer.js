import { S, seizoenLabel } from '../../core/state.js';
import { pick, rnd } from '../../core/utils.js';
import { CLUBS, divClubs } from '../../data/gegevens.js';
import { vr } from '../../core/geslacht.js';
import { krantMelding } from '../media/roddel.js';
import { stuurBericht } from '../telefoon.js';

/* ===================== Trainer: je beste vriend is ook trainer ===================== */
// Is je beste vriend gestopt met voetballen en trainer geworden (journey.js: v.gestopt.rol === 'trainer'), dan krijgt hij hier
// een echte club: het liefst in jouw divisie, zodat jullie tegen elkaar spelen. Zo'n duel is een belangrijke wedstrijd
// (trainer/simuleer.js trainerDuel), hij staat in de opkomst (trainer-opkomstscene.js) en heet in de pers bij zijn eigen naam
// (pers.js trainerVan). Vooraf appt hij (een weddenschap), achteraf ook, en de onderlinge stand staat in v.duels.
// Is hij gestopt maar iets anders gaan doen (jeugdtrainer, café, analist), dan kan hij alsnog trainer worden zolang jij trainer bent.

const V = () => S.sp && S.sp.vriend;
const jijTrainer = () => !!(S.trainer && !S.trainer.gestopt && CLUBS[S.trainer.club]);
// De club van je vriend (of null)
export function vriendTrainerClub(){
  const v = V(); if (!v || v.weg || !v.gestopt || v.gestopt.rol !== 'trainer' || v.trainerClub == null || !CLUBS[v.trainerClub]) return null;
  return v.trainerClub;
}
export const isVriendClub = id => id != null && id === vriendTrainerClub();
export const vriendTrainerNaam = () => { const v = V(); return v ? `${v.voornaam} ${v.n}` : ''; };

// Een club in jouw divisie (niet de jouwe), anders een divisie hoger of lager
function clubBijJou(){
  const T0 = S.trainer, t = CLUBS[T0.club].t;
  for (const d of [t, t + 1, t - 1]){ const l = divClubs(d).filter(i => i !== T0.club && CLUBS[i]); if (l.length) return pick(l); }
  return null;
}
function geefClub(v, id){
  v.trainerClub = id; v.gestopt.waar = CLUBS[id].n; v.duelGemeld = null;
}

// Elke week (trainer.js trainerVolgende): krijgt hij een club, en is er een duel op komst?
export function vriendTrainerWeek(volgende){
  const v = V(); if (!v || v.weg || !v.gestopt || !jijTrainer() || S.trainer.o23) return;
  const vn = v.voornaam;
  // trainer geworden (of nu alsnog: eens per seizoen een kans, zolang jij ook trainer bent)
  if (v.gestopt.rol !== 'trainer' && v.gestopt.rol !== 'eigenaar' && v.trainerKans !== S.jaar){
    v.trainerKans = S.jaar;
    if (rnd() < .3){ v.gestopt.rol = 'trainer'; const id = clubBijJou(); if (id == null) return; geefClub(v, id);
      stuurBericht({van:vn, soort:'vriend', icoon:'📋', tekst:`Ik heb nieuws! Ik heb mijn trainersdiploma gehaald en ik word de nieuwe trainer van ${CLUBS[id].n} 😁 Ik heb het van de beste geleerd hè.`,
        antw:[{l:'Wat goed! Maar als we tegen elkaar spelen, ken ik je niet 😏', moraal:2, band:{wie:'vriend', n:3}}, {l:'Succes ermee.', moraal:0, band:{wie:'vriend', n:-1}}]});
      krantMelding(`${vn} ${v.n} nieuwe trainer van ${CLUBS[id].n}`, `De jeugd${vr.vriend} van trainer ${S.sp.naam} begint aan ${vr.zijn} eigen trainersloopbaan.`);
    }
  }
  // al trainer, maar nog zonder club (oude opslag, of net gestopt)
  if (v.gestopt.rol === 'trainer' && (v.trainerClub == null || !CLUBS[v.trainerClub] || v.trainerClub === S.trainer.club)){ const id = clubBijJou(); if (id != null) geefClub(v, id); }
  // het duel komt eraan: een appje met een weddenschap (één keer per wedstrijd)
  const W = volgende, id = vriendTrainerClub(); if (!W || id == null || W.opp !== id) return;
  const sleutel = `${S.jaar}|${S.ronde}`; if (v.duelGemeld === sleutel) return; v.duelGemeld = sleutel;
  const D = v.duels || {w:0, g:0, v:0}, stand = D.w + D.g + D.v ? ` Het staat nu ${D.v}-${D.w} voor mij${D.g ? ` (${D.g} keer gelijk)` : ''} 😎` : ' Onze eerste keer tegen elkaar als trainer!';
  stuurBericht({van:vn, soort:'vriend', icoon:'⚔️', tekst:`${W.beker ? `${W.beker.naam}` : 'Zaterdag'} tegen elkaar! Wie verliest betaalt het etentje bij de Italiaan 🍝${stand}`,
    antw:[{l:'Deal. Neem je portemonnee maar mee 😏', moraal:2, band:{wie:'vriend', n:3}}, {l:'Ik focus me op de wedstrijd.', moraal:0, band:{wie:'vriend', n:-1}}]});
}

// Na een duel (trainer.js rondAf en de beker): de stand bijhouden, een regel in je verslag, een appje en de krant
export function vriendDuelNa(oppId, a, b, regels){
  const v = V(); if (!v || !isVriendClub(oppId) || !S.trainer || S.trainer.o23) return;
  const vn = v.voornaam, D = v.duels = v.duels || {w:0, g:0, v:0}, eerste = !(D.w + D.g + D.v);
  if (a > b) D.w++; else if (a === b) D.g++; else D.v++;
  const st = `${D.w}-${D.v}${D.g ? `, ${D.g} keer gelijk` : ''}`;
  regels.push(a > b ? `Je wint van je beste vriend ${vn}. ${vr.Hij} betaalt het etentje! (onderling: ${st})` : a < b ? `${vn} wint het onderlinge duel. Jij betaalt het etentje. (onderling: ${st})` : `Gelijk tegen ${vn}. Dan betalen jullie allebei de helft. (onderling: ${st})`);
  const tekst = a > b ? pick([`Gefeliciteerd... 😤 Ik had het tactisch beter moeten doen. Vrijdag bij de Italiaan, ik betaal.`, `Oké oké, jij was beter vandaag. Maar de return is van mij! 🍝 is geregeld.`])
    : a < b ? pick([`HAHA! Wie is hier de beste trainer? 😎 Ik heb al een tafel gereserveerd, jij betaalt 🍝`, `Sorry maat, vandaag was ik slimmer 😏 Neem je creditcard mee vrijdag.`])
    : `Gelijkspel. Eerlijk is eerlijk: we zijn allebei geniaal 😂 Ieder de helft?`;
  stuurBericht({van:vn, soort:'vriend', icoon:'⚔️', tekst,
    antw:[{l:a < b ? 'Je was beter. Ik betaal, en volgende keer pak ik je 😄' : 'Haha, de return wordt weer spannend 🍝', moraal:2, band:{wie:'vriend', n:3}}, {l:a < b ? 'Geluk gehad.' : 'Tja.', moraal:0, band:{wie:'vriend', n:-2}}]});
  if (eerste) krantMelding(`Jeugdvrienden tegenover elkaar`, `Trainer ${S.sp.naam} en ${vn} ${v.n} speelden vroeger samen op het pleintje. Nu stonden ze voor het eerst als trainers tegenover elkaar: ${a}-${b}.`);
  if (S.car && S.car.hist && eerste) S.car.hist.push(`${seizoenLabel()}: voor het eerst als trainer tegen je beste vriend ${vn} (${a}-${b})`);
}

// Elke zomer (trainer.js trainerNieuwSeizoen): zit hij niet (meer) in jouw divisie, dan zoekt hij vaak een club bij jou in de buurt
export function vriendTrainerSeizoen(){
  const v = V(), id = vriendTrainerClub(); if (!v || id == null || !jijTrainer() || S.trainer.o23) return null;
  if (id === S.trainer.club || (CLUBS[id].t !== CLUBS[S.trainer.club].t && rnd() < .6)){
    const nieuw = clubBijJou(); if (nieuw == null || nieuw === id) return null;
    geefClub(v, nieuw);
    stuurBericht({van:v.voornaam, soort:'vriend', icoon:'📋', tekst:`Ik heb getekend bij ${CLUBS[nieuw].n}! Dit seizoen spelen we weer tegen elkaar 😏`,
      antw:[{l:'Gefeliciteerd! Ik ben er klaar voor 😄', moraal:1, band:{wie:'vriend', n:2}}, {l:'We zien wel.', moraal:0, band:{wie:'vriend', n:-1}}]});
    return `${v.voornaam} wordt trainer van ${CLUBS[nieuw].n}.`;
  }
  return null;
}
