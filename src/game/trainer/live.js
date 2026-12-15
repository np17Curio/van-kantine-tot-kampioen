import { pick, randInt, rnd } from '../../core/utils.js';
import { POS_NAAM } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { fit, mijnSel, opst } from './ploeg.js';

/* ===================== Live coachen: jij langs de lijn ===================== */
// Je staat de hele wedstrijd in je vak bij de dug-out. Een paar keer gebeurt er iets waar jij op moet reageren (één klik,
// "niets doen" mag altijd), in de rust is de peptalk, en rond de 70e minuut (als het spannend is) het slot.
// Het schema: wanneer de wedstrijd even stilligt. alleenEvent: alleen stoppen als er echt iets gebeurt (kaart, blessure, ...)
export function maakSchema(){
  return [
    {min:randInt(14, 24), soort:'moment'},
    {min:randInt(31, 40), soort:'moment'},
    {min:45, soort:'rust'},
    {min:randInt(55, 63), soort:'moment'},
    {min:70, soort:'slot'},
    {min:randInt(77, 84), soort:'moment', alleenEvent:true},
  ];
}
// Hoe fit is hij nu (na de minuten die hij al speelde)
export const nuFit = (L, x) => L.moe && L.moe[x.n] != null ? L.moe[x.n] : fit(x);
// Wie staat er nu in het veld (zonder wie met rood weg is of geblesseerd uitviel zonder vervanger)
export function inVeld(L){ const sel = mijnSel(), weg = L.weg || []; return opst().ids.filter(n => !weg.includes(n)).map(n => sel.find(x => x.n === n)).filter(Boolean); }
// Een regel in de ticker langs de lijn: m = minuut, s = soort ('goal', 'tegen', 'kans', 'jij', 'bord', 'kaart', of leeg)
export function tik(L, m, t, s = ''){ (L.tik = L.tik || []).push({m, t, s}); }
// Wat je naar het veld roept
export const ROEP = {
  druk:   {n:'Druk zetten!',    d:'Hoog op de bal jagen: meer kansen, maar je spelers worden sneller moe.',
    t:'Je roept: "Druk zetten! Jagen!" Je spits steekt zijn duim op.', r:m => `${m}e minuut: je laat je ploeg druk zetten.`},
  opbouw: {n:'Rustig opbouwen', d:'De bal rond laten gaan. Minder goals, voor en tegen.',
    t:'Je gebaart met je handen naar beneden: "Rustig! Laat de bal lopen."', r:m => `${m}e minuut: je laat je ploeg rustig opbouwen.`},
  compact:{n:'Compact blijven', d:'De linies dicht bij elkaar: de tegenstander komt er moeilijker door.',
    t:'Je roept: "Compact! Dicht bij elkaar blijven!"', r:m => `${m}e minuut: je roept dat ze compact moeten blijven.`},
  niets:  {n:'Niets roepen',    d:'Je ploeg weet wat ze moet doen.'},
};
const posKl = x => POS_NAAM[x.pos].toLowerCase();
// Het volgende moment langs de lijn (of null: dan speelt de wedstrijd gewoon door).
// hulp.bank(x): de beste invallers voor x (de beste eerst) · hulp.over: hoeveel wissels er nog zijn
export function kiesMoment(L, alleenEvent, hulp){
  const G = L.gehad = L.gehad || {}, veld = inVeld(L).filter(x => x.pos !== 'K'), d = L.a - L.b, min = L.min;
  const kanWissel = x => hulp.over > 0 && hulp.bank(x).length > 0;
  // een blessure: hij kan niet verder, je moet wisselen (stap 1 is al gedaan: hij gaat eruit; jij kiest wie erin komt)
  if (!G.blessure && veld.length && rnd() < .09){ G.blessure = true; const x = pick(veld), bank = hulp.over > 0 ? hulp.bank(x) : [];
    return {soort:'blessure', wie:x.n, min, tekst:`${min}e minuut. ${metVoorletter(x)} blijft liggen. De verzorger rent het veld op en schudt zijn hoofd naar je: hij kan niet verder.`,
      opts:[...bank.slice(0, 3).map((y, i) => ({k:'in:' + y.n, n:`▲ ${metVoorletter(y)} erin`, d:`Klasse ${y.k}, fit ${Math.round(fit(y))}${i === 0 ? '. De beste keus.' : '.'}`})),
        ...(bank.length ? [] : [{k:'tien', n:'Met tien verder', d:hulp.over > 0 ? `Er zit geen fitte ${posKl(x)} meer op de bank.` : 'Je hebt geen wissels meer.'}, {k:'door', n:'Laten doorbijten', d:'Hij speelt op één been verder. Zijn blessure wordt erger.'}])]}; }
  // een gele kaart: laat je hem staan (kans op rood) of haal je hem eruit?
  if (!G.geel && veld.length && rnd() < (L.bord && L.bord.instr.hard ? .4 : .22)){ G.geel = true; const x = pick(veld), bank = kanWissel(x) ? hulp.bank(x) : [];
    return {soort:'geel', wie:x.n, min, tekst:`${min}e minuut. Geel voor ${metVoorletter(x)} (${posKl(x)}) na een late tackle. Nog één overtreding en hij staat op de kant. Je assistent kijkt je aan.`,
      opts:[...(bank.length ? [{k:'wissel:' + bank[0].n, n:'Hem eruit halen', d:`${metVoorletter(bank[0])} komt erin. Geen risico op rood.`}] : []),
        {k:'praat', n:'Bij de lijn roepen: rustig blijven', d:'Hij blijft staan. Een kleine kans op rood.'},
        {k:'niets', n:'Niets doen', d:'Hij is slim genoeg. Toch?'}]}; }
  // de tegenstander verandert iets: jij reageert (of niet)
  if (!G.tegen && min >= 30 && rnd() < .28){ G.tegen = true;
    if (d > 0) return {soort:'tegen', variant:'aanval', min, tekst:`${min}e minuut. De tegenstander wisselt: er komt een extra spits bij. Ze gaan naar 4-3-3 en zetten alles op de aanval.`,
      opts:[{k:'inzakken', n:'Een middenvelder laten inzakken', d:'Vijf man achterin. Hun extra spits komt er moeilijker door.', t:'Je wijst je controleur naar achteren: erbij!', r:m => `${m}e minuut: de tegenstander gaat naar 4-3-3. Jij laat een middenvelder inzakken.`}, {k:'counter', n:'Counteren in hun rug', d:'Ze laten ruimte achter. Snel omschakelen.', t:'Je roept naar je spitsen: "Blijf staan! De ruimte ligt achter hen."', r:m => `${m}e minuut: de tegenstander gaat naar 4-3-3. Jij kiest voor de counter.`}, {k:'niets', n:'Niets veranderen', d:'Je ploeg kan dit aan.', r:m => `${m}e minuut: de tegenstander gaat naar 4-3-3. Jij verandert niets.`}]};
    if (d < 0) return {soort:'tegen', variant:'bus', min, tekst:`${min}e minuut. De tegenstander trekt zich terug: vijf verdedigers, de bus staat voor het doel.`,
      opts:[{k:'flanken', n:'Breed spelen en voorzetten', d:'Over de flanken, om de bus heen.', t:'Je spreidt je armen: "Breed! Over de flanken!"', r:m => `${m}e minuut: de tegenstander parkeert de bus. Jij laat breed spelen.`}, {k:'afstand', n:'Van afstand schieten', d:'Ze staan diep: probeer het van buiten de zestien.', t:'Je roept: "Schieten! Probeer het gewoon!"', r:m => `${m}e minuut: de tegenstander parkeert de bus. Jij laat van afstand schieten.`}, {k:'niets', n:'Geduld houden', d:'Het doelpunt komt vanzelf.', r:m => `${m}e minuut: de tegenstander parkeert de bus. Jij blijft geduldig.`}]};
    return {soort:'tegen', variant:'druk', min, tekst:`${min}e minuut. De tegenstander zet hoog druk en jaagt op je verdedigers.`,
      opts:[{k:'lang', n:'Lange ballen over de druk heen', d:'Snel voorbij hun eerste linie.', t:'Je roept naar je keeper: "Lang! Over de druk heen!"', r:m => `${m}e minuut: de tegenstander zet hoog druk. Jij laat lange ballen spelen.`}, {k:'durf', n:'Rustig blijven, durven voetballen', d:'Werkt vooral als je ploeg technisch beter is.', t:'Je klapt in je handen: "Durven! Voetballen!"', r:m => `${m}e minuut: de tegenstander zet hoog druk. Jij laat je ploeg eronderuit voetballen.`}, {k:'niets', n:'Niets veranderen', d:'Zo doorgaan.', r:m => `${m}e minuut: de tegenstander zet hoog druk. Jij verandert niets.`}]}; }
  // een vrije trap of corner op een goede plek: hoe neem je hem?
  if (!G.vrijetrap && rnd() < .3){ G.vrijetrap = true;
    const veldAll = inVeld(L).filter(x => x.pos !== 'K'), s = veldAll.slice().sort((a, b) => (b.pos === 'M' || b.pos === 'A' ? b.k + 3 : b.k) - (a.pos === 'M' || a.pos === 'A' ? a.k + 3 : a.k))[0];
    if (s){ const corner = rnd() < .5, wat = corner ? 'een corner' : 'een vrije trap op twintig meter', kans = Math.max(.06, Math.min(.25, .1 + (s.k - 60) / 200 + (L.bord && L.bord.instr.standaard ? .04 : 0)));
      return {soort:'vrijetrap', schutter:s.n, wat, kans, min, tekst:`${min}e minuut. ${corner ? 'Corner' : 'Vrije trap op twintig meter'} voor jouw ploeg. Je spelers kijken naar de bank: welke variant?`,
        opts:[{k:'direct', n:corner ? `${metVoorletter(s)} draait hem direct op het doel` : `${metVoorletter(s)} schiet direct`, d:`Je beste trapper (klasse ${s.k}).`},
          {k:'kop', n:'Iedereen mee naar voren', d:'Alle lange mensen in de zestien. Grote kans, maar achterin sta je open voor een counter.'},
          {k:'kort', n:'Ingestudeerde variant', d:'Kort nemen, zoals op de training. Kleinere kans, geen risico.'}]}; } }
  // een omstreden beslissing van de scheidsrechter
  if (!G.scheids && min >= 20 && rnd() < .2){ G.scheids = true; const wat = pick(['de scheidsrechter keurt een goal van jouw ploeg af voor buitenspel', 'de scheidsrechter geeft geen penalty na een duidelijke duw in de zestien', 'de scheidsrechter geeft de tegenstander een vrije trap voor niets']);
    return {soort:'scheids', wat, min, tekst:`${min}e minuut. ${wat[0].toUpperCase() + wat.slice(1)}. Je bank springt op.`,
      opts:[{k:'protest', n:'Fel protesteren', d:'Je ploeg wordt er wakker van. Maar misschien krijg je zelf geel.'},
        {k:'vierde', n:'Rustig met de vierde official praten', d:'Je maakt je punt zonder risico.'},
        {k:'niets', n:'Je ploeg kalmeren', d:'"Niet over zeuren, doorgaan." Je ploeg blijft scherp.'}]}; }
  // je assistent ziet dat iemand op is
  if (!G.moe && min >= 50){ const x = veld.filter(y => nuFit(L, y) < 55 && kanWissel(y)).sort((a, b) => nuFit(L, a) - nuFit(L, b))[0];
    if (x && rnd() < .6){ G.moe = true; const y = hulp.bank(x)[0];
      return {soort:'moe', wie:x.n, min, tekst:`${min}e minuut. Je assistent tikt je aan: "${metVoorletter(x)} is op, trainer. Kijk hoe hij terugloopt." Hij is nog maar ${Math.round(nuFit(L, x))} fit.`,
        opts:[{k:'wissel:' + y.n, n:'Wisselen', d:`${metVoorletter(y)} (klasse ${y.k}) komt fris erin.`}, {k:'niets', n:'Hij blijft staan', d:'Hij moet het nog even volhouden.'}]}; } }
  if (alleenEvent) return null;
  // anders: wat roep je naar het veld? (met een tip van je assistent)
  const tip = d < 0 ? '"We moeten erop, trainer."' : d > 0 ? '"Hou het dicht, trainer."' : L.T > L.O + 1 ? '"We zijn beter, trainer. Doorzetten."' : '"Het is in evenwicht, trainer."';
  return {soort:'roep', min, tekst:`${min}e minuut. De bal gaat uit. Je loopt naar de rand van je vak. Je assistent: ${tip}`, opts:Object.entries(ROEP).map(([k, x]) => ({k, n:x.n, d:x.d}))};
}
// Het publiek en de sfeer: één keer per soort
export function sfeer(L, m, thuis){
  const G = L.sfeer = L.sfeer || {}, d = L.a - L.b;
  if (thuis && d >= 2 && !G.zing){ G.zing = true; tik(L, m, 'Het publiek zingt je naam.'); }
  else if (thuis && d <= -2 && !G.fluit){ G.fluit = true; tik(L, m, 'Gefluit vanaf de tribune. Een paar fans kijken naar jou.'); }
  else if (!thuis && d >= 2 && !G.stil){ G.stil = true; tik(L, m, 'Het is stil geworden in het stadion. Alleen het uitvak zingt nog.'); }
  else if (!thuis && d <= -2 && !G.thuis){ G.thuis = true; tik(L, m, 'Het thuispubliek scandeert. Je bank kijkt naar de grond.'); }
}
// Hoe je reageert op een goal of kans (langs de lijn, in beeld)
export function reactie(soort){
  return soort === 'teamGoal' ? pick(['Je balt je vuisten en draait je om naar je bank.', 'Je springt je vak uit. Je assistent vliegt je om de nek.', 'Je klapt in je handen en wijst naar de scorer.'])
    : soort === 'tegenGoal' ? pick(['Je kijkt naar de grond. Dan klap je in je handen: kom op!', 'Je schopt tegen een waterfles.', 'Je wijst boos naar je verdedigers.'])
    : soort === 'teamKans' ? pick(['Je grijpt naar je hoofd. Zo dichtbij!', 'Je draait weg van het veld. Hoe kan die er nou niet in?'])
    : pick(['Je roept naar je verdediging: dichtzetten!', 'Je ademt uit. Die was gevaarlijk.']);
}
