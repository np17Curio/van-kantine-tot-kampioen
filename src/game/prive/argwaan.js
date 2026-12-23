import { S, mod } from '../../core/state.js';
import { clamp, pick, randInt, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { stuurBericht, telefoon, registreerActie } from '../telefoon.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { flirts, stopFlirt, modGevoel } from './flirt.js';
import { zetGeheim, betraptEvent } from './vreemdgaan.js';

import { woontSamen } from './partner-huur.js';

/* ===================== Argwaan: je partner merkt dingen ===================== */
// S.sp.relatie.argwaan (0-100): hoe achterdochtig je partner is. Groeit met je geheime contacten (flirt.js) en een geheim
// (vreemdgaan.js), zakt langzaam als er niks (meer) is. Bij oplopende argwaan appt je partner je (actie 'argwaan'),
// bij hoge argwaan wil hij/zij je telefoon zien, en bij 100 volgt een confrontatie.
// Velden op de relatie: argwaan, argWacht (weken tot het volgende appje), argRecent (laatste appjes), argEv (weken sinds een event).

const rel = () => (S && S.sp && S.sp.relatie) || null;
export function argwaan(){ const r = rel(); return r ? (r.argwaan || 0) : 0; }
export function modArgwaan(n){ const r = rel(); if (!r) return; r.argwaan = clamp(Math.round((r.argwaan || 0) + n), 0, 100); }
// Vermenigvuldiger voor de kans dat je betrapt wordt (1 bij geen argwaan, 2.5 bij 100)
export const kansFactor = () => 1 + argwaan() / 100 * 1.5;

const band = n => { const r = rel(); if (r) r.band = clamp((r.band ?? 50) + n, 0, 100); };
// Contacten die nu actief zijn (je appt nog met ze)
const actief = () => flirts().filter(f => f.stil === 0);
// De naam die je partner kan noemen: een actief contact, of anders het geheim
function verdachte(){ const l = actief(); if (l.length) return pick(l).naam; const r = rel(); return r && r.geheim ? r.geheim.naam : null; }

/* ---------- elke week (game/week.js, na flirtWeek) ---------- */
export function argwaanWeek(eerste){
  const sp = S && S.sp, r = sp && sp.relatie; if (eerste || !r || sp.leeftijd < 18) return;
  if (r.argwaan == null) r.argwaan = 0;
  const l = flirts(), g0 = r.geheim;
  // een oud geheim met iemand met wie je geen contact meer hebt, laat je partner niet meer achterdochtig worden
  const g = g0 && l.some(f => f.naam === g0.naam) ? g0 : null;
  // groei: elk contact telt (verder in het contact = sneller), plus het geheim
  let groei = 0;
  for (const f of l) groei += (f.stil > 0 ? .3 : 1) * (f.fase === 'affaire' ? 3 : f.fase === 'afspreken' ? 1.8 : .8) + (f.dubbel ? 1 : 0);
  if (g) groei += g.ernst * .5 + (g.affaire ? 1 : 0) + (g.foto ? 1.5 : 0);
  if (l.length >= 2) groei += l.length; // meerdere tegelijk: je telefoon staat niet stil
  if (groei > 0){ const goed = (r.band ?? 50) >= 75 ? .8 : 1; modArgwaan(Math.round(groei * goed * (.2 + rnd() * .4))); } // (rustig: een affaire valt pas na een paar maanden echt op)
  else modArgwaan(-randInt(3, 5)); // (niks te verbergen: het wantrouwen zakt sneller weg)
  const a = argwaan();
  // Niks (meer) te verbergen: geen telefooncontrole of confrontatie meer, hooguit af en toe een onzeker appje als het wantrouwen nog hoog is
  if (!l.length && !g){ r.argEv = (r.argEv ?? 10) + 1; if (r.argWacht == null) r.argWacht = randInt(3, 5);
    if (--r.argWacht <= 0){ r.argWacht = randInt(4, 7); if (a >= 35 && rnd() < .3) stuurArgwaan(); } return; }
  r.argEv = (r.argEv ?? 10) + 1;
  // confrontatie: de maat is vol
  if (a >= 100 && !S.wachtEv && r.argEv >= 2){ r.argEv = 0; S.wachtEv = confrontatieEvent(); return; }
  // hoge argwaan: je partner wil je telefoon zien
  if (a > 60 && !S.wachtEv && r.argEv >= 4 && rnd() < (a - 50) / 220){ r.argEv = 0; S.wachtEv = telefoonEvent(); return; }
  // een appje: hooguit eens per 2-3 weken, vaker bij meer argwaan
  if (r.argWacht == null) r.argWacht = randInt(1, 3);
  if (--r.argWacht <= 0 && a >= 12 && rnd() < .45 + a / 200){ stuurArgwaan(); r.argWacht = a > 60 ? randInt(1, 2) : a > 35 ? 2 : randInt(2, 3); }
  else if (r.argWacht < 0) r.argWacht = 0;
}

/* ---------- de appjes van je partner ---------- */
// Antwoorden: SM = smoes (een gok), LG = liegen (een gok), BO = boos worden, GR = geruststellen/aandacht (sim), EE = eerlijk zijn
const SM = (l, kans = .6) => ({l, actie:'argwaan', doe:'smoes', kans});
const LG = (l, kans = .65) => ({l, actie:'argwaan', doe:'lieg', kans});
const BO = l => ({l, actie:'argwaan', doe:'boos'});
const GR = l => ({l, actie:'argwaan', doe:'gerust', sim:true});
const EE = l => ({l, actie:'argwaan', doe:'eerlijk'});

// [min argwaan, naam nodig?, (naam, lief) => [tekst, icoon, ...antwoorden]]
const APPJES = [
  [0, false, () => [`Met wie app je steeds? 🤨`, '🤨',
    SM('Met de groepsapp van het team. Die houden nooit op 🙄', .7), LG('Met niemand. Ik lees gewoon het nieuws.', .6),
    BO('Moet ik nu ook al verantwoorden met wie ik app?'), GR('Met niemand belangrijk. Zullen we vanavond samen koken? ❤️'), EE('Eerlijk gezegd... we moeten praten.')]],
  [0, false, () => [`Waarom lig je de laatste tijd steeds met je telefoon naar beneden? 📱`, '📱',
    SM('Gewoontje van de kleedkamer. Daar pikken ze alles 😅', .55), LG('Doe ik toch niet? Dat verbeeld je je.', .5),
    BO('Ga je nu ook al bijhouden hoe ik mijn telefoon neerleg?'), GR('Kijk, hij ligt hier. Ik ben helemaal van jou vanavond 😘'), EE('Omdat ik iets verberg. Ik wil het je vertellen.')]],
  [20, false, (n, lief) => [woontSamen() ? `Je was gisteren pas om 3 uur thuis. Waar was je? 🕒` : `Je nam gisteravond je telefoon niet op. Waar was je? 🕒`, '🕒',
    SM('Teamuitje. Het liep een beetje uit de hand 🍻', .6), LG(woontSamen() ? 'Om 3 uur? Het was hooguit half 1. Je droomde.' : 'Gewoon thuis. Ik sliep al.', .45),
    BO('Ben ik nu een kind met een avondklok?'), GR(!woontSamen() ? 'Sorry, ik had je even moeten bellen ❤️' : 'Sorry dat het zo laat werd. Ik maak het goed: morgen gaan we samen uit eten.'), EE('Ik was niet waar ik zei dat ik was.')]],
  [15, true, n => [`Wie is ${n}? Die liket al je foto's 🤔`, '🤔',
    SM(`Een fan. Ik ken ${pa.hem} niet eens 🤷`, .6), LG(`${n}? Geen idee. Iemand van de club, denk ik.`, .55),
    BO('Ga je nu ook al mijn likes bijhouden?'), GR('Niemand. Jij bent de enige wiens likes ik zie ❤️'), EE(`${n} is iemand die ik heb leren kennen. Ik moet je iets vertellen.`)]],
  [0, false, () => [`Je bent zo afwezig de laatste tijd. Is er iets? 😔`, '😔',
    SM('Gewoon stress. De trainer zit me op mijn nek.', .7), LG('Er is niks. Echt niet.', .6),
    BO('Ik ben moe, oké? Niet alles gaat over jou.'), GR('Sorry. Ik was met mijn hoofd ergens anders. Ik ben er weer, beloofd ❤️'), EE('Ja. Er is iets. Ik wil eerlijk zijn.')]],
  [10, false, () => [`Waarom zit er ineens een code op je telefoon? 🔒`, '🔒',
    SM('De club wil dat. Iets met gelekte opstellingen 🤫', .6), LG('Die zat er altijd al op.', .4),
    BO('Mag ik een beetje privacy, of is dat te veel gevraagd?'), GR('Haha, je mag hem zo weten. Het is jouw verjaardag 😘'), EE('Omdat er dingen op staan die je niet mag zien. Sorry.')]],
  [25, false, () => [`Je ruikt naar een parfum dat ik niet ken 👃`, '👃',
    SM('Nieuwe aftershave van een sponsor. Lekker hè? 😅', .5), LG('Dat is gewoon de wasverzachter.', .45),
    BO('Ga je nu aan me ruiken als een speurhond?'), GR('Dan moet je maar wat dichterbij komen om het goed te ruiken 😏❤️'), EE('Ik was bij iemand. Laten we praten.')]],
  [30, true, n => [`${n} stuurde je om middernacht een hartje. Wie is dat?? ❤️`, '😠',
    SM(`Een ploeggenoot die dronken was. Die stuurt iedereen hartjes 😂`, .45), LG(`Per ongeluk verstuurd, zei ${pa.ze}. Niks aan de hand.`, .4),
    BO('Zit je nou op mijn telefoon te kijken?!'), GR('Niemand belangrijk. Ik blokkeer het nummer, kijk maar ❤️'), EE(`${n} en ik... het is meer dan appen. Sorry.`)]],
  [20, false, () => [`Je zei dat je bij de club was, maar ik zag je auto ergens anders staan 🚗`, '🚗',
    SM('Ik had een afspraak bij de fysio, die zit daar om de hoek.', .55), LG('Dan was het een andere auto. Er zijn er zoveel van.', .4),
    BO('Ga je me nu ook al volgen?'), GR('Ik moest even iets regelen. Een verrassing voor jou 😉 Meer zeg ik niet.'), EE('Ik was niet bij de club. Ik vertel je alles.')]],
  [0, false, () => [`Waarom loop je altijd naar buiten als je belt? 📞`, '📞',
    SM('Zaakwaarnemer. Geheime onderhandelingen, ik mag niks zeggen 🤐', .7), LG('Binnen heb ik geen bereik.', .55),
    BO('Mag ik even in alle rust bellen?'), GR('Vanaf nu bel ik gewoon naast je. Niks te verbergen ❤️'), EE('Omdat ik met iemand bel over wie je niks weet.')]],
  [0, false, () => [`Je zit zo te grijnzen naar je scherm. Wat is er zo grappig? 🙂`, '🙂',
    SM('Een filmpje in de teamapp. Te erg 😂', .75), LG('Niks. Een meme.', .65),
    BO('Mag ik niet eens meer lachen?'), GR('Kom, ik laat je het leukste filmpje van de week zien 😄'), EE('Ik app met iemand. Ik had het eerder moeten zeggen.')]],
  [40, false, () => [`Ik heb het gevoel dat je iets voor me verbergt 😟`, '😟',
    SM('Ik ben bezig met een verrassing. Je verpest hem bijna! 🎁', .5), LG('Ik verberg niks. Echt niet.', .45),
    BO('Waarom vertrouw je me niet?'), GR('Hé. Ik hou van je. Kom hier, dan praten we ❤️'), EE('Je hebt gelijk. Ik heb iets gedaan.')]],
  [35, true, n => [`Waarom staat ${n} in je telefoon als "Fysio Kees"? 🤨`, '🤨',
    SM('Grapje van de jongens in de kleedkamer. Ze veranderen al mijn contacten 😂', .45), LG(`Dat IS de fysio. Die heet echt zo.`, .3),
    BO('Heb jij in mijn telefoon zitten snuffelen?!'), GR('Ik verwijder het nummer nu. Jij bent veel belangrijker ❤️'), EE(`Omdat ik niet wilde dat je wist dat ik met ${n} app.`)]],
  [0, false, () => [`We hebben al weken niks leuks samen gedaan. Ben je me zat? 💔`, '💔',
    SM('Het seizoen is gewoon zwaar. Na de winterstop wordt het beter.', .7), LG('Natuurlijk niet. Ik ben gewoon druk.', .6),
    BO('Ik werk keihard, en dan krijg ik dit?'), GR('Zaterdagavond is van ons. Ik heb al iets geboekt 😘'), EE('Ik moet je iets vertellen. Het ligt niet aan jou.')]],
  [15, false, () => [`Je had je telefoon gisteren de hele avond uit. Waarom? 📵`, '📵',
    SM('Batterij leeg. Mijn oplader lag in de kleedkamer.', .6), LG('Hij stond aan, maar ik had geen bereik.', .5),
    BO('Ik hoef toch niet 24 uur per dag bereikbaar te zijn?'), GR('Sorry! Vanaf nu kun je me altijd bereiken. Ik mis je ❤️'), EE('Omdat ik bij iemand was. Ik wil niet meer liegen.')]],
  [10, true, n => [`Ik zag dat je ${n} volgt op Instagram. Ken je die? 👀`, '👀',
    SM('Iemand van een sponsor. Moet ik volgen van de club 🙄', .6), LG('Nooit van gehoord. Zal wel per ongeluk zijn.', .45),
    BO('Ga je nu mijn volglijst doorspitten?'), GR('Ontvolgd. Jij bent de enige die ik hoef te zien ❤️'), EE(`Ja. Ik ken ${n}. Beter dan ik zou moeten.`)]],
  [20, false, () => [`Je hebt nieuwe onderbroeken gekocht. Voor wie? 😒`, '😒',
    SM('Kreeg ik van een sponsor, haha 😂', .65), LG('Die had ik al heel lang.', .4),
    BO('Mag ik nu ook al geen ondergoed meer kopen?'), GR('Voor jou natuurlijk 😏 Kom maar kijken.'), EE('Je hebt gelijk om je zorgen te maken. Laten we praten.')]],
  [50, false, () => [`Ik ben niet gek. Ik weet dat er iets is. Zeg het gewoon 😡`, '😡',
    SM('Er is echt niks. Ik heb het gewoon zwaar bij de club.', .35), LG('Je verzint dingen. Er is niemand.', .3),
    BO('Als je me niet vertrouwt, waarom ben je dan nog met me?'), GR('Ik snap dat je je zorgen maakt. Ik ben er voor jou. Laten we vanavond praten ❤️'), EE('Oké. Je hebt gelijk. Ik vertel je alles.')]],
  [30, true, n => [`Een vriendin van me zag je in de stad. Met ${n}? 😶`, '😶',
    SM(`Toevallig tegengekomen. We hebben even gepraat, dat is alles.`, .5), LG('Ik was niet eens in de stad.', .35),
    BO('Hebben jouw vrienden niks beters te doen?'), GR('Ik had liever met jou door de stad gelopen. Zaterdag samen? ❤️'), EE(`Ja. Ik was met ${n}. Ik moet je iets vertellen.`)]],
];

const REACTIE = {
  goed:['Oké, als jij het zegt 🙂', 'Ah zo. Sorry dat ik zo doe 😅', 'Oké. Laat maar.', 'Oh. Oké, dan ben ik gerustgesteld.'],
  fout:['Dat zei je vorige keer ook al 🤨', 'Serieus? Denk je dat ik gek ben?', 'Hm. Ik geloof er niks van.', 'Dat slaat nergens op en dat weet je.'],
  boosZakt:['Sorry... ik ben gewoon onzeker 😔', 'Oké, oké. Rustig maar.', 'Je hebt gelijk. Ik zie spoken.'],
  boosErger:['Waarom word je meteen zo boos? Dat zegt genoeg 😠', 'Wow. Dit is precies waarom ik het vraag.', 'Hoe bozer jij wordt, hoe minder ik je geloof.'],
  gerust:['Lief van je ❤️ Sorry dat ik zo doe.', 'Oké 🥰 Ik mis je gewoon.', 'Dat klinkt goed. Ik hou van je x', 'Dankjewel. Dat had ik even nodig ❤️'],
  gerustHalf:['Oké... we zien wel.', 'Mooie woorden. We zullen zien.', 'Hm. Oké.'],
  niks:['Oké... dank je dat je eerlijk bent. Ik geloof je ❤️', 'Pfoe. Ik was echt bang. Sorry dat ik zo deed.'],
};

function stuurArgwaan(){
  const r = rel(), a = argwaan(), naam = verdachte();
  const mogelijk = APPJES.map((x, i) => ({x, i})).filter(({x}) => a >= x[0] && (!x[1] || naam));
  const recent = r.argRecent || [];
  const vrij = mogelijk.filter(o => !recent.includes(o.i));
  const o = pick(vrij.length ? vrij : mogelijk); if (!o) return;
  r.argRecent = [...recent, o.i].slice(-10);
  // oudere argwaan-appjes zonder antwoord: niet meer te beantwoorden
  for (const b of telefoon().berichten) if (b.van === r.naam && b.soort === 'partner' && b.argwaan && b.beantwoord == null) delete b.antw;
  const [tekst, icoon, ...antw] = o.x[2](naam, r.naam);
  if (naam) for (const x of antw) x.naam = naam;
  const b = stuurBericht({van:r.naam, tekst, soort:'partner', icoon, antw});
  if (b) b.argwaan = true;
}
const zeg = (tekst, icoon = '💬') => { const r = rel(); if (r) stuurBericht({van:r.naam, tekst, soort:'partner', icoon}); };

registreerActie('argwaan', (b, a) => {
  const r = rel(); if (!r || b.van !== r.naam || S.sp.leeftijd < 18) return;
  const arg = argwaan(), doe = a.doe;
  if (doe === 'smoes' || doe === 'lieg'){
    const kans = (a.kans ?? .6) - arg / (doe === 'lieg' ? 250 : 300);
    if (rnd() < kans){ modArgwaan(-randInt(doe === 'lieg' ? 6 : 5, doe === 'lieg' ? 10 : 9)); if (doe === 'lieg') mod('moraal', -1); zeg(pick(REACTIE.goed), '🙂'); }
    else { modArgwaan(randInt(doe === 'lieg' ? 12 : 8, doe === 'lieg' ? 18 : 14)); band(doe === 'lieg' ? -5 : -3); mod('moraal', doe === 'lieg' ? -2 : -1); zeg(pick(REACTIE.fout), '🤨'); }
  } else if (doe === 'boos'){
    mod('moraal', -1);
    if (rnd() < .5 - arg / 400){ modArgwaan(-randInt(4, 8)); band(-3); zeg(pick(REACTIE.boosZakt), '😔'); }
    else { modArgwaan(randInt(6, 10)); band(-5); zeg(pick(REACTIE.boosErger), '😠'); }
  } else if (doe === 'gerust'){
    // aandacht helpt, maar bij veel argwaan zijn mooie woorden niet genoeg
    const half = arg > 70 && rnd() < .5;
    modArgwaan(-(half ? randInt(3, 6) : randInt(7, 12))); band(half ? 1 : 3); mod('moraal', 1); modGevoel('partner', 1);
    zeg(pick(half ? REACTIE.gerustHalf : REACTIE.gerust), half ? '😐' : '❤️');
  } else if (doe === 'eerlijk') eerlijk(r);
});

// Eerlijk zijn: is er iets (een geheim of contacten), dan volgt een gesprek (betraptEvent). Anders: niks aan de hand.
function eerlijk(r){
  const l = flirts();
  if (!r.geheim && l.length){ const f = l.slice().sort((x, y) => y.gevoel - x.gevoel)[0]; zetGeheim(f.naam, f.fase === 'affaire' ? 3 : 1, f.fase === 'affaire'); }
  const g = r.geheim;
  if (!g){ modArgwaan(-randInt(10, 15)); band(2); zeg(pick(REACTIE.niks), '❤️'); return; }
  if (S.wachtEv){ modArgwaan(-5); zeg('We praten vanavond. Thuis. 😶', '😶'); return; } // (er staat al iets klaar: het gesprek komt later)
  r.argwaan = Math.min(r.argwaan || 0, 30);
  S.wachtEv = betraptEvent(g, `Je zegt tegen ${r.naam} dat je iets moet opbiechten over ${g.naam}. Halverwege je eerste zin heeft ${pa.ze} het al begrepen`);
}

/* ---------- hoge argwaan: je telefoon ---------- */
// Zet een geheim klaar als er contacten zijn (voor betraptEvent)
function geheimVoor(r){
  const l = flirts(); if (r.geheim) return r.geheim;
  if (!l.length) return null;
  const f = l.slice().sort((x, y) => y.gevoel - x.gevoel)[0];
  zetGeheim(f.naam, f.fase === 'affaire' ? 3 : 1, f.fase === 'affaire'); return r.geheim;
}

function telefoonEvent(){
  const r = rel(), n = r.naam, soort = pick(['pakt', 'vraagt', 'code']);
  const contact = () => flirts().length > 0;
  const betrapt = (hoe) => { const g = geheimVoor(r); if (!g) return false; S.volgEv = betraptEvent(g, hoe); return true; };
  const tekst = soort === 'pakt' ? `Je komt de badkamer uit. ${n} zit op bed met jouw telefoon in ${pa.zijn} hand. Het scherm licht op: een nieuw bericht.`
    : soort === 'vraagt' ? `${n} steekt ${pa.zijn} hand uit. "Mag ik je telefoon even zien? Als er niks is, maakt het toch niet uit?"`
    : `${n} zit aan de keukentafel met jouw telefoon. Ontgrendeld. "Je code was niet zo moeilijk te raden."`;
  const opts = [];
  if (soort === 'code') opts.push({l:`De telefoon uit ${pa.zijn} handen grissen (argwaan flink omhoog)`, f(){
    modArgwaan(20); band(-8); mod('moraal', -3);
    if (contact() && rnd() < .35 && betrapt(`${n} heeft nog net de berichten gezien voordat je de telefoon afpakt`)) return 'Je grist de telefoon weg. Te laat.';
    return `Je trekt de telefoon uit ${pa.zijn} handen. ${n} kijkt je geschokt aan. "Dus er IS iets." Er valt een ijzige stilte.`; }});
  else opts.push({l:'Snel je chats wissen (een gok)', f(){
    if (rnd() < .55){ modArgwaan(-8); mod('moraal', -2); for (const f of flirts()) f.gewist = true;
      return `Met trillende duimen veeg je de chats weg en geef je de telefoon. ${n} scrolt een eeuwigheid. Niks. "Oké." Je hart bonkt nog een uur door.`; }
    modArgwaan(15); band(-5);
    if (contact() && rnd() < .5 && betrapt(`${n} ziet je de chats wissen en pakt de telefoon af. De laatste berichten staan er nog`)) return 'Je bent te langzaam.';
    return `${n} ziet je duim over het scherm vliegen. "Wat ben je aan het wissen?!" Je zegt dat het spam was. Niemand gelooft dat.`; }});
  opts.push({l:'Weigeren: "Dat is privé" (argwaan omhoog)', f(){ modArgwaan(12); band(-6);
    return pick([`"Nee. Dat is privé." ${n} loopt de kamer uit en slaat de deur dicht. ${woontSamen() ? 'Die nacht slaap je op de bank.' : 'Je hoort die avond niks meer.'}`, `Je stopt de telefoon in je zak. ${n} lacht kort, zonder plezier. "Dat zegt genoeg."`]); }});
  opts.push({l:contact() ? 'Gewoon laten zien (er staan berichten op...)' : 'Gewoon laten zien: er staat niks op', f(){
    if (contact() && betrapt(`${n} scrolt door je berichten en stopt bij één naam`)) return `Je geeft de telefoon. Je weet al hoe dit afloopt.`;
    modArgwaan(-30); band(4); mod('moraal', 2);
    return `${n} scrolt door alles: je chats, je foto's, je belgeschiedenis. Niks. ${pa.Ze} geeft hem verlegen terug. "Sorry. Ik werd gek van mezelf."`; }});
  opts.push({sim:true, l:'Afleiden met een kus en een plan voor vanavond (een gok)', f(){
    if (rnd() < .5){ modArgwaan(-5); band(2); return `Je trekt ${n} naar je toe en stelt voor om uit eten te gaan. ${pa.Ze} lacht. De telefoon is even vergeten. Even.`; }
    modArgwaan(8); band(-2); return `"Probeer niet van onderwerp te veranderen." ${n} duwt je weg. Het werkt niet.`; }});
  return {soort:'prive', beeld:'berichten', tekst, opts};
}

/* ---------- 100: de confrontatie ---------- */
function confrontatieEvent(){
  const r = rel(), n = r.naam, iets = () => !!(r.geheim || flirts().length);
  return {soort:'prive', tekst:`${woontSamen() ? `${n} zit aan tafel als je thuiskomt. Er staat een tas bij de deur.` : `${n} staat ineens voor je deur.`} "Ik ben niet gek. Al weken klopt er niks van. Nu eerlijk zijn, of ik ga."`, opts:[
    {l:'Alles opbiechten', f(){ if (!iets()){ r.argwaan = 20; band(-4); return `"Er is niemand. Echt niet. Ik ben gewoon slecht geweest in er voor je zijn." ${n} huilt. Dan knikt ${pa.ze}. De tas gaat weer open.`; }
      return biecht(r); }},
    {l:'Zweren dat er niks is (een gok)', f(){
      if (!iets()){ r.argwaan = 45; band(-5); return `"Er is niks." Je meent het, en dat ziet ${n}. ${pa.Ze} blijft. Maar het vertrouwen moet groeien.`; }
      if (rnd() < .35){ r.argwaan = 70; band(-10); mod('moraal', -3); return `Je zweert op alles wat je lief is. ${n} kijkt je lang aan. "Als ik erachter kom..." ${pa.Ze} blijft. Voor nu.`; }
      const g = geheimVoor(r); r.argwaan = 50; S.volgEv = betraptEvent(g, `${n} legt een uitdraai van je berichten met ${g.naam} op tafel`);
      return `Je zweert dat er niks is. Dan pakt ${n} een map van de stoel naast zich.`; }},
    {sim:true, l:'Relatietherapie voorstellen', f(){ r.argwaan = 65; band(3); mod('focus', -2); S.sp.geld = Math.max(0, (S.sp.geld || 0) - 400);
      return `"Laten we hulp zoeken. Samen." ${n} twijfelt, maar laat de tas staan. Volgende week de eerste afspraak. Je hoopt dat er dan niks uitkomt.`; }},
    {l:r.getrouwd ? 'Zelf de scheiding aanvragen' : 'Het zelf uitmaken', f(){ return eindRelatie(`"Je hoeft niet te gaan. Ik ga wel." Je pakt de tas zelf op. Het is voorbij met ${n}.`); }}]};
}

// Opbiechten (zoals in vreemdgaan.js): het geheim en al je contacten komen op tafel
function biecht(r){
  const n = r.naam, g = geheimVoor(r), ernst = g ? g.ernst : 1, namen = flirts().map(f => f.naam);
  r.weetVreemd = true; if (g) r.vreemdMet = g.naam;
  band(-(10 + ernst * 12)); mod('moraal', -6); r.geheim = null;
  if ((r.band ?? 50) < 20 || (ernst === 3 && rnd() < .5) || namen.length >= 2 && rnd() < .5) return eindRelatie(`Je vertelt ${n} alles. ${namen.length >= 2 ? 'Over iedereen. ' : ''}${pa.Ze} pakt de tas zonder nog iets te zeggen. Het is voorbij.`);
  for (const x of namen) stopFlirt(null, x);
  r.argwaan = 25; mod('focus', 4);
  return `Je vertelt ${n} alles. Er wordt gehuild en geschreeuwd, de hele nacht. Maar ${pa.ze} blijft. "Ik wil je geloven. Verpest het niet nog een keer."${namen.length ? ` Waar ${pa.ze} bij staat, verwijder je de nummers.` : ''}`;
}
