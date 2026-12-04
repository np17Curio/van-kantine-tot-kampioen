/* ===================== School in het land waar je opgroeit ===================== */
// Je krijgt les in de taal van het land waar je woont (in Portugal Portugees, niet Nederlands), plus een vreemde taal:
// meestal Engels. In Vlaanderen is Frans de eerste vreemde taal; wie Engels als moedertaal heeft krijgt Frans (Engeland) of Spaans (Amerika).
// Elke vraag: [vraag, goed antwoord, fout, fout].
export const MOEDERTAAL = {Nederland:'Nederlands', 'België':'Nederlands', Engeland:'Engels', Duitsland:'Duits', Frankrijk:'Frans', Spanje:'Spaans', 'Italië':'Italiaans',
  Portugal:'Portugees', Turkije:'Turks', 'Tsjechië':'Tsjechisch', Griekenland:'Grieks', Polen:'Pools', Denemarken:'Deens', Noorwegen:'Noors', Zwitserland:'Duits',
  Mexico:'Spaans', 'Verenigde Staten':'Engels'};
export const VREEMDE_TAAL = {'België':'Frans', Engeland:'Frans', 'Verenigde Staten':'Spaans'};

// De moedertaal: spelling, grammatica en de grote schrijvers (de vragen over Nederlands en Engels als vreemde taal staan in school.js)
export const TAALLES = {
  Engels: [
    ['Welke zin is goed?', "They're playing in their stadium.", "Their playing in they're stadium.", 'There playing in their stadium.'],
    ['Welke zin is goed?', 'The team won its first match.', "The team won it's first match.", "The team won its' first match."],
    ['Wat is de verleden tijd van "to bring"?', 'brought', 'brang', 'bringed'],
    ['Welk woord is een bijwoord in: "She runs quickly."?', 'quickly', 'runs', 'she'],
    ['Wie schreef "Romeo and Juliet"?', 'William Shakespeare', 'Charles Dickens', 'Jane Austen'],
    ['Welk woord is goed gespeld?', 'necessary', 'neccessary', 'necesary']
  ],
  Duits: [
    ['Vul in: "Ich gebe ___ Trainer den Ball."', 'dem', 'den', 'der'],
    ['Welke zin is goed?', 'Wir spielen morgen Fußball.', 'Wir spielen morgen fußball.', 'wir Spielen morgen Fußball.'],
    ['Vul in (gehen, verleden tijd): "Gestern ___ ich zum Training."', 'ging', 'gehte', 'gang'],
    ['Vul in: "Wegen ___ Regens fällt das Training aus."', 'des', 'dem', 'den'],
    ['Wat is het meervoud van "das Kind"?', 'die Kinder', 'die Kinds', 'die Kinden'],
    ['Wie schreef "Faust"?', 'Johann Wolfgang von Goethe', 'Friedrich Schiller', 'Thomas Mann']
  ],
  Frans: [
    ['Vul in: "Nous ___ gagné le match."', 'avons', 'sommes', 'avont'],
    ['Vul in (aller): "Elle est ___ au stade."', 'allée', 'allé', 'allés'],
    ['Wat is het meervoud van "un cheval"?', 'des chevaux', 'des chevals', 'des chevauxs'],
    ['Welke zin is goed?', 'Je ne sais pas.', 'Je sais ne pas.', 'Je pas sais.'],
    ['Vul in (être): "Il faut que tu ___ à l\'heure."', 'sois', 'es', 'êtes'],
    ['Wie schreef "Les Misérables"?', 'Victor Hugo', 'Molière', 'Albert Camus']
  ],
  Spaans: [
    ['Vul in (ir, verleden tijd): "Ayer yo ___ al entrenamiento."', 'fui', 'fuí', 'fué'],
    ['Welk woord is goed gespeld?', 'también', 'tanbién', 'tambien'],
    ['Vul in (ser of estar): "Mi hermano ___ muy alto."', 'es', 'está', 'son'],
    ['Wat is het meervoud van "el lápiz"?', 'los lápices', 'los lápizes', 'los lápizs'],
    ['Hoe schrijf je "jaar" in het Spaans?', 'año', 'ano', 'anio'],
    ['Wie schreef "Don Quijote"?', 'Miguel de Cervantes', 'Federico García Lorca', 'Gabriel García Márquez']
  ],
  Italiaans: [
    ['Wat is het meervoud van "il ragazzo"?', 'i ragazzi', 'i ragazzos', 'le ragazze'],
    ['Vul in (essere): "Ieri ___ andato allo stadio."', 'sono', 'ho', 'sei'],
    ['Welk woord is goed gespeld?', 'perché', 'perche', 'perchè'],
    ['Welk lidwoord hoort bij "studente"?', 'lo', 'il', 'la'],
    ['Vul in (vincere): "Noi ___ la partita."', 'abbiamo vinto', 'siamo vinti', 'abbiamo vincuto'],
    ['Wie schreef de "Divina Commedia"?', 'Dante Alighieri', 'Giovanni Boccaccio', 'Niccolò Machiavelli']
  ],
  Portugees: [
    ['Wat is het meervoud van "o pão"?', 'os pães', 'os pãos', 'os pãoes'],
    ['Vul in (ser of estar): "Eu ___ jogador de futebol."', 'sou', 'estou', 'é'],
    ['Vul in (marcar, verleden tijd): "Ontem eu ___ dois golos."', 'marquei', 'marcei', 'marcou'],
    ['Welk woord is goed gespeld?', 'também', 'tambem', 'tanbém'],
    ['Wat is het verkleinwoord van "casa"?', 'casinha', 'caseta', 'casito'],
    ['Wie schreef "Os Lusíadas"?', 'Luís de Camões', 'Fernando Pessoa', 'José Saramago']
  ],
  Turks: [
    ['Wat is het meervoud van "kitap"?', 'kitaplar', 'kitapler', 'kitaps'],
    ['Wat is het meervoud van "ev"?', 'evler', 'evlar', 'evs'],
    ['Vul in: "Ben okul___ gidiyorum."', 'a', 'e', 'de'],
    ['Hoeveel letters heeft het Turkse alfabet?', '29', '26', '32'],
    ['Welke letter hoort bij het Turkse alfabet?', 'ğ', 'q', 'x'],
    ['Wie schreef het Turkse volkslied (İstiklal Marşı)?', 'Mehmet Akif Ersoy', 'Nazım Hikmet', 'Orhan Pamuk']
  ],
  Tsjechisch: [
    ['Hoe heet het teken op de c in "č"?', 'een háček', 'een čárka', 'een kroužek'],
    ['Hoeveel naamvallen heeft het Tsjechisch?', '7', '4', '5'],
    ['Welke letter is typisch Tsjechisch?', 'ř', 'ñ', 'ß'],
    ['Wat is het meervoud van "hrad"?', 'hrady', 'hradi', 'hradové'],
    ['Welk woord komt uit een toneelstuk van Karel Čapek en wordt nu over de hele wereld gebruikt?', 'robot', 'computer', 'tram'],
    ['Wie schreef "De brave soldaat Švejk"?', 'Jaroslav Hašek', 'Franz Kafka', 'Karel Čapek']
  ],
  Grieks: [
    ['Hoeveel letters heeft het Griekse alfabet?', '24', '26', '28'],
    ['Wat is de laatste letter van het Griekse alfabet?', 'omega', 'zèta', 'psi'],
    ['Welk teken gebruik je in het Grieks als vraagteken?', ';', '?', ':'],
    ['Welke Griekse letter schrijf je als "λ"?', 'lambda', 'gamma', 'delta'],
    ['Wie schreef de "Ilias" en de "Odyssee"?', 'Homerus', 'Plato', 'Sophocles']
  ],
  Pools: [
    ['Hoeveel naamvallen heeft het Pools?', '7', '4', '6'],
    ['Welke letter is typisch Pools?', 'ł', 'ñ', 'ø'],
    ['Hoe spreek je "sz" uit?', 'als "sj"', 'als "s"', 'als "z"'],
    ['Wie schreef het nationale epos "Pan Tadeusz"?', 'Adam Mickiewicz', 'Henryk Sienkiewicz', 'Bolesław Prus'],
    ['Welke Poolse dichteres won in 1996 de Nobelprijs voor Literatuur?', 'Wisława Szymborska', 'Olga Tokarczuk', 'Maria Konopnicka']
  ],
  Deens: [
    ['Welke letters heeft het Deens extra?', 'æ, ø en å', 'ä, ö en ü', 'ñ, ç en ß'],
    ['Wat betekent de uitgang -et in "huset"?', 'het (het lidwoord)', 'het meervoud', 'het verkleinwoord'],
    ['Welk getal is "halvtreds"?', '50', '25', '15'],
    ['Wie schreef "De kleine zeemeermin"?', 'Hans Christian Andersen', 'Søren Kierkegaard', 'Karen Blixen']
  ],
  Noors: [
    ['Welke twee schrijfvormen heeft het Noors?', 'Bokmål en nynorsk', 'Riksmål en Deens', 'Bokmål en Samisch'],
    ['Welke letters heeft het Noors extra?', 'æ, ø en å', 'ä, ö en ü', 'ð, þ en é'],
    ['Wat betekent de uitgang -en in "bilen"?', 'de (het lidwoord)', 'het meervoud', 'het verkleinwoord'],
    ['Wie schreef "Peer Gynt" en "Een poppenhuis"?', 'Henrik Ibsen', 'Knut Hamsun', 'Edvard Grieg']
  ]
};
// Frans en Spaans als vreemde taal (voor wie Engels als moedertaal heeft): woordjes en de eerste grammatica
export const VREEMDE_LES = {
  Frans: [
    ['Wat is "scheidsrechter" in het Frans?', "l'arbitre", 'le gardien', "l'entraîneur"],
    ['Hoe zeg je "goedemorgen" in het Frans?', 'bonjour', 'bonsoir', 'au revoir'],
    ['Vul in: "J\'___ quinze ans."', 'ai', 'suis', 'as'],
    ['Wat betekent "le but"?', 'het doelpunt', 'de bal', 'het veld']
  ],
  Spaans: [
    ['Wat is "doelpunt" in het Spaans?', 'el gol', 'el balón', 'el campo'],
    ['Hoe zeg je "dank je wel" in het Spaans?', 'gracias', 'por favor', 'de nada'],
    ['Vul in: "Yo ___ quince años."', 'tengo', 'soy', 'estoy'],
    ['Wat betekent "el entrenador"?', 'de trainer', 'de scheidsrechter', 'de keeper']
  ]
};
// Aardrijkskunde en geschiedenis over je eigen land (naast de algemene vragen)
export const LANDLES = {
  'België':{
    Aardrijkskunde:[['Welke rivier stroomt door Antwerpen?', 'De Schelde', 'De Maas', 'De IJzer'], ['Hoeveel gewesten heeft België?', '3', '2', '10']],
    Geschiedenis:[['In welk jaar werd België onafhankelijk?', '1830', '1815', '1848'], ['Wie was de eerste koning der Belgen?', 'Leopold I', 'Albert I', 'Boudewijn']]},
  Engeland:{
    Aardrijkskunde:[['Welke rivier stroomt door Londen?', 'De Theems', 'De Severn', 'De Mersey'], ['Wat is de hoogste berg van Engeland?', 'Scafell Pike', 'Ben Nevis', 'Snowdon']],
    Geschiedenis:[['In welk jaar was de Slag bij Hastings?', '1066', '1215', '1415'], ['Welke koning stichtte de Church of England?', 'Hendrik VIII', 'Richard III', 'Karel I']]},
  Duitsland:{
    Aardrijkskunde:[['Wat is de hoofdstad van Duitsland?', 'Berlijn', 'Bonn', 'München'], ['Wat is de hoogste berg van Duitsland?', 'De Zugspitze', 'De Brocken', 'De Feldberg']],
    Geschiedenis:[['In welk jaar werden Oost- en West-Duitsland herenigd?', '1990', '1989', '1991'], ['Wie begon in 1517 de Reformatie?', 'Maarten Luther', 'Johannes Calvijn', 'Karel de Grote']]},
  Frankrijk:{
    Aardrijkskunde:[['Wat is de hoofdstad van Frankrijk?', 'Parijs', 'Lyon', 'Marseille'], ['Wat is de langste rivier van Frankrijk?', 'De Loire', 'De Seine', 'De Rhône']],
    Geschiedenis:[['In welk jaar begon de Franse Revolutie?', '1789', '1815', '1848'], ['Wat vieren de Fransen op 14 juli?', 'De bestorming van de Bastille', 'Het einde van de Tweede Wereldoorlog', 'De kroning van Napoleon']]},
  Spanje:{
    Aardrijkskunde:[['Welke eilandengroep in de Atlantische Oceaan hoort bij Spanje?', 'De Canarische Eilanden', 'De Azoren', 'Madeira'], ['Welke rivier stroomt door Sevilla?', 'De Guadalquivir', 'De Ebro', 'De Taag']],
    Geschiedenis:[['In welk jaar zeilde Columbus, met geld van de Spaanse koningin Isabella, naar Amerika?', '1492', '1588', '1415'], ['Wie was tot 1975 de dictator van Spanje?', 'Francisco Franco', 'Miguel Primo de Rivera', 'António Salazar']]},
  'Italië':{
    Aardrijkskunde:[['Wat is de hoofdstad van Italië?', 'Rome', 'Milaan', 'Napels'], ['Welke vulkaan ligt bij Napels?', 'De Vesuvius', 'De Etna', 'De Stromboli']],
    Geschiedenis:[['Welke stad werd in het jaar 79 bedolven onder de as van de Vesuvius?', 'Pompeji', 'Florence', 'Venetië'], ['In welk jaar werd Italië één koninkrijk?', '1861', '1815', '1918']]},
  Portugal:{
    Aardrijkskunde:[['Wat is de hoofdstad van Portugal?', 'Lissabon', 'Porto', 'Coimbra'], ['Welke eilandengroep in de Atlantische Oceaan hoort bij Portugal?', 'De Azoren', 'De Canarische Eilanden', 'De Balearen'],
      ['Aan welke rivier ligt Porto?', 'De Douro', 'De Taag', 'De Minho']],
    Geschiedenis:[['Welke Portugese ontdekkingsreiziger voer als eerste over zee naar India?', 'Vasco da Gama', 'Ferdinand Magellaan', 'Bartolomeu Dias'],
      ['Wat vieren de Portugezen op 25 april?', 'De Anjerrevolutie van 1974', 'De onafhankelijkheid van Spanje', 'Het einde van de Eerste Wereldoorlog'], ['Welke ramp trof Lissabon in 1755?', 'Een zware aardbeving', 'Een vulkaanuitbarsting', 'Een grote overstroming']]},
  Turkije:{
    Aardrijkskunde:[['Wat is de hoofdstad van Turkije?', 'Ankara', 'Istanbul', 'Izmir'], ['Welke zeestraat bij Istanbul scheidt Europa van Azië?', 'De Bosporus', 'De Dardanellen', 'De Straat van Gibraltar']],
    Geschiedenis:[['Wie stichtte in 1923 de Turkse Republiek?', 'Mustafa Kemal Atatürk', 'Süleyman de Grote', 'İsmet İnönü'], ['Hoe heette Istanbul in de tijd van het Byzantijnse Rijk?', 'Constantinopel', 'Ankara', 'Troje']]},
  'Tsjechië':{
    Aardrijkskunde:[['Wat is de hoofdstad van Tsjechië?', 'Praag', 'Brno', 'Ostrava'], ['Welke rivier stroomt door Praag?', 'De Moldau', 'De Donau', 'De Oder']],
    Geschiedenis:[['In welk jaar gingen Tsjechië en Slowakije uit elkaar?', '1993', '1989', '1968'], ['Hoe heet de vreedzame revolutie van 1989?', 'De Fluwelen Revolutie', 'De Praagse Lente', 'De Anjerrevolutie']]},
  Griekenland:{
    Aardrijkskunde:[['Wat is de hoofdstad van Griekenland?', 'Athene', 'Thessaloniki', 'Sparta'], ['Wat is de hoogste berg van Griekenland?', 'De Olympus', 'De Parnassus', 'De Athos']],
    Geschiedenis:[['Waar werden de Olympische Spelen in de oudheid gehouden?', 'In Olympia', 'In Athene', 'In Sparta'], ['In welk jaar waren de eerste moderne Olympische Spelen in Athene?', '1896', '1900', '1924']]},
  Polen:{
    Aardrijkskunde:[['Wat is de hoofdstad van Polen?', 'Warschau', 'Krakau', 'Gdańsk'], ['Wat is de langste rivier van Polen?', 'De Wisła', 'De Oder', 'De Warta']],
    Geschiedenis:[['Welke Poolse sterrenkundige zei dat de aarde om de zon draait?', 'Nicolaus Copernicus', 'Galileo Galilei', 'Johannes Kepler'], ['Hoe heette de vakbond van Lech Wałęsa?', 'Solidarność', 'Wolność', 'Jedność']]},
  Denemarken:{
    Aardrijkskunde:[['Wat is de hoofdstad van Denemarken?', 'Kopenhagen', 'Aarhus', 'Odense'], ['Welk groot eiland hoort bij het Koninkrijk Denemarken?', 'Groenland', 'IJsland', 'Spitsbergen']],
    Geschiedenis:[['Hoe heetten de Scandinavische zeevaarders rond het jaar 900?', 'De Vikingen', 'De Hunnen', 'De Kelten'], ['Welk speelgoed werd in Denemarken uitgevonden?', 'LEGO', 'Playmobil', 'Barbie']]},
  Noorwegen:{
    Aardrijkskunde:[['Wat is de hoofdstad van Noorwegen?', 'Oslo', 'Bergen', 'Trondheim'], ['Hoe heten de lange, smalle zeearmen langs de Noorse kust?', 'Fjorden', 'Wadden', 'Lagunes']],
    Geschiedenis:[['Welke Noor bereikte in 1911 als eerste de Zuidpool?', 'Roald Amundsen', 'Fridtjof Nansen', 'Thor Heyerdahl'], ['Wat vieren de Noren op 17 mei?', 'Hun grondwet van 1814', 'Het einde van de Vikingtijd', 'De vondst van olie in de Noordzee']]},
  Zwitserland:{
    Aardrijkskunde:[['Wat is de hoofdstad (de bondsstad) van Zwitserland?', 'Bern', 'Zürich', 'Genève'], ['Hoeveel landstalen heeft Zwitserland?', '4', '2', '3']],
    Geschiedenis:[['Welke Zwitserse held schoot met zijn kruisboog een appel van het hoofd van zijn zoon?', 'Willem Tell', 'Robin Hood', 'Arnold Winkelried'], ['In welke stad werd in 1863 het Rode Kruis opgericht?', 'Genève', 'Bern', 'Bazel']]},
  Mexico:{
    Aardrijkskunde:[['Wat is de hoofdstad van Mexico?', 'Mexico-Stad', 'Guadalajara', 'Monterrey'], ['Welk schiereiland in het zuidoosten van Mexico is beroemd om de Maya-piramides?', 'Yucatán', 'Baja California', 'Florida']],
    Geschiedenis:[['Welk volk stichtte Tenochtitlan, waar nu Mexico-Stad ligt?', 'De Azteken', "De Inca's", 'De Olmeken'], ['Wat vieren de Mexicanen op 16 september?', 'Hun onafhankelijkheid', 'De Dag van de Doden', 'Het einde van de revolutie']]},
  'Verenigde Staten':{
    Aardrijkskunde:[['Wat is de hoofdstad van de Verenigde Staten?', 'Washington D.C.', 'New York', 'Los Angeles'], ['Hoeveel staten hebben de Verenigde Staten?', '50', '48', '52']],
    Geschiedenis:[['In welk jaar verklaarden de Verenigde Staten zich onafhankelijk?', '1776', '1789', '1812'], ['Wie was de eerste president van de Verenigde Staten?', 'George Washington', 'Abraham Lincoln', 'Thomas Jefferson']]}
};
// Algemene vragen die alleen in Nederland kloppen (de Waddeneilanden, de Nachtwacht, Koningsdag…): buiten Nederland niet
export const ALLEEN_NL = /Nederland|Nederlandse|5 mei|Waddeneilanden|Rotterdam|Vader des Vaderlands|VOC|Nachtwacht|Koningsdag|Eindhoven/;
