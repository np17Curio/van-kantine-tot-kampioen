import { S } from '../../core/state.js';
import { clamp, pick, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { thuisLand } from '../../data/landen.js';

/* ===================== Exen: ze vergeten niet wat er gebeurde ===================== */
// Bij elke breuk (eindRelatie in gebeurtenissen.js) onthouden we hoe het ging: S.sp.exInfo[naam] =
//   {wrok 0-100, vreemd (wist dat je vreemdging), met (met wie), verlaten (je verliet haar/hem voor die persoon), getrouwd, weken, jaar}.
// De vlaggen op je relatie zetten vreemdgaan.js (betrapt/opgebiecht: r.weetVreemd, r.vreemdMet) en affaire-einde.js (r.verlatenVoor).
// De telefoon (telefoon-contact.js) gebruikt dit: een ex die je bedroog appt niet vrolijk terug alsof er niks is gebeurd.
// Wrok zakt langzaam (per seizoen), en een gemeend sorry helpt een beetje.
const info = () => (S.sp.exInfo || (S.sp.exInfo = {}));
// Oudere saves (van voor dit bestand): afleiden uit je liefdesgeschiedenis (dates.js). Had je tijdens die relatie een affaire, dan weet je ex het.
const tijd = d => d && d.jaar != null ? d.jaar * 100 + d.ronde : null;
export const exVerleden = naam => (S && S.sp ? haal(naam) : null);
function haal(naam){
  const i = info(); if (i[naam]) return i[naam];
  if (!(S.sp.exen || []).includes(naam)) return null;
  const l = S.sp.liefdes || [], rel = l.find(x => x.soort === 'relatie' && x.naam === naam && x.eind);
  const a = rel && tijd(rel.start) != null ? l.find(x => x.soort !== 'relatie' && x.metPartner && tijd(x.start) != null && tijd(x.start) <= (tijd(rel.eind) ?? 1e9) && (tijd(x.eind) ?? 1e9) >= tijd(rel.start)) : null;
  i[naam] = {wrok:a ? 65 : 25, vreemd:!!a, met:a ? a.naam : null, verlaten:a && a.hoe === 'werd je partner' ? a.naam : null, getrouwd:!!(rel && rel.getrouwd), weken:0, jaar:rel && rel.eind && rel.eind.jaar != null ? rel.eind.jaar : S.jaar};
  return i[naam];
}

export function onthoudBreuk(r){
  if (!S || !S.sp || !r || !r.naam) return;
  const vreemd = !!r.weetVreemd, verlaten = r.verlatenVoor || null;
  const wrok = clamp(Math.round(25 + (vreemd ? 40 : 0) + (verlaten ? 20 : 0) + (r.getrouwd ? 10 : 0) - (r.band ?? 40) / 5), 0, 100);
  info()[r.naam] = {land:thuisLand(), wrok, vreemd, met:r.vreemdMet || verlaten || null, verlaten, getrouwd:!!r.getrouwd, weken:r.weken || 0, jaar:S.jaar};
}

// Vrienden gebleven met je ex (telefoon-contact.js: optie 'vrienden'; problemen in je relatie: ex-vrienden.js)
export const exVriend = naam => !!(S && S.sp && S.sp.exInfo && S.sp.exInfo[naam] && S.sp.exInfo[naam].vriend);
export function zetExVriend(naam, aan){ const x = S && S.sp && haal(naam); if (x) x.vriend = !!aan; }
export const exVrienden = () => (S && S.sp ? (S.sp.exen || []).filter(n => exVriend(n) && !(S.sp.relatie && !S.sp.relatie.uit && S.sp.relatie.naam === n)) : []);

export const exBekend = naam => !!(S && S.sp && S.sp.exInfo && S.sp.exInfo[naam]);
// De wrok van nu (zakt 10 per seizoen; vreemdgaan blijft veel langer hangen: 4 per seizoen)
export function exWrok(naam){
  const x = S && S.sp && haal(naam); if (!x) return 25;
  const jaren = Math.max(0, S.jaar - (x.jaar ?? S.jaar));
  return clamp(Math.round(x.wrok - jaren * (x.vreemd ? 4 : 10)), 0, 100);
}
export function modExWrok(naam, n){ const x = haal(naam); if (x) x.wrok = clamp(x.wrok + n, 0, 100); }
// De band waarmee je ex begint in je telefoon (veel wrok = koel)
export const exStartBand = naam => clamp(Math.round(55 - exWrok(naam) * .7), 0, 60);
// Heeft je ex je geblokkeerd?
export const exGeblokt = naam => !!(S && S.sp && S.sp.exInfo && S.sp.exInfo[naam] && S.sp.exInfo[naam].blok);

// Een reactie die bij jullie verleden past (of null: dan gewoon de normale reactie). k = wat je stuurde ('hoi', 'sorry', 'kids', of 'bel')
export function exReactie(naam, k){
  const x = haal(naam); if (!x) return null;
  const w = exWrok(naam), met = x.met;
  if (k === 'sorry'){
    if (x.vreemd && w >= 50){ modExWrok(naam, -4); return pick([`Sorry? Je ging met ${met || 'iemand anders'} naar bed terwijl ik thuis op je wachtte.`, 'Sorry maakt niet ongedaan wat je hebt gedaan.', `Weet je hoe het voelde om dat over ${met || 'haar'} te horen? Nee. Dat weet je niet.`]); }
    modExWrok(naam, -8); return null;
  }
  if (k === 'terug' && x.vreemd && w >= 40) return pick([`Terug? Na ${met || 'wat je hebt gedaan'}? Je meent het niet.`, 'Je hebt me bedrogen. Daar kom je niet zomaar mee weg.', 'Ik heb maanden gehuild om jou. Nee.']);
  if (k === 'flirt' && w >= 40) return pick(x.vreemd ? [`Flirten? Na ${met || 'wat je hebt gedaan'}? Echt niet.`, 'Bewaar dat maar voor je volgende slachtoffer.'] : ['Nee. Daar trap ik niet meer in.', 'Stop. Dat is voorbij.']);
  if (k === 'kids' || k === 'foto' || k === 'zien') return w >= 70 && rnd() < .5 ? pick(['Over de kinderen praten we via de advocaat.', 'Je hoort het wel. Kort houden graag.']) : null;
  // te veel wrok: geblokkeerd
  if (w >= 80 && rnd() < .5){ x.blok = true; return pick(['Waag het niet om mij nog te appen. Ik blokkeer je.', 'Na alles wat je hebt gedaan? Nee. Weg.', 'Je bent geblokkeerd.']); }
  if (x.vreemd && w >= 40) return pick(met ? [`Nu app je mij? Ga ${met} maar appen.`, `Hoe gaat het met ${met}? O nee, dat wil ik niet weten.`, `Ik heb nog steeds die berichten van ${met} in mijn hoofd. Laat me.`]
    : ['Nu app je mij? Na wat je hebt gedaan?', 'Je bent vreemdgegaan. Wat wil je nog van me?', 'Ik vertrouw je voor geen meter meer.']);
  if (x.verlaten && w >= 40) return pick([`Je koos voor ${x.verlaten}. Leef daar maar mee.`, `Is het niet leuk meer met ${x.verlaten}? Jammer dan.`]);
  if (w >= 55) return pick(['Wat moet je?', 'Ik heb hier echt geen zin in.', 'Hm.']);
  if (x.vreemd && rnd() < (w >= 20 ? .7 : .35)) return pick(['Het gaat wel. Ik ben eroverheen, maar vergeten doe ik het nooit.', 'Prima. Ik heb geleerd om niet meer zo naïef te zijn.']);
  return null;
}
export function exBelReactie(naam){
  const x = haal(naam); if (!x) return null;
  const w = exWrok(naam);
  if (w >= 70) return pick([`Je belt ${naam}. ${pa.Ze} drukt je meteen weg.`, `Je belt ${naam}. Na één keer overgaan: "Bel me niet meer." Klik.`]);
  if (x.vreemd && w >= 40) return pick([`Je belt ${naam}. Binnen een minuut gaat het over ${x.met || 'je vreemdgaan'}. ${pa.Ze} hangt huilend op.`, `Je belt ${naam}. "Weet je wel wat je me hebt aangedaan?" Het wordt een kort gesprek.`]);
  return null;
}
