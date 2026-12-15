import { S } from '../../core/state.js';
import { clamp, geldTxt, pick, rnd } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS } from '../../data/gegevens.js';
import { metVoorletter } from '../media/nieuws.js';
import { registreerActie, stuurBericht } from '../telefoon.js';
import { mijnSel, refKracht } from './ploeg.js';

/* ===================== Trainer: de visie van het bestuur ===================== */
// Elke club heeft een visie (vast per club): een opleidingsclub wil jeugd zien, een handelsclub wil kopen en met winst
// doorverkopen, een topclub wil nu presteren met kant-en-klare spelers. De visie bepaalt één van de nevendoelen per seizoen
// (bestuur.js maakEisen) en het bestuur reageert op je transfers en doorstromers (vertrouwen ±).
// Daarnaast: heb je een uitzonderlijk talent dat weinig speelt, dan vraagt het bestuur je hem meer basisplaatsen te geven.
export const VISIES = {
  jeugd: {n:'Opleidingsclub', d:'Talenten uit de eigen jeugd opleiden en een kans geven in het eerste.',
    citaat:'"Onze toekomst komt uit de eigen jeugd. Daar willen we in het eerste elftal iets van terugzien."'},
  handel:{n:'Kopen en doorverkopen', d:'Jonge spelers goedkoop kopen, beter maken en met winst verkopen.',
    citaat:'"Wij zijn een opleidingsclub voor de grote clubs. Koop jong, maak ze beter en verkoop ze met winst."'},
  nu:    {n:'Nu presteren', d:'Resultaat staat voorop. Kant-en-klare spelers kopen mag, je sterren verkopen liever niet.',
    citaat:'"Wij willen prijzen, en wel nu. Het geld is er; haal spelers die meteen het verschil maken."'},
  balans:{n:'Gezonde mix', d:'Een beetje jeugd, een beetje handel, en de resultaten moeten kloppen.',
    citaat:'"Gewoon een gezonde club: een paar talenten, verstandige transfers en goede resultaten."'},
};
// De visie van je huidige club (de eerste keer gekozen: een kleinere club leidt vaker op of handelt, een topclub wil nu presteren)
export function visie(){
  const T0 = S.trainer; if (!T0 || T0.o23 || !CLUBS[T0.club]) return null;
  T0.visies = T0.visies || {};
  if (!T0.visies[T0.club]){
    const c = CLUBS[T0.club], top = c.t <= 1 && c.s >= 74;
    const gew = top ? {nu:50, balans:25, handel:12, jeugd:13} : c.t >= 3 ? {jeugd:38, handel:32, balans:22, nu:8} : {jeugd:28, handel:28, balans:28, nu:16};
    let r = rnd() * 100; T0.visies[T0.club] = Object.keys(gew).find(k => (r -= gew[k]) < 0) || 'balans';
  }
  return T0.visies[T0.club];
}
// Het nevendoel dat bij de visie hoort (of null bij een gezonde mix)
export function visieEis(halverwege){
  const k = visie(), T0 = S.trainer; if (!k) return null;
  const winst = Math.max(25000, Math.round((T0.budget || 0) * .25 / 5000) * 5000);
  const opties = {
    jeugd:[{soort:'door', n:rnd() < .5 ? 1 : 2, tekst:''}, {soort:'jongBasis', n:30, tekst:'Geef spelers van 21 of jonger samen minstens 30 basisplaatsen'}],
    handel:halverwege ? [] : [{soort:'verkoop', n:winst, tekst:`Maak transferwinst: verkoop voor minstens ${geldTxt(winst)} meer dan je uitgeeft`}, {soort:'jongAankoop', n:23, tekst:'Koop een speler van 23 of jonger (om later met winst te verkopen)'}],
    nu:halverwege ? [] : [{soort:'aankoop', n:Math.round(refKracht()) + 3, tekst:`Haal een versterking van minimaal klasse ${Math.round(refKracht()) + 3} die meteen het verschil maakt`}],
    balans:[],
  }[k];
  if (!opties.length) return null;
  const e = pick(opties);
  if (e.soort === 'door') e.tekst = `Laat ${e.n === 1 ? 'een talent' : 'twee talenten'} uit je eigen jeugd doorstromen naar het eerste`;
  return {...e, visie:true};
}
// Het bestuur reageert op wat je doet: soort = 'koop' | 'verkoop' | 'door'. Geeft een zin voor in de melding (of '')
export function visieReactie(soort, x, info = {}){
  const k = visie(), T0 = S.trainer; if (!k || !x) return '';
  const lft = x.lft || 25; let d = 0, t = '';
  if (k === 'jeugd'){
    if (soort === 'door'){ d = 2; t = 'Dit is precies wat we willen zien.'; }
    else if (soort === 'koop' && lft >= 27){ d = -1; t = 'Weer een ervaren speler van buiten. Waar blijft de jeugd?'; }
  } else if (k === 'handel'){
    if (soort === 'koop' && lft <= 23){ d = 1; t = 'Jong en met doorverkoopwaarde. Goed zo.'; }
    else if (soort === 'koop' && lft >= 29){ d = -2; t = 'Over twee jaar is hij niets meer waard. Dat past niet bij ons.'; }
    else if (soort === 'verkoop' && info.winst){ d = 2; t = 'Mooie winst. Zo werkt deze club.'; }
  } else if (k === 'nu'){
    if (soort === 'koop' && info.versterking){ d = 2; t = 'Dit soort spelers maken het verschil.'; }
    else if (soort === 'verkoop' && info.ster){ d = -3; t = 'Je verkoopt een van onze beste spelers? We willen prijzen winnen!'; }
  }
  if (!d) return '';
  T0.bestuur = clamp((T0.bestuur ?? 60) + d, 0, 100);
  return ` Het bestuur (${VISIES[k].n.toLowerCase()}): "${t}" (vertrouwen ${d > 0 ? '+' : ''}${d})`;
}

// ---------- Het bestuur wil dat een uitzonderlijk talent meer speelt ----------
// Een speler van 20 of jonger met veel talent die (bijna) niet in de basis staat: het bestuur vraagt 4 basisplaatsen in 8 wedstrijden
const TALENT_WED = 8, TALENT_BASIS = 4;
const isTalent = x => { const c = CLUBS[S.trainer.club]; const lft = x.lft || 25; return lft <= 20 && !x.kind && (x.parel || (x.pot || 0) >= c.s + 6 || x.k >= c.s - 5 - (20 - lft) * 1.5); }; // (hoe jonger, hoe minder hij al hoeft te kunnen)
export const talentVerzoek = () => { const V = S.trainer && S.trainer.talentV; return V && V.club === S.trainer.club && !V.klaar ? V : null; };
export function talentVoortgang(V = talentVerzoek()){ if (!V) return null; const x = mijnSel().find(y => y.n === V.n); return {x, basis:x ? (x.bT || 0) - V.start : 0, over:Math.max(0, V.tot - S.ronde)}; }
// Elke week (trainer.js): een nieuw verzoek, of kijken hoe het ervoor staat
export function visieWeek(){
  const T0 = S.trainer; if (!T0 || T0.o23 || T0.gestopt || !CLUBS[T0.club]) return;
  const V = talentVerzoek(), voorzitter = `De voorzitter van ${CLUBS[T0.club].n}`;
  if (V){
    const P = talentVoortgang(V);
    if (!P.x){ V.klaar = true; T0.bestuur = clamp((T0.bestuur ?? 60) - 3, 0, 100); bericht(voorzitter, `We vroegen je om meer speeltijd voor ${V.naam}, en nu is hij weg. Daar zijn we niet blij mee.`); return; }
    if (P.basis >= V.nodig){ V.klaar = true; const d = visie() === 'jeugd' ? 4 : 3; T0.bestuur = clamp((T0.bestuur ?? 60) + d, 0, 100);
      bericht(voorzitter, `${metVoorletter(P.x)} heeft zijn basisplaatsen gehad. Precies wat we wilden zien, trainer. (vertrouwen +${d})`); return; }
    if (S.ronde >= V.tot){ V.klaar = true; const d = visie() === 'jeugd' ? 6 : 4; T0.bestuur = clamp((T0.bestuur ?? 60) - d, 0, 100);
      bericht(voorzitter, `We vroegen je ${metVoorletter(P.x)} ${V.nodig} keer in de basis te zetten. Het werden er ${P.basis}. Het bestuur is teleurgesteld. (vertrouwen -${d})`); return; }
    return;
  }
  // een nieuw verzoek: hooguit één per halve competitie, en pas na een paar wedstrijden
  const helft = S.ronde < AANTAL_RONDES / 2 ? 1 : 2, wed = T0.wed || 0;
  if (T0.talentVHelft === `${S.jaar}|${helft}` || wed < 4 || S.ronde > AANTAL_RONDES - TALENT_WED - 2 || rnd() >= (visie() === 'jeugd' ? .3 : .15)) return;
  const x = mijnSel().filter(y => isTalent(y) && (y.bT || 0) <= wed * .4).sort((a, b) => (b.pot || b.k) - (a.pot || a.k))[0]; if (!x) return;
  T0.talentVHelft = `${S.jaar}|${helft}`;
  T0.talentV = {club:T0.club, n:x.n, naam:metVoorletter(x), start:x.bT || 0, nodig:TALENT_BASIS, tot:S.ronde + TALENT_WED};
  stuurBericht({van:voorzitter, soort:'club', icoon:'🏛️', tekst:`Trainer, ${metVoorletter(x)} (${x.lft}) is een uitzonderlijk talent. Hij moet spelen om te groeien. We willen hem de komende ${TALENT_WED} wedstrijden minstens ${TALENT_BASIS} keer in de basis zien.`,
    antw:[{l:'Komt goed, voorzitter', moraal:0, actie:'visie', ja:true}, {l:'Ik bepaal wie er speelt', moraal:0, actie:'visie', ja:false}]});
}
const bericht = (van, tekst) => stuurBericht({van, soort:'club', icoon:'🏛️', tekst, antw:[{l:'Begrepen', moraal:0}]});
// Je antwoord op het verzoek: wie weigert, kost vertrouwen (het verzoek vervalt)
registreerActie('visie', (b, a) => { const T0 = S.trainer, V = talentVerzoek(); if (!V || a.ja) return;
  V.klaar = true; T0.bestuur = clamp((T0.bestuur ?? 60) - 3, 0, 100); });
