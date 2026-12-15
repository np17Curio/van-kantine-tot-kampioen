import { S } from '../../core/state.js';
import { clamp, pick, randInt, rnd, shuffle } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS, DIVS, LAAGSTE, divClubs } from '../../data/gegevens.js';
import { stand } from '../competitie/spelers.js';
import { krantMelding } from '../media/roddel.js';
import { KRANTEN } from '../media/nieuws.js';
import { coach, magLeague } from './loopbaan.js';
import { isVriendClub } from './vriend-trainer.js';

/* ===================== Trainer: vacatures (clubs die een nieuwe trainer zoeken) ===================== */
// In de loop van het seizoen ontslaan clubs hun trainer (vooral clubs onderin), of vertrekt hun trainer. Die clubs staan een
// paar weken op de lijst; daarna hebben ze iemand anders gevonden. In de zomer zoeken altijd een paar clubs een nieuwe trainer.
// Per club zie je de divisie, de klasse (sterkte) en de plek, en of ze jou willen: ja, misschien of nee (met de reden).
// Je kunt één keer per vacature solliciteren; zeggen ze ja, dan kun je overstappen (trainer.js overstapNaar).
// S.vacatures = [{id, ronde, jaar, duur, reden, r (vaste ruis in hun oordeel), gesol, aanbod, nee}]
const MAX_OPEN = 7;
const REDENEN = {onder:['De trainer is ontslagen na een reeks nederlagen', 'Het bestuur zette de trainer op straat', 'Ontslagen: de club staat in de degradatiezone'],
  midden:['De trainer vertrekt naar het buitenland', 'De trainer stopt om persoonlijke redenen', 'Ontslagen na ruzie met het bestuur'],
  zomer:['Het contract van de trainer is niet verlengd', 'De trainer vertrekt naar een andere club', 'De trainer stopt na dit seizoen', 'Het bestuur wil een nieuwe koers']};
export const vacatures = () => (S.vacatures = S.vacatures || []);
const magNiet = id => (S.trainer && !S.trainer.gestopt && !S.trainer.vertrek && id === S.trainer.club) || isVriendClub(id) || !CLUBS[id];
export function open(id, reden, duur){
  const V = vacatures(); if (V.some(v => v.id === id) || magNiet(id) || V.length >= MAX_OPEN) return null;
  const v = {id, ronde:S.ronde, jaar:S.jaar, duur, reden, r:randInt(-8, 8)}; V.push(v); return v;
}
// Elke week (trainer.js): oude vacatures vervallen (iemand anders vond de baan), nieuwe ontstaan (vooral onderin)
export function vacatureWeek(){
  const V = vacatures();
  S.vacatures = V.filter(v => v.jaar === S.jaar && S.ronde <= v.ronde + v.duur && !magNiet(v.id));
  if (S.ronde < 6 || S.ronde > AANTAL_RONDES - 3) return;
  for (let t = 1; t <= LAAGSTE; t++){
    const st = stand(t), n = st.length;
    st.forEach((id, i) => {
      const onder = i >= n - 3, kans = onder ? .035 : i >= n / 2 ? .008 : .003;
      if (rnd() < kans){ const v = open(id, pick(onder ? REDENEN.onder : REDENEN.midden), randInt(3, 7));
        if (v && CLUBS[id].t <= 2 && rnd() < .5) krantMelding(`${CLUBS[id].n} zoekt een nieuwe trainer`, `${v.reden}. De club hoopt snel een opvolger te vinden.`, KRANTEN[CLUBS[id].t]); }
    });
  }
}
// In de zomer (trainer.js, nieuw seizoen of op zoek naar een club): een paar clubs zoeken een trainer voor het nieuwe seizoen
export function vacaturesZomer(){
  S.vacatures = [];
  const pool = shuffle([...Array(LAAGSTE).keys()].flatMap(i => divClubs(i + 1)));
  for (const id of pool.slice(0, randInt(4, 6))) open(id, pick(REDENEN.zomer), randInt(5, 9));
}
// Willen ze jou? Je reputatie tegenover wat de club verwacht (een grotere club wil een grotere naam)
export function willen(v){
  const c = CLUBS[v.id], T0 = S.trainer, c0 = coach();
  if (!magLeague(c.t)) return {k:'nee', reden:`Je diploma is niet hoog genoeg voor de ${DIVS[c.t]}.`};
  if (!c0.hoofdSz && !c0.wasHoofd && c.t < LAAGSTE) return {k:'nee', reden:'Ze zoeken een trainer met ervaring als hoofdtrainer.'};
  if (v.nee) return {k:'nee', reden:'Ze hebben je al afgewezen.'};
  const rep = (T0 && T0.rep) ?? 30, nodig = clamp((c.s - 40) * 1.7, 0, 95) + (T0 && T0.ontslag ? 8 : 0), d = rep - nodig + v.r;
  if (d >= 6) return {k:'ja', reden:'Ze willen je graag hebben.'};
  if (d >= -6) return {k:'misschien', reden:'Je staat op hun lijstje, maar ze twijfelen.'};
  return {k:'nee', reden:c.s >= 70 ? 'Ze zoeken een grotere naam.' : 'Ze kiezen liever iemand anders.'};
}
// De lijst om te tonen: met de plek in de stand, de klasse en of ze je willen (de sterkste clubs eerst)
export function vacatureLijst(){
  return vacatures().filter(v => !magNiet(v.id)).map(v => { const c = CLUBS[v.id], st = stand(c.t);
    return {v, id:v.id, c, div:DIVS[c.t], plek:st.indexOf(v.id) + 1, nog:Math.max(0, v.ronde + v.duur - S.ronde), ...willen(v)}; })
    .sort((a, b) => a.c.t - b.c.t || b.c.s - a.c.s);
}
// Solliciteren (één keer per vacature): ja → een aanbod; misschien → de helft van de keren; nee → afgewezen
export function solliciteer(id){
  const v = vacatures().find(x => x.id === id); if (!v || v.gesol) return null;
  const w = willen(v), c = CLUBS[id]; v.gesol = true;
  if (w.k === 'ja' || (w.k === 'misschien' && rnd() < .5)){ v.aanbod = true; return `${c.n} wil je hebben! Het bestuur nodigt je uit voor een gesprek en biedt je de baan aan.`; }
  v.nee = true;
  return w.k === 'nee' ? `${c.n} bedankt je voor je interesse. ${w.reden}` : `Na een gesprek kiest ${c.n} toch voor een andere kandidaat.`;
}
