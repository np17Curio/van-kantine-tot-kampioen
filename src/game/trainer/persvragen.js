import { S } from '../../core/state.js';
import { pick } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { selectie, stand } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { mijnSel } from './ploeg.js';

/* ===================== Persvragen voor de trainer ===================== */
// Veel meer variatie in de persconferenties van de trainer (trainer/pers.js maakPersVoor). Drie soorten vragen:
//  - openingsvragen over de wedstrijd (gewoneOpening), naast de vaste vragen voor een derby, een topper en een bekerfinale
//  - vragen over jouw situatie: de vorige uitslag, de stand tegenover de eis van het bestuur, het bestuur, de fans, blessures,
//    je topscorer, jonge spelers, de transferperiode, de O23 (situatieVragen): die gaan voor
//  - algemene vragen over van alles (ALGEMEEN)
// Per vraag drie antwoorden: kalm, bal (zelfverzekerd) of fel, elk met een effect fx {bestuur, moraal, fans, fel}.
// (fel: mind games, je ploeg wordt er scherper van maar je moet het waarmaken; alleen bij vragen over de tegenstander)
const A = (l, toon, fx) => ({l, toon, fx});

// Een openingsvraag over een gewone wedstrijd (zij = de tegenstander, n = hun trainer, ster = hun beste speler)
export function gewoneOpening(zij, n, ster){
  return pick([
    `Hoe gaat het met de ploeg voor de wedstrijd tegen ${zij}?`,
    `Trainer ${n} van ${zij} zegt dat hij uw speelwijze heeft ontleed. Bent u bang?`,
    `${zij} heeft de laatste weken goed gespeeld. Onderschat u ze niet?`,
    `Wat weet u van ${zij}, en waar ligt hun zwakte?`,
    ster ? `${ster} is de grote man bij ${zij}. Krijgt hij een mannetje?` : `Wie is bij ${zij} de gevaarlijkste speler?`,
    `Is dit een wedstrijd die u móét winnen?`,
    `Wordt het zondag een makkelijke middag tegen ${zij}?`,
  ]);
}
const openingAntw = (zij, n) => [
  A('"We nemen het wedstrijd voor wedstrijd. Respect voor de tegenstander."', 'kalm', {bestuur:1}),
  A('"Mijn spelers zijn klaar. We gaan voor de winst."', 'bal', {moraal:3}),
  A(`"Laat ${n} maar praten. Na zondag is hij stil."`, 'fel', {fans:4, fel:true})];
export const openingVraag = (vraag, zij, n) => ({id:'wedstrijd', vraag, opts:openingAntw(zij, n)});

// ---------- vragen over jouw situatie (alleen als ze gelden) ----------
export function situatieVragen(W){
  const T0 = S.trainer, c = CLUBS[T0.club], L = [], sel = mijnSel() || [];
  const st = !T0.o23 && c ? stand(c.t) : [], plek = st.indexOf(T0.club) + 1, n = st.length, doel = T0.eisen && T0.eisen.rang;
  const lt = T0.laatste, wij = c ? c.n : 'de club';
  if (lt && lt.a != null){
    const d = lt.a - lt.b;
    // Een hele grote uitslag (4+ verschil): daar begint de pers altijd over (prio)
    if (d >= 4) L.push({id:'sMegaWinst', prio:true, vraag:pick([`${lt.a}-${lt.b} tegen ${lt.opp}! Heeft u ooit zo'n uitslag meegemaakt?`, `${wij} won met ${lt.a}-${lt.b}. Het hele land praat erover. Wat zegt u tegen ${lt.opp}?`, `Een ${lt.a}-${lt.b}-zege. Is dit de beste wedstrijd onder uw leiding?`]), opts:[
      A('"Mooi voor de fans. Maar ik heb ook dingen gezien die beter moeten. Morgen weer aan het werk."', 'kalm', {bestuur:3, moraal:1}),
      A('"Dit is waar we elke dag voor trainen. Deze groep is tot alles in staat."', 'bal', {moraal:4, fans:2}),
      A('"Wie ons nog onderschat, kan deze uitslag inlijsten."', 'fel', {fans:5, moraal:1, bestuur:-1})]});
    else if (d <= -4) L.push({id:'sMegaVerlies', prio:true, vraag:pick([`${lt.a}-${lt.b} tegen ${lt.opp}. Hoe verklaart u deze afgang?`, `Na de ${lt.a}-${lt.b} eisen de fans uw vertrek. Blijft u aan?`, `Een ${lt.a}-${lt.b}-nederlaag. Wat heeft u na afloop tegen de spelers gezegd?`]), opts:[
      A('"Dit ligt bij mij. Ik neem de volle verantwoordelijkheid en ga het oplossen."', 'kalm', {bestuur:3, fans:2}),
      A('"Een gitzwarte dag. Maar deze groep staat op, dat weet ik zeker."', 'bal', {moraal:3}),
      A('"Sommige spelers hebben zichzelf vandaag te kijk gezet. Daar komen consequenties van."', 'fel', {moraal:-4, fans:3, bestuur:1})]});
    else if (lt.a + lt.b >= 8 && Math.abs(d) <= 2) L.push({id:'sSpektakel', prio:true, vraag:`${lt.a}-${lt.b} tegen ${lt.opp}: ${lt.a + lt.b} goals! Genoot u, of werd u er gek van?`, opts:[
      A('"Leuk voor het publiek, maar zoveel tegengoals kan ik als trainer niet accepteren."', 'kalm', {bestuur:2}),
      A('"Dit is voetbal! De fans hebben waar voor hun geld gekregen."', 'bal', {fans:3, moraal:2}),
      A('"Mijn verdedigers gaan deze week overuren maken. Dat beloof ik."', 'fel', {moraal:-1, fans:2})]});
    else if (d >= 3) L.push({id:'sGroteWinst', vraag:`Vorige week ${lt.a}-${lt.b} tegen ${lt.opp}. Is dit het ware gezicht van ${wij}?`, opts:[
      A('"Mooi, maar één wedstrijd zegt niet alles. Volgende week weer opnieuw."', 'kalm', {bestuur:2}),
      A('"Dit kan deze ploeg. Ik wil dit elke week zien."', 'bal', {moraal:3, fans:1}),
      A('"Iedereen die ons al had afgeschreven, mag nu zijn excuses aanbieden."', 'fel', {fans:4, moraal:1, bestuur:-1})]});
    else if (d > 0) L.push({id:'sWinst', vraag:`De winst op ${lt.opp} was zwaar bevochten. Bent u tevreden over het spel?`, opts:[
      A('"Over het resultaat wel. Over het spel minder, daar gaan we aan werken."', 'kalm', {bestuur:2}),
      A('"Winnen als je niet goed speelt: dat doen kampioenen."', 'bal', {moraal:2, fans:1}),
      A('"Ik hoef geen schoonheidsprijs. Drie punten, klaar."', 'fel', {fans:2, moraal:1})]});
    else if (d < 0) L.push({id:'sVerlies', vraag:`Na de ${lt.a}-${lt.b} tegen ${lt.opp}: hoe reageert de groep?`, opts:[
      A('"Teleurgesteld, maar we hebben het rustig besproken. We leren ervan."', 'kalm', {bestuur:2, moraal:1}),
      A('"Boos. En dat is goed: deze groep wil revanche."', 'bal', {moraal:3}),
      A('"Er zijn harde woorden gevallen. Sommigen waren hun plek niet waard."', 'fel', {moraal:-3, bestuur:1, fans:2})]});
    else L.push({id:'sGelijk', vraag:`Weer een gelijkspel, nu tegen ${lt.opp}. Laat u te veel punten liggen?`, opts:[
      A('"Een punt is een punt. Maar we moeten scherper zijn voor de goal."', 'kalm', {bestuur:1}),
      A('"Dit gelijkspel wordt straks een overwinning, let maar op."', 'bal', {moraal:2}),
      A('"Als we onze kansen afmaken, winnen we elke week. Dat moet nu gebeuren."', 'fel', {moraal:1, fans:2})]});
  }
  if (plek === 1) L.push({id:'sBovenaan', vraag:`${wij} staat bovenaan. Wordt u kampioen?`, opts:[
    A('"Daar praten we in mei over. Nu is het de volgende wedstrijd."', 'kalm', {bestuur:2}),
    A('"We zijn de beste ploeg van het land. Dat moeten we laten zien."', 'bal', {moraal:3, fans:2}),
    A('"De schaal is van ons. De rest speelt om de tweede plek."', 'fel', {fans:5, moraal:1, bestuur:-1, fel:true})]});
  else if (n && plek >= n - 2) L.push({id:'sOnderin', vraag:`${wij} staat onderin. Hoe ernstig is de situatie?`, opts:[
    A('"Ernstig, maar we hebben nog genoeg wedstrijden om eruit te komen."', 'kalm', {bestuur:2}),
    A('"Deze groep is te goed om te degraderen. Wij komen eruit."', 'bal', {moraal:3}),
    A('"Als ik de spelers had gekregen die ik vroeg, stonden we hier niet."', 'fel', {bestuur:-4, fans:2, moraal:-1})]});
  if (plek && doel && plek <= doel - 3) L.push({id:'sBoven', vraag:`U doet het veel beter dan verwacht. Wat is uw geheim?`, opts:[
    A('"Hard werken en een groep die voor elkaar loopt. Geen geheim."', 'kalm', {moraal:2, bestuur:1}),
    A('"Ik wist dat er meer in deze ploeg zat. Nu ziet iedereen het."', 'bal', {moraal:2, fans:2}),
    A('"Misschien moeten ze bij de andere clubs eens bij mij komen kijken."', 'fel', {fans:3, bestuur:-1})]});
  else if (plek && doel && plek >= doel + 3) L.push({id:'sOnder', vraag:`Het bestuur verwachtte meer van ${wij}. Hoe lang krijgt u nog?`, opts:[
    A('"Ik begrijp de kritiek. Ik ga er hard aan werken om het om te draaien."', 'kalm', {bestuur:3}),
    A('"Lang genoeg. De resultaten komen eraan, dat weet ik zeker."', 'bal', {moraal:2}),
    A('"Dat moet u aan het bestuur vragen, niet aan mij."', 'fel', {bestuur:-4, fans:2})]});
  if ((T0.bestuur ?? 50) < 35) L.push({id:'sStoel', vraag:'Er gaan geruchten dat het bestuur al een opvolger zoekt. Klopt dat?', opts:[
    A('"Ik heb vertrouwen in het bestuur, en zij in mij. Ik focus op het werk."', 'kalm', {bestuur:3}),
    A('"Ik zit hier volgend jaar nog. Let maar op."', 'bal', {moraal:2, fans:1}),
    A('"Als ze iemand anders willen, moeten ze dat in mijn gezicht zeggen."', 'fel', {bestuur:-3, fans:3})]});
  const f = T0.fans ?? 50;
  if (f < 35) L.push({id:'sFansBoos', vraag:'Na de vorige wedstrijd werd u uitgefloten. Wat zegt u tegen de supporters?', opts:[
    A('"Ik begrijp ze. Ze verdienen beter, en dat gaan ze krijgen."', 'kalm', {fans:3}),
    A('"Over een maand zingen ze weer. Dat beloof ik."', 'bal', {fans:2, moraal:1}),
    A('"Fluiten helpt niemand. Steun ons, of blijf thuis."', 'fel', {fans:-4, moraal:2})]});
  else if (f > 75) L.push({id:'sFansBlij', vraag:'De supporters zingen uw naam. Wat doet dat met u?', opts:[
    A('"Het is mooi, maar het gaat om de ploeg, niet om mij."', 'kalm', {moraal:2, bestuur:1}),
    A('"Kippenvel. Dit is waarom ik trainer ben geworden."', 'bal', {fans:3}),
    A('"Ze weten wie hier het werk doet."', 'fel', {fans:2, moraal:-2})]});
  const bles = sel.filter(x => x.bles > 0).sort((a, b) => (b.k || 0) - (a.k || 0));
  if (bles.length >= 2) L.push({id:'sBlessures', vraag:`Met ${metVoorletter(bles[0])} en ${metVoorletter(bles[1])} geblesseerd: hoe lost u dat op?`, opts:[
    A('"Anderen krijgen nu hun kans. Daar is de selectie breed genoeg voor."', 'kalm', {moraal:2}),
    A('"Wie er staat, staat er. Ik heb vertrouwen in iedereen."', 'bal', {moraal:3}),
    A('"Het is te gek voor woorden. De medische staf moet eens kritisch naar zichzelf kijken."', 'fel', {bestuur:-2, moraal:-1, fans:1})]});
  const top = sel.slice().sort((a, b) => (b.g || 0) - (a.g || 0))[0];
  if (top && (top.g || 0) >= 6) L.push({id:'sTopscorer', vraag:`${metVoorletter(top)} scoort aan de lopende band (${top.g} goals). Is hij in de zomer nog van u?`, opts:[
    A('"Hij heeft een contract en is hier gelukkig. Meer valt er niet over te zeggen."', 'kalm', {bestuur:2}),
    A('"Hij is onmisbaar. Hij gaat nergens heen."', 'bal', {moraal:2, fans:2}),
    A('"Wie hem wil hebben, mag een recordbedrag op tafel leggen."', 'fel', {fans:3, bestuur:1})]});
  const jong = sel.filter(x => x.basis && (x.lft || 30) <= 20);
  if (jong.length) L.push({id:'sJong', vraag:`U geeft veel kansen aan jonge spelers, zoals ${metVoorletter(jong[0])}. Is dat geen risico?`, opts:[
    A('"Ze zijn er klaar voor. Ik begeleid ze stap voor stap."', 'kalm', {moraal:2, bestuur:1}),
    A('"Leeftijd zegt niets. Wie goed is, speelt."', 'bal', {moraal:3}),
    A('"Ze zijn beter dan sommige ouderen in deze kleedkamer."', 'fel', {moraal:-2, fans:3})]});
  if (T0.venster) L.push({id:'sVenster', vraag:'De transfermarkt is open. Komt er nog versterking?', opts:[
    A('"We kijken rustig rond. Alleen als het echt beter wordt."', 'kalm', {bestuur:2}),
    A('"Er komt nog iemand. Meer zeg ik niet."', 'bal', {fans:3, moraal:1}),
    A('"Als het bestuur het geld vrijmaakt, ja. Daar ligt de bal."', 'fel', {bestuur:-3, fans:2})]});
  if (T0.o23) L.push({id:'sO23', vraag:'Welke talenten uit uw O23 zijn klaar voor het eerste elftal?', opts:[
    A('"Een paar zitten dichtbij. Maar ik zeg geen namen, dat geeft alleen druk."', 'kalm', {bestuur:2}),
    A('"Er komt een gouden generatie aan. Onthoud deze namen."', 'bal', {moraal:3, fans:1}),
    A('"Als de trainer van het eerste ze niet ziet, kijkt hij niet goed."', 'fel', {moraal:2, bestuur:-2})]});
  return L;
}

// ---------- algemene vragen (een paar per persconferentie, niet steeds dezelfde) ----------
export function algemeneVragen(W, zij){
  const sp = S.sp, C = S.car || {};
  return [
    {id:'druk', vraag:'Er wordt gespeculeerd over uw positie. Voelt u de druk?', opts:[
      A('"Druk hoort bij dit vak. Ik focus op het werk."', 'kalm', {bestuur:2}),
      A('"Geen druk. Het bestuur en ik zitten op één lijn."', 'bal', {moraal:2, bestuur:1}),
      A('"Het bestuur moet me gewoon laten werken. Klaar."', 'fel', {bestuur:-3, moraal:2, fans:2})]},
    {id:'fans', vraag:'Wat verwacht u zondag van het publiek?', opts:[
      A('"Steun, zoals altijd. Daar zijn we dankbaar voor."', 'kalm', {fans:2}),
      A('"Een vol stadion. Wij zorgen voor de show."', 'bal', {fans:3, moraal:1}),
      A('"Lawaai! Ze moeten de tegenstander gek maken."', 'fel', {fans:4, moraal:2, bestuur:-1})]},
    {id:'plan', vraag:`Hoe gaat u ${zij} pakken?`, opts:[
      A('"Dat houd ik lekker voor mezelf."', 'kalm', {bestuur:1}),
      A('"We spelen ons eigen spel. Daar zijn we goed in."', 'bal', {moraal:2}),
      A('"Ze weten nu al dat ze gaan verliezen."', 'fel', {fans:3, moraal:1, fel:true})]},
    {id:'groep', vraag:'Hoe is de sfeer in de selectie?', opts:[
      A('"Rustig en geconcentreerd. Zo wil ik het hebben."', 'kalm', {bestuur:1, moraal:1}),
      A('"Uitstekend. Iedereen vecht voor een plek."', 'bal', {moraal:3}),
      A('"Wie niet honderd procent geeft, zit zondag op de tribune."', 'fel', {moraal:-2, bestuur:1, fans:2})]},
    {id:'systeem', vraag:'Speelt u zondag met dezelfde opstelling, of gaat u wisselen?', opts:[
      A('"Dat hoort de groep als eerste van mij, niet de pers."', 'kalm', {moraal:1, bestuur:1}),
      A('"Wie goed traint, speelt. Er zijn een paar verrassingen mogelijk."', 'bal', {moraal:2}),
      A('"Er gaan koppen rollen. Sommigen hebben het niet verdiend."', 'fel', {moraal:-3, fans:2})]},
    {id:'scheids', vraag:'Wat vindt u van de scheidsrechters dit seizoen?', opts:[
      A('"Het is een moeilijk vak. Ik ga me daar niet over uitlaten."', 'kalm', {bestuur:2}),
      A('"Er gaat wel eens iets mis, maar dat hoort bij voetbal."', 'bal', {bestuur:1}),
      A('"Het niveau is bedroevend. De bond moet daar echt iets aan doen."', 'fel', {fans:3, bestuur:-2})]},
    {id:'var', vraag:'Bent u voor of tegen de VAR?', opts:[
      A('"Het maakt het eerlijker. Daar kan ik mee leven."', 'kalm', {bestuur:1}),
      A('"Voor, maar het moet sneller."', 'bal', {}),
      A('"De VAR maakt het voetbal kapot. Weg ermee."', 'fel', {fans:3, bestuur:-1})]},
    {id:'schema', vraag:'Het programma is zwaar de komende weken. Gaat u roteren?', opts:[
      A('"We letten goed op de belasting. Fitte spelers spelen."', 'kalm', {moraal:2, bestuur:1}),
      A('"We hebben een brede selectie. Iedereen gaat minuten maken."', 'bal', {moraal:3}),
      A('"Wie moe is, moet maar harder trainen."', 'fel', {moraal:-3, fans:1})]},
    {id:'tactiek', vraag:'Critici noemen uw speelstijl saai. Wat zegt u daarop?', opts:[
      A('"Ik kies wat bij deze groep past. Resultaat gaat voor."', 'kalm', {bestuur:2}),
      A('"Kijk naar de stand. Daar staat hoe saai we zijn."', 'bal', {moraal:2, fans:1}),
      A('"Wie spektakel wil, moet naar het circus."', 'fel', {fans:3, bestuur:-1})]},
    {id:'aanvoerder', vraag:'Hoe belangrijk is uw aanvoerder voor de groep?', opts:[
      A('"Heel belangrijk. Hij is mijn verlengstuk op het veld."', 'kalm', {moraal:2}),
      A('"Hij is de beste aanvoerder van de competitie."', 'bal', {moraal:3, fans:1}),
      A('"Belangrijk, zolang hij presteert. Niemand is heilig."', 'fel', {moraal:-2, bestuur:1})]},
    {id:'social', vraag:'Uw spelers zijn erg actief op social media. Stoort u dat?', opts:[
      A('"Zolang het professioneel blijft, is het prima."', 'kalm', {moraal:1, bestuur:1}),
      A('"Het hoort bij deze tijd. Ik gebruik het zelf ook."', 'bal', {moraal:2, fans:1}),
      A('"Op wedstrijddagen gaan de telefoons in een kluisje. Klaar."', 'fel', {bestuur:2, moraal:-2})]},
    {id:'laat', vraag:'Er kwam een speler te laat op de training. Krijgt hij straf?', opts:[
      A('"Dat handelen we intern af."', 'kalm', {bestuur:2, moraal:1}),
      A('"Hij heeft zijn excuses aangeboden. Het is klaar."', 'bal', {moraal:2}),
      A('"Hij zit zondag op de tribune. Regels zijn regels."', 'fel', {bestuur:2, moraal:-2, fans:1})]},
    {id:'jeugd', vraag:'Hoe belangrijk is de jeugdopleiding voor u?', opts:[
      A('"Heel belangrijk. Daar ligt de toekomst van de club."', 'kalm', {bestuur:2, fans:1}),
      A('"Ik wil elk seizoen een talent laten doorbreken."', 'bal', {fans:2, moraal:1}),
      A('"Alleen als ze goed genoeg zijn. Ik ben geen opvangcentrum."', 'fel', {fans:-2, moraal:1})]},
    {id:'weer', vraag:'Er wordt slecht weer voorspeld. Heeft dat invloed op uw plan?', opts:[
      A('"We houden er rekening mee. Kort spel als het veld zwaar is."', 'kalm', {moraal:1}),
      A('"Wij kunnen op elk veld voetballen."', 'bal', {moraal:2}),
      A('"Hoe slechter het weer, hoe beter voor ons. Wij zijn harder."', 'fel', {fans:2, moraal:1})]},
    {id:'bond', vraag:'Wat vindt u ervan dat de bondscoach weinig spelers van u oproept?', opts:[
      A('"Dat is zijn keuze. Mijn spelers moeten het hier laten zien."', 'kalm', {bestuur:1}),
      A('"Er zitten hier spelers die het verdienen. Ze komen er wel."', 'bal', {moraal:3}),
      A('"Hij komt nooit kijken. Dan kun je het ook niet zien."', 'fel', {fans:2, moraal:2, bestuur:-1})]},
    {id:'contract', vraag:'Uw contract loopt nog even. Gaat u verlengen?', opts:[
      A('"Ik voel me hier goed. We praten op het juiste moment."', 'kalm', {bestuur:2}),
      A('"Ik wil hier iets moois neerzetten. Daar hoort een lang verhaal bij."', 'bal', {bestuur:1, fans:2}),
      A('"Als ze me willen houden, weten ze me te vinden."', 'fel', {bestuur:-2, fans:1})]},
    {id:'assistent', vraag:'Hoe belangrijk is uw staf voor de resultaten?', opts:[
      A('"Onmisbaar. Zonder mijn staf sta ik hier niet."', 'kalm', {moraal:2}),
      A('"Ik heb de beste staf die ik me kan wensen."', 'bal', {moraal:2, bestuur:1}),
      A('"Uiteindelijk beslis ik. En ik word erop afgerekend."', 'fel', {moraal:-1, bestuur:1})]},
    {id:'tegenSter', vraag:`Wat vindt u van de beste speler van ${zij}?`, opts:[
      A('"Een geweldige speler. We hebben respect, maar geen angst."', 'kalm', {bestuur:1}),
      A('"Goed, maar wij hebben er elf die samen beter zijn."', 'bal', {moraal:3}),
      A('"Overschat. Zondag ziet u hem niet terug op het veld."', 'fel', {fans:3, moraal:1, fel:true})]},
    ...((C.wed || 0) > 50 ? [{id:'spelen', vraag:'Mist u het spelen nog weleens?', opts:[
      A('"Soms, op zondag. Maar dit werk geeft me net zoveel."', 'kalm', {moraal:1, bestuur:1}),
      A('"Elke dag. Daarom train ik soms nog mee."', 'bal', {moraal:2, fans:1}),
      A(`"Nee. Ik was toen al beter dan de meesten die nu spelen."`, 'fel', {fans:2, moraal:-2})]}] : []),
  ];
}
