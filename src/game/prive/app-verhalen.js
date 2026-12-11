import { S } from '../../core/state.js';
import { pick, rnd } from '../../core/utils.js';

/* ===================== Verhalen in je appjes: grote dingen gebeuren één keer, met een vervolg ===================== */
// Vroeger zaten "ik ga trouwen" (je beste vriend) en "ik ben geslaagd" (je partner) gewoon tussen de losse appjes en kwamen
// ze steeds terug. Nu zijn het verhaallijnen: elk gebeurt één keer per persoon, en over een paar weken komt het vervolg.
// Elke stap: [tekst, warm antwoord, kort antwoord] en na hoeveel weken de volgende stap komt.
// verhaalBericht(wie, naam, magStarten) geeft {tekst, warm, kort} of null (game/telefoon-bronnen.js maakt er een appje van).

const nu = () => (S.jaar || 0) * 60 + (S.ronde || 0); // (een oplopende weekteller)
const opslag = () => { const sp = S.sp; return sp.appVerhaal || (sp.appVerhaal = {}); };

// ---------- je beste vriend gaat trouwen ----------
const TROUW = [
  {w:3, x:() => ['Ik moet je iets vertellen... ik ga trouwen! 💍', 'WAT! Gefeliciteerd! Ik hoop dat ik getuige mag zijn 🥹', 'Oh, gefeliciteerd.']},
  {w:4, x:() => ['Serieuze vraag. Wil jij mijn getuige zijn? Er is niemand anders die ik zou willen 🥹', 'Natuurlijk! Wat een eer, maat 🥹', 'Als ik tijd heb...']},
  {w:3, x:() => ['Het vrijgezellenfeest is geregeld! Zaterdag. Ik weet niet wat de jongens van plan zijn en dat maakt me bang 😅', 'Ik weet het wel, en je gaat het niet leuk vinden 😏', 'Ik kan niet, ik heb een wedstrijd.']},
  {w:1, x:() => ['Morgen is het zover. Ik ben zo zenuwachtig 😅 Heb je je speech al?', 'Speech is klaar. Je gaat huilen 😎', 'Komt goed.']},
  {w:4, x:() => ['Gisteren was de mooiste dag van mijn leven. Bedankt dat je erbij was ❤️ Die speech van jou 😂', 'Wat een dag! Ik ben zo blij voor jullie ❤️', 'Mooi feest was het.']},
  {w:0, x:() => [pick(['Groeten van de huwelijksreis! 🌴 Hier is het 30 graden en ik denk niet één keer aan voetbal.', 'Huwelijksreis: dag 5. We hebben een schildpad gezien 🐢 Ik ben officieel getrouwd en officieel bruin.']), 'Geniet ervan! Stuur foto\'s 😎', 'Leuk, veel plezier.']},
];
// ---------- je partner gaat studeren en doet examen ----------
const EXAMEN = [
  {w:6, x:() => ['Ik heb me ingeschreven voor een opleiding! Na al die jaren ga ik weer studeren 📚', 'Wat goed! Ik ben nu al trots op je ❤️', 'Oké, leuk.']},
  {w:5, x:() => ['Ik zit tot middernacht te leren. Overhoor je me straks? 😩', 'Natuurlijk! Ik zet thee en we doen het samen ☕', 'Ik ben moe, misschien morgen.']},
  {w:1, x:V => [V.herkansing ? 'Morgen is mijn herkansing. Als het nu weer misgaat... 😬' : 'Morgen is mijn examen. Ik ben zo zenuwachtig 😬', 'Jij kan dit! Ik denk de hele dag aan je ❤️', 'Komt wel goed.']},
  // de uitslag: geslaagd of (één keer) gezakt; dan komt er een herkansing
  {w:2, uitslag:true},
  {w:5, x:() => ['Vrijdag is de diploma-uitreiking. Kom je? Het zou zoveel voor me betekenen 🥹', 'Ik zou het voor geen goud missen 🎓', 'Ik heb training, sorry.']},
  {w:0, x:() => ['Raad eens. Ik heb een nieuwe baan! Dankzij dat diploma 😁', 'Wauw! Dat gaan we vieren. Jij bent geweldig ❤️', 'Fijn voor je.']},
];
const GESLAAGD = V => [V.herkansing ? 'Geslaagd!! Bij de herkansing! Ik kan het niet geloven 🎓😭' : 'Ik ben vandaag geslaagd voor mijn examen! 🎓', 'Wat knap! Vanavond gaan we het vieren, ik reserveer een tafel 🥂', 'Goed zo.'];
const GEZAKT = ['Ik ben gezakt... 😞 Al dat leren voor niks.', 'Het spijt me zo. Je doet het gewoon opnieuw, en ik help je ❤️', 'Volgende keer beter.'];

const VERHALEN = {vriend:{id:'trouw', stappen:TROUW, kans:.05}, partner:{id:'examen', stappen:EXAMEN, kans:.04}};

export function verhaalBericht(wie, naam, magStarten = true){
  const sp = S.sp, def = VERHALEN[wie]; if (!sp || !def || !naam) return null;
  const sleutel = `${wie}|${naam}`, O = opslag();
  let V = O[sleutel];
  if (!V){
    if (!magStarten || rnd() >= def.kans || !kanStarten(wie)) return null;
    V = O[sleutel] = {stap:0, wanneer:nu()};
  }
  if (V.klaar || nu() < V.wanneer) return null;
  const st = def.stappen[V.stap]; if (!st){ V.klaar = true; return null; }
  let x;
  if (st.uitslag){
    // hoe meer steun (een goede band), hoe groter de kans; een herkansing gaat bijna altijd goed
    const band = (sp.relatie && sp.relatie.band) ?? 50, gehaald = V.herkansing || rnd() < .55 + band / 300;
    if (gehaald){ x = GESLAAGD(V); V.stap++; V.wanneer = nu() + st.w; }
    else { x = GEZAKT; V.herkansing = true; V.stap = 1; V.wanneer = nu() + 4; } // (terug naar het leren)
  } else {
    x = st.x(V); V.stap++; V.wanneer = nu() + st.w;
  }
  if (V.stap >= def.stappen.length) klaar(wie, V);
  const [tekst, warm, kort] = x; return {tekst, warm, kort};
}
function kanStarten(wie){
  const sp = S.sp;
  if (wie === 'vriend') return sp.leeftijd >= 20 && !(sp.beleefd || []).includes('getuige') && !(sp.vriend && sp.vriend.getrouwd);
  const r = sp.relatie; return !!r && !r.uit && (r.weken || 0) >= 12 && (r.band ?? 50) >= 35;
}
function klaar(wie, V){
  V.klaar = true; const sp = S.sp;
  // je beste vriend is getrouwd: de gebeurtenis "getuige" (belevenissen.js) komt dan niet ook nog eens
  if (wie === 'vriend'){ (sp.beleefd || (sp.beleefd = [])).push('getuige'); if (sp.vriend) sp.vriend.getrouwd = true; }
}
// Loopt er een verhaal? (dan wacht een los appje van die persoon even niet voor; voor tests)
export const lopendVerhaal = (wie, naam) => { const V = S.sp && S.sp.appVerhaal && S.sp.appVerhaal[`${wie}|${naam}`]; return !!V && !V.klaar; };
