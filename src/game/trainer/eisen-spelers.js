import { S } from '../../core/state.js';
import { clamp, geldTxt, randInt, rnd } from '../../core/utils.js';
import { geldF } from '../../data/gegevens.js';
import { metVoorletter } from '../media/nieuws.js';
import { aanvoerders, leiderschap, zetAanvoerder } from './aanvoerder.js';
import { mijnSel, opst } from './ploeg.js';
import { ego, isSter, koperNaam, maakBod, prijs, tegenbod, vensterOpen, verkoopSpeler } from './transfers.js';

/* ===================== Trainer: spelers met eisen (salaris, speeltijd, de band, de training) ===================== */
// Af en toe (niet elke week) klopt een speler aan: meer salaris, meer speeltijd, de aanvoerdersband, of klachten over de training.
// Vaker bij grote ego's, goede spelers en slechte resultaten. Ja zeggen kost budget of een belofte die je moet nakomen;
// nee zeggen (of een gebroken belofte) maakt hem boos (x.boos, 0-10). Wordt het te gortig, dan wil hij weg (x.wilWeg):
// clubs gaan bieden, en blijft hij lang ontevreden rondlopen, dan zakt de sfeer in de groep.
// De stand staat in S.trainer.wensen: {volgende (week), beloftes:[{n, soort:'basis'|'kansen', wed, nodig, gehaald}], bodWeek}
const W = () => { const T0 = S.trainer; if (!T0.wensen) T0.wensen = {volgende:(S.weekNr || 0) + randInt(2, 5), beloftes:[], bodWeek:0}; return T0.wensen; };
const vind = n => mijnSel().find(x => x.n === n) || null;
const nm = x => metVoorletter(x);
const moraal = d => { const T0 = S.trainer; T0.moraal = clamp(T0.moraal + d, 20, 100); };
const boos = (x, d) => { x.boos = clamp((x.boos || 0) + d, 0, 10); };
const ontevreden = (x, w) => { x.ontevreden = Math.max(x.ontevreden || 0, w); };
const blij = x => { x.boos = 0; x.ontevreden = 0; };
const week = () => S.weekNr || 0;

// Het salaris (per seizoen): naar zijn marktwaarde, een basisspeler verdient wat meer
export function loon(x){
  if (!x.loon) x.loon = Math.max(Math.round(5000 * geldF()), Math.round(prijs(x) * (x.basis ? .32 : .26) / 1000) * 1000);
  return x.loon;
}
export const belofteVan = n => (W().beloftes || []).find(p => p.n === n) || null;

// De status van een speler als labeltjes (in de opstelling en bij de transfers)
export function eisTags(x){
  const T0 = S.trainer; if (!T0 || !T0.wensen && !x.wilWeg && !(x.boos > 0)) return '';
  const p = belofteVan(x.n), uit = [];
  if (x.wilWeg) uit.push(`<span class="tag fouttxt" title="${x.wegMag ? 'Je hebt gezegd dat hij mag vertrekken bij een goed bod' : 'Hij heeft om een transfer gevraagd'}">${x.wegMag ? 'mag weg' : 'wil weg'}</span>`);
  if (p) uit.push(`<span class="tag" title="Je belofte aan hem">${p.soort === 'basis' ? `belofte: basisplaats (nog ${p.wed})` : `belofte: speelkansen (${p.gehaald}/${p.nodig})`}</span>`);
  if (!x.wilWeg && (x.boos || 0) >= 2 && x.eis){
    const t = {speeltijd:'wil meer speeltijd', loon:'wil meer salaris', band:'wil de band', training:'klaagt over de training'}[x.eis];
    if (t) uit.push(`<span class="tag fouttxt klein-tekst">${t}</span>`);
  }
  return uit.length ? ' ' + uit.join(' ') : '';
}

// Elke week (trainer/prive.js): wie weg wil, wie bijdraait, een uitzonderlijk bod, of een nieuwe vraag
export function eisenWeek(){
  const T0 = S.trainer; if (!T0 || T0.gestopt) return;
  const w = W(), sel = mijnSel(), tekst = (S.week && S.week.tekst) || [];
  if (!vensterOpen()){ T0.bodQ = []; T0.bodUit = null; }
  // Boosheid zakt langzaam, sneller als hij speelt. Wie weg wilde en weer tevreden is, draait bij
  let onrust = 0;
  for (const x of sel){
    if (x.boos > 0) x.boos = Math.max(0, x.boos - (opst().ids.includes(x.n) ? .3 : .1));
    if (!x.wilWeg) continue;
    x.wegWeken = (x.wegWeken || 0) + 1;
    if (!x.wegMag) ontevreden(x, 2);
    if (x.boos <= 1.5){ x.wilWeg = false; x.wegMag = false; x.wegWeken = 0; tekst.push(`${nm(x)} heeft zich bij de situatie neergelegd. Hij wil niet meer weg.`); continue; }
    if (!x.wegMag && x.wegWeken > 6) onrust++;
  }
  if (onrust && week() % 3 === 0){ moraal(-onrust); tekst.push(`Onrust in de kleedkamer: ${onrust === 1 ? 'een speler die weg wil, loopt' : `${onrust} spelers die weg willen, lopen`} al weken te mopperen (moraal -${onrust}).`); }
  if (S.wachtEv || S.ev) return;
  // Te boos: een transferverzoek (bij de O23 gaat dat niet: daar blijft het bij ontevreden)
  const kwaad = sel.find(x => !x.wilWeg && (x.boos || 0) >= 6 && !x.kind);
  if (kwaad && !T0.o23){ S.wachtEv = wegEvent(kwaad); return; }
  // Buiten het transfervenster: soms een uitzonderlijk bod uit het buitenland (daar is het venster nog open)
  if (!T0.o23 && !vensterOpen() && week() - (w.bodWeek || 0) >= 12 && w.bodJaar !== S.jaar){
    const l = sel.filter(x => !x.kind && !x.vriend && x.gekochtSz !== S.jaar && (x.wilWeg ? rnd() < .02 : isSter(x, sel) && rnd() < .0025));
    if (l.length){ const b = maakBod(l[0], {buiten:true, uitzonderlijk:true}); if (b){ w.bodWeek = week(); w.bodJaar = S.jaar; S.wachtEv = bodEvent(b); return; } }
  }
  // Een nieuwe vraag: niet te vaak, vaker als het slecht gaat
  if (week() < w.volgende) return;
  const slecht = (T0.moraal < 50 ? .06 : 0) + (T0.laatste && T0.laatste.a < T0.laatste.b ? .03 : 0) + ((T0.bestuur ?? 60) < 35 ? .03 : 0);
  if (rnd() >= .1 + slecht) return;
  const v = kiesVraag(); if (!v) return;
  w.volgende = week() + randInt(3, 6);
  v.x.eisWeek = week();
  S.wachtEv = VRAAG[v.soort](v.x);
}
// Wie komt er? Per soort de kandidaten, gewogen naar ego en klasse
function kiesVraag(){
  const T0 = S.trainer, sel = mijnSel(), o = opst(), wed = T0.wed || 0, rang = sel.slice().sort((a, b) => b.k - a.k);
  const vrij = x => !x.kind && !(x.bles > 0) && !x.wilWeg && !belofteVan(x.n) && week() - (x.eisWeek || -99) >= 12;
  const zwakBasis = pos => { const b = sel.filter(y => y.pos === pos && o.ids.includes(y.n)).map(y => y.k); return b.length ? Math.min(...b) : 0; };
  const kand = [];
  for (const x of sel.filter(vrij)){
    const e = ego(x), r = rang.indexOf(x), lft = x.lft || 25, g = .5 + e / 60 + (r < 5 ? .5 : 0);
    // speeltijd: goed genoeg (minstens bijna de zwakste basisspeler op zijn plek), maar hij speelt weinig
    if (wed >= 4 && lft >= 19 && !o.ids.includes(x.n) && x.k >= zwakBasis(x.pos) - 2 && (x.bT || 0) <= wed * .4 && r < 18) kand.push({x, soort:'speeltijd', g:g * 2});
    if (T0.o23) continue;
    // salaris: een vaste kracht of een van de besten, één keer per seizoen
    if (lft >= 21 && lft <= 32 && x.loonJaar !== S.jaar && (r < 5 || (wed >= 5 && (x.bT || 0) >= wed * .7)) && (e >= 45 || r < 3)) kand.push({x, soort:'loon', g:g * (e >= 65 ? 1 : .6)});
    // de band: een leider-type met ervaring, een van de betere spelers, die (nog) geen 1e of 2e aanvoerder is
    if (!x.bandVraag && lft >= 25 && r < 8 && leiderschap(x) >= 70 && e >= 50 && !aanvoerders().slice(0, 2).includes(x.n)) kand.push({x, soort:'band', g:g * .7});
    // training: een oudere speler die op zijn tandvlees loopt
    if (lft >= 29 && (x.fit ?? 100) < 65 && x.trainJaar !== S.jaar && T0.training !== 'rust') kand.push({x, soort:'training', g:g * .8});
  }
  if (!kand.length) return null;
  let tot = kand.reduce((a, k) => a + k.g, 0), r = rnd() * tot;
  for (const k of kand){ r -= k.g; if (r <= 0) return k; }
  return kand[kand.length - 1];
}
// Een event voor S.wachtEv (zonder toon: je bent de trainer, niet de speler)
const ev = (soort, tekst, opts) => ({soort, tekst, opts});
const weg = n => `${n} is er niet meer.`;

const VRAAG = {
  speeltijd:x => { const n = x.n, wie = nm(x);
    return ev('club', `${wie} klopt op de deur van je kantoor. "Trainer, ${x.bT ? `ik heb in ${S.trainer.wed} wedstrijden pas ${x.bT} keer in de basis gestaan` : `ik heb in ${S.trainer.wed} wedstrijden nog geen enkele keer in de basis gestaan`}. Ik ben beter dan dat. Ik wil spelen, anders moet ik er eens goed over nadenken."`, [
      {l:'"Je krijgt een basisplaats. De komende 3 wedstrijden sta je erin."', f(){ const x = vind(n); if (!x) return weg(wie); blij(x); x.eis = 'speeltijd'; W().beloftes.push({n, soort:'basis', wed:3, gehaald:0, nodig:3});
        return `${wie} glundert. Let op: de komende 3 wedstrijden in de competitie moet hij in de basis staan. Breek je die belofte, dan voelt hij zich bedrogen.`; }},
      {l:'"Je krijgt je kansen: in de komende 5 wedstrijden start je er minstens 2."', f(){ const x = vind(n); if (!x) return weg(wie); x.ontevreden = 0; boos(x, -2); x.eis = 'speeltijd'; W().beloftes.push({n, soort:'kansen', wed:5, gehaald:0, nodig:2});
        return `${wie} knikt. "Dat is eerlijk." Zorg dat hij in de komende 5 competitiewedstrijden minstens 2 keer in de basis staat.`; }},
      {l:'"Je moet je plek verdienen. Laat het zien op de training."', f(){ const x = vind(n); if (!x) return weg(wie); x.eis = 'speeltijd';
        if (rnd() < .65 - ego(x) / 200){ boos(x, 1); return `${wie} slikt het. "Goed. Dan ga ik knallen op de training."`; }
        boos(x, 3 + ego(x) / 25); ontevreden(x, 4); return `${wie} loopt boos weg. Hij voelt zich niet gewaardeerd en is ontevreden.`; }},
      ...(S.trainer.o23 ? [] : [{l:'"Als er een goed bod komt, mag je gaan."', f(){ const x = vind(n); if (!x) return weg(wie); x.wilWeg = true; x.wegMag = true; x.wegWeken = 0; x.boos = Math.max(x.boos || 0, 4); x.ontevreden = 0; x.eis = 'speeltijd';
        return `${wie} waardeert je eerlijkheid. Hij mag vertrekken als er een club komt met een goed bod. Tot die tijd blijft hij gewoon trainen.`; }}])]);
  },
  loon:x => { const n = x.n, wie = nm(x), oud = loon(x), pct = Math.round(10 + ego(x) / 6 + (isSter(x) ? 8 : 0)), nieuw = Math.round(oud * (1 + pct / 100) / 1000) * 1000, kost = (nieuw - oud) * 2, half = Math.round((nieuw - oud) / 2 / 1000) * 1000;
    const betaal = (x, bedrag) => { const T0 = S.trainer, k = bedrag * 2, van = Math.min(T0.budget, k); T0.budget -= van; x.loon += bedrag; x.loonJaar = S.jaar;
      if (van < k){ T0.bestuur = clamp(T0.bestuur - 4, 0, 100); return ` Je transferbudget was niet genoeg: het bestuur moest bijspringen en is daar niet blij mee (bestuur -4).`; } return ` Dat gaat van je transferbudget af (${geldTxt(k)}, voor de rest van zijn contract).`; };
    return ev('club', `${wie} komt met zijn zaakwaarnemer langs. Hij verdient nu ${geldTxt(oud)} per seizoen. "Kijk naar wat ik voor deze club doe. Ik wil ${pct}% meer: ${geldTxt(nieuw)}. Andere clubs betalen dat wel."`, [
      {l:`Akkoord: ${geldTxt(nieuw)} per seizoen (kost ${geldTxt(kost)} van je budget)`, f(){ const x = vind(n); if (!x) return weg(wie); blij(x); moraal(-1); x.eis = 'loon';
        return `${wie} tekent meteen. Een paar andere spelers fronsen: als hij meer krijgt, waarom zij niet? (moraal -1)` + betaal(x, nieuw - oud); }},
      {l:`Een compromis: de helft erbij (${geldTxt(oud + half)})`, f(){ const x = vind(n); if (!x) return weg(wie); x.eis = 'loon';
        if (rnd() < .75 - ego(x) / 250){ x.ontevreden = 0; boos(x, -1); return `Na wat heen en weer gaan ${wie} en zijn zaakwaarnemer akkoord.` + betaal(x, half); }
        x.loonJaar = S.jaar; boos(x, 2 + ego(x) / 40); ontevreden(x, 3); return `"Dat is een fooi," zegt de zaakwaarnemer. ${wie} vertrekt zonder nieuw contract, en is ontevreden.`; }},
      {l:'"Eerst presteren, dan praten we verder."', f(){ const x = vind(n); if (!x) return weg(wie); x.eis = 'loon'; x.loonJaar = S.jaar;
        if (ego(x) < 40 && rnd() < .5){ boos(x, 1); return `${wie} haalt zijn schouders op. "Goed, trainer. Volgend seizoen praten we weer."`; }
        boos(x, 3 + ego(x) / 25); ontevreden(x, 4); return `${wie} is beledigd. "Dan weet ik wat ik waard ben bij deze club." Hij is ontevreden.`; }}]);
  },
  band:x => { const n = x.n, wie = nm(x), nu = vind(aanvoerders()[0]);
    return ev('club', `${wie} wil je even spreken. "Trainer, ik ben een leider in deze groep. Iedereen luistert naar mij. Ik wil de aanvoerdersband."${nu ? ` Nu draagt ${nm(nu)} de band.` : ''}`, [
      {l:`${wie} wordt je 1e aanvoerder`, f(){ const x = vind(n); if (!x) return weg(wie); x.bandVraag = true; x.eis = 'band'; zetAanvoerder(0, n, true); blij(x); if (nu && nu.n !== n){ boos(nu, 2); ontevreden(nu, 2); }
        return `${wie} krijgt de band. ${S.trainer.aanvMelding || ''}${nu && nu.n !== n ? ` ${nm(nu)} is er niet blij mee.` : ''}`; }},
      {l:`${wie} wordt 2e aanvoerder`, f(){ const x = vind(n); if (!x) return weg(wie); x.bandVraag = true; x.eis = 'band'; zetAanvoerder(1, n, true);
        if (rnd() < .6){ x.ontevreden = 0; return `${wie} kan ermee leven. "Dan laat ik op het veld zien dat ik meer verdien."`; } boos(x, 2); ontevreden(x, 2); return `${wie} is teleurgesteld. Hij wilde de echte band.`; }},
      {l:'"De band blijft waar hij is."', f(){ const x = vind(n); if (!x) return weg(wie); x.bandVraag = true; x.eis = 'band'; boos(x, 2 + ego(x) / 40); ontevreden(x, 3); moraal(1);
        return `${wie} is gekwetst. De rest van de groep waardeert dat je niet zomaar toegeeft (moraal +1).`; }}]);
  },
  training:x => { const n = x.n, wie = nm(x);
    return ev('club', `${wie} (${x.lft}) zit na de training kapot op de bank. "Trainer, mijn lijf kan dit niet meer aan. Elke dag vol erop, op mijn leeftijd. Ik heb rust nodig."`, [
      {l:'De hele groep traint deze week rustig', f(){ const x = vind(n); if (!x) return weg(wie); x.trainJaar = S.jaar; x.eis = 'training'; S.trainer.training = 'rust'; blij(x); moraal(1);
        return `Je zet de training deze week op herstel. ${wie} en de andere oudere spelers zijn je dankbaar (moraal +1).`; }},
      {l:'Een eigen programma voor hem', f(){ const x = vind(n); if (!x) return weg(wie); x.trainJaar = S.jaar; x.eis = 'training'; x.fit = clamp((x.fit ?? 100) + 15, 0, 100); x.ontevreden = 0;
        return `${wie} krijgt een aangepast schema van de fysiotherapeut. Hij is al wat frisser (fitheid +15).`; }},
      {l:'"Iedereen traint hetzelfde."', f(){ const x = vind(n); if (!x) return weg(wie); x.trainJaar = S.jaar; x.eis = 'training'; boos(x, 2 + ego(x) / 50); ontevreden(x, 2);
        return `${wie} moppert, maar traint mee. Hij voelt zich niet gehoord.`; }}]);
  },
};
// Een transferverzoek: hij wil weg
function wegEvent(x){
  const n = x.n, wie = nm(x), waarom = {speeltijd:'Ik speel hier toch niet', loon:'Jullie willen me niet betalen wat ik waard ben', band:'Ik word hier niet serieus genomen', training:'Ik word hier niet gehoord'}[x.eis] || 'Het klikt niet meer';
  return ev('club', `${wie} heeft een transferverzoek ingediend. Zijn zaakwaarnemer belt: "${waarom}. Hij wil weg, het liefst zo snel mogelijk."`, [
    {l:'"Als er een goed bod komt, mag hij gaan."', f(){ const x = vind(n); if (!x) return weg(wie); x.wilWeg = true; x.wegMag = true; x.wegWeken = 0; x.ontevreden = 1;
      return `${wie} is opgelucht. Clubs mogen bieden; tot die tijd doet hij gewoon zijn best.`; }},
    {l:'Een goed gesprek: hij is belangrijk voor de club', f(){ const x = vind(n); if (!x) return weg(wie);
      if (rnd() < .5 - ego(x) / 300 + (opst().ids.includes(n) ? .15 : 0)){ x.boos = 2.5; x.ontevreden = 0; return `Na een lang gesprek trekt ${wie} zijn verzoek in. "Oké, trainer. Ik geef het nog een kans."`; }
      x.wilWeg = true; x.wegMag = false; x.wegWeken = 0; ontevreden(x, 5); return `${wie} luistert, maar blijft bij zijn standpunt. Hij wil weg, en is ontevreden.`; }},
    {l:'"Hij heeft een contract. Hij blijft."', f(){ const x = vind(n); if (!x) return weg(wie); x.wilWeg = true; x.wegMag = false; x.wegWeken = 0; boos(x, 1); ontevreden(x, 6); moraal(-2);
      const T0 = S.trainer; T0.fans = clamp((T0.fans ?? 50) + 2, 0, 100);
      return `De fans vinden het sterk (fans +2), maar ${wie} loopt chagrijnig rond. De groep merkt het (moraal -2). Komt er een bod, dan kun je er nog op terugkomen.`; }}]);
}
// Een bod buiten het transfervenster (uitzonderlijk): accepteren, meer vragen of weigeren
function bodEvent(b, tweede = false, hoger = true){
  const x = vind(b.naam), wie = x ? nm(x) : b.naam, n = b.naam;
  const kop = tweede ? (hoger ? `${koperNaam(b)} komt terug met een nieuw bod: ${geldTxt(b.som)} voor ${wie}.` : `${koperNaam(b)} blijft bij ${geldTxt(b.som)} voor ${wie}. Wat doe je?`)
    : `Buiten de transferperiode belt ${koperNaam(b)}: hun eigen transfervenster is nog open, en ze bieden ${geldTxt(b.som)} voor ${wie} (marktwaarde ${geldTxt(x ? prijs(x) : 0)}).${x && x.wilWeg ? ' Hij wil zelf maar wat graag.' : ''}`;
  return ev('transfer', kop, [
    {l:`Accepteren (${geldTxt(b.som)})`, f(){ const x = vind(n); if (!x) return weg(wie); return verkoopSpeler(x, b); }},
    ...(b.tegen ? [] : [{l:'Meer vragen', f(){ const x = vind(n); if (!x) return weg(wie); const voor = b.som, uit = tegenbod(b, x); if (!b.weg) S.volgEv = bodEvent(b, true, b.som > voor); return uit; }}]),
    {l:'Weigeren', f(){ const x = vind(n); if (!x) return weg(wie);
      if (x.wilWeg){ boos(x, 2); ontevreden(x, 5); return `Je zegt nee tegen ${koperNaam(b)}. ${wie} is woedend: "Je wist dat ik weg wilde!"`; }
      if (b.groot && ego(x) >= 55){ boos(x, 2); ontevreden(x, 3); return `Je zegt nee. ${wie} hoort het via zijn zaakwaarnemer en baalt: "Dit was mijn kans."`; }
      return `Je zegt nee tegen ${koperNaam(b)}. ${wie} blijft.`; }}]);
}
// Na een competitiewedstrijd (drama.js): beloftes nagekomen of gebroken?
export function eisenNaWedstrijd(regels){
  const T0 = S.trainer; if (!T0 || !T0.wensen) return;
  const ids = opst().ids, over = [];
  for (const p of T0.wensen.beloftes || []){
    const x = vind(p.n); if (!x) continue;
    if (x.bles > 0 || x.schors > 0){ over.push(p); continue; } // geblesseerd of geschorst: deze telt niet mee
    const erin = ids.includes(p.n); if (erin) p.gehaald++; p.wed--;
    if (p.soort === 'basis' && !erin){ boos(x, 6); ontevreden(x, 5); moraal(-3); regels.push(`${nm(x)} zat niet in de basis, terwijl je het had beloofd. Hij voelt zich bedrogen (moraal -3).`); continue; }
    if (p.soort === 'kansen' && p.nodig - p.gehaald > p.wed){ boos(x, 5); ontevreden(x, 4); moraal(-2); regels.push(`${nm(x)} krijgt niet de kansen die je hem beloofde. Hij voelt zich bedrogen (moraal -2).`); continue; }
    if (p.wed <= 0){ blij(x); regels.push(`Je hield je belofte aan ${nm(x)}. Hij is weer helemaal tevreden.`); continue; }
    over.push(p);
  }
  T0.wensen.beloftes = over;
}
