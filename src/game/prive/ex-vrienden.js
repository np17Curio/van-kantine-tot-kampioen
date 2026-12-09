import { S, mod } from '../../core/state.js';
import { clamp, pick, rnd } from '../../core/utils.js';
import { pa } from '../../core/geslacht.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { startFlirt, flirt } from './flirt.js';
import { zetGeheim } from './vreemdgaan.js';
import { modArgwaan } from './argwaan.js';
import { exVrienden, modExWrok, zetExVriend } from './exen.js';
import { modContactBand } from '../telefoon-contact.js';

/* ===================== Vrienden met je ex: leuk, maar je partner vindt het niet altijd leuk ===================== */
// Vrienden worden doe je in de telefoon (telefoon-contact.js, optie 'vrienden'). Heb je een relatie, dan kan dat
// jaloezie geven: je partner ziet appjes, wil weten waarom jullie afspreken, of stelt je voor de keuze.
// En soms komen de oude gevoelens terug. Elke week (game/week.js): hooguit één event (S.wachtEv).

const band = n => { const r = S.sp.relatie; if (r) r.band = clamp((r.band ?? 50) + n, 0, 100); };
const verbreek = ex => { zetExVriend(ex, false); modExWrok(ex, 10); modContactBand(ex, -12); };

function jaloersEvent(ex, lief){
  const sit = pick([
    `${lief} pakt je telefoon om een foto te bekijken en ziet een appje van ${ex}: "Gezellig gisteren! Snel weer 😊". "Gezellig? Sinds wanneer zien jullie elkaar?"`,
    `${lief} hoort je lachen aan de telefoon. "Wie was dat?" Je zegt dat het ${ex} was. Het wordt heel stil in de kamer.`,
    `${lief} heeft gehoord dat je met ${ex} hebt geluncht. "Waarom moet ik dat van iemand anders horen?"`,
    `${ex} belt je midden in de nacht, in tranen om ${pa.zijn} nieuwe relatie. ${lief} ligt naast je en kijkt je aan.`,
  ]);
  return {soort:'prive', beeld:'berichten', tekst:sit, opts:[
    {sim:true, l:'Eerlijk uitleggen dat jullie gewoon vrienden zijn', f(){
      if (rnd() < clamp((S.sp.relatie.band ?? 50) / 100, .25, .85)){ band(-1); modArgwaan(2); return `Je legt het uit. ${lief} knikt langzaam. "Oké. Ik vertrouw je. Maar ik vind het niet leuk."`; }
      band(-6); modArgwaan(8); return `"Gewoon vrienden? Met je ex?" ${lief} gelooft er niks van. Jullie slapen die nacht met de ruggen naar elkaar toe.`; }},
    {l:`Voorstellen dat ${lief} ${ex} een keer ontmoet`, f(){
      if (rnd() < .5){ band(2); modArgwaan(-6); modContactBand(ex, 2); return `Jullie drinken met z'n drieën wat. ${lief} en ${ex} kunnen het verrassend goed met elkaar vinden. Thuis zegt ${lief}: "${pa.Ze} is eigenlijk best aardig."`; }
      band(-5); modArgwaan(6); return `Het etentje is een ramp. ${ex} vertelt het ene verhaal na het andere over "vroeger". ${lief} zegt de hele terugweg niks.`; }},
    {l:`Het contact met ${ex} verbreken`, f(){ verbreek(ex); band(4); modArgwaan(-10);
      return `Je appt ${ex} dat het beter is als jullie elkaar niet meer spreken. Er komt alleen "Oké." terug. ${lief} geeft je een knuffel.`; }},
    {l:'Liegen: het ging over iets anders', f(){
      if (rnd() < .65){ modArgwaan(3); return `"Het ging over een oude vriendin van ons." ${lief} laat het erbij. Voor nu.`; }
      band(-10); modArgwaan(15); mod('moraal', -3); return `${lief} checkt het later toch. "Je hebt tegen me gelogen. Waarom lieg je als er niks is?" Dat is een goede vraag.`; }},
  ]};
}

function ultimatumEvent(ex, lief){
  return {soort:'prive', beeld:'berichten', tekst:`${lief} gaat tegenover je zitten. "Ik ga het één keer zeggen. Ik wil niet dat je nog contact hebt met ${ex}. ${pa.Ze} of ik."`, opts:[
    {sim:true, l:`Kiezen voor ${lief}: het contact met ${ex} stoppen`, f(){ verbreek(ex); band(6); modArgwaan(-15); mod('moraal', -1);
      return `Je appt ${ex} dat jullie vriendschap stopt. Het doet meer pijn dan je dacht. ${lief} pakt je hand: "Dank je."`; }},
    {l:`Weigeren: ${ex} is een goede ${pa.vriend}`, f(){
      if (rnd() < .45) return eindRelatie(`"Dan weet ik genoeg." ${lief} pakt een tas. "Ik hoop dat ${ex} het waard is."`);
      band(-12); modArgwaan(10); return `${lief} huilt, schreeuwt, en gaat dan zonder iets te zeggen naar bed. De relatie hangt aan een zijden draadje.`; }},
    {l:'Beloven dat je het contact minder maakt (maar het stiekem houden)', f(){ modArgwaan(-4); band(1);
      S.sp.exStiekem = ex; return `"Ik zal het minder doen." ${lief} lijkt opgelucht. Jij appt ${ex} die avond toch nog even.`; }},
  ]};
}

function vonkEvent(ex, lief){
  return {soort:'prive', beeld:'berichten', tekst:`Na weer een gezellige middag met ${ex} blijven jullie bij de auto staan. Te lang. "Soms vraag ik me af of het een fout was," zegt ${pa.ze} zacht. "Wij twee." ${lief} denkt dat je bij de training bent.`, opts:[
    {sim:true, l:'Een stap terugzetten: "We zijn vrienden."', f(){ modContactBand(ex, -2); mod('moraal', 1); return `"Wij zijn vrienden. En dat is goed zo." ${ex} knikt. Je rijdt naar huis met je hart in je keel.`; }},
    {l:`${pa.Hem} kussen`, f(){ zetGeheim(ex, 1); if (!flirt(ex)) startFlirt(ex, 35); band(-2); mod('focus', -2);
      return `Je kust ${ex}. Het voelt vertrouwd en verkeerd tegelijk. "Dit mag niemand weten," fluistert ${pa.ze}.`; }},
    {l:`Naar huis gaan en het aan ${lief} vertellen`, f(){ verbreek(ex);
      if (rnd() < .6){ band(2); modArgwaan(-5); return `Je vertelt ${lief} wat er bijna gebeurde, en dat je ${ex} niet meer ziet. ${pa.Ze} is boos, maar ook dankbaar dat je eerlijk bent.`; }
      band(-8); modArgwaan(10); return `Je vertelt ${lief} alles. "Bijna? Dus je wilde het wel?" De eerlijkheid maakt het niet minder erg.`; }},
  ]};
}

export function exVriendWeek(eerste){
  const sp = S.sp, r = sp && sp.relatie;
  if (eerste || !r || r.uit || !r.naam || S.wachtEv || S.ev || (r.weken || 0) < 4) return;
  const vr = exVrienden().filter(n => n !== r.naam); if (!vr.length) return;
  const ex = pick(vr), arg = r.argwaan || 0;
  // het stiekem toch houden na een ultimatum: valt het op, dan is het vaak voorbij
  if (sp.exStiekem === ex && rnd() < .08){ sp.exStiekem = null;
    S.wachtEv = {soort:'prive', beeld:'berichten', tekst:`${r.naam} ziet dat je nog steeds met ${ex} appt. "Je hebt het beloofd."`, opts:[
      {sim:true, l:'Sorry zeggen en het nu echt stoppen', f(){ verbreek(ex); band(-8); modArgwaan(10); return `Je verwijdert ${ex} uit je telefoon waar ${r.naam} bij is. Het vertrouwen is een flinke deuk opgelopen.`; }},
      {l:'Zeggen dat het niks betekent', f(){ if (rnd() < .6) return eindRelatie(`"Niks? Dan is dit ook niks meer." ${r.naam} vertrekt.`); band(-15); modArgwaan(15); return `${r.naam} blijft. Maar ${pa.ze} kijkt je anders aan.`; }}]};
    return; }
  const kans = clamp(.04 + vr.length * .02 + arg / 1000, .04, .12);
  if (rnd() > kans) return;
  if (arg >= 45 && rnd() < .5) S.wachtEv = ultimatumEvent(ex, r.naam);
  else if (rnd() < .2 && !flirt(ex)) S.wachtEv = vonkEvent(ex, r.naam);
  else S.wachtEv = jaloersEvent(ex, r.naam);
}
