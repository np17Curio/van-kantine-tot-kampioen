import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, rnd } from '../../core/utils.js';
import { isVrouw, pa, partnerVrouw } from '../../core/geslacht.js';
import { modArgwaan } from './argwaan.js';

/* ===================== Geen kinderen (meer): je laten steriliseren ===================== */
// sp.steriel = {jaar, poging}: er komen geen nieuwe zwangerschappen meer (intiem.js, onenightstand.js). Wie al zwanger was, blijft zwanger.
// Je kunt het laten herstellen, maar dat is duur en lukt niet altijd (één poging per seizoen).
export const steriel = () => !!(S.sp && S.sp.steriel);
export const STERIEL_PRIJS = () => (isVrouw() ? 1500 : 400);
export const HERSTEL_PRIJS = 4000;
// Alleen als een zwangerschap ook echt kan (een man en een vrouw) en je zelf niet zwanger bent
export const magSteriel = () => { const sp = S.sp; return !!sp && sp.leeftijd >= 18 && isVrouw() !== partnerVrouw() && !(sp.zwanger > 0); };
export const magHerstel = () => steriel() && S.sp.steriel.poging !== S.jaar;
const relatie = () => { const r = S.sp.relatie; return r && !r.uit ? r : null; };
const band = n => { const r = relatie(); if (r) r.band = clamp((r.band ?? 50) + n, 0, 100); };

export function vraagSteriel(){
  const sp = S.sp; if (steriel() || !magSteriel() || (sp.geld || 0) < STERIEL_PRIJS()) return;
  const r = relatie(), al = (sp.kinderen || []).length;
  const doe = () => { sp.geld -= STERIEL_PRIJS(); sp.steriel = {jaar:S.jaar}; mod('fit', isVrouw() ? -15 : -8);
    return `De ingreep is gelukt. Je doet het een paar dagen rustig aan. Vanaf nu kun je geen kinderen meer krijgen.`; };
  S.ev = {soort:'prive', tekst:`Je zit bij de dokter. "Als we dit doen, kun je geen kinderen meer krijgen. Herstellen kan soms, maar dat lukt niet altijd. Weet je het zeker?" De ingreep kost ${geldTxt(STERIEL_PRIJS())}.`, opts:[
    ...(r ? [
      {l:`Ja, en je bespreekt het eerst met ${r.naam}`, f(){ const eens = rnd() < (al ? .8 : .4); band(eens ? 3 : -8);
        return `${eens ? `${r.naam} knikt. "Ik snap het. Voor mij is het ook goed zo."` : `${r.naam} is er stil van. "Ik had nog graag een kindje met je gewild." Maar het is jouw keuze.`} ${doe()}`; }},
      {l:`Ja, maar je zegt niks tegen ${r.naam}`, f(){ modArgwaan(8); return `${doe()} ${r.naam} vraagt waarom je zo moeilijk loopt. "Training," zeg je.`; }}]
      : [{l:'Ja, ik weet het zeker', f(){ return doe(); }}]),
    {sim:true, l:'Toch niet', f(){ return 'Je bedankt de dokter en gaat weer naar huis. Je kunt altijd nog terugkomen.'; }}]};
  S.fase = 'event';
}
export function herstelSteriel(){
  const sp = S.sp; if (!magHerstel() || (sp.geld || 0) < HERSTEL_PRIJS) return;
  sp.geld -= HERSTEL_PRIJS; mod('fit', -8);
  if (rnd() < .6){ sp.steriel = null; mod('moraal', 4); S.week.tekst.push('De hersteloperatie is gelukt. Je kunt weer kinderen krijgen.'); }
  else { sp.steriel.poging = S.jaar; mod('moraal', -4); S.week.tekst.push('De hersteloperatie is niet gelukt. Volgend seizoen kun je het nog eens proberen.'); }
}
