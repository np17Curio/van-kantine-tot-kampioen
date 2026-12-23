import { S, club } from '../../core/state.js';
import { randInt, rnd } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { wilJou } from '../transfers/transfers.js';

/* ===================== Stoppen als speler ===================== */
// Geen vaste grens meer op je 35e: net als in het echte voetbal speel je door zolang je lichaam en je niveau het toelaten.
// Elke zomer (seizoen.js naSeizoen, na het ouder worden en de achteruitgang van ontwikkel) kijkt pensioen() of je verder kunt.
// Je moet stoppen als:
// - je je hoogste leeftijd bereikt (veldspelers 40-42, keepers 42-44: vast per speler, sp.maxLeeftijd)
// - je lichaam het opgeeft (veldspelers vanaf 37, keepers vanaf 39: elk jaar meer kans, minder met een goede conditie)
// - je contract afloopt (vanaf 35) en geen enkele club je nog wil: je klasse is te laag geworden
// Zelf stoppen kan vanaf je 30e (render/views/seizoen.js), of met een aangekondigd laatste seizoen (kondigAfscheidAan).
// Geeft de reden terug (dan stopt naSeizoen je carrière), of null als je door kunt.
const isKeeper = () => S.sp.pos === 'KEEPER';
export const maxLeeftijd = () => { const sp = S.sp; return sp.maxLeeftijd ??= isKeeper() ? randInt(42, 44) : randInt(40, 42); };
export function pensioen(){
  const sp = S.sp, l = sp.leeftijd, max = maxLeeftijd(), kp = isKeeper(), ontw = S.eind && S.eind.ontw;
  if (l >= max) return `Op je ${l}e hang je de schoenen aan de wilgen. Langer dan jij speelt bijna niemand: je lichaam zegt echt genoeg.`;
  const vanaf = kp ? 39 : 37, cond = sp.a.cond;
  if (l >= vanaf && rnd() < (l - vanaf + 1) * .1 * (cond >= 60 ? .6 : cond < 40 ? 1.4 : 1))
    return `Op je ${l}e luister je naar je lichaam. De pijntjes gaan niet meer weg en het herstel duurt te lang. Je hangt je schoenen aan de wilgen.`;
  if (l >= 35 && !sp.clubloos && sp.contract <= 0){
    // (je eigen club kijkt iets milder naar je dan een andere club; een keeper mag wat zwakker zijn)
    const eigen = wilJou(sp.club, kp ? 8 : 6), ander = CLUBS.some((c, i) => i !== sp.club && wilJou(i, kp ? 5 : 3));
    if (!eigen && !ander) return `Je contract bij ${club().n} loopt af en er is geen enkele club die je nog een contract wil geven. Op je ${l}e hang je je schoenen aan de wilgen.`;
    // je eigen club twijfelt: de trainer vertrouwt het niet meer (transfers.js openVenster: dan verlengt de club alleen nog bij een clublegende)
    if (!eigen){ sp.vert = Math.min(sp.vert, 30); if (ontw) ontw.push(`${club().n} twijfelt of je op je ${l}e nog goed genoeg bent voor een nieuw contract.`); }
  }
  if (ontw){
    if (l === max - 1) ontw.push(`Je bent ${l}. Volgend seizoen wordt hoe dan ook je laatste: langer gaat je lichaam niet mee.`);
    else if (l === 35) ontw.push('Je bent 35, maar je hoeft nog niet te stoppen. Zolang je fit blijft en clubs je willen, speel je door.');
  }
  return null;
}
