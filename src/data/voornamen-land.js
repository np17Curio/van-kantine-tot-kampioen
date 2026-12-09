import { thuisLand } from './landen.js';

/* ===================== Voornamen per land ===================== */
// Een vriendin in Engeland heet geen Sanne: partners, flirts en kinderen krijgen een naam die past bij het land
// waar ze wonen (of geboren worden). [vrouwen, mannen, meisjes, jongens]. Onbekend land: Nederlandse namen.
const V = {
  Nederland:[['Sanne','Lotte','Noa','Yara','Fleur','Mila','Lina','Emma','Sara','Imane','Julia','Zoë'], ['Thomas','Jesse','Lars','Tim','Joris','Bas','Rick','Stijn','Koen','Youssef','Niels','Mats'],
    ['Emma','Julia','Tess','Sophie','Nora','Saar','Liv','Fenna','Nina','Amira','Isa','Evi'], ['Sem','Noah','Liam','Luuk','Finn','Milan','Levi','Adam','Mees','Jesse','Bram','Ayoub']],
  België:[['Laura','Elien','Lien','Charlotte','Marie','Ines','Femke','Amber','Hanne','Lore','Margaux','Nina'], ['Pieter','Jens','Wout','Arne','Thibaut','Maxime','Robbe','Senne','Jonas','Bram','Mathias','Kobe'],
    ['Olivia','Louise','Mila','Elena','Juliette','Lena','Nore','Fien','Marie','Ella','Lotte','Alice'], ['Arthur','Noah','Louis','Jules','Lucas','Adam','Victor','Finn','Mats','Leon','Vic','Rayan']],
  Engeland:[['Emily','Chloe','Jessica','Sophie','Hannah','Lauren','Amy','Megan','Charlotte','Holly','Ellie','Grace'], ['James','Oliver','Harry','Jack','Thomas','Charlie','George','Daniel','Ryan','Callum','Josh','Liam'],
    ['Olivia','Amelia','Isla','Ava','Lily','Freya','Poppy','Isabella','Evie','Florence','Ivy','Mia'], ['Oliver','George','Arthur','Noah','Leo','Harry','Oscar','Archie','Jack','Alfie','Theo','Freddie']],
  Duitsland:[['Lena','Laura','Anna','Julia','Lisa','Sarah','Katharina','Hannah','Leonie','Johanna','Marie','Sophie'], ['Lukas','Jonas','Felix','Maximilian','Leon','Paul','Niklas','Tobias','Jan','Moritz','Florian','Tim'],
    ['Emilia','Mia','Hannah','Emma','Lina','Ella','Clara','Lea','Marie','Frieda','Ida','Mila'], ['Noah','Leon','Paul','Ben','Finn','Elias','Felix','Henry','Emil','Luis','Jonas','Theo']],
  Frankrijk:[['Camille','Manon','Léa','Chloé','Inès','Clara','Julie','Margaux','Océane','Pauline','Sarah','Élise'], ['Lucas','Hugo','Théo','Maxime','Antoine','Julien','Nicolas','Thomas','Clément','Romain','Karim','Bastien'],
    ['Jade','Louise','Emma','Alice','Ambre','Lina','Rose','Chloé','Léa','Mia','Anna','Inès'], ['Gabriel','Léo','Raphaël','Louis','Arthur','Jules','Adam','Maël','Lucas','Hugo','Noah','Sacha']],
  Spanje:[['Lucía','María','Paula','Laura','Marta','Andrea','Carmen','Alba','Sara','Claudia','Elena','Irene'], ['Javier','Carlos','Pablo','Alejandro','Diego','Sergio','Álvaro','Adrián','Miguel','Raúl','Iván','Daniel'],
    ['Lucía','Sofía','Martina','María','Julia','Paula','Valeria','Emma','Daniela','Carla','Alba','Noa'], ['Hugo','Martín','Lucas','Mateo','Leo','Daniel','Alejandro','Pablo','Manuel','Álvaro','Enzo','Marco']],
  Italië:[['Giulia','Francesca','Chiara','Sara','Martina','Valentina','Alessia','Elisa','Federica','Silvia','Laura','Elena'], ['Marco','Luca','Andrea','Matteo','Alessandro','Davide','Lorenzo','Simone','Stefano','Giorgio','Riccardo','Paolo'],
    ['Sofia','Aurora','Giulia','Ginevra','Alice','Beatrice','Emma','Vittoria','Ludovica','Greta','Matilde','Bianca'], ['Leonardo','Francesco','Tommaso','Edoardo','Alessandro','Lorenzo','Mattia','Gabriele','Riccardo','Andrea','Diego','Nicolò']],
  Portugal:[['Ana','Inês','Beatriz','Mariana','Catarina','Joana','Rita','Sofia','Marta','Carolina','Leonor','Daniela'], ['João','Tiago','Rui','Pedro','Diogo','Miguel','André','Ricardo','Bruno','Nuno','Gonçalo','Rafael'],
    ['Maria','Leonor','Matilde','Beatriz','Carolina','Alice','Benedita','Francisca','Inês','Margarida','Clara','Lara'], ['Francisco','Afonso','Tomás','Duarte','Santiago','Lourenço','Martim','Gabriel','Rodrigo','Gonçalo','Salvador','Vicente']],
  Turkije:[['Elif','Zeynep','Merve','Esra','Büşra','Selin','Ayşe','Ece','Derya','Melis','Gizem','İrem'], ['Emre','Burak','Mehmet','Mustafa','Can','Kerem','Ahmet','Oğuz','Serkan','Murat','Arda','Hakan'],
    ['Zeynep','Elif','Defne','Asel','Azra','Ela','Nehir','Eylül','Meryem','Ada','Lina','Nisa'], ['Yusuf','Alparslan','Eymen','Ömer','Mustafa','Kerem','Miraç','Aras','Ali','Emir','Göktuğ','Çınar']],
  Tsjechië:[['Tereza','Eliška','Lucie','Kateřina','Veronika','Barbora','Klára','Adéla','Petra','Markéta','Zuzana','Anna'], ['Jakub','Jan','Tomáš','Lukáš','Martin','Ondřej','Petr','Filip','David','Vojtěch','Michal','Pavel'],
    ['Eliška','Anna','Adéla','Tereza','Sofie','Viktorie','Ema','Karolína','Natálie','Amálie','Rozálie','Julie'], ['Jakub','Jan','Tomáš','Matyáš','Adam','Filip','Vojtěch','Ondřej','Lukáš','Šimon','Matěj','Tobiáš']],
  Griekenland:[['Maria','Eleni','Katerina','Sofia','Georgia','Dimitra','Ioanna','Christina','Anastasia','Eirini','Vasiliki','Despina'], ['Giorgos','Dimitris','Nikos','Kostas','Giannis','Christos','Panagiotis','Vasilis','Thanasis','Stavros','Alexandros','Michalis'],
    ['Maria','Eleni','Ioanna','Zoi','Vasiliki','Konstantina','Sofia','Athina','Anna','Danai','Melina','Faidra'], ['Giorgos','Dimitris','Konstantinos','Giannis','Nikolaos','Alexandros','Panagiotis','Christos','Angelos','Stelios','Petros','Manolis']],
  Polen:[['Agnieszka','Katarzyna','Magdalena','Joanna','Anna','Natalia','Aleksandra','Karolina','Monika','Paulina','Marta','Ewa'], ['Piotr','Tomasz','Paweł','Krzysztof','Michał','Kamil','Jakub','Łukasz','Mateusz','Marcin','Bartek','Adam'],
    ['Zuzanna','Julia','Zofia','Hanna','Maja','Lena','Alicja','Oliwia','Laura','Pola','Amelia','Nikola'], ['Antoni','Jan','Aleksander','Franciszek','Nikodem','Jakub','Leon','Szymon','Filip','Stanisław','Mikołaj','Wojciech']],
  Denemarken:[['Mette','Camilla','Louise','Sofie','Ida','Freja','Maja','Line','Signe','Cecilie','Emma','Anne'], ['Mads','Rasmus','Frederik','Mikkel','Kasper','Søren','Anders','Jonas','Christian','Magnus','Emil','Lasse'],
    ['Alma','Ida','Agnes','Clara','Freja','Ella','Karla','Olivia','Josefine','Asta','Luna','Ellen'], ['William','Noah','Oscar','Lucas','Carl','Victor','Malthe','Alfred','Emil','Aksel','Valdemar','Oliver']],
  Noorwegen:[['Ingrid','Kari','Silje','Marte','Ida','Nora','Thea','Hanna','Emilie','Kristine','Ane','Synne'], ['Magnus','Henrik','Sindre','Eirik','Lars','Kristian','Jonas','Håkon','Øystein','Sander','Fredrik','Vegard'],
    ['Nora','Emma','Ella','Maja','Olivia','Sofie','Frida','Ingrid','Astrid','Leah','Selma','Tiril'], ['Jakob','Emil','Noah','Oliver','Filip','William','Lucas','Liam','Henrik','Aksel','Isak','Johannes']],
  Zwitserland:[['Laura','Sarah','Anna','Lea','Céline','Nadine','Jasmin','Michelle','Chiara','Nina','Selina','Corinne'], ['Luca','David','Simon','Marco','Fabian','Reto','Lukas','Yannick','Nicolas','Pascal','Dominik','Kevin'],
    ['Mia','Emma','Lina','Elena','Lia','Mila','Sofia','Malea','Alina','Lara','Leonie','Elin'], ['Noah','Liam','Luca','Matteo','Gabriel','Leon','Elias','Lio','Nico','Levin','Samuel','Julian']],
  Mexico:[['Fernanda','Valeria','Ximena','Daniela','Guadalupe','Andrea','Mariana','Paola','Karla','Alejandra','Jimena','Lupita'], ['José','Luis','Juan','Miguel','Jorge','Alejandro','Diego','Carlos','Fernando','Emiliano','Rodrigo','Arturo'],
    ['Sofía','Regina','Valentina','Camila','Ximena','María José','Renata','Victoria','Romina','Natalia','Valeria','Fernanda'], ['Santiago','Mateo','Sebastián','Leonardo','Matías','Emiliano','Diego','Daniel','Miguel Ángel','Iker','Alexander','Gael']],
  'Verenigde Staten':[['Ashley','Jessica','Brittany','Madison','Taylor','Kayla','Megan','Hailey','Sydney','Brooke','Courtney','Morgan'], ['Michael','Tyler','Brandon','Austin','Kyle','Jordan','Justin','Cody','Logan','Mason','Ethan','Jake'],
    ['Olivia','Emma','Charlotte','Amelia','Ava','Sophia','Harper','Evelyn','Abigail','Madison','Avery','Scarlett'], ['Liam','Noah','Oliver','James','Elijah','William','Henry','Lucas','Benjamin','Jackson','Mason','Carter']],
};
export const voornamen = (land = thuisLand()) => V[land] || V.Nederland;
// namen voor een vriendin (vrouw) of een vriend, en voor een baby
export const liefNamenLand = (vrouw, land) => voornamen(land)[vrouw ? 0 : 1];
export const kindNamenLand = (jongen, land) => voornamen(land)[jongen ? 3 : 2];
