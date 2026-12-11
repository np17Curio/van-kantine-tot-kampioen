import { S, bewaar, tmp } from './state.js';
import { esc } from './utils.js';
import { maakOngedaan, vOngedaan } from '../game/transfers/ongedaan.js';
import { muziekNaRender } from './muziek.js';
import { taal, vertaal } from './taal.js';
import { vToernooi, vToernooiEinde } from '../game/interlands/toernooi.js';
import { instel, openAnims, pitchNaRender, vPitch } from '../render/pitch.js';
import { fotoNaRender, krantNaRender } from '../render/krantfoto.js';
import { voorbeeldNaRender } from '../render/pixel/voorbeeld.js';
import { vHud } from '../render/views/hud.js';
import { vOproep } from '../render/views/interland.js';
import { vMatch, vMatchEnd } from '../render/views/match.js';
import { vEinde, vOntwikkeling, vSeizoenEinde } from '../render/views/seizoen.js';
import { vStart, vZijStart } from '../render/views/start.js';
import { vStats } from '../render/views/stats.js';
import { bewegingNaRender, vBeweging } from '../render/views/beweging.js';
import { vVrijTrainen, vrijNaRender } from '../render/views/vrijtrainen.js';
import { vTrainerLive } from '../render/views/trainer-extra.js';
import { vTrainer, vTrainerAanbod, vTrainerCursus, vTrainerSeizoen, vTrainerUitslag, vZijTrainer } from '../render/views/trainer.js';
import { vVenster } from '../render/views/venster.js';
import { vEvent, vWeek } from '../render/views/week.js';
import { vZij } from '../render/views/zijbalk.js';
import { vAnalist, vAnalistSeizoen, vAnalistUitslag, vEigenaar, vEigenaarAanbod, vEigenaarLoop, vEigenaarSeizoen, vEigenaarVerkocht, vZijNa } from '../render/views/nacarriere.js';
import { vClubloos } from '../render/views/clubloos.js';
import { vSelectie, vSelectieKeuze } from '../render/views/selectiedagen.js';
import { proefNaRender, vProef } from '../render/views/proef.js';
import { vAfscheid } from '../render/views/afscheid.js';
import { bijJou } from '../game/speler/journey.js';
import { groeiNaRender } from '../render/groeipopup.js';
import { portretNaRender } from '../render/portret.js';
import { overgang } from './overgang.js';
import { zetClubKleur } from './clubkleur.js';
import { vTelefoon } from '../render/views/telefoon.js';
import { vBondscoach, vZijBondscoach } from '../render/views/trainer-bondscoach.js';
import { isBondscoach } from '../game/trainer/bondscoach.js';

/* ===================== Weergave ===================== */
// Elke knop krijgt een index in ACTS; de klik-handler in main.js voert die functie uit en tekent opnieuw.
export let ACTS = [];
export const act = fn => ACTS.push(fn) - 1;
export function knop(label, fn, cls = 'hoofd', extra = ''){ return `<button class="${cls}" data-i="${act(fn)}" ${extra}>${label}</button>`; }
export function resetActs(){ ACTS = []; }

// Kleurt effecten als "+8" (groen) en "−12" (rood) in de ondertitel van een keuze
// (eerst vertalen: daarna staan de getallen in een eigen <span> en is de zin in stukjes geknipt)
const ontsnap = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// (een tekst zonder html, maar met &quot; erin: eerst terug naar gewone tekst, anders herkent het woordenboek hem niet)
const vertaalHtml = t => taal() !== 'en' ? t : /</.test(t) || !/&(quot|#39|amp|lt|gt);/.test(t) ? vertaal(t) : ontsnap(vertaal(t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')));
export const effecten = s => vertaalHtml(String(s)).replace(/(^|[\s(·])([+−]\d+(?:[.,]\d+)?%?)/g, (_, voor, n) => `${voor}<span class="eff ${n[0] === '+' ? 'plus' : 'min'}">${n}</span>`);
// De effecten van een keuze ("Fitheid +22 · focus −3") als data-fx="fit:22,focus:-3": daarmee bewegen de meters van het dashboard
// alvast mee als je over de knop gaat (render/views/dashboard.js). Gelezen uit de Nederlandse tekst, dus vóór het vertalen
const FX_SLEUTEL = {fitheid:'fit', moraal:'moraal', focus:'focus', vertrouwen:'vert'};
export function fxAttr(s){
  const uit = []; String(s || '').replace(/<[^>]*>/g, '').replace(/\b(fitheid|moraal|focus|vertrouwen)\s*([+−-])\s*(\d+)/gi, (_, k, t, n) => { uit.push(`${FX_SLEUTEL[k.toLowerCase()]}:${t === '+' ? '' : '-'}${n}`); });
  return uit.length ? ` data-fx="${uit.join(',')}"` : '';
}
export function keuzeKnop(t, s, fn, extra = ''){ return `<button class="keuze" data-i="${act(fn)}" ${extra}${fxAttr(s)}><span class="t">${t}</span>${s ? `<span class="s">${effecten(s)}</span>` : ''}</button>`; }

// Tabbalk: tabs = [[sleutel, label, badge?]]; badge '!' is urgent, een getal is 'nog te doen'
export function tabBalk(tabs, actief, kies, cls = 'hubtabs'){
  return `<nav class="${cls}" role="tablist">${tabs.map(([k, l, badge]) => `<button class="hubtab ${k === actief ? 'aan' : ''}" role="tab" aria-selected="${k === actief}" data-i="${act(() => kies(k))}" data-blijf>${l}${badge ? `<span class="badge ${badge === '!' ? 'urgent' : ''}" aria-label="${badge === '!' ? 'actie nodig' : `${badge} open`}">${badge}</span>` : ''}</button>`).join('')}</nav>`;
}

export function render(){
  resetActs(); muziekNaRender(!!S); // (startscherm: menumuziek, in het spel: de spelmuziek)
  const veld = document.getElementById('veld'), trainerFase = S && (/^(trainer|analist|eigenaar|bondscoach)/.test(S.fase) || (S.fase === 'event' && ((S.trainer && !S.trainer.gestopt) || (S.eigenaar && !S.eigenaar.gestopt)))); // (een privégebeurtenis als trainer of clubeigenaar)
  // als clubeigenaar: na een privégebeurtenis (ook vanuit je telefoon) terug naar waar je was
  if (S && S.eigenaar && !S.eigenaar.gestopt){ if (/^eigenaar/.test(S.fase)) tmp.eigenaarFase = S.fase; else if (S.fase === 'event' && !S.priveTerug) S.priveTerug = tmp.eigenaarFase || 'eigenaar'; }
  const telFase = S && (S.fase === 'week' || ['trainer', 'eigenaar', 'eigenaarLoop', 'eigenaarSeizoen'].includes(S.fase)); // (je telefoon: ook als trainer of clubeigenaar)
  veld.innerHTML = tmp.beweging ? vBeweging() : S && tmp.vrijTrainen ? vVrijTrainen() : S && tmp.telefoon && telFase ? vTelefoon() : S && tmp.stats ? vStats() : S ? ({selectie:vSelectie, selectieKeuze:vSelectieKeuze, proef:vProef, week:vWeek, oproep:vOproep, event:vEvent, match:vMatch, matchEnd:vMatchEnd, venster:vVenster, clubloos:vClubloos, afscheid:vAfscheid, seizoenEinde:vSeizoenEinde, ontwikkeling:vOntwikkeling, toernooi:vToernooi, toernooiEinde:vToernooiEinde, einde:vEinde, trainerAanbod:vTrainerAanbod, trainerCursus:vTrainerCursus, trainerLive:vTrainerLive, trainer:vTrainer, bondscoach:vBondscoach, trainerUitslag:vTrainerUitslag, trainerSeizoen:vTrainerSeizoen, analist:vAnalist, analistUitslag:vAnalistUitslag, analistSeizoen:vAnalistSeizoen, eigenaarAanbod:vEigenaarAanbod, eigenaar:vEigenaar, eigenaarSeizoen:vEigenaarSeizoen, eigenaarLoop:vEigenaarLoop, eigenaarVerkocht:vEigenaarVerkocht}[S.fase] || vStart)() : vStart();
  // als clubeigenaar: wat er privé gebeurde (je kinderen, je relatie, gebeurtenissen)
  if (S && !tmp.telefoon && S.eigenaar && !S.eigenaar.gestopt && /^eigenaar/.test(S.fase) && (S.priveLog || []).length) veld.insertAdjacentHTML('afterbegin', `<div class="paneel"><span class="label">Privé</span>${S.priveLog.map(t => `<p class="muted klein-tekst">${esc(t)}</p>`).join('')}</div>`);
  // Net een transfer gedaan (en nog geen wedstrijd gespeeld)? Bovenaan een knop om hem ongedaan te maken (transfers/ongedaan.js)
  if (S && !tmp.beweging && !tmp.stats && ['week', 'venster', 'event'].includes(S.fase)){ const o = vOngedaan();
    if (o) veld.insertAdjacentHTML('afterbegin', `<div class="paneel ongedaan"><span class="label">Spijt van je transfer?</span><div class="rij" style="gap:8px;align-items:center;flex-wrap:wrap">${knop(`↶ ${o.label} ongedaan maken`, maakOngedaan, 'klein', 'data-bevestig="Je gaat terug naar het moment vlak voor deze transfer. Alles wat je daarna deed, vervalt." data-ja="Ja, ongedaan maken"')}<span class="muted klein-tekst">Kan tot je volgende wedstrijd.</span></div></div>`); }
  // (de zijkant scrolt zelf: na het opnieuw tekenen dezelfde scrollpositie houden, anders springt hij bij elke klik naar boven)
  const zij = document.getElementById('zij'), zijScroll = zij.scrollTop;
  zij.innerHTML =S && /^(analist|eigenaar)/.test(S.fase) ? (vZijNa() || vZijStart()) : S && S.trainer && trainerFase ? (isBondscoach() ? vZijBondscoach() : vZijTrainer()) : S && S.fase !== 'einde' && !trainerFase && !S.selectie ? vZij() : vZijStart();
  zij.scrollTop = zijScroll;
  const hud = document.getElementById('hud');
  hud.innerHTML = vHud(!!(S && !trainerFase && S.fase !== 'einde' && !S.selectie));
  document.body.dataset.fase = tmp.beweging ? 'beweging' : S && tmp.vrijTrainen ? 'vrijtrainen' : S ? (tmp.stats ? 'stats' : S.fase) : 'start';
  try { zetClubKleur(); } catch (e){ console.error('clubkleur', e); } // (het accent in de kleuren van je club: core/clubkleur.js)
  document.documentElement.style.setProperty('--hud-h', hud.offsetHeight + 'px');
  overgang(document.body.dataset.fase, !!S && instel().anim !== 'uit'); // (een pixelwipe als je van scherm wisselt: core/overgang.js)
  // Laatste actie van de wedstrijd nog niet in beeld gezien? Dan het veld boven het eindscherm
  if (S && !tmp.beweging && !tmp.vrijTrainen && !tmp.stats && S.fase === 'matchEnd' && S.M && openAnims(S.M).length && instel().anim !== 'uit') veld.insertAdjacentHTML('afterbegin', vPitch());
  const log = veld.querySelector('.log'); if (log) log.scrollTop = log.scrollHeight;
  try { pitchNaRender(); } catch (e){ console.error('veld', e); }
  try { bewegingNaRender(); } catch (e){ console.error('bewegingseditor', e); }
  try { vrijNaRender(); } catch (e){ console.error('vrij trainen', e); }
  try { fotoNaRender(); } catch (e){ console.error('krantenfoto', e); }
  try { krantNaRender(); } catch (e){ console.error('pixelkrant', e); }
  try { voorbeeldNaRender(); } catch (e){ console.error('pixelspeler', e); }
  try { proefNaRender(); } catch (e){ console.error('proeftraining', e); }
  markeerSneltoetsen(veld);
  if (S) bewaar();
  // Net getekend bij een nieuwe club? Dan de animatie (over het spel heen; het spel zelf is al bijgewerkt)
  // Als trainer een speler gekocht? Dan de presentatie in het stadion (rugnummer, shirt, hooghouden, de pers)
  // Iets dat net bovenaan verscheen (een onderhandeling): erheen scrollen
  if (tmp.scrollNaar){ const el = document.querySelector(tmp.scrollNaar); tmp.scrollNaar = null; if (el) el.scrollIntoView({block:'start', behavior:'smooth'}); }
  if (S && tmp.presentatie){ const o = tmp.presentatie; tmp.presentatie = null; speelPresentatieNu(o); }
  if (S && tmp.ondertekening){ const o = tmp.ondertekening; tmp.ondertekening = null; if (instel().transferAnim !== 'uit') speelOndertekening(o); }
  // Net een activiteit gekozen in het weekoverzicht? Dan een korte animatie van die training (render/trainingscene.js)
  let trainP = null; if (S && tmp.trainAnim){ const o = tmp.trainAnim; tmp.trainAnim = null; if (!tmp.simBezig && instel().trainAnim !== 'uit') trainP = speelTrainingNu(o); }
  // Iets gegroeid (een eigenschap +1, een nieuw spierniveau)? Dan een korte pop-up, na de trainingsanimatie (render/groeipopup.js)
  if (S) try { groeiNaRender(trainP); } catch (e){ console.error('groeipop-up', e); }
  try { portretNaRender(); } catch (e){ console.error('portret', e); } // (jouw pixelspeler in de zijbalk en het dashboard: render/portret.js)
  // Een prijs gewonnen? Dan eerst de huldiging; een persconferentie die nog open staat komt daarna (als speler na de wedstrijd, als trainer ervoor)
  if (S && !tmp.beweging && !tmp.vrijTrainen && !tmp.stats && !tmp.simBezig){ if (SAMEN_BEZIG || samenCheck()) return; if (S.mijlpaalGoal || MIJL_BEZIG) mijlpaalCheck(); else if (S.huldiging || HULD_BEZIG) huldigingCheck(); else if (galaOpen()) galaCheck(); else persCheck(); }
}
// De huldiging (render/huldigingscene.js): S.huldiging = {soort, prijs, clubId of land}, gezet bij de winst van een beker, de titel of een toernooi.
// Na een wedstrijd pas als de laatste actie op het veld is uitgespeeld (zoals de persconferentie hieronder)
let HULD = null, HULD_BEZIG = false, huldWacht = 0, huldSinds = 0;
function huldigingCheck(){
  if (HULD_BEZIG || !S.huldiging || S.fase === 'match') return;
  if (S.fase === 'matchEnd' && S.M){ const open = openAnims(S.M); huldSinds = huldSinds || Date.now(); const lang = Date.now() - huldSinds > 5000; // (hooguit 5 seconden wachten)
    (S.M.gesimuleerd || lang ? open : open.slice(0, -1)).forEach(a => { a.gezien = true; }); }
  if (S.fase === 'matchEnd' && S.M && openAnims(S.M).length && instel().anim !== 'uit'){ clearTimeout(huldWacht); huldWacht = setTimeout(() => { if (S && S.huldiging) huldigingCheck(); }, 600); return; }
  const o = S.huldiging; S.huldiging = null; huldSinds = 0; bewaar();
  if (instel().huldigingAnim === 'uit'){ render(); return; }
  HULD_BEZIG = true;
  speelHuldigingNu(o).finally(() => { HULD_BEZIG = false; if (S) render(); });
}
// Een mijlpaalgoal (render/mijlpaalscene.js): S.mijlpaalGoal = {n, zij, clubId, soort}, gezet na je 1e, 50e en 100e goal (game/speler/mijlpaalgoal.js).
// Net als de huldiging pas als de laatste actie op het veld is uitgespeeld; daarna komen een huldiging en de persconferentie
let MIJL = null, MIJL_BEZIG = false, mijlWacht = 0, mijlSinds = 0;
function mijlpaalCheck(){
  if (MIJL_BEZIG || !S.mijlpaalGoal || S.fase === 'match') return;
  if (S.fase === 'matchEnd' && S.M){ const open = openAnims(S.M); mijlSinds = mijlSinds || Date.now(); const lang = Date.now() - mijlSinds > 5000;
    (S.M.gesimuleerd || lang ? open : open.slice(0, -1)).forEach(a => { a.gezien = true; }); }
  if (S.fase === 'matchEnd' && S.M && openAnims(S.M).length && instel().anim !== 'uit'){ clearTimeout(mijlWacht); mijlWacht = setTimeout(() => { if (S && S.mijlpaalGoal) mijlpaalCheck(); }, 600); return; }
  const o = S.mijlpaalGoal; S.mijlpaalGoal = null; mijlSinds = 0; bewaar();
  if (instel().huldigingAnim === 'uit'){ render(); return; } // (dezelfde instelling als de huldiging: feestscènes aan of uit)
  MIJL_BEZIG = true;
  speelMijlpaalNu(o).finally(() => { MIJL_BEZIG = false; if (S) render(); });
}
// Samen bij dezelfde club met je jeugdvriend(in) (render/samenscene.js): één keer per club, in het weekoverzicht.
// Speel je niet meer samen, dan wordt het onthouden gewist: kom je later weer samen, dan vieren jullie het opnieuw.
// Staat er nog een andere scène (de contractscène na een transfer), dan eerst die laten uitspelen
let SAMEN = null, SAMEN_BEZIG = false, samenWacht = 0;
function samenCheck(){
  const sp = S.sp, v = sp && sp.vriend; if (!v || SAMEN_BEZIG || S.fase !== 'week') return false;
  let samen = false; try { samen = bijJou(); } catch (e){}
  if (!samen){ if (v.samenClub != null) v.samenClub = null; return false; }
  if (v.samenClub === sp.club) return false;
  if (document.querySelector('body > .cutscene:not(.uit)')){ clearTimeout(samenWacht); samenWacht = setTimeout(() => { if (S) render(); }, 1200); return false; }
  v.samenClub = sp.club; bewaar();
  if (instel().huldigingAnim === 'uit') return false; // (dezelfde instelling als de huldiging: feestscènes aan of uit)
  SAMEN_BEZIG = true;
  speelSamenNu().finally(() => { SAMEN_BEZIG = false; if (S) render(); });
  return true;
}
export function speelSamenNu(){ return (SAMEN || (SAMEN = import('../render/samenscene.js'))).then(m => m.speelSamen()).catch(e => console.warn('samen', e)); }
let TRAIN = null;
export function speelTrainingNu(o){ return (TRAIN || (TRAIN = import('../render/trainingscene.js'))).then(m => m.speelTraining(o)).catch(e => console.warn('training', e)); }
export function speelMijlpaalNu(o){ return (MIJL || (MIJL = import('../render/mijlpaalscene.js'))).then(m => m.speelMijlpaal(o)).catch(e => console.warn('mijlpaalgoal', e)); }
export function speelHuldigingNu(o){ return (HULD || (HULD = import('../render/huldigingscene.js'))).then(m => m.speelHuldiging(o)).catch(e => console.warn('huldiging', e)); }
// Het gala van de Gouden Bal (render/galascene.js): één keer, op het eindscherm van het seizoen waarin je hem wint (S.eind.gala,
// gezet door game/seizoen/gouden-bal-winst.js). Hangt aan dezelfde instelling als de huldiging
let GALA = null, GALA_BEZIG = false;
const galaOpen = () => S.fase === 'seizoenEinde' && S.eind && S.eind.gala && !S.eind.gala.animGezien;
function galaCheck(){
  if (GALA_BEZIG) return;
  S.eind.gala.animGezien = true; bewaar();
  if (instel().huldigingAnim === 'uit') return;
  GALA_BEZIG = true;
  speelGalaNu().finally(() => { GALA_BEZIG = false; if (S) render(); });
}
export function speelGalaNu(o){ return (GALA || (GALA = import('../render/galascene.js'))).then(m => m.speelGala(o)).catch(e => console.warn('gala', e)); }
let PERS = null, persWacht = 0;
function persOpenNu(){
  const P = S.fase === 'matchEnd' && S.M ? S.M.pers : S.fase === 'trainer' && S.trainer ? S.trainer.pers : null;
  return P && !P.getoond && !P.klaar ? P : null;
}
function persCheck(){
  const P = persOpenNu(); if (!P) return;
  // eerst de laatste actie van de wedstrijd op het veld laten uitspelen
  // (een gesimuleerde wedstrijd: niet eerst alle acties afspelen; anders hooguit de laatste, zodat je niet lang hoeft te wachten)
  if (S.fase === 'matchEnd'){ const open = openAnims(S.M); P.wachtSinds = P.wachtSinds || Date.now(); const lang = Date.now() - P.wachtSinds > 5000; // (hooguit 5 seconden wachten)
    (S.M.gesimuleerd || lang ? open : open.slice(0, -1)).forEach(a => { a.gezien = true; }); }
  if (S.fase === 'matchEnd' && openAnims(S.M).length && instel().anim !== 'uit'){ clearTimeout(persWacht); persWacht = setTimeout(() => { if (S && persOpenNu() === P) persCheck(); }, 600); return; }
  P.getoond = true; bewaar();
  (PERS || (PERS = import('../render/persscene.js'))).then(m => m.speelPersconferentie()).catch(e => console.warn('persconferentie', e)).finally(() => { if (S) render(); });
}
let PRESENTATIE = null;
function speelPresentatieNu(o){
  if (instel().transferAnim === 'uit' || tmp.simBezig) return import('../game/trainer/presentatie.js').then(m => { m.rondPresentatieAf(o.n, {}); bewaar(); }).catch(e => console.warn('presentatie', e));
  return (PRESENTATIE || (PRESENTATIE = import('../render/presentatiescene.js'))).then(m => m.speelPresentatie(o)).catch(e => console.warn('presentatie', e)).finally(() => { if (S) render(); });
}
let CONTRACT = null;
export function speelOndertekening(o){
  return (CONTRACT || (CONTRACT = import('../render/contractscene.js'))).then(m => m.speelContractScene(o)).catch(e => console.warn('transfer-animatie', e));
}

// Nummer 1-9 op de eerste keuzes in het speelveld, en de hoofdknop (Enter) markeren
function markeerSneltoetsen(veld){
  // Knoppen in een dichtgeklapt paneel tellen niet mee
  [...veld.querySelectorAll('.keuze:not([disabled])')].filter(b => !b.closest('details:not([open])')).forEach((b, i) => { if (i < 9) b.dataset.sneltoets = i + 1; });
  const hoofd = [...veld.querySelectorAll('.hoofd:not([disabled])')].filter(b => !b.closest('.paneel, .keuzes'));
  const primair = hoofd[hoofd.length - 1];
  if (primair) primair.dataset.primair = '';
}
