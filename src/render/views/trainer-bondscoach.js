import { S, seizoenLabel } from '../../core/state.js';
import { keuzeKnop, knop } from '../../core/ui.js';
import { esc, geldTxt, pick } from '../../core/utils.js';
import { KRANTEN, metVoorletter, vKrant } from '../../game/media/nieuws.js';
import { lidw, tLand } from '../../game/interlands/toernooi.js';
import { POS_NAAM } from '../../game/competitie/spelers.js';
import { CLUBS } from '../../data/gegevens.js';
import { PEPTALK_B, TACTIEK_B, bevestigSelectie, bondsAanbodAf, bondsAanbodOpen, bondsKeuze, bondsKind, bondsNieuwJaar, bondsTwijfel, isBondscoach, kiesPenaltyNemer, selSpelers, selectieKlaarOm, speelPeriode, speelToernooiWedstrijd,
  stopBondscoach, toernooiTitel, twRondeB, twStandB, twTegenB, wedTekst, wordBondscoach } from '../../game/trainer/bondscoach.js';

/* ===================== Het scherm van de bondscoach (S.fase 'bondscoach') ===================== */
const vorm = v => v >= 3 ? 'topvorm' : v <= -3 ? 'slechte vorm' : v > 0 ? 'goede vorm' : v < 0 ? 'matige vorm' : 'gewone vorm';
const spelerRegel = x => `${esc(metVoorletter(x))} <span class="muted">· ${esc(POS_NAAM[x.pos] || '')} · ${x.lft} jaar · klasse ${x.k} · ${esc(x.club || '')}</span>`;

// Het aanbod van de bond, als paneel op het seizoensscherm van de trainer (render/views/trainer.js vTrainerSeizoen)
export function vBondsAanbod(){
  if (!bondsAanbodOpen()) return '';
  const A = S.bondsAanbod, T0 = S.trainer;
  const nee = () => bondsAanbodAf('nee'), later = () => bondsAanbodAf('later'), club = T0 && CLUBS[T0.club] ? CLUBS[T0.club].n : '';
  return `<div class="paneel"><span class="label">📞 De bond belt</span><h3>Bondscoach van ${esc(A.land)}?</h3>
    <p>De voorzitter van de bond van ${esc(A.land)} heeft je seizoenen gevolgd. "We willen dat jij het nationale team gaat leiden." Een eindtoernooi, het hele land achter je: dit is de baan waar elke trainer van droomt.</p>
    <p class="muted">Salaris: ${geldTxt(A.salaris)} per jaar. Bondscoach is een volle baan: je vertrekt bij ${esc(club)}.</p>
    <div class="keuzes">${keuzeKnop(`Bondscoach van ${esc(A.land)} worden`, 'Je verlaat je club en kiest je eigen selectie', wordBondscoach)}${keuzeKnop('Clubtrainer blijven', 'De bond belt pas over een paar jaar weer', nee)}${keuzeKnop('Misschien later', 'Volgend jaar mag de bond nog eens bellen', later)}</div></div>`;
}

export function vBondscoach(){
  const B = S.bondscoach; if (!B || !isBondscoach()) return `<div class="verhaal"><p>Je bent geen bondscoach.</p></div>`;
  const kop = `<div class="verhaal"><span class="label">Bondscoach van ${esc(B.land)} · ${seizoenLabel()}</span><h2>${esc(titel(B))}</h2>
    <p class="muted">Vertrouwen van de bond <b>${Math.round(B.vertrouwen)}</b> · sterkte van ${esc(B.land)} <b>${tLand(B.land).s}</b> · ${B.jaren} jaar bondscoach</p></div>`;
  const deel = B.stap === 'selectie' ? vSelectie(B) : B.stap === 'najaar' || B.stap === 'voorjaar' ? vPeriode(B) : B.stap === 'toernooi' ? vToernooiB(B) : B.stap === 'zomer' ? vZomer(B) : '';
  return kop + deel + vGeschiedenis(B);
}
function titel(B){
  const t = toernooiTitel();
  if (B.stap === 'selectie') return B.sel && B.sel.doel === 'toernooi' ? `De selectie voor ${lidw(t.naam)} ${t.titel}` : 'Je selectie voor het nieuwe seizoen';
  if (B.stap === 'najaar') return B.groep ? `Kwalificatie voor ${lidw(t.naam)} ${t.titel}` : 'Het interlandnajaar';
  if (B.stap === 'voorjaar') return B.groep ? 'De tweede helft van de kwalificatie' : 'Het interlandvoorjaar';
  if (B.stap === 'toernooi') return B.tw ? B.tw.titel : 'Het eindtoernooi';
  return B.ontslagen ? 'Ontslagen' : 'De zomer';
}

// ---------- De selectie ----------
function vSelectie(B){
  const L = B.sel; if (!L) return '';
  const vast = L.vast.slice().sort((a, b) => 'KVMA'.indexOf(a.pos) - 'KVMA'.indexOf(b.pos) || b.k - a.k);
  const twijfel = L.twijfel.map((D, i) => `<div class="paneel"><span class="label">Twijfelgeval ${i + 1}</span>
    <p>Eén plek, twee kandidaten. De ervaren ${esc(metVoorletter(D.ster))} (${D.ster.lft}) zit in ${vorm(D.ster.vorm)}; de jonge ${esc(metVoorletter(D.talent))} (${D.talent.lft}) is in ${vorm(D.talent.vorm)}.</p>
    <div class="keuzes">${keuzeKnop(`${D.keuze === 'ster' ? '✔ ' : ''}${esc(metVoorletter(D.ster))}: de ervaren ster`, `Klasse ${D.ster.k} · ${esc(D.ster.club)} · ${vorm(D.ster.vorm)}`, () => bondsTwijfel(i, 'ster'))}
    ${keuzeKnop(`${D.keuze === 'talent' ? '✔ ' : ''}${esc(metVoorletter(D.talent))}: het jonge talent`, `Klasse ${D.talent.k} · ${esc(D.talent.club)} · ${vorm(D.talent.vorm)}`, () => bondsTwijfel(i, 'talent'))}</div></div>`).join('');
  const K = L.kind, zz = S.wereld === 'v' ? 'dochter' : 'zoon';
  const kind = K ? `<div class="paneel"><span class="label">Een lastige: je eigen ${zz}</span>
    <p>${esc(K.naam)} (${K.x.lft}, klasse ${K.x.k}, ${esc(K.x.club)}) ${K.goed ? 'hoort op basis van klasse bij de beste spelers van het land.' : 'zit net onder het niveau van je selectie.'} Roep je ${esc(K.naam)} op, dan weet je wat de kranten schrijven: vriendjespolitiek. Laat je ${esc(K.naam)} thuis, dan wordt het stil aan de keukentafel.</p>
    <div class="keuzes">${keuzeKnop(`${K.keuze === 'ja' ? '✔ ' : ''}${esc(K.naam)} oproepen`, K.goed ? 'Verdiend, maar de pers is kritisch' : 'De pers smult ervan · vertrouwen van de bond omlaag', () => bondsKind(true))}
    ${keuzeKnop(`${K.keuze === 'nee' ? '✔ ' : ''}${esc(K.naam)} thuislaten`, 'Geen gedoe in de krant · moraal −4', () => bondsKind(false))}</div></div>` : '';
  return `<div class="paneel"><span class="label">Het voorstel van je staf · ${vast.length} vaste namen</span>${vast.map(x => `<p>${spelerRegel(x)}</p>`).join('')}</div>
    ${twijfel}${kind}
    ${selectieKlaarOm() ? knop('Selectie bekendmaken', bevestigSelectie) : `<p class="muted">Beslis eerst over ${L.twijfel.length + (K ? 1 : 0) === 1 ? 'het twijfelgeval' : 'de twijfelgevallen'}.</p>`}`;
}

// ---------- Najaar en voorjaar ----------
function vPeriode(B){
  const L = B.laatste, sel = B.sel;
  const wed = B.wed.length ? `<div class="paneel"><span class="label">Interlands dit seizoen</span>${B.wed.map(w => `<p><span class="muted">${esc(w.soort)}:</span> ${esc(wedTekst(w))}</p>`).join('')}${B.groep ? `<p class="muted klein-tekst">Kwalificatie: ${B.wed.reduce((s, w) => s + (w.a > w.b ? 3 : w.a === w.b ? 1 : 0), 0)} punten. Met 12 punten ben je zeker van het toernooi; met 9 tot 11 wachten de play-offs.</p>` : ''}</div>` : '';
  const regels = sel && sel.regels && !L ? `<div class="paneel"><span class="label">Je selectie</span>${sel.regels.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '';
  const verslag = L ? `<div class="paneel"><span class="label">${L.periode === 0 ? 'Het najaar' : 'Het voorjaar'}</span>${L.regels.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '';
  const tegen = B.groep ? `<p>In de kwalificatiegroep: ${B.groep.map(esc).join(', ')}. Drie duels in het najaar, drie in het voorjaar.</p>` : '<p>Geen eindtoernooi deze zomer: tijd om te bouwen, met oefeninterlands en de Nations League.</p>';
  return `<div class="paneel">${tegen}</div>${regels}${verslag}${wed}
    ${knop(B.stap === 'najaar' ? 'Het najaar spelen (drie interlands)' : 'Het voorjaar spelen (drie interlands)', speelPeriode)}`;
}

// ---------- Het eindtoernooi ----------
function vToernooiB(B){
  const tw = B.tw; if (!tw) return '';
  const V = tw.verslag;
  const verslag = V ? `<div class="paneel"><span class="label">${esc(V.ronde)} · ${esc(B.land)} - ${esc(V.tegen)} ${V.a}-${V.b}${V.pens ? ` (strafschoppen ${esc(V.pens)})` : ''}</span>${V.regels.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '';
  if (tw.pens) return `${verslag}<section class="activiteiten"><h3 class="sectiekop">Strafschoppen! Wie neemt de vijfde?</h3><div class="keuzes">${tw.pens.opties.map((o, i) => keuzeKnop(`${esc(o.naam)}`, `${esc(o.rol)} · trefkans ongeveer ${Math.round(o.kans * 100)}%`, () => kiesPenaltyNemer(i))).join('')}</div></section>`;
  const tegen = twTegenB();
  const poule = tw.fase === 'groep' ? `<div class="paneel"><span class="label">Poule</span><div class="tabelwrap"><table class="tabel"><thead><tr><th>#</th><th>Land</th><th>W</th><th>G</th><th>V</th><th>Doel</th><th>Pnt</th></tr></thead><tbody>${twStandB().map((n, i) => { const e = tw.tab[n];
    return `<tr class="${n === B.land ? 'mij' : ''}"><td>${i + 1}</td><td>${esc(n)}</td><td>${e.w}</td><td>${e.gl}</td><td>${e.v}</td><td>${e.dv}-${e.dt}</td><td><b>${e.pt}</b></td></tr>`; }).join('')}</tbody></table></div><p class="muted klein-tekst">De nummers 1 en 2 gaan door naar de ${esc(tw.rondes[0].toLowerCase())}.</p></div>` : '';
  const k = tw.keuze;
  const keuzes = `<section class="activiteiten"><h3 class="sectiekop">De peptalk</h3><div class="keuzes">${Object.entries(PEPTALK_B).map(([id, p]) => keuzeKnop(`${k.peptalk === id ? '✔ ' : ''}${p.n}`, p.d, () => bondsKeuze('peptalk', id))).join('')}</div>
    <h3 class="sectiekop">De tactiek</h3><div class="keuzes">${Object.entries(TACTIEK_B).map(([id, t]) => keuzeKnop(`${k.tactiek === id ? '✔ ' : ''}${t.n}`, t.d, () => bondsKeuze('tactiek', id))).join('')}</div></section>`;
  const welkom = !tw.gespeeld.length ? `<div class="paneel"><p>${esc(B.land)} is in het trainingskamp van ${lidw(tw.naam)} ${esc(tw.titel)}. In de poule: ${tw.groep.slice(1).map(esc).join(', ')}.</p><p class="muted">Je selectie: ${selSpelers().length} spelers.</p></div>` : '';
  return `${welkom}${verslag}${poule}
    <div class="paneel"><p>Volgende wedstrijd: <b>${esc(B.land)} - ${esc(tegen)}</b> <span class="muted">(${esc(twRondeB().toLowerCase())}, sterkte ${tLand(tegen).s})</span></p></div>
    ${keuzes}${vGespeeld(tw, B)}
    ${knop(`Speel: ${esc(B.land)} - ${esc(tegen)}`, speelToernooiWedstrijd)}`;
}
const vGespeeld = (tw, B) => tw.gespeeld.length ? `<div class="paneel"><span class="label">Jullie wedstrijden</span>${tw.gespeeld.map(x => `<p><span class="muted">${esc(x.ronde)}:</span> ${esc(B.land)} - ${esc(x.tegen)} <b>${x.us}-${x.them}</b>${x.pens ? ` (strafschoppen ${esc(x.pens)})` : ''}</p>`).join('')}</div>` : '';

// ---------- De zomer ----------
function vZomer(B){
  const tw = B.tw, E = B.eind || {}, V = tw && tw.verslag;
  let blok = '';
  if (tw){
    blok = (V ? `<div class="paneel"><span class="label">${esc(V.ronde)} · ${esc(B.land)} - ${esc(V.tegen)} ${V.a}-${V.b}${V.pens ? ` (strafschoppen ${esc(V.pens)})` : ''}</span>${V.regels.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '')
      + (tw.res === 'winst' ? `<div class="kampioen"><span class="label">Kampioen!</span><h2>🏆 ${esc(tw.titel)}</h2><p>${esc(B.land)} wint ${lidw(tw.naam)} ${esc(tw.titel)}! Je spelers gooien je de lucht in. Als bondscoach van je land een toernooi winnen: groter wordt het niet.</p></div>` : '')
      + (tw.kop ? vKrant([{bron:pick(KRANTEN[0]), kop:tw.kop.kop, tekst:tw.kop.tekst}]) : '') + vGespeeld(tw, B);
  } else if (B.kwal && !B.kwal.door) blok = `<div class="paneel"><p class="fouttxt">${esc(B.land)} is niet geplaatst: ${B.kwal.pt} punten uit de kwalificatie.</p></div>`;
  else blok = `<div class="paneel"><span class="label">Het seizoen</span>${B.wed.map(w => `<p><span class="muted">${esc(w.soort)}:</span> ${esc(wedTekst(w))}</p>`).join('')}</div>`;
  const oordeel = E.ontslagen ? `<p class="melding" style="color:var(--fout);border-color:var(--fout)">De bond zet je op straat. Het vertrouwen is weg.</p>`
    : `<p class="melding">De bond wil met je door. Vertrouwen: ${Math.round(B.vertrouwen)}.</p>`;
  const knoppen = E.ontslagen ? knop('Op zoek naar een club', stopBondscoach) : knop('Nog een jaar bondscoach', bondsNieuwJaar) + knop('Terug naar het clubvoetbal', stopBondscoach, 'hoofd tweede');
  return `${blok}${oordeel}${knoppen}`;
}
function vGeschiedenis(B){
  if (!B.hist.length && !B.prijzen.length) return '';
  return `<div class="paneel"><span class="label">Jouw tijd als bondscoach</span>${B.prijzen.length ? `<div class="prijzen">${B.prijzen.map(p => `<span class="prijs">${esc(p)}</span>`).join('')}</div>` : ''}${B.hist.slice(-8).map(h => `<p class="muted">${esc(h)}</p>`).join('')}</div>`;
}
// Een kaartje voor de zijbalk (in plaats van vZijTrainer zolang je bondscoach bent)
export function vZijBondscoach(){
  const B = S.bondscoach; if (!B || !isBondscoach()) return '';
  return `<div class="kaart"><span class="label">Bondscoach</span><div class="naam">${esc(S.sp.naam)}</div><p class="muted">${S.sp.leeftijd} jaar · ${esc(B.land)}</p>
    <div class="feiten"><div><span class="label">Vertrouwen</span><b>${Math.round(B.vertrouwen)}</b></div><div><span class="label">Jaren</span><b>${B.jaren}</b></div><div><span class="label">Reputatie</span><b>${Math.round(S.trainer.rep ?? 0)}</b></div></div>
    ${B.prijzen.length ? `<div class="prijzen">${B.prijzen.map(p => `<span class="prijs">${esc(p)}</span>`).join('')}</div>` : ''}</div>`;
}
