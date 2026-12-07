import { S, tmp } from '../../core/state.js';
import { act, knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { AANTAL_KIES, MOEITE, autoKies, beloningTekst, doelTekst, doelenVan, kiesDoelen, kiesTot, voortgang, zorgVoorDoelen } from '../../game/seizoen/doelen.js';
import '../../styles/doelen-keuze.css';
import { blok } from './sjablonen.js';

/* ===================== Seizoensdoelen (weekscherm) ===================== */
// Begin van het seizoen: 3 doelen kiezen uit 7 kaartjes. Daarna een compact paneel met per doel een voortgangsbalkje
const moeiteChip = m => MOEITE[m] ? `<span class="sd-moeite sd-${m}">${MOEITE[m].n}</span>` : '';
const ICOON = {goals:'⚽', assists:'🎯', basis:'📋', wed:'👟', cijfer:'⭐', geenRood:'🟥', maxGeel:'🟨', plek:'🏆', nul:'🧤', tegen:'🛡️', waarde:'💰', debuut:'🇳🇱', interlands:'🌍'};
const BELONING_ICOON = {geld:'💶', moraal:'😊', rep:'📣', vert:'🤝', talent:'📈'};
function kaart(d, i, gekozen, vol, wissel){
  const b = d.beloning, uit = !gekozen && vol;
  return `<button class="sd-kaart sd-k-${d.moeite}${gekozen ? ' aan' : ''}" data-i="${act(wissel)}" data-blijf aria-pressed="${gekozen}"${uit ? ' disabled' : ''}>
    <span class="sd-kop"><span class="sd-icoon" aria-hidden="true">${ICOON[d.soort] || '🎯'}</span>${moeiteChip(d.moeite)}<span class="sd-vink" aria-hidden="true">${gekozen ? '✓' : ''}</span></span>
    <span class="sd-doel">${esc(doelTekst(d))}</span>
    <span class="sd-beloning">${b ? `<span aria-hidden="true">${BELONING_ICOON[b.soort] || '🎁'}</span> ${esc(beloningTekst(b))}` : ''}</span></button>`;
}
function vKeuze(D){
  const k = tmp.sdKeuze && tmp.sdKeuze.jaar === S.jaar && tmp.sdKeuze.club === D.club ? tmp.sdKeuze.l : (tmp.sdKeuze = {jaar:S.jaar, club:D.club, l:[]}).l;
  const wissel = i => () => { const j = k.indexOf(i); if (j >= 0) k.splice(j, 1); else if (k.length < AANTAL_KIES) k.push(i); };
  const rest = kiesTot(D) - S.ronde, vol = k.length >= AANTAL_KIES, nog = AANTAL_KIES - k.length;
  const intro = D.start > 0 ? 'Je begint halverwege het seizoen: deze doelen gaan over de rest van het seizoen (wat je al hebt, telt mee).' : 'Waar ga je dit seizoen voor?';
  return blok({label:`Seizoensdoelen · kies er ${AANTAL_KIES}`, cls:'sd-blok sd-kiezen',
    inhoud:`<p class="muted klein-tekst">${intro} Haal je een doel, dan krijg je aan het einde van het seizoen de beloning. Hoe moeilijker, hoe groter de beloning. ${rest > 1 ? `Je hebt nog ${rest} weken om te kiezen` : 'Dit is de laatste week om te kiezen'}, daarna kiest de trainer voor je.</p>
      <div class="sd-kaarten">${D.aanbod.map((d, i) => kaart(d, i, k.includes(i), vol, wissel(i))).join('')}</div>
      <div class="rij sd-knoppen">${knop(vol ? `Deze ${AANTAL_KIES} doelen` : `Kies nog ${nog} ${nog === 1 ? 'doel' : 'doelen'}`, () => { if (kiesDoelen(k)) tmp.sdKeuze = null; }, 'hoofd middel', `data-blijf${vol ? '' : ' disabled'}`)}${knop('Kies voor mij', () => { autoKies(); tmp.sdKeuze = null; }, 'klein', 'data-blijf')}</div>`});
}
function vVoortgang(D){
  const rij = d => { const v = voortgang(d), ok = d.gehaald, mis = d.mislukt;
    return `<li class="${ok ? 'klaar' : mis ? 'mis' : ''}"><span class="vink">${ok ? '✓' : mis ? '✗' : '○'}</span><span class="sd-tekst" title="Beloning: ${esc(beloningTekst(d.beloning))}">${esc(doelTekst(d))} ${moeiteChip(d.moeite)}</span>
      <span class="b"><i style="width:${ok ? 100 : Math.round(v.pct)}%"></i></span><span class="muted">${esc(v.tekst)}</span></li>`; };
  const n = D.gekozen.filter(d => d && d.gehaald).length;
  return blok({label:'Seizoensdoelen', cls:'sd-blok', rechts:`<span class="label">${n}/${D.gekozen.length} gehaald</span>`,
    inhoud:`<ul class="sd-lijst">${D.gekozen.filter(Boolean).map(rij).join('')}</ul>`});
}
// Voor het weekscherm (render/views/week.js vDezeWeek). Geen doelen (oude opslag, zonder club, bij de O23): niets
export function vSeizoensdoelen(){
  let D = doelenVan();
  try { D = zorgVoorDoelen(); } catch (e){ console.error('seizoensdoelen', e); }
  if (!D) return '';
  if (!Array.isArray(D.gekozen)) return Array.isArray(D.aanbod) && D.aanbod.length >= AANTAL_KIES && S.ronde < kiesTot(D) ? vKeuze(D) : '';
  return vVoortgang(D);
}
// Voor het seizoensoverzicht (render/views/seizoen.js): hoeveel doelen gehaald, en de beloningen
export function vDoelenEinde(E){
  const R = E && E.doelen; if (!R) return '';
  return `<div class="paneel sd-blok"><span class="label">Seizoensdoelen: ${R.gehaald} van ${R.totaal} gehaald</span>
    <ul class="sd-lijst sd-eind">${R.regels.map(r => `<li class="${r.gehaald ? 'klaar' : 'mis'}"><span class="vink">${r.gehaald ? '✓' : '✗'}</span><span class="sd-tekst">${esc(r.tekst)} ${moeiteChip(r.moeite)}</span><span class="muted">${r.gehaald ? esc(r.beloning) : esc(r.stand)}</span></li>`).join('')}</ul></div>`;
}
