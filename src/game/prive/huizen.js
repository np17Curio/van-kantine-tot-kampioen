import { S } from '../../core/state.js';
import { geldTxt, rnd } from '../../core/utils.js';
import { thuisLand } from '../../data/landen.js';
import { WONINGEN, woning } from './wonen-auto.js';

/* ===================== Je huis staat in één land: verhuis je, dan verhuist het niet mee ===================== */
// sp.woningLand: het land waar je huidige woning staat. sp.huizen = [{id, land, verhuurd, vraag}]: huizen die je nog hebt in
// een ander land. Je kunt ze verkopen, verhuren of leeg laten staan. Kom je terug in dat land, dan woon je er weer.
const info = id => WONINGEN.find(w => w.id === id) || WONINGEN[0];
const naam = id => info(id).n.replace(/ (kopen|huren)$/, '').toLowerCase();
export const huizen = () => S.sp.huizen || (S.sp.huizen = []);
export const huisNaam = h => info(h.id).n.replace(/ (kopen|huren)$/, '');
export const huisWaarde = h => Math.round((info(h.id).prijs || 0) * .8);
export const huisHuur = h => Math.round((info(h.id).prijs || 0) / 1000);

// Oude opslag zonder woningLand: in welk land woonde je toen je dit huis kocht? (uit je loopbaan: verhuurd, terug, verhuisd)
function landVanAankoop(){
  let land = S.startLand || 'Nederland', kocht = null; const terug = [];
  for (const x of (S.car && S.car.hist) || []){
    const t = x.replace(/^[^:]*: /, ''); let m;
    if (/^verhuurd door /.test(t)){ terug.push(land); m = t.match(/ \(([^()]+)\)$/); if (m) land = m[1]; }
    else if (/^terug van huur bij /.test(t)) land = terug.pop() || land;
    else if ((m = t.match(/^verhuisd van .+ naar (.+)$/))) land = m[1];
    else if (/^verhuisd naar /.test(t)) kocht = land;
  }
  return land === thuisLand() && kocht ? kocht : thuisLand(); // (klopt het spoor niet, dan staat je huis gewoon hier)
}

// Elke week, vóór de huur betaald wordt (game/week.js, trainer/prive.js): woon je nu in een ander land dan je huis?
export function huisWeek(eerste){
  const sp = S.sp; if (!sp || !S.week) return; const land = thuisLand(), wo = woning();
  if (!sp.woningLand) sp.woningLand = wo.prijs ? landVanAankoop() : land;
  if (sp.woningLand !== land){
    const oud = sp.woningLand; sp.woningLand = land;
    if (wo.prijs || wo.id === 'studio' || wo.id === 'huurhuis'){
      if (wo.prijs) huizen().push({id:wo.id, land:oud, verhuurd:false, vraag:true});
      const i = huizen().findIndex(h => h.land === land), eigen = i >= 0 ? huizen().splice(i, 1)[0] : null;
      const weg = wo.prijs ? `Je ${naam(wo.id)} staat in ${oud} en verhuist niet mee.` : `Je zegt de huur in ${oud} op.`;
      if (eigen){ sp.woning = eigen.id; S.week.tekst.push(`${weg} In ${land} heb je nog je eigen ${naam(eigen.id)}: daar woon je weer.${eigen.verhuurd ? ' De huurders zijn vertrokken.' : ''}`); }
      else { const samen = sp.relatie && sp.relatie.samen; sp.woning = samen ? 'huurhuis' : 'studio';
        S.week.tekst.push(`${weg} In ${land} huur je nu ${samen ? 'samen een huis' : 'een studio'} (€${info(sp.woning).huur} per week). Bij Wonen kun je iets anders kiezen.`); }
    }
  }
  if (eerste) return;
  for (const h of huizen()) if (h.verhuurd){
    sp.geld += huisHuur(h);
    if (rnd() < .03){ const k = huisHuur(h) * 5; sp.geld = Math.max(0, sp.geld - k); S.week.tekst.push(`Er is een lekkage in je ${naam(h.id)} in ${h.land}. De reparatie kost ${geldTxt(k)}.`); }
  }
}
// De vraag wat je met je oude huis doet (een week later als er al iets anders speelt)
export function huisVraagWeek(){
  const h = S.sp && huizen().find(x => x.vraag); if (!h || S.wachtEv || (S.fase === 'event' && S.ev)) return;
  h.vraag = false;
  S.wachtEv = {soort:'prive', tekst:`Je woont nu in ${thuisLand()}, maar je hebt nog je ${naam(h.id)} in ${h.land}. Wat doe je ermee?`, opts:[
    {l:`Verkopen voor ${geldTxt(huisWaarde(h))}`, f(){ return verkoop(h); }},
    {l:`Verhuren voor ${geldTxt(huisHuur(h))} per week`, f(){ return verhuur(h, true); }},
    {sim:true, l:'Leeg laten staan', f(){ return `Je houdt je ${naam(h.id)} in ${h.land}. Kom je daar ooit weer wonen, dan staat het klaar.`; }}]};
}
function verkoop(h){
  const l = huizen(), i = l.indexOf(h); if (i < 0) return ''; l.splice(i, 1); S.sp.geld += huisWaarde(h);
  return `Je ${naam(h.id)} in ${h.land} is verkocht voor ${geldTxt(huisWaarde(h))}.`;
}
function verhuur(h, aan){
  h.verhuurd = aan;
  return aan ? `Er wonen nu huurders in je ${naam(h.id)} in ${h.land}. Je krijgt elke week ${geldTxt(huisHuur(h))}.` : `De huurders zijn weg uit je ${naam(h.id)} in ${h.land}. Het huis staat nu leeg.`;
}
// De knoppen bij Wonen (render/views/week.js)
const doe = t => { if (t && S.week && S.week.tekst) S.week.tekst.push(t); };
export const verkoopHuis = i => { const h = huizen()[i]; if (h){ h.vraag = false; doe(verkoop(h)); } };
export const verhuurHuis = i => { const h = huizen()[i]; if (h){ h.vraag = false; doe(verhuur(h, !h.verhuurd)); } };
