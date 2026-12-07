import { S, club, ovr, tmp } from '../../core/state.js';
import { act, knop } from '../../core/ui.js';
import { clamp, esc, geldTxt } from '../../core/utils.js';
import { AANTAL_RONDES, AGENTEN, DIVS, LAAGSTE, NIVEAU } from '../../data/gegevens.js';
import { SPEEL_LANDEN, thuisLand, cupNaam } from '../../data/landen.js';
import { karakter } from '../../game/transfers/zaakwaarnemer.js';
import { agentGewisseld, agentNaam, magAgent, mijnAgent, wisselAgent, agentReset, clubIndex, clubsVanNiveau, doelBod, doelVan, eisenVoor, eliteClubs, eliteLand, infoVan, isHier, kaal, kiesDoel, norm, vraagAgent, wanneerBod, zoekClub } from '../../game/transfers/zaakwaarnemer.js';
import { rolRij } from './venster.js';
import '../../styles/zaakwaarnemer.css';

// Hoe ver ligt een club van jouw huidige niveau? (d = {club, land})
export function stapTag(d){
  const c = infoVan(d), eigen = club(), sprong = eigen.t - c.t;
  if (isHier(d)) return ['Jouw club', ''];
  if (sprong > mijnAgent().bereik) return ['Te grote stap', 'teveel'];
  if (sprong >= 3) return ['Drie niveaus hoger', 'twee'];
  if (sprong === 2) return ['Twee niveaus hoger', 'twee'];
  if (sprong === 1) return ['Stap omhoog', 'omhoog'];
  if (sprong === 0) return [c.s > eigen.s ? 'Sterker, zelfde niveau' : 'Zelfde niveau', ''];
  return ['Stap terug', ''];
}
export const clubNiveau = d => { const c = infoVan(d); return `${c.t === 0 ? `${DIVS[0]} · ${esc(eliteLand(d))}` : d.land ? `🌍 ${esc(d.land)} · ${esc(c.div)}` : DIVS[c.t]} · sterkte ${c.s}`; };
const suggKnop = d => `<button class="sugg" data-i="${act(() => { tmp.agentQ = ''; kiesDoel(d); })}" data-blijf data-naar="agentPanel"><b>${esc(infoVan(d).n)}</b><span class="niv">${clubNiveau(d)}</span></button>`;
// Live suggesties tijdens het typen, met land en niveau erbij
export function suggHtml(q){
  const n = norm(q || ''), k = kaal(q || '');
  if (!n) return '';
  let ds = clubIndex().filter(x => norm(x.n).includes(n) || (k.length >= 3 && kaal(x.n).includes(k))).map(x => doelVan(x.club, x.land));
  if (!ds.length){ const r = zoekClub(q); ds = r.doel ? [r.doel] : r.sugg || []; }
  return ds.slice(0, 6).map(suggKnop).join('');
}
// Eén club in de lijst, met de kies-knop (land: bij de Elite het land van de club erbij)
function clubRij(d, metLand){
  const [tag, cls] = stapTag(d), c = infoVan(d);
  return `<div class="clubrij ${isHier(d) ? 'mijn' : ''}"><div><span><b>${esc(c.n)}</b> <span class="niv">· ${metLand ? `${esc(eliteLand(d))} · ` : ''}sterkte ${c.s}</span></span><span class="tag ${cls}">${tag}</span></div>${isHier(d) ? '' : knop('Kies', () => { tmp.clubLijstOpen = false; kiesDoel(d); }, 'klein', 'data-blijf data-naar="agentPanel"')}</div>`;
}
// Alle clubs per niveau, per land (je eigen land eerst). De topclubs van Europa spelen in de hoogste competitie van hun land
export function vClubOverzicht(){
  const eigen = club(), hier = thuisLand(), keuzes = [hier, ...SPEEL_LANDEN.filter(l => l !== hier)];
  const land = keuzes.includes(tmp.agentLand) ? tmp.agentLand : hier, thuis = land === hier;
  const naam = l => l === hier ? `${esc(l)} (hier)` : `🌍 ${esc(l)}`;
  let h = `<details class="clubs" id="clubLijstPanel" ${tmp.clubLijstOpen ? 'open' : ''}><summary class="label">Alle clubs per niveau</summary>
    <div class="landkeuze">${keuzes.map(l => knop(naam(l), () => { tmp.agentLand = l; tmp.clubLijstOpen = true; }, `klein${l === land ? ' actief' : ''}`, 'data-blijf data-naar="clubLijstPanel"')).join('')}</div>`;
  if (!thuis && S.sp.leeftijd < 18) h += `<p class="muted klein-tekst">Naar het buitenland kan pas vanaf je 18e.</p>`;
  for (let t = 1; t <= LAAGSTE; t++){
    const ds = clubsVanNiveau(land, t).sort((a, b) => infoVan(b).s - infoVan(a).s);
    if (!ds.length) continue;
    const div = thuis ? DIVS[t] : infoVan(ds[0]).div;
    h += `<div class="clubgroep"><span class="label">${NIVEAU[t]} · ${esc(div)}${thuis && eigen.t === t ? ' · hier speel jij' : ''}${t === 1 ? ` · de nummers 1 en 2 spelen ${cupNaam('cl', thuis ? undefined : ds[0].land)}` : ''}</span>${ds.map(d => clubRij(d)).join('')}</div>`;
  }
  return h + `</details>`;
}
export function eisRij(x){
  const f = v => v === null ? '–' : x.fmt === 'cijfer' ? v.toFixed(1).replace('.', ',') : v;
  const pct = x.nu === null ? 0 : x.fmt === 'cijfer' ? clamp((x.nu - 5) / (x.nodig - 5), 0, 1) * 100 : clamp(x.nu / x.nodig, 0, 1) * 100;
  return `<div class="eis ${x.ok ? 'ok' : ''}"><span>${x.ok ? '✓ ' : ''}${x.label}</span><span class="b"><i style="width:${pct}%"></i></span><span class="v">${f(x.nu)} / ${f(x.nodig)}</span></div>`;
}
// Wat een zaakwaarnemer kost en doet
const agentKenmerken = a => { const k = karakter(a);
  return `Provisie ${Math.round(a.provisie * 100)}% van je salaris (≈ ${geldTxt(Math.round((S.sp.salaris || 0) / AANTAL_RONDES * a.provisie))} per week)${k.teken ? ` · ${Math.round(k.teken * 100)}% van je tekengeld` : ''} · onderhandelen +${Math.round((a.onderh + k.onderh) * 100)}% · clubs tot ${a.bereik} niveaus hoger${a.korting ? ` · eisen −${Math.round(a.korting * 100)}%` : ''}`; };
// Het karakter: een tag en één zin (game/transfers/zaakwaarnemer.js KARAKTERS)
export const karakterTag = a => { const k = karakter(a); return `<span class="tag agentkar ${k.cls}" title="${esc(k.d)}">${k.i} ${k.n}</span>`; };
const karakterRegel = a => `<p class="agentkar-zin klein-tekst">${karakterTag(a)} ${esc(karakter(a).d)}</p>`;
// De andere zaakwaarnemers: een betere neemt je pas als je goed genoeg bent (klasse en reputatie)
function vAndereAgent(){
  const sp = S.sp, nu = mijnAgent(), al = agentGewisseld();
  const kaart = a => {
    const m = magAgent(a), hier = a.id === nu.id, terug = a.id === 'rik';
    const eis = (n, mijn, nodig) => nodig ? `<span class="${mijn >= nodig ? 'goedtxt' : 'fouttxt'}">${n} ${nodig} (jij ${mijn})</span>` : '';
    const reden = hier ? '' : al ? 'Dit seizoen al gewisseld' : !m.ok && !terug ? `Te vroeg: ${m.reden}` : '';
    return `<div class="agentkaart ${hier ? 'mijn' : ''}"><div class="rij" style="justify-content:space-between;gap:8px"><b>${esc(a.n)}</b>${hier ? '<span class="tag">Jouw zaakwaarnemer</span>' : ''}</div>
      <p class="klein-tekst">${esc(a.d)}</p>${karakterRegel(a)}<p class="muted klein-tekst">${agentKenmerken(a)}</p>
      ${a.klasse || a.rep ? `<p class="klein-tekst">Neemt je vanaf: ${[eis('klasse', ovr(sp), a.klasse), eis('reputatie', Math.round(sp.rep || 0), a.rep)].filter(Boolean).join(' · ')}</p>` : ''}
      ${hier ? '' : reden ? `<p class="muted klein-tekst">${esc(reden)}</p>` : knop(terug ? 'Terug naar ' + esc(a.n.split(' ')[0]) : 'Overstappen', () => { tmp.agentKiesOpen = true; wisselAgent(a.id); }, 'klein', 'data-blijf data-naar="agentPanel"')}</div>`;
  };
  return `<details class="clubs" id="agentKiesPanel" ${tmp.agentKiesOpen ? 'open' : ''}><summary class="label">Andere zaakwaarnemer</summary>
    <p class="muted klein-tekst">Een betere zaakwaarnemer vraagt meer provisie, maar onderhandelt beter, krijgt lagere eisen los en kan clubs van verder weg halen. Hij neemt je alleen als je goed genoeg bent. Let ook op zijn karakter: de een is loyaal, de ander hebberig. Je kunt één keer per seizoen wisselen.</p>
    <div class="agentkaarten">${AGENTEN.map(kaart).join('')}</div></details>`;
}
export function vAgent(){
  const sp = S.sp, ag = sp.agent, d = doelBod();
  let h = `<section id="agentPanel" class="paneel sectie"><h3 class="sectiekop">Zaakwaarnemer · ${esc(agentNaam())}${d ? ` · droomclub ${esc(infoVan(d).n)}${d.land ? ` (🌍 ${esc(d.land)})` : ''}` : ''}</h3><div class="agentin">`;
  h += karakterRegel(mijnAgent()) + `<p class="muted klein-tekst">${agentKenmerken(mijnAgent())}</p>`;
  if (ag.antwoord) h += `<p class="quote">${esc(ag.antwoord)}</p>`;
  if (ag.sugg && ag.sugg.length) h += `<div class="sugglijst">${ag.sugg.map(x => suggKnop(typeof x === 'number' ? doelVan(x) : x)).join('')}</div>`;
  if (d){
    const c = infoVan(d), e = eisenVoor(d), ok = e.filter(x => x.ok).length;
    h += `<div class="doel"><div class="rij" style="justify-content:space-between"><b>${esc(c.n)}</b><span class="label">${d.land ? `🌍 ${esc(d.land)} · ` : ''}${NIVEAU[c.t]} · ${esc(d.land ? c.div : DIVS[c.t])} · sterkte ${c.s}</span></div>
      ${ag.gehaald ? `<p class="melding">Gehaald! Het bod van ${esc(c.n)} komt ${wanneerBod(d)}.</p>` : `<span class="label">Dit seizoen · ${ok} van ${e.length} eisen gehaald</span>`}
      <div class="eisen">${e.map(eisRij).join('')}</div>${rolRij(d.club, d.land ? c : undefined)}</div>`;
  }
  h += `<div class="agentvraag"><label class="label" for="agentInput">${d ? 'Andere club in gedachten?' : 'Bij welke club wil je spelen?'}</label>
    <div class="rij"><input id="agentInput" autocomplete="off" placeholder="Typ een clubnaam" value="${esc(tmp.agentQ || '')}">${knop('Vraag het', vraagAgent, 'hoofd middel', 'id="agentVraag" data-blijf data-naar="agentPanel"')}</div>
    <div class="sugglijst" id="agentSugg">${suggHtml(tmp.agentQ)}</div>
    ${vClubOverzicht()}
    <p class="muted klein-tekst">Hoe hoger de club, hoe meer je moet laten zien. Je kunt ook een club in een ander land kiezen (vanaf je 18e).</p>
    ${vAndereAgent()}
    ${d ? `<div>${knop('Doel loslaten', () => agentReset('Prima. Zeg het maar als je een nieuw doel hebt.'), 'klein', 'data-blijf')}</div>` : ''}</div>`;
  return h + '</div></section>';
}
