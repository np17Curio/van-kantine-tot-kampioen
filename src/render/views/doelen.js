import { S, tmp } from '../../core/state.js';
import { keuzeKnop, knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { AANTAL_KIES, KIES_TOT, MOEITE, autoKies, beloningTekst, doelTekst, doelenVan, kiesDoelen, voortgang } from '../../game/seizoen/doelen.js';
import { blok } from './sjablonen.js';

/* ===================== Seizoensdoelen (weekscherm) ===================== */
// Begin van het seizoen: 3 doelen aanvinken uit 6. Daarna een compact paneel met per doel een voortgangsbalkje
const moeiteChip = m => `<span class="sd-moeite sd-${m}">${MOEITE[m].n}</span>`;
function vKeuze(D){
  const k = tmp.sdKeuze && tmp.sdKeuze.jaar === S.jaar ? tmp.sdKeuze.l : (tmp.sdKeuze = {jaar:S.jaar, l:[]}).l;
  const wissel = i => { const j = k.indexOf(i); if (j >= 0) k.splice(j, 1); else if (k.length < AANTAL_KIES) k.push(i); };
  const rest = KIES_TOT - S.ronde;
  return blok({label:`Seizoensdoelen · kies er ${AANTAL_KIES}`, cls:'sd-blok',
    inhoud:`<p class="muted klein-tekst">Waar ga je dit seizoen voor? Haal je een doel, dan krijg je aan het einde van het seizoen de beloning. ${rest > 1 ? `Je hebt nog ${rest} weken om te kiezen` : 'Dit is de laatste week om te kiezen'}, daarna kiest de trainer voor je.</p>
      <div class="keuzes sd-keuzes">${D.aanbod.map((d, i) => keuzeKnop(`${k.includes(i) ? '☑' : '☐'} ${esc(doelTekst(d))} ${moeiteChip(d.moeite)}`, `Beloning: ${beloningTekst(d.beloning)}`, () => wissel(i), `data-blijf aria-pressed="${k.includes(i)}"${!k.includes(i) && k.length >= AANTAL_KIES ? ' disabled' : ''}`)).join('')}</div>
      <div class="rij sd-knoppen">${knop(`Bevestig ${k.length}/${AANTAL_KIES} doelen`, () => { if (kiesDoelen(k)) tmp.sdKeuze = null; }, 'hoofd middel', `data-blijf${k.length === AANTAL_KIES ? '' : ' disabled'}`)}${knop('Kies voor mij', () => { autoKies(); tmp.sdKeuze = null; }, 'klein', 'data-blijf')}</div>`});
}
function vVoortgang(D){
  const rij = d => { const v = voortgang(d), ok = d.gehaald, mis = d.mislukt;
    return `<li class="${ok ? 'klaar' : mis ? 'mis' : ''}"><span class="vink">${ok ? '✓' : mis ? '✗' : '○'}</span><span class="sd-tekst" title="Beloning: ${esc(beloningTekst(d.beloning))}">${esc(doelTekst(d))} ${moeiteChip(d.moeite)}</span>
      <span class="b"><i style="width:${ok ? 100 : Math.round(v.pct)}%"></i></span><span class="muted">${esc(v.tekst)}</span></li>`; };
  const n = D.gekozen.filter(d => d.gehaald).length;
  return blok({label:'Seizoensdoelen', cls:'sd-blok', rechts:`<span class="label">${n}/${D.gekozen.length} gehaald</span>`,
    inhoud:`<ul class="sd-lijst">${D.gekozen.map(rij).join('')}</ul>`});
}
// Voor het weekscherm (render/views/week.js vDezeWeek). Geen doelen (oude opslag, zonder club, bij de O23): niets
export function vSeizoensdoelen(){
  const D = doelenVan(); if (!D) return '';
  if (!D.gekozen) return S.ronde < KIES_TOT ? vKeuze(D) : '';
  return vVoortgang(D);
}
// Voor het seizoensoverzicht (render/views/seizoen.js): hoeveel doelen gehaald, en de beloningen
export function vDoelenEinde(E){
  const R = E && E.doelen; if (!R) return '';
  return `<div class="paneel sd-blok"><span class="label">Seizoensdoelen: ${R.gehaald} van ${R.totaal} gehaald</span>
    <ul class="sd-lijst sd-eind">${R.regels.map(r => `<li class="${r.gehaald ? 'klaar' : 'mis'}"><span class="vink">${r.gehaald ? '✓' : '✗'}</span><span class="sd-tekst">${esc(r.tekst)} ${moeiteChip(r.moeite)}</span><span class="muted">${r.gehaald ? esc(r.beloning) : esc(r.stand)}</span></li>`).join('')}</ul></div>`;
}
