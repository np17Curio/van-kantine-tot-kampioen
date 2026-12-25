import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, pick, rnd } from '../../core/utils.js';
import { inBuitenland, vluchtPrijs } from '../prive/buitenland-leven.js';
import { selectie } from '../competitie/spelers.js';
import { krantMelding, roddel } from '../media/roddel.js';
import { social } from '../prive/social.js';
import { ouders } from '../prive/familie.js';
import { iedereen, zetBand } from '../team/kleedkamer.js';
import { modFans } from '../wedstrijd/fans-pers.js';
import { onrust } from './kalmte.js';
import { mijnPers } from './persoonlijkheid.js';
import { statusPunten } from './status.js';
import { ik, team } from '../../core/geslacht.js';

/* ===================== Gebeurtenissen die bij je persoonlijkheid horen ===================== */
// Twee per persoonlijkheid. Een gebeurtenis komt niet terug zolang hij bij de laatste 8 hoort die je zag.
const maat = () => pick(selectie(S.sp.club)).n;
const EV = {
  voetbalgek:[
    {id:'vg-nacht', tekst:'Het is 23:00 en er zijn nog twee wedstrijden uit de Champions League te kijken. Morgen is er om 9 uur training.', opts:[
      {l:'Alles kijken en aantekeningen maken', f(){ mod('fit', -6); mod('focus', 5); return 'Om 1 uur lig je in bed, je hoofd vol loopacties en patronen. Moe, maar je hebt veel geleerd.'; }},
      {l:'Toch maar slapen', f(){ mod('fit', 4); return 'Met pijn in je hart doe je de tv uit. Je kijkt de samenvatting bij het ontbijt.'; }}]},
    {id:'vg-pleintje', get tekst(){ return `Op je vrije middag zie je kinderen voetballen op een pleintje. ${S.sp.rep >= 25 ? 'Ze herkennen je.' : 'Ze vragen of je meedoet.'}`; }, opts:[
      {l:'Meedoen tot het donker is', f(){ mod('moraal', 6); mod('fit', -4); modFans(3); return 'Je speelt drie uur mee. Een vader filmt het en de clip gaat rond. "' + ik.Hij + ' leeft voor voetbal."'; }},
      {l:'Een paar handtekeningen en door', f(){ mod('moraal', 2); return 'De kinderen zijn er blij mee. Thuis kijk je nog een uur voetbal.'; }}]},
  ],
  rebel:[
    {id:'rb-kapsel', tekst:'Je komt met een opvallend nieuw kapsel naar de training. De trainer zegt dat het "niet bij de club past".', opts:[
      {l:'Het kapsel blijft', f(){ mod('vert', -5); modFans(4); mod('rep', 2); roddel(`${S.sp.naam} weigert kapsel aan te passen`, 'De trainer is er niet blij mee, de fans vinden het geweldig.'); return 'De trainer zucht. Op de tribune zie je bij de volgende wedstrijd ' + team.jongens + ' met hetzelfde kapsel.'; }},
      {l:'Laat hem maar praten, je past het aan', f(){ mod('vert', 3); mod('moraal', -3); return 'Je gaat naar de kapper. Het voelt een beetje als verliezen.'; }}]},
    {id:'rb-scheids', tekst:'Na de wedstrijd vraagt een journalist wat je van de scheidsrechter vond.', opts:[
      {l:'Zeggen wat je echt denkt', f(){ mod('rep', 3); mod('vert', -3); onrust(4, 'Ophef in de media'); krantMelding(`${S.sp.naam} haalt uit naar de scheidsrechter`, '"Die man had geen idee waar hij mee bezig was." De bond kijkt ernaar.'); return 'Je woorden staan de volgende dag op de voorpagina. De fans zijn het met je eens, de club minder.'; }},
      {l:'"Geen commentaar."', f(){ mod('vert', 2); return 'De journalist is teleurgesteld. De perschef van de club knikt je goedkeurend toe.'; }}]},
  ],
  prof:[
    {id:'pf-voeding', tekst:'De clubdiëtist biedt een persoonlijk voedingsschema aan. Het kost je wel je favoriete patat.', opts:[
      {l:'Doen: alles voor de topsport', f(){ mod('fit', 6); mod('moraal', -2); mod('vert', 3); return 'Geen patat meer, wel meer energie. De trainer ziet het verschil.'; }},
      {l:'Nee, je eet al gezond genoeg', f(){ return 'De diëtist knikt. "De deur staat open."'; }}]},
    {id:'pf-feestje', tekst:'Een teamgenoot vraagt of je mee gaat naar een feestje, twee dagen voor de wedstrijd.', opts:[
      {l:'Vriendelijk bedanken: je gaat vroeg slapen', f(){ mod('fit', 4); zetBand(maat(), -3); return 'Je slaapt negen uur. Op de training ben je de scherpste van iedereen.'; }},
      {l:'Toch even mee, één drankje', f(){ mod('moraal', 4); mod('fit', -3); return 'Je houdt het bij water en gaat om 23 uur naar huis. Netjes.'; }}]},
  ],
  feestbeest:[
    {id:'fb-verjaardag', tekst:'Een teamgenoot geeft een groot verjaardagsfeest, de avond voor de wedstrijd.', opts:[
      {l:'Natuurlijk ga je, en je blijft tot het einde', f(){ mod('moraal', 8); mod('fit', -10); mod('focus', -6); iedereen(3); if (rnd() < .3){ mod('vert', -6); return 'Het wordt 4 uur. De trainer ziet je wallen en zet je op de bank.'; } return 'Wat een feest. Je zingt met de hele selectie het clublied. Je bent wel moe.'; }},
      {l:'Even langs voor een cadeautje en op tijd naar huis', f(){ mod('moraal', 3); iedereen(1); return 'Je bent er even, maakt iedereen aan het lachen en gaat om 22 uur naar huis.'; }}]},
    {id:'fb-kampioensfeest', tekst:'Je bent gevraagd om de clubavond in de kantine te organiseren.', opts:[
      {l:'Groots aanpakken: dj, lichten, alles', f(){ mod('moraal', 6); iedereen(4); S.sp.geld = Math.max(0, S.sp.geld - 300); modFans(3); return 'Er wordt nog maanden over gepraat. De kantine heeft nog nooit zoveel omgezet. Het kostte je wel €300.'; }},
      {l:'Een simpele avond met een playlist', f(){ mod('moraal', 2); iedereen(1); return 'Gezellig, niet meer en niet minder.'; }}]},
  ],
  leider:[
    {id:'ld-ruzie', tekst:`In de kleedkamer krijgen twee teamgenoten ruzie. De rest kijkt naar jou.`, opts:[
      {l:'Ingrijpen en het uitpraten', f(){ statusPunten(3); mod('vert', 3); iedereen(2); return 'Je zet ze tegenover elkaar en laat ze het uitpraten. Na tien minuten geven ze elkaar een hand. De trainer heeft het gezien.'; }},
      {l:'Je erbuiten houden', f(){ iedereen(-2); return 'Het gedoe sleept nog een week door. Niemand pakt de leiding.'; }}]},
    // Ben je zelf nog jong, dan gaat het over een ploeggenoot van jouw leeftijd; ben je ouder, dan help jij een jonge speler
    {id:'ld-jong', maak(){ const sp = S.sp, jong = sp.leeftijd < 21, sel = selectie(sp.club);
      const kand = sel.filter(x => jong ? (x.lft || 25) <= sp.leeftijd + 2 : (x.lft || 25) <= 21).sort((a, b) => (a.lft || 25) - (b.lft || 25));
      const x = kand[0] || sel.slice().sort((a, b) => (a.lft || 25) - (b.lft || 25))[0], n = x ? x.n : maat(), wie = x ? `${x.v}. ${x.n}` : n, lft = x && x.lft ? ` (${x.lft})` : '';
      if (jong) return {tekst:`${wie}${lft}, net als jij een van de jongsten in de selectie, zit er na een slechte wedstrijd helemaal doorheen.`, opts:[
        {l:'Naast hem gaan zitten en praten', f(){ zetBand(n, 14); statusPunten(2); mod('moraal', 3); return `Jullie praten tot de schoonmakers de kleedkamer dichtdoen. "Wij komen er samen wel," zeg je. "Jij hebt mij vorige week ook geholpen." ${wie} lacht weer een beetje.`; }},
        {l:'Hem met rust laten', f(){ return `${wie} zit nog een week stil in de hoek van de kleedkamer. Jij weet ook niet goed wat je moet zeggen.`; }}]};
      return {tekst:`${wie}${lft}, een van de jonge spelers in de selectie, zit er na een slechte wedstrijd helemaal doorheen.`, opts:[
        {l:'Na de training met hem praten', f(){ zetBand(n, 12); statusPunten(2); mod('moraal', 2); return `Je praat een uur met ${wie}. "Iedereen heeft zulke wedstrijden. Volgende keer laat je het zien." Hij knikt.`; }},
        {l:'Hij moet het zelf leren', f(){ return `${wie} zit nog een week stil in de hoek van de kleedkamer.`; }}]}; }},
  ],
  showman:[
    {id:'sm-juich', tekst:'Een sportmerk wil dat je bij je volgende goal een gekke, nieuwe juich doet.', opts:[
      {l:'Doen: €500 en een viral moment', f(){ S.sp.geld += 500; social().volgers += 800; mod('rep', 2); iedereen(-1); return 'Je oefent hem voor de spiegel. Je teamgenoten rollen met hun ogen, je volgers zijn dol op je.'; }},
      {l:'Nee, je juich is van jou', f(){ return 'Het merk vraagt een andere speler. Je juich blijft zoals hij was.'; }}]},
    {id:'sm-hakje', tekst:'Op de training probeer je steeds hakjes en panna\'s. De trainer roept je bij zich.', opts:[
      {l:'"Zo speel ik nou eenmaal"', f(){ mod('vert', -4); modFans(2); return 'De trainer schudt zijn hoofd. "In de wedstrijd moet het wel werken." Je publiek vindt het prachtig.'; }},
      {l:'Belooft het simpeler te houden', f(){ mod('vert', 3); mod('moraal', -2); return 'Je speelt een week lang simpel. Het voelt saai, maar de trainer is blij.'; }}]},
  ],
  teamspeler:[
    {id:'ts-assist', tekst:'Een teamgenoot staat al weken droog. Hij vraagt of je hem de volgende keer de bal wilt geven.', opts:[
      {l:'Afgesproken: hij krijgt de volgende kans', f(){ const n = maat(); zetBand(n, 12); iedereen(1); return `"Je bent een topper." ${n} traint de hele week met een glimlach.`; }},
      {l:'"In het veld kies ik wat het beste is"', f(){ return 'Hij knikt. Eerlijk is eerlijk.'; }}]},
    {id:'ts-uitje', tekst:'Je wilt een teamuitje organiseren: lasergamen met de hele selectie.', opts:[
      {l:'Regelen en betalen (€200)', f(){ S.sp.geld = Math.max(0, S.sp.geld - 200); iedereen(5); mod('moraal', 4); return 'Een avond lang ben je elkaars tegenstander. Daarna zijn jullie meer een team dan ooit.'; }},
      {l:'Toch maar niet', f(){ return 'Misschien later in het seizoen.'; }}]},
  ],
  ijskoud:[
    {id:'ik-pers', tekst:'Een journalist probeert je uit de tent te lokken met een vraag over je laatste slechte wedstrijd.', opts:[
      {l:'Rustig en kort antwoorden', f(){ mod('vert', 2); mod('rep', 1); return '"We kijken naar de volgende wedstrijd." Niets om over te schrijven. Precies goed.'; }},
      {l:'Glimlachen en doorlopen', f(){ return 'De journalist blijft met lege handen achter.'; }}]},
    {id:'ik-provocatie', tekst:'Een tegenstander scheldt je via sociale media uit voor de wedstrijd van zondag.', opts:[
      {l:'Negeren', f(){ mod('focus', 4); return 'Je leest het, legt je telefoon weg en gaat slapen. Hij krijgt geen reactie.'; }},
      {l:'Eén droog berichtje terug', f(){ social().volgers += 300; mod('rep', 1); return '"Tot zondag." Meer niet. Je volgers vinden het geweldig.'; }}]},
  ],
  doorzetter:[
    {id:'dz-extra', tekst:'Na een slechte wedstrijd ben je baal van jezelf.', opts:[
      {l:'Maandag als eerste op het trainingsveld', f(){ mod('focus', 6); mod('vert', 3); mod('fit', -4); return 'Om 8 uur sta je er al. De trainer ziet het en zegt niets, maar hij onthoudt het.'; }},
      {l:'Een dag afstand nemen', f(){ mod('moraal', 3); return 'Een dag zonder voetbal doet je goed.'; }}]},
    {id:'dz-revalidatie', tekst:'De fysio zegt dat je een kleine blessure het beste een week rust kunt geven. Jij wilt trainen.', opts:[
      {l:'Toch voorzichtig meetrainen', f(){ mod('fit', -4); mod('vert', 2); return 'Je doet aangepast mee. Het gaat net goed.'; }},
      {l:'Luisteren naar de fysio', f(){ mod('fit', 8); return 'Een week rust. Je komt er sterker uit.'; }}]},
  ],
  familiemens:[
    // thuis: alleen als je ouders om de hoek wonen · ver: alleen als je in het buitenland woont
    {id:'fm-zusje-ver', ver:true, tekst:'Je nichtje heeft haar diploma-uitreiking thuis, precies tijdens een training.', opts:[
      {l:'Naar huis vliegen en erbij zijn', f(){ const p = vluchtPrijs(); S.sp.geld = Math.max(0, S.sp.geld - p); const o = ouders(); o.band = clamp(o.band + 12, 0, 100); mod('moraal', 6); mod('vert', -4); return `Je vliegt naar huis (${geldTxt(p)}). Je nichtje gilt als ze je in de zaal ziet zitten. De trainer vindt het minder leuk.`; }},
      {l:'Trainen en haar videobellen', f(){ const o = ouders(); o.band = clamp(o.band - 2, 0, 100); mod('vert', 2); return 'Je belt haar na de uitreiking. Ze laat trots haar diploma in de camera zien.'; }}]},
    {id:'fm-zusje', thuis:true, tekst:'Je nichtje heeft haar diploma-uitreiking, precies tijdens een training.', opts:[
      {l:'Vrij vragen en erbij zijn', f(){ const o = ouders(); o.band = clamp(o.band + 10, 0, 100); mod('moraal', 6); mod('vert', -3); return 'Je nichtje straalt als ze je in de zaal ziet zitten. De trainer vindt het minder leuk.'; }},
      {l:'Trainen en haar een filmpje sturen', f(){ const o = ouders(); o.band = clamp(o.band - 4, 0, 100); mod('vert', 2); return 'Ze stuurt een hartje terug, maar je weet dat ze je had willen zien.'; }}]},
    {id:'fm-zondag', thuis:true, tekst:'Je moeder vraagt of je zondag na de wedstrijd komt eten. Je teamgenoten gaan samen uit.', opts:[
      {l:'Naar je moeder', f(){ const o = ouders(); o.band = clamp(o.band + 6, 0, 100); mod('moraal', 4); mod('fit', 2); return 'Stamppot, verhalen van vroeger en je vader die de wedstrijd nog eens bespreekt. Heerlijk.'; }},
      {l:'Met het team mee', f(){ iedereen(2); mod('moraal', 2); return 'Gezellig met de selectie. Je moeder bewaart een bord voor je.'; }}]},
  ],
  goaljager:[
    {id:'gj-vrij', tekst:'Je scoorde, maar op de beelden zie je dat een teamgenoot helemaal vrij stond. Hij is boos.', opts:[
      {l:'"Hij zat er toch in?"', f(){ zetBand(maat(), -5); mod('moraal', 3); return 'Hij loopt hoofdschuddend weg. Jij kijkt je goal nog een keer terug.'; }},
      {l:'Sorry zeggen: volgende keer krijgt hij hem', f(){ zetBand(maat(), 6); mod('vert', 2); return 'Hij geeft je een boks. "Ik hou je eraan."'; }}]},
    {id:'gj-teller', tekst:'Je houdt al je goals bij in een schriftje. Een journalist wil erover schrijven.', opts:[
      {l:'Het schriftje laten zien', f(){ mod('rep', 2); modFans(2); return 'Het wordt een mooi verhaal. Fans sturen je nieuwe schriftjes op.'; }},
      {l:'Dat blijft privé', f(){ mod('focus', 3); return 'Het schriftje gaat terug in je tas. Er is nog genoeg plek voor nieuwe goals.'; }}]},
  ],
  denker:[
    {id:'dk-bord', tekst:'Je ziet een zwakke plek bij de volgende tegenstander. Vertel je het aan de trainer?', opts:[
      {l:'Naar de trainer met een tekening', f(){ if (rnd() < .7){ mod('vert', 5); mod('focus', 2); return 'De trainer bekijkt je tekening. "Slim. Dit gaan we proberen."'; } mod('vert', -2); return '"Laat de tactiek maar aan mij over," zegt de trainer.'; }},
      {l:'Het voor jezelf houden', f(){ mod('focus', 4); return 'Jij weet het. In de wedstrijd zoek je precies die plek op.'; }}]},
    {id:'dk-schaak', tekst:'De assistent-trainer daagt je uit voor een potje schaak in de bus.', opts:[
      {l:'Vol voor de winst', f(){ if (rnd() < .5){ mod('moraal', 4); return 'Schaakmat in 24 zetten. De hele bus klapt.'; } mod('moraal', -1); return 'Hij zet je mat. "Je denkt te veel aan de aanval." Je lacht erom.'; }},
      {l:'Liever even rusten', f(){ mod('fit', 3); return 'Je doet je ogen dicht. Volgende keer.'; }}]},
  ],
  straatvoetballer:[
    {id:'sv-toernooi', tekst:'Op het pleintje van vroeger is een straatvoetbaltoernooi. Ze vragen of je meedoet.', opts:[
      {l:'Natuurlijk, dit is waar het begon', f(){ mod('moraal', 7); mod('fit', -6); modFans(3); return 'Je deelt drie panna\'s uit en krijgt er zelf ook één. Heerlijk, maar je enkels voelen het.'; }},
      {l:'Alleen de prijzen uitreiken', f(){ mod('moraal', 2); mod('rep', 1); return 'De winnaars gaan met je op de foto. Het kriebelt wel.'; }}]},
    {id:'sv-truc', tekst:'Na de training vragen de jeugdspelers of je ze een truc wilt leren.', opts:[
      {l:'Een halfuur trucs voordoen', f(){ mod('moraal', 4); mod('fit', -2); mod('rep', 1); return 'Morgen probeert de hele jeugd jouw truc. De meesten vallen om.'; }},
      {l:'Eén truc en dan naar huis', f(){ mod('moraal', 2); return 'Ze oefenen nog als jij allang onder de douche staat.'; }}]},
  ],
  strijder:[
    {id:'st-training', tekst:'Op de training ga je hard een duel in. Je teamgenoot blijft even liggen en is boos.', opts:[
      {l:'"Zo train ik nou eenmaal"', f(){ zetBand(maat(), -6); mod('vert', 2); return 'De trainer zegt niks, maar je ziet een klein knikje. Je teamgenoot loopt mokkend verder.'; }},
      {l:'Hem overeind helpen', f(){ zetBand(maat(), 4); return '"Volgende keer pak ik jou," lacht hij.'; }}]},
    {id:'st-pijn', tekst:'Je hebt een flinke blauwe plek op je been. De fysio wil dat je een dag rust neemt.', opts:[
      {l:'Tape erop en doorgaan', f(){ mod('fit', -5); mod('vert', 3); modFans(1); return 'Je bijt op je tanden. De trainer ziet het en waardeert het.'; }},
      {l:'Toch een dag rusten', f(){ mod('fit', 5); return 'Het voelt raar om stil te zitten, maar je been is je dankbaar.'; }}]},
  ],
  werkpaard:[
    {id:'wp-rondje', tekst:'De training zit erop, maar jij hebt nog energie over.', opts:[
      {l:'Nog vijf rondjes om het veld', f(){ mod('fit', -4); mod('vert', 3); mod('focus', 2); return 'De terreinknecht zwaait: "Ga je ook nog eens naar huis?"'; }},
      {l:'Genoeg voor vandaag', f(){ mod('fit', 3); return 'Rust hoort er ook bij, al vind je dat moeilijk.'; }}]},
    {id:'wp-ballen', tekst:'De materiaalman is ziek. Iemand moet alle ballen en hesjes opruimen.', opts:[
      {l:'Je doet het zelf wel even', f(){ iedereen(1); mod('vert', 2); return 'Een halfuur later ligt alles netjes klaar. Morgen helpen er drie teamgenoten mee.'; }},
      {l:'Het samen met iedereen doen', f(){ iedereen(2); return 'Met z\'n allen is het in vijf minuten klaar.'; }}]},
  ],
  perfectionist:[
    {id:'pe-beelden', tekst:'Je kijkt voor de vierde keer naar die ene bal die je verkeerd raakte.', opts:[
      {l:'Nog een keer, tot je weet wat er misging', f(){ mod('focus', 4); mod('moraal', -3); return 'Je standbeen stond verkeerd. Morgen oefen je het honderd keer.'; }},
      {l:'De laptop dichtklappen', f(){ mod('moraal', 3); return 'Het kost moeite, maar je laat het los.'; }}]},
    {id:'pe-vrijetrap', tekst:'Je wilt pas stoppen als je tien vrije trappen achter elkaar raakt. Je zit op zeven.', opts:[
      {l:'Doorgaan, ook al wordt het donker', f(){ mod('fit', -5); mod('focus', 5); return 'Bij nummer tien staat alleen de maan nog te kijken. Raak!'; }},
      {l:'Morgen weer verder', f(){ mod('fit', 2); return 'Je droomt die nacht van vrije trappen.'; }}]},
  ],
  grappenmaker:[
    {id:'gm-schoenen', tekst:'Je hebt een plan: alle schoenen in de kleedkamer aan elkaar knopen.', opts:[
      {l:'Doen!', f(){ if (rnd() < .7){ iedereen(4); mod('moraal', 5); return 'De hele kleedkamer ligt dubbel. Zelfs de aanvoerder lacht mee.'; } mod('vert', -5); return 'De trainer struikelt als eerste. Hij lacht niet.'; }},
      {l:'Bewaren voor 1 april', f(){ mod('moraal', 1); return 'Je grinnikt alvast.'; }}]},
    {id:'gm-stem', tekst:'Je doet in de bus de trainer na. Je ziet niet dat hij achter je staat.', opts:[
      {l:'Gewoon doorgaan', f(){ iedereen(3); if (rnd() < .5){ mod('vert', 3); return '"Niet slecht," zegt de trainer. "Maar ik praat harder." De bus ontploft van het lachen.'; } mod('vert', -4); return 'De trainer kijkt je aan. "Tien rondjes extra morgen."'; }},
      {l:'Snel gaan zitten', f(){ iedereen(1); return 'Je krijgt een rood hoofd. Je teamgenoten hebben het er nog weken over.'; }}]},
  ],
  optimist:[
    {id:'op-sfeer', tekst:'Na een paar slechte weken is het stil in de kleedkamer.', opts:[
      {l:'"Zondag winnen we. Let maar op!"', f(){ iedereen(3); mod('moraal', 4); return 'Er wordt gelachen. Je weet nooit of je gelijk krijgt, maar de stilte is weg.'; }},
      {l:'Rustig je veters strikken', f(){ return 'Jij hebt er vertrouwen in. De rest merkt dat vanzelf.'; }}]},
    {id:'op-regen', tekst:'Het regent pijpenstelen en de training gaat door. Iedereen moppert.', opts:[
      {l:'Als eerste een sliding door de plassen maken', f(){ iedereen(3); mod('moraal', 5); mod('fit', -2); return 'Binnen een minuut ligt het hele team in de modder. Beste training van het jaar.'; }},
      {l:'Je capuchon op en gaan', f(){ mod('focus', 2); return 'Van regen is nog nooit iemand slechter gaan voetballen.'; }}]},
  ],
  gevoelsmens:[
    {id:'gv-brief', tekst:'Je krijgt een brief van een jonge fan die gepest wordt op school.', opts:[
      {l:'Zelf een lange brief terugschrijven', f(){ mod('moraal', 6); modFans(3); mod('focus', -1); return 'Een week later belt zijn moeder. Hij slaapt met je brief onder zijn kussen.'; }},
      {l:'Een gesigneerd shirt sturen', f(){ mod('moraal', 3); modFans(1); return 'Hij draagt het shirt de hele week.'; }}]},
    {id:'gv-kritiek', tekst:'Een oud-voetballer noemt je op tv "te zacht voor de top". Het raakt je.', opts:[
      {l:'Erover praten met een teamgenoot', f(){ zetBand(maat(), 6); mod('moraal', 3); return '"Dat jij voelt wat er speelt, is juist je kracht," zegt hij. Je slaapt weer goed.'; }},
      {l:'Het opkroppen', f(){ mod('moraal', -4); mod('focus', 4); return 'Je zegt niks. Maar zondag zul je het laten zien.'; }}]},
  ],
  stil:[
    {id:'sk-speech', tekst:'Het team vraagt jou om iets te zeggen voor de wedstrijd. Jij zegt bijna nooit iets.', opts:[
      {l:'Drie woorden: "Vandaag winnen wij."', f(){ iedereen(3); statusPunten(2); return 'Het wordt muisstil. Juist omdat jij het zegt, komt het binnen.'; }},
      {l:'Je hoofd schudden', f(){ mod('focus', 3); return 'De aanvoerder neemt het over. Jij laat het liever op het veld zien.'; }}]},
    {id:'sk-interview', tekst:'De clubtelevisie wil een lang interview met je.', opts:[
      {l:'Toch doen', f(){ mod('rep', 2); mod('moraal', -2); return 'Je geeft korte antwoorden, maar de fans vinden je juist daarom leuk.'; }},
      {l:'Vragen of een ander het wil doen', f(){ mod('focus', 3); return 'Een teamgenoot springt graag in. Jij gaat rustig naar huis.'; }}]},
  ],
  avonturier:[
    {id:'av-kaart', tekst:'Je hebt een vrije dag en een volle tank. Of nou ja, een treinkaartje.', opts:[
      {l:'Naar een stad waar je nog nooit was', f(){ mod('moraal', 7); mod('fit', -4); S.sp.geld = Math.max(0, S.sp.geld - 60); return 'Je verdwaalt twee keer, eet iets waarvan je de naam niet kent en komt pas laat terug. Geweldig.'; }},
      {l:'Thuis een reisfilm kijken', f(){ mod('fit', 3); mod('moraal', 2); return 'Je schrijft drie landen op je lijstje.'; }}]},
    {id:'av-taal', tekst:'Een buitenlandse teamgenoot begrijpt de trainer niet goed en zit vaak alleen.', opts:[
      {l:'Woorden van zijn taal leren', f(){ zetBand(maat(), 10); iedereen(1); mod('moraal', 3); return 'Je spreekt alles verkeerd uit. Hij lacht voor het eerst in weken.'; }},
      {l:'Hem af en toe een duim geven', f(){ zetBand(maat(), 2); return 'Een duim begrijpt iedereen.'; }}]},
  ],
  bijgelovig:[
    {id:'bg-sokken', tekst:'Je gelukssokken zijn in de was gekrompen. Morgen is de wedstrijd.', opts:[
      {l:'Toch aantrekken', f(){ mod('focus', 5); mod('fit', -2); return 'Je tenen doen pijn, maar je hoofd is rustig.'; }},
      {l:'Nieuwe gelukssokken kiezen', f(){ if (rnd() < .5){ mod('moraal', 4); return 'Groene, met een klavertje vier. Die voelen goed.'; } mod('focus', -4); return 'Ze voelen niet hetzelfde. Je denkt er de hele nacht aan.'; }}]},
    {id:'bg-plek', tekst:'Een nieuwe speler zit op jouw vaste plek in de bus.', opts:[
      {l:'Vragen of hij wil ruilen', f(){ mod('focus', 3); zetBand(maat(), -1); return 'Hij kijkt je raar aan, maar schuift op. Nu kan er niets meer misgaan.'; }},
      {l:'Voor één keer ergens anders zitten', f(){ mod('moraal', 2); mod('focus', -2); return 'Je zit de hele rit te draaien. Maar je hebt wel een leuk gesprek.'; }}]},
  ],
};
// Wat in de kleedkamer, bij de trainer of met de pers gebeurt staat onder "Bij de club"; de rest onder "Buiten het veld"
const CLUB = ['ld-ruzie', 'ld-jong', 'ts-assist', 'ts-uitje', 'rb-kapsel', 'rb-scheids', 'sm-hakje', 'pf-voeding', 'ik-pers', 'ik-provocatie', 'dz-revalidatie',
  'gj-vrij', 'dk-bord', 'dk-schaak', 'sv-truc', 'st-training', 'st-pijn', 'wp-rondje', 'wp-ballen', 'pe-vrijetrap', 'gm-schoenen', 'gm-stem', 'op-sfeer', 'op-regen', 'sk-speech', 'sk-interview', 'av-taal', 'bg-sokken', 'bg-plek'];
export function persEvents(){
  const sp = S.sp, gezien = sp.persGezien || [], ver = inBuitenland();
  return mijnPers().flatMap(id => (EV[id] || []).filter(e => !gezien.includes(e.id) && !(e.thuis && ver) && !(e.ver && !ver)).map(e => { const x = e.maak ? e.maak() : {tekst:e.tekst, opts:e.opts};
    return {soort:CLUB.includes(e.id) ? 'club' : 'prive', id:e.id, tekst:x.tekst, opts:x.opts.map(o => ({...o, f(){ (sp.persGezien = (sp.persGezien || []).concat(e.id).slice(-8)); return o.f(); }}))}; }));
}
export const PERS_EVENTS = EV;
