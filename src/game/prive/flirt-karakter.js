import { clamp, pick, rnd } from '../../core/utils.js';

/* ===================== Het karakter van een flirt ===================== */
// Elke flirt (S.sp.flirts[i]) krijgt een eigen karakter: f.karakter = sleutel uit KARAKTERS.
// Dat kleurt de gesprekken (flirt-gesprek.js), de emoji, hoe ze reageert als je haar negeert en hoe groot de kans is dat het uitlekt.
// wilSerieus: kans dat ze een echte relatie wil | jaloers: 0..1 | geduld: weken negeren die ze pikt | lekt: kans-factor uitlekken
export const KARAKTERS = {
  romantisch:{k:'romantisch', naam:'De romanticus', icoon:'🥰', emoji:['💕', '🥹', '😊', '🌹', '❤️'], stijl:'Lief, warm en een tikje zweverig. Droomt van een toekomst samen.',
    wilSerieus:.8, jaloers:.4, geduld:2, lekt:.3, getrouwd:false},
  wild:{k:'wild', naam:'De wildebras', icoon:'😈', emoji:['🔥', '😏', '🥵', '😈', '🍾'], stijl:'Spontaan, ondeugend en altijd in voor een avontuur. Zoekt de spanning.',
    wilSerieus:.2, jaloers:.2, geduld:2, lekt:.5, getrouwd:false},
  jaloers:{k:'jaloers', naam:'De bezitterige', icoon:'😤', emoji:['😒', '🙄', '😤', '👀', '💔'], stijl:'Intens en wantrouwig. Wil weten waar je bent en met wie.',
    wilSerieus:.7, jaloers:.9, geduld:1, lekt:.6, getrouwd:false},
  mysterieus:{k:'mysterieus', naam:'De mysterieuze', icoon:'🖤', emoji:['🖤', '🌙', '😶', '🤫', '✨'], stijl:'Zegt weinig, laat je raden. Hoe minder je appt, hoe interessanter je wordt.',
    wilSerieus:.4, jaloers:.1, geduld:4, lekt:.15, getrouwd:false},
  getrouwd:{k:'getrouwd', naam:'De getrouwde', icoon:'💍', emoji:['🤫', '😬', '😘', '⏰', '🙊'], stijl:'Zelf ook bezet. Wil het geheim houden en appt op rare tijden.',
    wilSerieus:.1, jaloers:.2, geduld:4, lekt:.1, getrouwd:true},
  roddel:{k:'roddel', naam:'De aandachtzoeker', icoon:'📸', emoji:['📸', '💅', '🤳', '😜', '✨'], stijl:'Houdt van aandacht en van een goed verhaal. Wat jij vertelt, kan zomaar in de krant staan.',
    wilSerieus:.3, jaloers:.5, geduld:2, lekt:1, getrouwd:false},
};

// Willekeurig karakter (roddel en getrouwd komen wat minder vaak voor)
const KANS = {romantisch:3, wild:3, jaloers:2.5, mysterieus:2.5, getrouwd:1, roddel:1};
export function kiesKarakter(){
  const tot = Object.values(KANS).reduce((a, b) => a + b, 0);
  let x = rnd() * tot;
  for (const [k, n] of Object.entries(KANS)) if ((x -= n) <= 0) return k;
  return 'romantisch';
}

// Het karakter van flirt f (oude saves: krijgt er nu een)
export function karakterInfo(f){
  if (!f) return KARAKTERS.romantisch;
  if (!f.karakter || !KARAKTERS[f.karakter]) f.karakter = kiesKarakter();
  return KARAKTERS[f.karakter];
}

// Je reageert een week niet (f.stil is al verhoogd). Geeft {tekst, gevoel, stop}.
const REACTIE = {
  romantisch:[['Ik zie dat je het gelezen hebt... 🥺', 'Heb ik iets verkeerds gedaan? Ik mis je berichtjes 💔'],
    ['Ik blijf maar naar mijn telefoon kijken. Dat is vast dom van me 🥹', 'Ik dacht dat dit iets bijzonders was. Blijkbaar alleen voor mij 💔'],
    ['Ik zal je niet meer lastigvallen. Ik hoop dat je gelukkig wordt 🌹']],
  wild:[['Hallo?? Ben je in slaap gevallen of zo 😴', 'Saai hoor, zo stil 🙄'],
    ['Oké, ik ga vanavond wel met iemand anders uit 😏', 'Jij weet niet wat je mist 🔥'],
    ['Laat maar. Er zijn genoeg anderen die wél terugappen 😘']],
  jaloers:[['Waarom reageer je niet?? Met wie ben je? 😤', 'Ik zie je online. Maar mij negeer je? 👀'],
    ['Wie is ze? Of hij? Zeg het gewoon eerlijk 😡', 'Ik ben niet gek. Ik weet dat er iemand anders is 💔'],
    ['Weet je wat, rot op. Ik ben klaar met je spelletjes 😤']],
  mysterieus:[['Interessant. Jij laat mij ook wachten 🌙', 'Hm. Stilte. Dat vind ik eigenlijk wel spannend 🖤'],
    ['Je bent een raadsel. Ik hou van raadsels 🖤', 'Ik vraag me steeds af wat je aan het doen bent ✨'],
    ['Oké. Dan verdwijn ik ook maar weer in de schaduw 🌙']],
  getrouwd:[['Geen probleem hoor, ik snap dat je het druk hebt 🤫', 'Rustig aan is ook prima. Thuis is het hier ook druk 😬'],
    ['Weet je, misschien is even afstand ook wel verstandig ⏰', 'Laat maar iets weten als het jou uitkomt 😘'],
    ['Ik denk dat het zo beter is. Voor ons allebei. Wis je mijn berichten? 🙊']],
  roddel:[['Hallo, ik heb het tegen jou hoor 💅', 'Jij laat mij toch niet zomaar op gelezen staan? 😒'],
    ['Weet je hoeveel mensen jouw verhaal willen horen? Gewoon even zeggen 📸', 'Ik ken toevallig een journalist. Grapje. Of niet 😜'],
    ['Prima. Dan vertel ik mijn verhaal wel aan iemand die wél luistert 📸']],
};
export function genegeerd(f){
  const kar = karakterInfo(f), stil = Math.max(1, f.stil || 1), stop = stil >= kar.geduld + (kar.k === 'getrouwd' ? 1 : 0);
  const r = REACTIE[kar.k];
  const tekst = stop ? pick(r[2]) : pick(r[Math.min(stil - 1, 1)]);
  // gevoel: mysterieus raakt juist meer geïnteresseerd, getrouwd vindt het wel best, jaloers wordt boos
  let gevoel = -3;
  if (kar.k === 'mysterieus') gevoel = stop ? -4 : 2 + (stil > 1 ? 1 : 0);
  else if (kar.k === 'getrouwd') gevoel = stop ? -3 : 0;
  else if (kar.k === 'jaloers') gevoel = -5 - stil * 2;
  else if (kar.k === 'romantisch') gevoel = -4;
  else if (kar.k === 'wild') gevoel = -3 - stil;
  else if (kar.k === 'roddel') gevoel = -4;
  return {tekst, gevoel:clamp(gevoel, -15, 5), stop};
}
