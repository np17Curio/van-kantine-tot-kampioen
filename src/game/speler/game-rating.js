import { S, attr, loonVoorKlasse, mod, ovr } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { POS, divClubs } from '../../data/gegevens.js';
import { ik } from '../../core/geslacht.js';
import { selectie } from '../competitie/spelers.js';
import { krantMelding } from '../media/roddel.js';
import { stuurBericht } from '../telefoon.js';
import { postGroei, social, volgersTxt } from '../prive/social.js';
import { vriendActief, vriendNaam } from './journey.js';
import { hoofdRivaal, rivaalNaam } from './rivaal.js';
import { kindLeeftijd } from '../prive/gezin.js';

/* ===================== Je beoordeling in de voetbalgame ===================== */
// Elk seizoen (in de tweede week) verschijnt een nieuwe editie van Pixel Pro Football, de populairste voetbalgame.
// Jouw cijfer: je klasse (ovr), een bonus voor je bekendheid (rep) en een kleine willekeurige afwijking. Ben je onderschat,
// dan kies je hoe je reageert. Je jeugdvriend en je rivaal staan er ook in; haal je de cover, dan volgen een krantenkop en geld.
// S.sp.gameRatings = [{jaar, cijfer, ovr, top:[[eigenschap, cijfer]], cover}]

export const GAME = 'Pixel Pro Football';
export const editie = (j = S.jaar) => `${GAME} ${String((j + 1) % 100).padStart(2, '0')}`;
export const gameRatings = () => (S.sp && (S.sp.gameRatings || (S.sp.gameRatings = []))) || [];
// Bekendheid telt mee: rep 100 geeft +5, een onbekende speler -3
const repBonus = rep => Math.round(((rep ?? 30) - 40) / 12);

// De hoogste klasse in de hoogste divisie (de andere spelers krijgen in de game gewoon hun klasse)
function besteVanLand(){
  let top = 0;
  for (const id of divClubs(1)){ let l = []; try { l = selectie(id); } catch (e){} for (const x of l) if (!x.vriend && !x.rivaal && (x.k || 0) > top) top = x.k; }
  return top;
}

// Het cijfer van dit jaar uitrekenen en opslaan
export function maakRating(){
  const sp = S.sp, o = ovr(sp), rb = repBonus(sp.rep), ruis = randInt(-3, 3);
  const cijfer = clamp(o + rb + ruis, 35, 99);
  const keys = Object.keys(POS[sp.pos].w).sort((a, b) => (sp.a[b] || 0) - (sp.a[a] || 0)).slice(0, 3);
  const top = keys.map(k => [k, clamp(Math.round((sp.a[k] || 0) + rb + randInt(-2, 2)), 20, 99)]);
  const cover = cijfer >= 80 && cijfer >= besteVanLand() + 2;
  const R = {jaar:S.jaar, cijfer, ovr:o, top, cover, ruis};
  gameRatings().push(R);
  return R;
}

// Event als je onderschat bent: boos reageren, negeren of als motivatie gebruiken
function onderschatEvent(R){
  return {soort:'prive', beeld:'berichten', tekst:`${editie()} is uit. Jouw cijfer: ${R.cijfer}. Iedereen om je heen vindt het te laag, en eerlijk gezegd vind jij dat ook. Je ploeggenoten sturen screenshots met lachende emoji.`, opts:[
    {l:'Boos reageren op social media', f(){ const so = social();
      if (rnd() < .5){ const n = postGroei(1.6); so.volgers += n; mod('rep', 1); mod('moraal', 2); return `"${R.cijfer}? Echt? Kom maar kijken in het stadion." Je post gaat rond en de makers reageren met een knipoog. +${volgersTxt(n)} volgers.`; }
      mod('rep', -2); mod('focus', -3); return 'Je tweet is iets te fel. Talkshows maken er grappen over: een profvoetballer die boos is op een spelletje.'; }},
    {l:'Negeren', sim:true, f(){ mod('moraal', 1); return 'Het is maar een spelletje. Je legt je telefoon weg en gaat trainen.'; }},
    {l:'Als motivatie gebruiken', f(){ mod('focus', 6); mod('moraal', -1); return `Je maakt een screenshot van je ${R.cijfer} en zet die als achtergrond van je telefoon. Volgend jaar moet het hoger.`; }}]};
}

// Je jeugdvriend staat er ook in: wie heeft het hoogste cijfer?
function vriendAppje(R){
  const v = S.sp.vriend; if (!vriendActief() || !v || !v.k) return;
  const zijn = clamp(v.k + randInt(-2, 2), 35, 99), n = vriendNaam();
  R.vriend = zijn;
  if (R.cijfer > zijn) stuurBericht({van:n, soort:'vriend', icoon:'🎮', tekst:`${R.cijfer}?! En ik maar ${zijn}?? Ik ga een klacht indienen bij ${GAME} 😤😂`, antw:[
    {l:'"Talent is nu eenmaal niet eerlijk verdeeld 😎"', moraal:2, band:{wie:'vriend', n:-1}}, {l:'"Jij bent gewoon onderschat, man."', moraal:1, band:{wie:'vriend', n:3}}]});
  else if (zijn > R.cijfer) stuurBericht({van:n, soort:'vriend', icoon:'🎮', tekst:`Heb je ${GAME} al gezien? ${zijn} 😏 En jij... ${R.cijfer}. Ik kies mezelf voortaan als eerste, ${ik.knul}.`, antw:[
    {l:'"Wacht maar tot volgend jaar."', moraal:1, band:{wie:'vriend', n:1}}, {l:'"Zo ben je in het echt niet 😂"', moraal:2, band:{wie:'vriend', n:2}}]});
  else stuurBericht({van:n, soort:'vriend', icoon:'🎮', tekst:`Allebei een ${zijn} in ${GAME}! Net als vroeger: niemand kon ons uit elkaar halen 🤝`, antw:[{l:'"Samen het beste duo 🤝"', moraal:2, band:{wie:'vriend', n:3}}]});
}

// Een leuk moment: je kind of een fan met de game
function gameMoment(R){
  const k = (S.sp.kinderen || []).filter(x => { const l = kindLeeftijd(x); return l >= 5 && l <= 15; });
  if (k.length){ const x = pick(k); mod('moraal', 4);
    return `${x.naam} wil de hele avond ${GAME} spelen en kiest elke keer jouw ploeg. "${ik.vader === 'vader' ? 'Papa' : 'Mama'}, jij bent de beste van het spel!" Jullie winnen elke finale.`; }
  if (rnd() < .5){ mod('moraal', 2); return `Na de training staat een jongetje bij het hek met een controller in zijn hand. "Ik speel altijd met jou in ${GAME}!" Je zet een handtekening op zijn hoesje.`; }
  return null;
}

// Begin van de week (game/week.js nieuweWeek, vóór S.wachtEv wordt opgepakt): één keer per seizoen, in de tweede week
export function gameRatingWeek(){
  const sp = S.sp; if (!sp || S.trainer || S.einde || sp.clubloos && sp.rep < 20) return;
  if ((S.ronde || 0) < 1 || (sp.leeftijd || 0) < 17) return;
  if (gameRatings().some(x => x.jaar === S.jaar)) return;
  const R = maakRating(), ed = editie(), tk = R.top.map(([k, v]) => `${attr(k).toLowerCase()} ${v}`).join(', '), w = S.week && S.week.tekst;
  // het krantenbericht (en de cover)
  if (R.cover){
    const geld = Math.round(loonVoorKlasse(R.cijfer) * .06 / 1000) * 1000; sp.geld += geld; mod('rep', 3); mod('moraal', 6);
    S.car.prijzen.push(`Cover van ${ed}`); S.car.hist.push(`${S.jaar}: op de cover van ${ed}`);
    krantMelding(`${sp.naam} op de cover van ${ed}`, `Met een ${R.cijfer} is ${ik.hij} de hoogst beoordeelde ${ik.speler} van het land. De makers betalen ${geldTxt(geld)} voor de cover.`);
    if (w) w.push(`Je staat op de cover van ${ed}! Een ${R.cijfer}, en ${geldTxt(geld)} voor de fotoshoot.`);
  } else krantMelding(`${ed}: ${sp.naam} krijgt een ${R.cijfer}`, `De nieuwe editie is uit. De beste cijfers van ${sp.naam}: ${tk}.`);
  if (w && !R.cover) w.push(`${ed} is uit. Jouw cijfer: ${R.cijfer} (${tk}).`);
  // je rivaal
  const H = hoofdRivaal(); if (H && !H.gestopt && H.k){ const zijn = clamp(H.k + randInt(-2, 2), 35, 99); R.rivaal = zijn;
    if (w) w.push(zijn > R.cijfer ? `Je rivaal ${rivaalNaam(H)} krijgt een ${zijn} in de game. Hoger dan jij. Dat steekt (focus +2).` : zijn < R.cijfer ? `Je rivaal ${rivaalNaam(H)} krijgt maar een ${zijn}. Jij staat hoger (moraal +2).` : `Je rivaal ${rivaalNaam(H)} krijgt net als jij een ${zijn}.`);
    if (zijn > R.cijfer) mod('focus', 2); else if (zijn < R.cijfer) mod('moraal', 2); }
  vriendAppje(R);
  const m = gameMoment(R); if (m && w) w.push(m);
  // onderschat: een keuze
  if (R.ruis <= -2 && !R.cover && !S.wachtEv) S.wachtEv = onderschatEvent(R);
}
