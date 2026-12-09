import { S } from '../../core/state.js';
import { pick, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { CLUBS } from '../../data/gegevens.js';
import { stuurBericht, telefoon, registreerActie } from '../telefoon.js';
import { isProf } from './sponsors.js';
import { flirt, modGevoel, zetFocus, stopFlirt } from './flirt.js';
import { karakterInfo } from './flirt-karakter.js';
import { isSpeler } from './rol.js';

/* ===================== Gesprekken met een flirt ===================== */
// In plaats van één los appje: een draad van een paar berichten heen en weer. Elk bericht van de flirt heeft 2-3 antwoorden;
// je keuze bepaalt het volgende bericht en het effect. Op de flirt: f.gesprek = {id, stap, k, b} (b = id van het open bericht),
// f.recentG = laatst gebruikte gesprekken, f.lek = hoe vaak je iets riskants deelde met iemand die graag roddelt.
// Antwoord-effecten: g = gevoel van de flirt, p = jouw gevoel voor je partner, moraal (past telefoon.js beantwoord zelf toe),
// eind = 'afspreken' | 'intiem' | 'stop' (de hoofdsessie handelt dat af via zetGesprekEinde).

// Opbouw: N(tekst, [antwoorden], media) — tekst/labels mogen een functie van de context c zijn
// a(label, effect, vervolg) / s(...) = het antwoord dat een "gewone speler" kiest (sim:true, precies één per bericht)
// vervolg: '>sleutel' = volgende bericht met antwoorden, een tekst = slotreactie (einde draad), null = einde zonder reactie
const a = (l, e = {}, v = null) => ({l, e, v});
const s = (l, e = {}, v = null) => ({l, e, v, sim:true});
const N = (t, antw, m = null) => ({t, antw, m});
const FOTO = tekst => ({soort:'foto', tekst});
const SPRAAK = (duur, tekst) => ({soort:'spraak', duur, tekst});

// fase: lijst van fases waarin het gesprek past; k: alleen voor dat karakter; als: extra voorwaarde
const G = [
  /* ---------- appen ---------- */
  {id:'sportschool', fase:['appen'], n:{
    start:N('Kijk waar ik ben 💪 Jij traint vast harder?', [
      s('Haha, ik train elke dag. Maar jij ziet er goed uit 😏', {g:4, p:-1}, '>b'),
      a('Sterk bezig! 💪', {g:1}, 'Haha dankje! Volgende keer samen? 😜'),
      a('Ik zit midden in een bespreking, later.', {g:-3}, 'Oké oké, drukke ster 🙄')], FOTO('📷 een selfie in de spiegel van de sportschool')),
    b:N('Goed?? Alleen goed? 😏 Wat train jij dan het liefst?', [
      a('Sprintjes. Zodat jij me nooit kunt ontlopen 😏', {g:5, p:-1, moraal:1}, 'Haha, wie zegt dat ik je wil ontlopen 🙈'),
      s('Vooral benen. Saai hè 😅', {g:2}, 'Saai? Ik heb je benen gezien 👀')])}},
  {id:'vaderfan', fase:['appen'], als:c => c.club, n:{
    start:N(c => `Mijn vader is fan van ${c.club} 😂 Hij gelooft niet dat ik jou ken.`, [
      a('Zal ik een gesigneerd shirt sturen? 😄', {g:4}, '>b'),
      s('Zeg maar dat ik de hartelijke groeten doe.', {g:2}, 'Hij gaat helemaal stuk 😂 Dankje!'),
      a('Vertel maar liever niet aan iedereen dat je me kent.', {g:-3, p:1}, '>c')]),
    b:N('Echt?! Dan ben je officieel de leukste voetballer die ik ken 😍 Maar wat krijg ik dan? 😏', [
      s('Een kaartje voor de tribune 🎟️', {g:3}, 'Deal. Dan zit ik vooraan te zwaaien 👋'),
      a('Een etentje. Met mij 😏', {g:5, p:-1, eind:'afspreken'}, 'Oh! Daar zeg ik geen nee tegen 😊')]),
    c:N('Ehm... oké. Schaam je je soms voor mij? 😕', [
      s('Nee joh, ik wil gewoon geen gedoe.', {g:1}, 'Oké, snap ik. Ons geheimpje dan 🤫'),
      a('Het is gewoon beter zo.', {g:-4, p:1}, 'Prima. Duidelijk.')])}},
  {id:'spraakfiets', fase:['appen', 'afspreken'], n:{
    start:N('Ik ben te lui om te typen haha', [
      s('Hahaha, ik moest wel lachen 😂', {g:3}, '>b'),
      a('Een spraakbericht terugsturen met je zwoelste stem 😏', {g:5, p:-1}, '>c'),
      a('Pas op in het verkeer jij.', {g:1}, 'Ja hoor, beloofd 😇')], SPRAAK('0:14', '"...en toen viel ik dus bijna van de fiets omdat ik naar je foto zat te kijken. Niet lachen!"')),
    b:N('Gemeen! Nu wil ik jouw stem ook horen 🙈', [
      s('Volgende keer bel ik je gewoon 😉', {g:4}, 'Afgesproken 📞😊'),
      a('Mijn stem is een staatsgeheim 🤐', {g:1}, 'Pff, saai 😜')]),
    c:N('Oké STOP, die stem 😳 Doe dat nog eens', [
      a('Alleen als je het lief vraagt 😏', {g:4, p:-1, moraal:1}, 'Pleeeeease 🥺'),
      s('Eén keer per week. Anders word je verwend 😄', {g:2}, 'Ik tel de dagen 😅')])}},
  {id:'tvwedstrijd', fase:['appen'], als:c => c.prof, n:{
    start:N('Ik heb je wedstrijd gekeken! Jij was nummer... wacht, welk nummer had je ook alweer? 🙈', [
      s('Haha, degene die het hardst rende 😎', {g:3}, '>b'),
      a('Ik voel me beledigd 😤', {g:2}, '>b'),
      a('Maakt niet uit, het ging slecht.', {g:0}, '>c')]),
    b:N('Grapje! Ik had alleen oog voor jou natuurlijk 😏', [
      s('Goed antwoord 😏', {g:4, p:-1}, '😇'),
      a('Kom de volgende keer in het stadion kijken.', {g:3, eind:'afspreken'}, 'Echt?? Ja! Ik neem een sjaal mee 🧣')]),
    c:N('Ah nee 😕 Wil je erover praten? Ik ben een goede luisteraar.', [
      s('Dankje. Gewoon even afleiding is fijn.', {g:3}, 'Dan stuur ik je de hele avond domme memes 😂'),
      a('Nee, laat maar.', {g:-2}, 'Oké. Ik ben er als je wil 🙂')])}},
  {id:'drievragen', fase:['appen'], n:{
    start:N('Spelletje: eerlijk antwoorden, geen smoesjes. Jij eerst 😇', [
      s('Kom maar op 😏', {g:2}, '>b'),
      a('Alleen als jij ook eerlijk bent 😄', {g:2}, '>b'),
      a('Ik ben niet zo van spelletjes.', {g:-3}, 'Spelbreker 🙄')]),
    b:N('Vraag 1: wat vond je als eerste leuk aan mij? 🙈', [
      s('Je lach.', {g:4}, '>c'),
      a('Je ogen. Die zijn gevaarlijk 😏', {g:5, p:-1}, '>c'),
      a('Dat je zo slecht kon dansen 😂', {g:3}, '>c')]),
    c:N('Vraag 2: wie van ons appt de ander morgen als eerste? 😏', [
      s('Jij natuurlijk 😏', {g:3}, 'Daag me niet uit 😤😂'),
      a('Ik. Ik kan het toch niet laten 🙈', {g:5, p:-1}, 'Dat wilde ik horen 😍')])}},
  {id:'nachtje', fase:['appen', 'afspreken'], n:{
    start:N('Kun jij ook niet slapen? 🌙 Het is 2 uur...', [
      s('Nee. Wedstrijdspanning 😅', {g:2}, '>b'),
      a('Nu wel wakker ja 😏', {g:3}, '>b'),
      a('Ik moet echt slapen. Welterusten.', {g:-1, p:1}, 'Welterusten 😴')]),
    b:N('Waar denk jij aan als je niet kunt slapen? 🙈', [
      a('Aan voetbal. En soms aan jou 😏', {g:5, p:-1, moraal:1}, 'Soms?? Ik ga ervan uit: vaak 😘'),
      s('Aan niks. Ik tel schaapjes 🐑', {g:1}, 'Haha, schattig 🐑')])}},
  {id:'playlist', fase:['appen'], n:{
    start:N('Ik maak een playlist voor in de auto 🎶 Welk nummer mag er niet ontbreken?', [
      s('Iets uit de kleedkamer. Keihard 🔊', {g:2}, '>b'),
      a('Iets langzaams. Voor als ik aan jou denk 😏', {g:5, p:-1}, '>c'),
      a('Geen idee, ik luister nooit muziek.', {g:-2}, 'Wie luistert er nou geen muziek?! 😱')]),
    b:N('Haha, typisch voetballer 😂 Ik zet er eentje op die jij vast stom vindt.', [
      s('Als jij het mooi vindt, vind ik het ook mooi.', {g:3}, 'Oké, die was lief 🥹'),
      a('Waag het niet 😤', {g:1}, 'Te laat 😜🎶')]),
    c:N('Zoiets dan? 🙈', [
      s('Mooi. Zing je vaker? 😊', {g:3}, 'Alleen onder de douche 🙈'),
      a('Nu kan ik echt niet meer slapen 😍', {g:4, p:-1}, 'Mooi zo 😏')], SPRAAK('0:09', '"(een paar seconden zacht meezingen) ...zo ongeveer? Haha"'))}},
  {id:'fotolief', fase:['appen'], als:c => c.lief, n:{
    start:N(c => `Ik zag je met iemand op een foto. Is dat ${c.lief}? 👀`, [
      s(c => `Ja, dat is ${c.lief}.`, {g:-2, p:1}, '>b'),
      a('Gewoon iemand van vroeger 🤫', {g:2, p:-2, moraal:-1}, 'Hmm oké 😏 Goed om te weten'),
      a('Ja. En daarom moeten we dit niet meer doen.', {g:-6, p:3, eind:'stop'}, 'Oh. Oké. Sorry dat ik je lastigviel.')]),
    b:N('Oké... en toch app je met mij 😏', [
      s('Appen is toch onschuldig?', {g:2, p:-1}, 'Tuurlijk. Héél onschuldig 😇'),
      a('Je hebt gelijk. Ik moet stoppen.', {g:-5, p:2, eind:'stop'}, 'Jammer. Het was leuk zolang het duurde.')])}},

  /* ---------- afspreken ---------- */
  {id:'bonnetjes', fase:['afspreken'], n:{
    start:N('Ik heb nog steeds het bonnetje van ons etentje in mijn tas 🙈 Sentimenteel hè', [
      s('Schattig. Ik denk er ook nog vaak aan 😊', {g:4, p:-1}, '>b'),
      a('Gooi maar weg, straks vindt iemand het 😬', {g:-1}, '>c')]),
    b:N('Wanneer maken we nieuwe herinneringen? 😏', [
      a('Volgende week. Ik regel iets.', {g:3, eind:'afspreken'}, 'Yes! Ik verheug me nu al 😍'),
      s('Even rustig aan. Druk met de club.', {g:-1}, 'Oké, ik wacht wel. Niet te lang hè 😉')]),
    c:N('Haha, jij bent echt paranoïde 😂 Maar oké, weg ermee.', [
      s('Liever voorzichtig dan sorry.', {g:1}, 'Mijn geheime agent 🕵️'),
      a('Sorry. Ik bedoelde het niet zo bot.', {g:2}, 'Geeft niks 😘')])}},
  {id:'outfit', fase:['afspreken', 'affaire'], n:{
    start:N('Ik twijfel over wat ik zaterdag aantrek. Hulp? 🙈', [
      s('De linker. Zeker weten 😍', {g:3}, '>b'),
      a('De rechter. Of niks 😏', {g:5, p:-1, moraal:1}, '>c'),
      a('Waar ga je dan heen?', {g:1}, '>b')], FOTO('📷 twee outfits naast elkaar op het bed')),
    b:N(c => `Gewoon met ${c.pa.vriendinnen} de stad in. Tenzij jij betere plannen hebt 😏`, [
      a('Misschien heb ik dat wel 😉', {g:3, eind:'afspreken'}, 'Oké, nu ben ik nieuwsgierig 😍'),
      s('Veel plezier! Stuur een foto 📸', {g:1}, 'Doe ik 😘')]),
    c:N('JIJ 😳 Ik zit nu echt te blozen in de tram', [
      s('Mooi zo 😏', {g:3, p:-1}, '🙈🙈🙈'),
      a('Sorry, te ver? 😅', {g:1}, 'Nee hoor. Juist niet 😏')])}},
  {id:'herkend', fase:['afspreken'], n:{
    start:N('Iemand in de bar herkende je vorige keer. Vond je dat eng? 😬', [
      s('Een beetje. Ik wil niet in de krant 😅', {g:1}, '>b'),
      a('Nee joh. Laat ze maar kijken 😎', {g:3, p:-1}, '>c')]),
    b:N('Volgende keer bij mij thuis dan? Daar ziet niemand ons 🤫', [
      a('Dat klinkt eigenlijk perfect.', {g:4, p:-1, eind:'afspreken'}, 'Ik kook. Jij neemt wijn mee 🍷'),
      s('Ik denk erover na.', {g:1}, 'Niet te lang denken hè 😉'),
      a('Misschien moeten we een tijdje niet afspreken.', {g:-4, p:2}, 'Oh... oké. Als jij dat wil 😕')]),
    c:N('Stoer hoor 😏 Jij bent echt niet bang hè', [
      a('Alleen niet bang voor jou 😉', {g:4}, 'Dat moet je wel zijn 😈'),
      s('Toch maar wat voorzichtiger.', {g:0}, 'Wijs. Saai, maar wijs 😜')])}},
  {id:'rotdag', fase:['afspreken', 'affaire'], n:{
    start:N('Rotdag gehad. Mag ik even zeuren? 😩', [
      s('Tuurlijk. Vertel.', {g:4}, '>b'),
      a('Ik bel je zo even.', {g:5, p:-1}, '>c'),
      a('Sorry, ik zit nu echt niet goed. Later?', {g:-3}, 'Laat maar. Ik red me wel.')]),
    b:N('Mijn baas deed weer moeilijk en mijn fiets is gestolen. Ik wil gewoon een knuffel 🥺', [
      s('Hier, een virtuele knuffel 🤗', {g:3}, 'Lief. Maar een echte is beter 😏'),
      a('Ik kom je die knuffel wel even brengen.', {g:5, p:-2, eind:'afspreken'}, 'Echt?? Jij bent de beste 🥹')]),
    c:N('Dankjewel voor het bellen. Ik voel me echt beter nu.', [
      a('Altijd. Voor jou wel 😊', {g:4, p:-1}, '❤️'),
      s('Graag gedaan. Slaap lekker.', {g:2}, 'Jij ook 😴')], SPRAAK('0:38', '"Sorry dat ik zo lang praatte... maar het hielp echt. Jij bent lief, weet je dat?"'))}},
  {id:'bekennen', fase:['afspreken'], n:{
    start:N('Ik moet je iets bekennen... ik denk best vaak aan vorige keer 🙊', [
      s('Ik ook. Te vaak 😳', {g:4, p:-1}, '>b'),
      a('Ik moet eerlijk zijn: ik twijfel.', {g:-2}, '>c')]),
    b:N('Zullen we het niet bij denken laten? 😏', [
      s('Wat stel je voor? 😏', {g:3}, 'Dat zie je wel als je komt 😈'),
      a('Mijn deur staat open vanavond 🔥', {g:5, p:-2, moraal:2, eind:'intiem'}, 'Ik ben er om tien uur 😘'),
      a('We moeten het rustig houden.', {g:-2, p:1}, 'Spelbreker. Maar oké 😇')]),
    c:N('Twijfel? Waarover? 😕', [
      s(c => c.lief ? `Over ${c.lief}. Dit is niet eerlijk.` : 'Of ik wel iets serieus wil.', {g:-2, p:2}, 'Ik snap het. Neem je tijd.'),
      a('Over ons. Ik denk dat we moeten stoppen.', {g:-8, p:3, eind:'stop'}, 'Oké. Dat doet pijn. Dag.')])}},
  {id:'ardennen', fase:['afspreken', 'affaire'], n:{
    start:N('Ik heb gekeken: in de Ardennen heb je huisjes zonder wifi 🌲 Gewoon zeggen', [
      s('Haha, droom maar lekker 😄', {g:1}, '>b'),
      a('Boek maar. Ik regel vrij.', {g:5, p:-2, eind:'afspreken'}, 'SERIEUS? Ik ga nu zoeken 😍'),
      a(c => c.prof ? 'Ik heb elk weekend een wedstrijd 😅' : 'Ik heb echt geen tijd 😅', {g:-1}, '>b')]),
    b:N('Oké oké. Dan maar een avondje bij mij op de bank? 🛋️', [
      a('Dat is een goed plan.', {g:3, eind:'afspreken'}, 'Ik koop chips 😋'),
      s('Misschien. Ik laat het weten.', {g:1}, 'Laat me niet te lang wachten 😉')])}},

  /* ---------- affaire ---------- */
  {id:'kamer214', fase:['affaire'], n:{
    start:N('Zelfde hotel volgende week? Ik heb kamer 214 al gereserveerd 🗝️', [
      a('Ik ben er 😘', {g:3, p:-1, eind:'afspreken'}, 'Neem niks mee. Behalve jezelf 😏'),
      s('Volgende week is lastig. Week erna?', {g:-1}, '>b'),
      a('Ik weet niet of ik dit nog kan.', {g:-3}, '>c')]),
    b:N('Altijd weer "lastig" 😒 Soms voelt het alsof ik op de tweede plek sta.', [
      s('Jij staat niet tweede. Het is gewoon ingewikkeld.', {g:2}, 'Ik weet het. Sorry. Ik mis je gewoon 💔'),
      a(c => c.lief ? `Je weet dat ${c.lief} er ook nog is.` : 'Ik heb ook nog een carrière hoor.', {g:-4}, 'Ja. Dat weet ik maar al te goed.')]),
    c:N('Wat bedoel je? 😟', [
      s('Het schuldgevoel vreet aan me.', {g:-1, p:2}, 'Bij mij vergeet je dat toch? 🥺'),
      a('Ik wil stoppen. Het spijt me.', {g:-10, p:4, moraal:-2, eind:'stop'}, 'Na alles?? 💔 Oké. Dag.'),
      a('Laat maar. Ik ben gewoon moe.', {g:0}, 'Kom hier, dan maak ik je wakker 😏')])}},
  {id:'gemerkt', fase:['affaire'], als:c => c.lief, n:{
    start:N(c => `Heeft ${c.lief} nog iets gemerkt? Ik ben zo bang dat het uitkomt 😰`, [
      s('Nee, alles is rustig.', {g:2}, '>b'),
      a('Ik denk dat er iets vermoed wordt...', {g:0}, '>c')]),
    b:N('Gelukkig. Wis je onze chats wel? 🤫', [
      s('Elke avond.', {g:2}, 'Mijn slimme geheimpje 😘'),
      a('Nee. Ik wil ze bewaren 😏', {g:4, moraal:1}, 'Gevaarlijk... maar lief 🙈')]),
    c:N('Oh nee. Wat nu? Moeten we even pauzeren? 😟', [
      s('Even een paar weken rustig aan.', {g:-2, p:2}, 'Oké. Ik ga je zo missen 💔'),
      a('Nee. Ik wil je zien, wat er ook gebeurt.', {g:5, p:-3, eind:'afspreken'}, 'Jij bent gek. Maar ik ook 🔥'),
      a('Misschien moeten we helemaal stoppen.', {g:-8, p:3, eind:'stop'}, 'Als je dat echt wil... 💔')])}},
  {id:'lakens', fase:['affaire'], n:{
    start:N('Ik lig nog in bed. Het ruikt nog naar jou 🙈', [
      a('Ik ruik jou ook nog op mijn jas 😍', {g:4, p:-1}, '>b'),
      a('Verwijder die foto meteen 😬', {g:-2}, 'Oké oké, paranoïde 😅 Weg.'),
      s('Ik zit midden in de training, later!', {g:-1}, 'Later is goed. Ik wacht 😘')], FOTO('📷 verfrommelde lakens en twee koffiekopjes')),
    b:N('Wanneer kun je weer blijven slapen? Echt slapen. Niet om 4 uur weg 🥺', [
      s('Binnenkort. Ik beloof het.', {g:3}, 'Ik hou je eraan 🤞'),
      a('Dit weekend. Ik verzin wel een smoes.', {g:5, p:-3, moraal:-1, eind:'intiem'}, 'Yes! 🔥'),
      a('Dat gaat gewoon niet. Sorry.', {g:-4}, 'Ik weet het. Het blijft pijn doen 💔')])}},
  {id:'toekomst', fase:['affaire'], n:{
    start:N('Ik heb een rare vraag. Zie jij een toekomst met mij? 🥹', [
      s('Ik weet het eerlijk gezegd niet.', {g:-2}, '>b'),
      a('Ja. Ik denk er steeds vaker aan.', {g:7, p:-3}, '>c'),
      a('Nee. Dit is wat het is.', {g:-6}, 'Oké. Fijn dat je eerlijk bent. Denk ik 😔')]),
    b:N('Waarom ben je dan nog hier? 😕', [
      s('Omdat ik je niet kan loslaten.', {g:4, p:-1}, 'Dan moet je ook niet loslaten ❤️'),
      a('Goeie vraag. Misschien moet ik gaan.', {g:-8, p:3, eind:'stop'}, 'Ga dan maar. 💔')]),
    c:N(c => c.lief ? `En ${c.lief} dan? 😳` : 'Meen je dat? 😳', [
      s(c => c.lief ? 'Ik weet het nog niet. Geef me tijd.' : 'Ik meen het.', {g:3}, 'Ik wacht. Maar niet eeuwig 🥺'),
      a('Laten we gewoon genieten van nu.', {g:2}, 'Oké. Van nu dan 😘')])}},
  {id:'armbandje', fase:['affaire'], n:{
    start:N('Ik heb iets voor je gekocht 🎁 Maar hoe geef ik het je zonder dat iemand het ziet?', [
      s('Geef het me de volgende keer.', {g:3}, '>b'),
      a('Stop het in mijn voetbaltas na de training 😂', {g:4, moraal:1}, 'Haha, operatie voetbaltas 🕵️'),
      a('Doe maar niet. Dat valt op.', {g:-3}, 'Oké... Dan hou ik het zelf maar 😔')]),
    b:N('Het is een armbandje. Met onze datum erin gegraveerd 🥹', [
      s('Wat lief. Ik draag het onder mijn mouw.', {g:4, p:-1}, '❤️❤️❤️'),
      a('Een gravure?! Dat is veel te riskant 😬', {g:-3}, 'Je bent echt nooit romantisch hè 🙄')])}},
  {id:'feestfoto', fase:['afspreken', 'affaire'], n:{
    start:N('Ik zag je met iemand lachen op een foto van een feestje. Wie was dat? 🤨', [
      s('Gewoon iemand van de club.', {g:1}, '>b'),
      a('Ben je jaloers? 😏', {g:2}, '>c')]),
    b:N('Oké. Sorry. Ik wil je gewoon niet kwijt 🥺', [
      s('Je raakt me niet kwijt.', {g:4}, 'Beloofd? 🥹'),
      a('Dan moet je me ook vertrouwen.', {g:0}, 'Je hebt gelijk. Sorry.')]),
    c:N('Misschien een beetje 😒 Jij bent toch van mij? Een beetje?', [
      s('Een beetje, ja 😏', {g:4, p:-1}, 'Goed zo 😘'),
      a('Ik ben van niemand.', {g:-4}, 'Wauw. Oké. Fijn om te weten 😶')])}},

  /* ---------- per karakter ---------- */
  // romantisch
  {id:'gedicht', k:'romantisch', fase:['appen', 'afspreken'], n:{
    start:N('Ik heb een gedicht voor je geschreven. Niet lachen 🌹', [
      s('Ik lach niet. Lees maar voor 😊', {g:3}, '>b'),
      a('Een gedicht?! Haha, schattig 😂', {g:-1}, 'Pff. Dan krijg je het niet 😤😂'),
      a('Dit wordt me een beetje te serieus.', {g:-5}, 'Oh. Oké. Sorry 🥺')]),
    b:N('Oké... daar gaat ie 🙈', [
      a('Dat was het liefste wat ik ooit hoorde 😍', {g:5, p:-1}, '🥹🥹 Echt?'),
      s('Je weet precies hoe je een voetballer moet raken ⚽', {g:4}, 'Ik heb er de hele avond op geoefend 🙈')],
      SPRAAK('0:21', '"Jouw lach is als een doelpunt in de laatste minuut..." (gegiechel) "...ik kan dit niet, ik schaam me dood!"'))}},
  {id:'wakkerworden', k:'romantisch', fase:['afspreken', 'affaire'], n:{
    start:N('Weet je wat ik wil? Samen ergens wakker worden en niet hoeven opschieten 🌅', [
      s('Dat wil ik ook.', {g:4, p:-1}, '>b'),
      a('Daar moeten we niet te veel van dromen.', {g:-3}, '>c')]),
    b:N('Op een dag. Beloof je dat? 🥹', [
      a('Ik beloof het.', {g:5, p:-2}, 'Ik bewaar dit appje voor altijd 💕'),
      s('Ik beloof niks wat ik niet kan waarmaken.', {g:-2}, 'Eerlijk. Ook al doet het pijn.')]),
    c:N('Waarom niet? Mag ik niet dromen? 😢', [
      s('Dromen mag. Ik wil je alleen geen pijn doen.', {g:1}, 'Dat doe je juist als je zo praat 💔'),
      a('Sorry. Kom, we dromen samen 😊', {g:4}, 'Dat is beter 💕')])}},
  // wild
  {id:'tafeldansen', k:'wild', fase:['appen', 'afspreken'], n:{
    start:N('Ik sta op een tafel te dansen 🍾 Kom je?', [
      s(c => c.prof ? 'Ik heb morgen training 😅' : 'Ik moet morgen vroeg op 😅', {g:-1}, 'Saaaai 🙄 Volgende keer dan!'),
      a('Stuur het adres. Ik kom eraan 🔥', {g:5, p:-2, moraal:2, eind:'afspreken'}, 'YES! Ik bestel vast een shotje voor je 🥃'),
      a('Pas op dat je niet valt 😂', {g:2}, '>b')], FOTO('📷 een wazige foto van een feestje vol gekleurde lichtjes')),
    b:N('Ik val alleen voor jou 😏', [
      s('Haha, die was goed 😄', {g:3}, '😈'),
      a('Dan vang ik je wel 😏', {g:5, p:-1}, 'Ik hou je eraan 🔥')])}},
  {id:'gekidee', k:'wild', fase:['afspreken', 'affaire'], n:{
    start:N('Ik heb een idee. Een gek idee 😈', [
      s('Vertel 😏', {g:2}, '>b'),
      a('Ik ben bang voor jouw gekke ideeën 😂', {g:1}, '>b')]),
    b:N('Jij, ik, een hotel in een andere stad. Vanavond. Geen vragen 🔥', [
      s('Vanavond kan echt niet. Ik moet slapen.', {g:-2}, 'Slapen kan later ook nog 😜 Maar oké.'),
      a('Ik pak mijn tas 🔥', {g:6, p:-3, moraal:3, eind:'intiem'}, 'Ik wist het. Jij bent net zo gek als ik 😈'),
      a('Dit gaat me te snel.', {g:-4}, 'Pff. Jij bent echt geen avonturier hè 🙄')])}},
  // jaloers
  {id:'online1uur', k:'jaloers', fase:['appen', 'afspreken', 'affaire'], n:{
    start:N('Je was gisteren online tot 1 uur. Met wie zat je te appen? 👀', [
      s('Met mijn moeder. Echt 😅', {g:1}, '>b'),
      a('Met jou in elk geval niet 😏', {g:-5}, '>c'),
      a('Dat gaat je niks aan.', {g:-6}, '>c')]),
    b:N('Om 1 uur? Met je moeder? 🤨 Stuur maar een screenshot.', [
      s('Haha, jij bent erg. Ik heb echt niks te verbergen.', {g:2}, 'Oké. Ik geloof je. Voor nu 😒'),
      a('Ik ga niet bewijzen dat ik niks doe.', {g:-4}, 'Wie niks te verbergen heeft... 😤')]),
    c:N('Oké. Ik snap het. Ik ben maar een van de velen 😤💔', [
      s('Nee joh, rustig. Jij bent bijzonder.', {g:4}, 'Bewijs het dan 😒'),
      a('Als je zo doet, stop ik ermee.', {g:-8, eind:'stop'}, 'Prima! Ga maar terug naar al je anderen 😤')])}},
  {id:'naastlief', k:'jaloers', fase:['afspreken', 'affaire'], als:c => c.lief, n:{
    start:N(c => `Slaap je vannacht weer naast ${c.lief}? 😒`, [
      s('Je weet hoe het zit.', {g:-2}, '>b'),
      a('Ik denk alleen aan jou 😏', {g:3, p:-2, moraal:-1}, 'Dat is ziek. Maar het helpt 😶'),
      a('Ik laat me niet zo onder druk zetten.', {g:-6}, '>c')]),
    b:N(c => `Ik wil niet meer de geheime zijn. Kies. Ik of ${c.lief} 😤`, [
      s('Geef me tijd. Alsjeblieft.', {g:-1}, 'Tijd. Altijd maar tijd 💔'),
      a(c => `Dan kies ik ${c.lief}. Het spijt me.`, {g:-10, p:5, eind:'stop'}, 'Ik haat je. Nee. Ik haat dat ik van je hou 💔')]),
    c:N('Druk? Ik geef je alles en jij...?! 😡', [
      s('Sorry. Ik bedoelde het niet zo.', {g:2}, 'Je moet me niet zo laten schrikken 😢'),
      a('Dit werkt zo niet. Het is klaar.', {g:-10, p:3, eind:'stop'}, 'Dat ga je nog spijt van krijgen 😤')])}},
  // mysterieus
  {id:'maan', k:'mysterieus', fase:['appen', 'afspreken', 'affaire'], n:{
    start:N('🌙', [
      s('?', {g:1}, '>b'),
      a('🌙', {g:4}, '>b'),
      a('Wat bedoel je daarmee?', {g:1}, '>b')]),
    b:N('Niks. Ik wilde gewoon weten of je zou reageren 🖤', [
      s('Nou, ik reageer. En nu? 😏', {g:3}, 'Nu weet ik het. Slaap lekker ✨'),
      a('Jij bent echt een raadsel.', {g:4}, 'Dat is de bedoeling 🖤')])}},
  {id:'sleutel', k:'mysterieus', fase:['afspreken', 'affaire'], n:{
    start:N('Ik moet je iets laten zien. Maar niet via de app.', [
      s('Nu maak je me nieuwsgierig. Vertel!', {g:2}, '>b'),
      a('Waar is die sleutel van?', {g:3}, '>b'),
      a('Ik hou niet van geheimzinnig gedoe.', {g:-4}, 'Jammer. Dan vertel ik het nooit 🖤')], FOTO('📷 een sleutel op een tafel, zonder uitleg')),
    b:N('Kom morgen naar het adres dat ik je zo stuur. Dan zie je het 🤫', [
      s('Ik weet niet... Wat is het?', {g:0}, 'Dat zie je als je durft ✨'),
      a('Ik ben er.', {g:5, p:-2, eind:'afspreken'}, 'Goed zo 🖤')])}},
  // getrouwd
  {id:'vroeg', k:'getrouwd', fase:['appen', 'afspreken', 'affaire'], n:{
    start:N('05:42 — Sorry voor het tijdstip. Iedereen slaapt nog hier 🤫', [
      s('Haha, vroege vogel. Goedemorgen!', {g:2}, '>b'),
      a('Ik word graag wakker van jouw appjes 😏', {g:4, p:-1}, '>b'),
      a('Dit wordt me te ingewikkeld.', {g:-4}, 'Ik snap het. Echt. 😔')]),
    b:N('Zo meteen ontbijt maken en doen alsof er niks is. Hoe doe jij dat? 😬', [
      s('Niet aan denken. Gewoon doen.', {g:2}, 'Wijs. Jij bent er beter in dan ik 😅'),
      a('Ik voel me eerlijk gezegd ook schuldig.', {g:1, p:2}, 'Ik ook. En toch app ik je weer. Raar hè'),
      a('Misschien moeten we hiermee ophouden.', {g:-6, p:2, eind:'stop'}, 'Misschien wel. Wis je alles? Dank je 🙊')])}},
  {id:'partnerweg', k:'getrouwd', fase:['afspreken', 'affaire'], n:{
    start:N('Mijn partner is dit weekend weg voor werk. Twee hele dagen ⏰', [
      s('Klinkt verleidelijk... ik denk erover na.', {g:2}, '>b'),
      a('Ik kom 😏', {g:5, p:-3, moraal:1, eind:'intiem'}, 'Kom achterom. De buren kijken altijd 🙊'),
      a('Dit is te riskant. Voor ons allebei.', {g:-3, p:1}, '>c')]),
    b:N('Niet te lang nadenken hè. Zulke kansen komen niet vaak 😘', [
      s('Ik laat het morgen weten.', {g:0}, 'Oké. Ik wacht ⏰'),
      a('Oké, je hebt me overgehaald.', {g:4, p:-2, eind:'afspreken'}, 'Ik wist het 😏')]),
    c:N('Je hebt gelijk. Als het uitkomt, raken we allebei alles kwijt 😬', [
      s('Precies. Laten we slim zijn.', {g:1}, 'Slim. Ik word er niet vrolijk van, maar slim 🤫'),
      a('Misschien is het beter om er helemaal mee te stoppen.', {g:-6, p:2, eind:'stop'}, 'Ik denk dat je gelijk hebt. Dag 💍')])}},
  // roddel (lek: iets riskants gedeeld, telt op in f.lek)
  {id:'screenshot', k:'roddel', fase:['appen', 'afspreken', 'affaire'], n:{
    start:N(c => `Mijn ${c.pa.vriendinnen} geloven echt niet dat ik met jou app 😂 Mag ik een screenshot laten zien?`, [
      s('Liever niet. Dit is tussen ons.', {g:-1}, '>b'),
      a('Haha, laat maar zien 😎', {g:3, moraal:1, lek:1}, 'Ze gaan helemaal los 😂📸'),
      a('Als je dat doet, stop ik.', {g:-5}, '>b')]),
    b:N('Oké oké 😒 Maar dan wil ik wel een selfie van je. Alleen voor mij 🤳', [
      s('Hier, alleen voor jou.', {g:3, lek:1}, 'Ooh, die bewaar ik 😏📸'),
      a('Nee. Geen foto’s.', {g:-3}, 'Jij bent echt saai hoor 💅')])}},
  {id:'journalist', k:'roddel', fase:['afspreken', 'affaire'], n:{
    start:N('Er belde vandaag een journalist. Die vroeg of ik jou ken 👀', [
      s('Wat heb je gezegd?!', {g:0}, '>b'),
      a('Zeg maar dat je me niet kent.', {g:-1}, '>b'),
      a('Als je iets zegt, zijn we klaar.', {g:-6}, '>c')]),
    b:N('Niks! Nog niet 😜 Maar ze boden wel geld... Grapje. Of niet? 💅', [
      s('Dat is niet grappig.', {g:-2}, 'Rustig maar, ik zeg niks 😘'),
      a('Ik koop een mooi cadeau voor je. Als je zwijgt 😏', {g:4, moraal:-1}, 'Deal 😍 Ik zwijg als het graf. Een graf met een nieuwe tas 💅')]),
    c:N('Wauw. Dreigen? Dan weet ik wel wat ik doe 📸', [
      s('Sorry. Ik schrok gewoon. Kunnen we rustig praten?', {g:2}, 'Oké. Maar doe niet zo tegen me 😒'),
      a('Doe wat je wil. Het is klaar.', {g:-10, lek:2, eind:'stop'}, 'Oké. Lees de krant maar 📸')])}},
];
export const GESPREKKEN = G; // (voor tests)
const PER_ID = Object.fromEntries(G.map(g => [g.id, g]));

// De context voor teksten: naam van je partner, je club, of je prof bent
function context(f){
  const sp = S.sp, r = sp && sp.relatie, cl = sp && !sp.clubloos && sp.club != null && CLUBS[sp.club];
  let prof = false; try { prof = isProf() && isSpeler(); } catch { prof = false; } // (als trainer of eigenaar: geen appjes over jouw wedstrijden)
  return {n:f.naam, lief:(r && r.naam) || null, club:(cl && cl.n) || null, prof, pa};
}
const waarde = (x, c) => typeof x === 'function' ? x(c) : x;

// Stuurt één bericht uit een gesprek (met antwoorden als de knoop die heeft)
function stuurKnoop(f, g, stap, c){
  const knoop = g.n[stap], kar = karakterInfo(f);
  const antw = knoop.antw.map((x, i) => {
    const o = {l:waarde(x.l, c), actie:'gesprek', gid:g.id, stap, i};
    if (x.e.moraal) o.moraal = x.e.moraal; // (telefoon.js past dat zelf toe)
    if (x.sim) o.sim = true;
    return o;
  });
  if (!antw.some(o => o.sim)) antw[0].sim = true;
  const b = stuurBericht({van:f.naam, tekst:waarde(knoop.t, c), soort:'flirt', icoon:kar.icoon, antw});
  if (b && knoop.m) b.media = {...knoop.m};
  f.gesprek = {id:g.id, stap, k:kar.k, b:b ? b.id : null};
  f.open = b ? b.id : null;
  return b;
}

// Past dit gesprek nu bij deze flirt?
const past = (g, f, kar, c) => g.fase.includes(f.fase) && (!g.k || g.k === kar.k) && (!g.als || g.als(c));

// Begint een nieuw gesprek met flirt f (het eerste bericht komt meteen binnen). Geeft het bericht terug (of null).
export function startGesprek(f){
  if (!f || f.fase === 'voorbij' || !S || !S.sp) return null;
  const kar = karakterInfo(f), c = context(f);
  const recent = f.recentG || (f.recentG = []);
  const alle = G.filter(g => past(g, f, kar, c));
  if (!alle.length) return null;
  const vrij = alle.filter(g => !recent.includes(g.id));
  const keus = vrij.length ? vrij : alle;
  // eigen karaktergesprekken komen vaker voor
  const eigen = keus.filter(g => g.k), alg = keus.filter(g => !g.k);
  const g = eigen.length && (!alg.length || rnd() < .45) ? pick(eigen) : pick(alg);
  f.recentG = [...recent.filter(x => x !== g.id), g.id].slice(-8);
  // oudere appjes zonder antwoord kun je niet meer beantwoorden (het gesprek is verder)
  for (const b of telefoon().berichten) if (b.van === f.naam && b.soort === 'flirt' && b.beantwoord == null) delete b.antw;
  // soms eerst een losse emoji (dat is zo haar stijl)
  if (rnd() < .2) stuurBericht({van:f.naam, tekst:pick(kar.emoji), soort:'flirt', icoon:kar.icoon});
  return stuurKnoop(f, g, 'start', c);
}

// Loopt er een gesprek waarop je nog kunt antwoorden?
export function gesprekBezig(f){
  if (!f || !f.gesprek) return false;
  const b = telefoon().berichten.find(x => x.id === f.gesprek.b);
  if (b && b.antw && b.beantwoord == null) return true;
  f.gesprek = null; // (het bericht is weg of niet meer te beantwoorden)
  return false;
}

// De hoofdsessie handelt de eindes af: fn(f, 'afspreken'|'intiem'|'stop')
let einde = null;
export const zetGesprekEinde = fn => { einde = fn; };

// Je antwoord in een gesprek (vanuit de Berichten-app, via telefoon.js beantwoord)
registreerActie('gesprek', (b, antw) => {
  const f = flirt(b.van), g = PER_ID[antw.gid];
  if (!f || !g || !g.n[antw.stap]) return;
  const x = g.n[antw.stap].antw[antw.i]; if (!x) return;
  const kar = karakterInfo(f), e = x.e, c = context(f);
  zetFocus(f.naam); f.stil = 0; f.open = null;
  // het karakter kleurt het effect: een jaloerse flirt voelt elke afwijzing dubbel, een mysterieuze haalt haar schouders op
  let dg = e.g || 0;
  if (dg < 0 && kar.k === 'jaloers') dg = Math.round(dg * 1.5);
  if (dg < 0 && kar.k === 'mysterieus') dg = Math.round(dg / 2);
  if (dg > 0 && kar.k === 'romantisch') dg += 1;
  if (dg) modGevoel('flirt', dg);
  if (e.p) modGevoel('partner', e.p);
  if (e.lek) f.lek = (f.lek || 0) + e.lek;
  // vervolg
  // (past het gesprek niet meer, bijvoorbeeld omdat je relatie voorbij is? Dan stopt het hier)
  if (typeof x.v === 'string' && x.v[0] === '>' && g.n[x.v.slice(1)]){ if (g.als && !g.als(c)){ f.gesprek = null; return; } stuurKnoop(f, g, x.v.slice(1), c); return; }
  if (x.v) stuurBericht({van:f.naam, tekst:waarde(x.v, c), soort:'flirt', icoon:kar.icoon});
  f.gesprek = null;
  if (e.eind){
    if (einde) einde(f, e.eind);
    else if (e.eind === 'stop') stopFlirt(null, f.naam); // (nog niet ingehaakt: dan stopt het hier)
  }
});
