import { S, tmp } from '../../core/state.js';
import { clamp, geldTxt, pick, rnd } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS, divClubs, geldF } from '../../data/gegevens.js';
import { fixture, simGoals } from '../competitie/competitie.js';
import { POS_NAAM, selectie, speelRonde, stand } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { herschik } from '../transfers/markt.js';
import { prijs } from '../trainer/transfers.js';
import { BUDGET_REF } from './eigenaar.js';
import { accepteerBod, afkoop, budgetOver, koopSpeler, maakMarkt, trainerKandidaten, trainerModus } from './eigenaar-staf.js';
import { eigenaarPriveWeek } from '../prive/prive-na-carriere.js';

/* ===================== Clubeigenaar: het seizoen in vier stukken ===================== */
// Voor het seizoen kies je een ambitie (het doel). Daarna wordt het seizoen in vier blokken gespeeld. Na elk blok zie je de
// stand en je vorm, en komt er een moment waarop jij als eigenaar moet beslissen: een trainer onder vuur, fans die
// protesteren, een ster die meer wil verdienen, de winterstop, een investeerder … Je keuzes bepalen de vorm van je ploeg
// (E.loop.vorm, telt mee in elke wedstrijd), je geld en je fans. Aan het eind: haalde je je doel, of niet?

const r1k = x => Math.round(x / 1000) * 1000;
const E0 = () => S.eigenaar, mijn = () => CLUBS[S.eigenaar.club], ref = () => BUDGET_REF[mijn().t] * geldF();
export const BLOKKEN = 4;
export const grens = b => Math.round(AANTAL_RONDES * (b + 1) / BLOKKEN);
const aantalClubs = () => divClubs(mijn().t).length;
export const mijnPlek = () => stand(mijn().t).indexOf(S.eigenaar.club) + 1;

// ---------- Het doel van het seizoen ----------
// plek(n): welke plek moet je minstens halen (n = aantal clubs). hype: de fans geloven erin (meteen). bonus: investeerders
// en sponsors belonen je als het lukt (x het normale spelersbudget). straf: fans als het mislukt.
export const DOELEN = {
  kampioen:{n:'Kampioen worden', i:'🏆', d:'Alles of niets. De fans gaan uit hun dak, maar de druk is enorm.', plek:() => 1, hype:6, bonus:.6, straf:-10},
  top:{n:'Bovenin meedoen', i:'📈', d:'Een plek in de top 3. Ambitieus, maar haalbaar met een goede ploeg.', plek:() => 3, hype:3, bonus:.3, straf:-6},
  midden:{n:'Rustig bouwen', i:'🧱', d:'Bij de bovenste helft eindigen. Weinig druk, een kleine beloning.', plek:n => Math.ceil(n / 2), hype:0, bonus:.12, straf:-3},
  handhaven:{n:'Handhaven', i:'🛡️', d:'Niet degraderen. Geen druk, maar de fans dromen ook niet.', plek:n => n - 2, hype:-3, bonus:.04, straf:-8},
};
export const doelPlek = d => DOELEN[d].plek(aantalClubs());
// Een advies: wat past bij je ploeg? (je sterkte tegen de rest van de league)
export function doelAdvies(){
  const l = divClubs(mijn().t).map(i => CLUBS[i].s).sort((a, b) => b - a), r = l.indexOf(mijn().s) + 1, n = l.length;
  return r <= 1 ? 'kampioen' : r <= 3 ? 'top' : r <= n / 2 ? 'midden' : 'handhaven';
}

// ---------- Het seizoen ----------
export function nieuwLoop(doel, k, zelf, sVoor){
  const E = E0(), D = DOELEN[doel] || DOELEN.midden;
  E.fans = clamp(E.fans + D.hype, 5, 100);
  E.loop = {doel, blok:0, r:0, vorm:0, blokken:[], momenten:[], extra:0, ticketF:1, k, zelf, sVoor, trainers:[E.trainer.n], gezien:[], sponsorBonus:null, moment:null, uitslag:null, extraIn:0};
}
// Hoe sterk is je ploeg nu: de clubsterkte, de trainer, de jeugd en de vorm (je beslissingen)
const sterkte = () => { const E = E0(), L = E.loop; return mijn().s + (E.trainer ? E.trainer.k * .8 : 0) + E.jeugd * .3 + L.vorm; };
// Een blok spelen (een kwart seizoen). Geeft true als het seizoen klaar is
export function speelBlok(){
  const E = E0(), L = E.loop, eind = grens(L.blok), bl = {w:0, g:0, v:0, pt:0, dv:0, dt:0, plekVoor:mijnPlek()};
  for (; L.r < eind; L.r++){
    S.ronde = L.r; const fx = fixture(L.r);
    if (!fx){ speelRonde(L.r, 0, 0); continue; }
    const [a, b] = simGoals(sterkte(), CLUBS[fx.opp].s, fx.thuis); speelRonde(L.r, a, b);
    eigenaarPriveWeek(); // (je privéleven gaat door: prive-na-carriere.js)
    bl.dv += a; bl.dt += b; if (a > b){ bl.w++; bl.pt += 3; } else if (a === b){ bl.g++; bl.pt++; } else bl.v++;
  }
  S.ronde = L.r; bl.plek = mijnPlek(); L.blokken.push(bl); L.blok++;
  L.vorm = Math.round(L.vorm * .4 * 10) / 10; // (het effect van een beslissing zakt weg)
  L.uitslag = null;
  if (L.blok >= BLOKKEN){ L.moment = null; return true; }
  L.moment = kiesSoort();
  return false;
}

// ---------- De momenten ----------
// Elk moment: {id, icoon, titel, tekst, opties:[{l, s, kost, f()}]}. f() geeft de uitslag (tekst). kost: wat het nu kost
const KANS = {druk:5, protest:4, ster:3, winter:9, blessure:2, storm:1.5, investeerder:1.2, hype:3, sponsor:2, talent:2, scheids:1.5, rivaal:1.5};
function kiesSoort(){
  const E = E0(), L = E.loop, plek = mijnPlek(), doel = doelPlek(L.doel), n = aantalClubs();
  const kan = {
    druk:() => E.trainer && (plek > doel + 2 || plek > n - 3),
    protest:() => E.beleid.ticket === 'hoog' && plek > doel,
    ster:() => topSpeler(),
    winter:() => L.blok === 2 && trainerModus() !== 'trainer' && budgetOver() > 0,
    blessure:() => topSpeler(),
    storm:() => E.stadion >= 1 && L.ticketF >= 1,
    investeerder:() => (E.aandeel || 0) < .4,
    hype:() => plek <= Math.max(3, doel),
    sponsor:() => !L.sponsorBonus && plek <= doel + 3,
    talent:() => E.jeugd >= 1,
    scheids:() => L.blokken.at(-1).v >= 2,
    rivaal:() => plek > 1,
  };
  let opties = Object.keys(KANS).filter(id => !L.gezien.includes(id) && kan[id]());
  if (opties.includes('winter')) opties = ['winter']; // (de winterstop gaat altijd voor)
  else if (opties.includes('druk') && rnd() < .7) opties = ['druk'];
  if (!opties.length) return null;
  let tot = opties.reduce((a, id) => a + KANS[id], 0), r = rnd() * tot, id = opties[0];
  for (const o of opties){ r -= KANS[o]; if (r <= 0){ id = o; break; } }
  L.gezien.push(id);
  return id;
}
// Het moment van nu (E.loop.moment is alleen de soort: de opties met hun functies maken we hier, en bewaren we tot je kiest)
let cache = null;
export function huidigMoment(){
  const L = E0() && E0().loop; if (!L || !L.moment || !MOMENT[L.moment]) return null;
  const key = `${S.jaar}|${L.blok}|${L.moment}|${E0().club}`;
  if (!cache || cache.key !== key){ let M = null; try { M = MOMENT[L.moment](); } catch (e){ M = null; } if (!M){ L.moment = null; return null; } cache = {key, M}; }
  return cache.M;
}
const topSpeler = () => { const sel = selectie(E0().club).filter(x => x.basis && x.k !== undefined && !x.vriend); return sel.sort((a, b) => b.k - a.k)[0] || null; };
const betaal = som => { S.sp.geld -= som; E0().loop.extra += som; };
const vorm = d => { E0().loop.vorm = Math.round((E0().loop.vorm + d) * 10) / 10; };
const fans = d => { E0().fans = clamp(E0().fans + d, 5, 100); };
const getal = d => (d > 0 ? '+' : '−') + String(Math.abs(d)).replace('.', ',');
const vormTxt = d => `vorm ${getal(d)}`;
const fansTxt = d => `fans ${getal(d)}`;
const plekTxt = () => `${mijnPlek()}e`;

const MOMENT = {
  // De trainer onder vuur: achter hem blijven staan, of ontslaan en een nieuwe aanstellen (met een nieuwe-trainer-effect)
  druk(){
    const E = E0(), T = E.trainer, rest = 1 - E.loop.blok / BLOKKEN, af = afkoop();
    const kand = trainerKandidaten().slice(0, 2).map(t => ({...t, jaren:2, contract:2, boos:0}));
    return {id:'druk', icoon:'🔥', titel:`${T.n} onder vuur`, tekst:`${mijn().n} staat ${plekTxt()}. De fans zingen "${T.n} eruit!" en de kranten noemen al namen van opvolgers. Iedereen kijkt naar jou.`, opties:[
      {l:'Vertrouwen uitspreken', s:'De spelers knokken voor hun trainer, maar de fans morren.', f(){ vorm(1); fans(-2); return `"${T.n} blijft onze trainer." De spelers zijn onder de indruk van je steun. (${vormTxt(1)}, ${fansTxt(-2)})`; }},
      ...kand.map(t => { const kost = af + r1k(t.salaris * rest); return {l:`Ontslaan en ${t.n} aanstellen (${'★'.repeat(t.k)}, 2 jaar)`, s:`${t.stijl}. Afkoop en salaris: ${geldTxt(kost)}.`, kost, f(){
        betaal(kost); E.hist.push(`Trainer ${T.n} ontslagen, ${t.n} (${'★'.repeat(t.k)}) aangesteld`); E.loop.trainers.push(t.n); E.trainer = t; vorm(2.5); fans(3);
        krantMelding(`${mijn().n} ontslaat ${T.n}`, `Eigenaar ${S.sp.naam} grijpt in. ${t.n} moet het tij keren.`);
        return `${T.n} moet weg. ${t.n} neemt het over en de spelers willen zich laten zien. (${vormTxt(2.5)}, ${fansTxt(3)}, −${geldTxt(kost)})`; }}; }),
    ]};
  },
  // Fans protesteren tegen de hoge ticketprijs
  protest(){
    return {id:'protest', icoon:'📢', titel:'Protest op de tribune', tekst:'Bij de laatste thuiswedstrijd hangen er spandoeken: "TE DUUR, TE SLECHT". De supportersvereniging wil met je praten over de ticketprijs.', opties:[
      {l:'De prijs omlaag naar normaal', s:'Minder ticketinkomsten, maar de fans zijn tevreden.', f(){ E0().beleid.ticket = 'normaal'; fans(4); return `De tickets worden goedkoper. Het stadion zingt je naam. (${fansTxt(4)})`; }},
      {l:'Niets doen', s:'Het geld blijft binnenkomen, maar de sfeer is grimmig.', f(){ fans(-8); vorm(-.5); return `Bij de volgende thuiswedstrijd klinkt er een fluitconcert. (${fansTxt(-8)}, ${vormTxt(-.5)})`; }},
    ]};
  },
  // Je beste speler wil een nieuw contract (meer salaris), of hij wil weg
  ster(){
    const x = topSpeler(), kost = r1k(ref() * .12 * (x.k / mijn().s)), bod = r1k(prijs(x) * (1.1 + rnd() * .2));
    const kopers = divClubs(Math.max(1, mijn().t - 1)).filter(i => i !== E0().club), naar = pick(kopers);
    return {id:'ster', icoon:'⭐', titel:`${metVoorletter(x)} wil meer`, tekst:`Je beste speler, ${metVoorletter(x)} (${POS_NAAM[x.pos].toLowerCase()}, klasse ${x.k}), wil een nieuw contract. Zijn zaakwaarnemer laat weten dat ${CLUBS[naar].n} ook interesse heeft.`, opties:[
      {l:`Hem een nieuw contract geven (${geldTxt(kost)})`, s:'Duur, maar je houdt je beste speler tevreden.', kost, f(){ betaal(kost); vorm(.5); return `${metVoorletter(x)} tekent bij. "Dit is mijn club." (${vormTxt(.5)}, −${geldTxt(kost)})`; }},
      {l:'Nee: hij heeft een contract', s:'Gratis, maar hij is niet blij.', f(){ vorm(-1.5); return `${metVoorletter(x)} traint met een chagrijnig gezicht. Dat merkt de hele ploeg. (${vormTxt(-1.5)})`; }},
      {l:`Verkopen aan ${CLUBS[naar].n} (${geldTxt(bod)})`, s:'Veel geld, maar je ploeg wordt zwakker.', f(){ E0().bod = {n:x.n, v:x.v, pos:x.pos, k:x.k, naar, som:bod}; accepteerBod(); fans(-4); return `${metVoorletter(x)} vertrekt voor ${geldTxt(bod)}. De sterkte van je ploeg is nu ${mijn().s}. (${fansTxt(-4)})`; }},
    ]};
  },
  // De winterstop: met wat er over is van je transferbudget nog een speler halen
  winter(){
    const E = E0(); maakMarkt();
    const l = (E.markt || []).map((m, i) => ({m, i})).filter(({m}) => m.prijs <= Math.min(budgetOver(), S.sp.geld)).sort((a, b) => b.m.k - a.m.k).slice(0, 3);
    return {id:'winter', icoon:'❄️', titel:'De winterstop: nog iemand halen?', tekst:`Halverwege staat ${mijn().n} ${plekTxt()}. Van je transferbudget is nog ${geldTxt(budgetOver())} over. Deze spelers zijn te koop:`, opties:[
      ...l.map(({m, i}) => ({l:`${metVoorletter(m)} (${POS_NAAM[m.pos].toLowerCase()}, ${m.lft} jaar, klasse ${m.k})`, s:`${CLUBS[m.van].n} · ${geldTxt(m.prijs)}`, kost:m.prijs, f(){ const t = koopSpeler(i); vorm(.5); return `${t} (${vormTxt(.5)})`; }})),
      {l:'Niemand kopen', s:'Het geld blijft in de kas.', f(){ return 'Je houdt het geld vast. De selectie blijft zoals hij is.'; }},
    ]};
  },
  // Een basisspeler raakt geblesseerd
  blessure(){
    const x = topSpeler(), kost = r1k(ref() * .05);
    return {id:'blessure', icoon:'🩼', titel:`${metVoorletter(x)} geblesseerd`, tekst:`${metVoorletter(x)} gaat in de training door zijn enkel. De clubarts denkt aan zes weken.`, opties:[
      {l:`Een topspecialist in het buitenland (${geldTxt(kost)})`, s:'Hij is twee keer zo snel terug.', kost, f(){ betaal(kost); vorm(-.3); return `De specialist doet wonderen. ${metVoorletter(x)} mist maar een paar wedstrijden. (${vormTxt(-.3)}, −${geldTxt(kost)})`; }},
      {l:'Rustig laten revalideren', s:'Gratis, maar je mist hem een hele tijd.', f(){ vorm(-1.5); return `Zonder ${metVoorletter(x)} mist je ploeg zijn beste speler. (${vormTxt(-1.5)})`; }},
    ]};
  },
  // Storm: schade aan het stadion
  storm(){
    const kost = r1k(ref() * .08 * (1 + E0().stadion * .3));
    return {id:'storm', icoon:'🌪️', titel:'Stormschade', tekst:'Een zware storm blaast een deel van het dak van de hoofdtribune. Die tribune kan zo niet open.', opties:[
      {l:`Meteen laten repareren (${geldTxt(kost)})`, s:'Duur, maar de tribune is snel weer open.', kost, f(){ betaal(kost); return `Binnen twee weken is het dak gerepareerd. (−${geldTxt(kost)})`; }},
      {l:'Wachten tot de zomer', s:'Gratis, maar dit seizoen 20% minder ticketinkomsten.', f(){ E0().loop.ticketF *= .8; fans(-2); return `De hoofdtribune blijft dicht. Dat scheelt een hoop kaartjes. (ticketinkomsten −20%, ${fansTxt(-2)})`; }},
    ]};
  },
  // Een investeerder wil instappen: geld nu, maar een deel van de club is niet meer van jou
  investeerder(){
    const som = r1k(ref() * (1.2 + rnd() * .8)), wie = pick(['een Amerikaans investeringsfonds', 'een rijke zakenman uit Dubai', 'een bekende oud-international', 'een Duitse energiegigant']);
    return {id:'investeerder', icoon:'💼', titel:'Een investeerder klopt aan', tekst:`${wie[0].toUpperCase() + wie.slice(1)} wil 20% van de club kopen voor ${geldTxt(som)}. Geld dat je goed kunt gebruiken, maar als je de club ooit verkoopt, is 20% niet meer van jou.`, opties:[
      {l:`Ja: 20% verkopen voor ${geldTxt(som)}`, s:'Meteen geld, maar je bezit minder van je club.', f(){ const E = E0(); S.sp.geld += som; E.aandeel = Math.round(((E.aandeel || 0) + .2) * 100) / 100; E.loop.extraIn += som; E.hist.push(`20% van de club verkocht aan ${wie} (${geldTxt(som)})`); krantMelding(`${wie[0].toUpperCase() + wie.slice(1)} stapt in bij ${mijn().n}`, `Voor ${geldTxt(som)} koopt de nieuwe partner 20% van de aandelen.`); return `Deal! ${geldTxt(som)} erbij. Je bezit nu nog ${Math.round((1 - E.aandeel) * 100)}% van ${mijn().n}.`; }},
      {l:'Nee: de club blijft van mij', s:'Je houdt alles in eigen hand.', f(){ fans(2); return `"Deze club is niet te koop." De fans vinden het prachtig. (${fansTxt(2)})`; }},
    ]};
  },
  // Het gaat goed: de stad is in de ban van je club
  hype(){
    const kost = r1k(ref() * .03);
    return {id:'hype', icoon:'🎉', titel:'De stad is gek op de club', tekst:`${mijn().n} staat ${plekTxt()}! De shirts zijn uitverkocht en de buurt hangt vol vlaggen. Hoe maak je hier gebruik van?`, opties:[
      {l:`Een feestavond voor de fans (${geldTxt(kost)})`, s:'Fans en spelers worden één.', kost, f(){ betaal(kost); fans(5); vorm(.5); return `Een onvergetelijke avond. De spelers voelen de steun. (${fansTxt(5)}, ${vormTxt(.5)}, −${geldTxt(kost)})`; }},
      {l:'De ticketprijs omhoog', s:'Meer inkomsten, maar de fans vinden het niet netjes.', f(){ E0().loop.ticketF *= 1.15; fans(-3); return `De kaartjes gaan omhoog. Ze worden nog steeds verkocht, maar er wordt gemopperd. (ticketinkomsten +15%, ${fansTxt(-3)})`; }},
      {l:'Rustig blijven', s:'Niet zweven: er moet nog veel gebeuren.', f(){ vorm(.3); return `"We kijken van wedstrijd naar wedstrijd." De spelers blijven scherp. (${vormTxt(.3)})`; }},
    ]};
  },
  // Een sponsor wil een bonus afspreken als je je doel haalt (of een boete als het mislukt)
  sponsor(){
    const E = E0(), d = doelPlek(E.loop.doel), som = r1k(ref() * (.2 + rnd() * .15)), merk = pick(['Veltex', 'NordBank', 'TelNova', 'Aurora Air', 'Polderbier', 'Brightline']);
    return {id:'sponsor', icoon:'🤝', titel:`${merk} wil een weddenschap`, tekst:`${merk} biedt een bonus van ${geldTxt(som)} als ${mijn().n} ${d === 1 ? 'kampioen wordt' : `in de top ${d} eindigt`}. Mislukt het, dan betaal jij de helft daarvan terug aan hen.`, opties:[
      {l:'Afspraak!', s:`+${geldTxt(som)} of −${geldTxt(r1k(som / 2))} aan het eind van het seizoen`, f(){ E.loop.sponsorBonus = {merk, som, plek:d}; return `Jullie geven elkaar een hand. Nu moet het wel lukken.`; }},
      {l:'Liever niet', s:'Geen risico.', f(){ return `${merk} begrijpt het. "Misschien volgend jaar."`; }},
    ]};
  },
  // De jeugdopleiding levert een talent af
  talent(){
    const E = E0(), c = mijn(), k = clamp(c.s - 4 + E.jeugd + Math.round(rnd() * 3), 30, 90), pos = pick(['V', 'M', 'A']), som = r1k(ref() * (.15 + E.jeugd * .05));
    const naam = pick(['Jayden', 'Milan', 'Noah', 'Sem', 'Daan', 'Liam', 'Mats', 'Ilias']), an = pick(['de Jong', 'Bakker', 'Visser', 'El Amrani', 'Mulder', 'Smit', 'Peeters']);
    return {id:'talent', icoon:'🌱', titel:`Talent uit de eigen jeugd`, tekst:`De jeugdtrainer belt: ${naam} ${an} (17, ${POS_NAAM[pos].toLowerCase()}) is klaar voor het eerste. Hij is nu klasse ${k}. Een topclub heeft hem ook al gezien.`, opties:[
      {l:'Hem laten debuteren', s:'Een eigen jongen in de basis: de fans smullen.', f(){ const sel = selectie(E.club); sel.push({v:naam[0], n:an, pos, k, lft:17, pot:clamp(k + 15, 50, 92), basis:false, g:pos === 'A' ? 3 : 1, a:1.2}); herschik(sel); fans(4); vorm(.4); krantMelding(`${naam} ${an} debuteert voor ${c.n}`, 'Een nieuw talent uit de eigen jeugdopleiding.'); return `${naam} ${an} debuteert voor een uitzinnig stadion. (${fansTxt(4)}, ${vormTxt(.4)})`; }},
      {l:`Verkopen aan een topclub (${geldTxt(som)})`, s:'Geld voor de club, maar de fans zien liever een eigen jongen.', f(){ S.sp.geld += som; E.loop.extraIn += som; fans(-2); return `${naam} ${an} vertrekt voor ${geldTxt(som)}. (${fansTxt(-2)})`; }},
    ]};
  },
  // Een paar slechte uitslagen: de scheidsrechter krijgt de schuld
  scheids(){
    const boete = r1k(ref() * .02);
    return {id:'scheids', icoon:'🟨', titel:'Een omstreden wedstrijd', tekst:'Na een verloren wedstrijd vol vreemde beslissingen staat de pers op je te wachten. Wat zeg je?', opties:[
      {l:'Fel uithalen naar de scheidsrechter', s:`De spelers voelen zich gesteund, maar de bond geeft je een boete (${geldTxt(boete)}).`, kost:boete, f(){ betaal(boete); vorm(.8); fans(2); return `"Dit is schandalig!" Je krijgt een boete, maar de kleedkamer staat achter je. (${vormTxt(.8)}, ${fansTxt(2)}, −${geldTxt(boete)})`; }},
      {l:'Kalm blijven', s:'Netjes, maar de fans willen vuur zien.', f(){ fans(-1); return `"We moeten naar onszelf kijken." Netjes, vindt de pers. (${fansTxt(-1)})`; }},
    ]};
  },
  // De rivaal: de belangrijkste wedstrijd van het seizoen komt eraan
  rivaal(){
    const kost = r1k(ref() * .025), st = stand(mijn().t), boven = st[Math.max(0, mijnPlek() - 2)], tegen = CLUBS[boven].n;
    return {id:'rivaal', icoon:'⚔️', titel:`Topper tegen ${tegen}`, tekst:`Over twee weken speelt ${mijn().n} tegen ${tegen}, de ploeg die net boven je staat. De hele stad praat er al over.`, opties:[
      {l:`Een trainingskamp in het buitenland (${geldTxt(kost)})`, s:'Rust en focus: de spelers zijn klaar voor de strijd.', kost, f(){ betaal(kost); vorm(1); return `Een week zon en hard werken. De spelers zijn scherp. (${vormTxt(1)}, −${geldTxt(kost)})`; }},
      {l:'Gratis kaartjes voor de jeugdleden', s:'Een kolkend stadion.', f(){ fans(3); vorm(.3); return `Duizend kinderen in het stadion, en een sfeer om nooit te vergeten. (${fansTxt(3)}, ${vormTxt(.3)})`; }},
      {l:'Gewoon doorgaan', s:'Het is maar één wedstrijd.', f(){ return 'Je laat de trainer zijn werk doen.'; }},
    ]};
  },
};
// Een keuze maken bij het moment
export function kiesMoment(i){
  const E = E0(), L = E.loop, M = huidigMoment(), o = M && M.opties[i]; if (!o) return;
  if (o.kost && o.kost > S.sp.geld){ L.uitslag = 'Daar heb je het geld niet voor.'; return; }
  const t = o.f(); L.momenten.push({icoon:M.icoon, titel:M.titel, keuze:o.l, uit:t, blok:L.blok}); L.uitslag = t; L.moment = null; cache = null; tmp.eMelding = null;
}

// Aan het eind: haalde je het doel? En de sponsorweddenschap
export function doelUitslag(plek){
  const E = E0(), L = E.loop, D = DOELEN[L.doel], d = doelPlek(L.doel), ok = plek <= d, regels = [];
  let geld = 0;
  if (ok){ geld = r1k(ref() * D.bonus); fans(6); regels.push(`Doel gehaald: ${D.n.toLowerCase()}! Investeerders en sponsors belonen je met ${geldTxt(geld)}. (${fansTxt(6)})`); }
  else { fans(D.straf); regels.push(`Doel niet gehaald (${D.n.toLowerCase()}): de fans zijn teleurgesteld. (${fansTxt(D.straf)})`); }
  const B = L.sponsorBonus;
  if (B){ if (plek <= B.plek){ geld += B.som; regels.push(`${B.merk} betaalt de bonus: ${geldTxt(B.som)}.`); } else { const s = r1k(B.som / 2); geld -= s; regels.push(`Weddenschap verloren: je betaalt ${B.merk} ${geldTxt(s)}.`); } }
  S.sp.geld += geld;
  return {ok, geld, regels, doel:L.doel};
}
