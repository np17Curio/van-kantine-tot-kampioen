import { S, club } from '../core/state.js';
import { pick, rnd } from '../core/utils.js';
import { AANTAL_RONDES, CLUBS, WINTER } from '../data/gegevens.js';
import { fixture } from './competitie/competitie.js';
import { vriendContact } from './speler/journey.js';
import { mijnAgent } from './transfers/zaakwaarnemer.js';
import { stuurBericht, telefoon } from './telefoon.js';

/* ===================== Telefoon: wat er elke week binnenkomt ===================== */
// telefoonWeek() (één keer per week, vanuit game/week.js) zet bestaande dingen om in berichten: een appje van je beste vriend,
// je partner (lief of boos, afhankelijk van jullie band), je ouders als je jong bent, de club (de volgende wedstrijd, je contract),
// je zaakwaarnemer en een krantenkop. Niet spammen: hooguit drie per week (een krantenkop telt mee).

const naamClub = id => (CLUBS[id] && CLUBS[id].n) || 'de tegenstander';

// Wat gebeurde er sinds vorige week? (gescoord, gespeeld, cijfer)
function sindsVorigeWeek(t){
  const ss = S.ss || {}, wed = ss.wed || 0, g = ss.g || 0, a = ss.a || 0, c = ss.c || [];
  const v = t.ref || {wed, g, a}; t.ref = {wed, g, a};
  if (wed <= v.wed) return null;
  return {goals:g - v.g, assists:a - v.a, cijfer:c.length ? c[c.length - 1] : null};
}

function vriendBericht(w){
  const sp = S.sp, v = sp.vriend; if (!v || !vriendContact()) return null;
  const n = v.voornaam, warm = (v.band ?? 60) >= 50;
  let tekst;
  if (w && w.goals > 0) tekst = pick([`Zag je goal! Wat een ding 🔥`, `${w.goals > 1 ? `${w.goals} goals!` : 'Je scoorde!'} Ik heb het filmpje al tien keer teruggekeken 😂`]);
  else if (w && w.cijfer != null && w.cijfer < 5.5) tekst = pick(['Zware middag gehad hè. Kop op, volgende week beter 💪', 'Laat je niet gek maken door die cijfers. Jij kunt dit.']);
  else if (!warm) tekst = pick(['Hé. Lang niks van je gehoord.', 'Ben je me vergeten nu je zo belangrijk bent? 😅']);
  else tekst = pick(['Zin om na het seizoen weer eens ouderwets te gamen?', 'Weet je nog dat we op het veldje achter school speelden? Kijk ons nu.', `Trainer liet ons vandaag ${pick(['rondjes rennen tot we erbij neervielen', 'een uur afwerken', 'alleen maar positiespel doen'])}. Hoe gaat het bij jou?`]);
  return {van:n, soort:'vriend', icoon:'🤝', tekst, antw:[
    {l:pick(['Haha, dank je! Snel weer afspreken', 'Mis je ook. Binnenkort bellen?']), moraal:2, band:{wie:'vriend', n:3}},
    {l:pick(['Druk nu, later', 'Even geen tijd']), moraal:0, band:{wie:'vriend', n:-2}}]};
}

function partnerBericht(w){
  const r = S.sp.relatie; if (!r || r.uit) return null;
  const band = r.band ?? 50, n = r.naam;
  let tekst, antw;
  if (band < 35){
    tekst = pick(['Je bent er nooit. Ik voel me echt alleen.', 'We moeten praten. Zo gaat het niet langer.', 'Weer laat thuis? Fijn.']);
    antw = [{l:'Sorry, ik maak het goed. Etentje dit weekend?', moraal:1, band:{wie:'partner', n:4}}, {l:'Ik doe mijn best, oké?', moraal:-2, band:{wie:'partner', n:-3}}];
  } else {
    tekst = w && w.goals > 0 ? pick(['Ik stond te springen op de bank! Zo trots op je ❤️', 'Ik heb je goal wel tien keer teruggekeken 😍'])
      : pick(['Ik mis je. Kom je vanavond op tijd thuis? ❤️', 'Zin in een filmavond na je wedstrijd?', 'Succes deze week! Je kunt het 💪']);
    antw = [{l:pick(['Ik mis jou ook ❤️', 'Ik kom eraan 😘']), moraal:2, band:{wie:'partner', n:3}}, {l:'👍', moraal:0, band:{wie:'partner', n:-1}}];
  }
  return {van:n, soort:'partner', icoon:'❤️', tekst, antw};
}

function oudersBericht(w){
  const sp = S.sp; if (sp.leeftijd >= 21) return null;
  const o = sp.ouders || {}, van = 'Mam';
  const tekst = o.boos ? 'Je cijfers op school... We hebben het er vanavond over.'
    : w && w.goals > 0 ? 'Papa sprong door de kamer bij je goal! We zijn zo trots ❤️'
    : pick(['Heb je wel genoeg gegeten? En op tijd naar bed hè.', 'Opa vroeg weer hoe het met je gaat. Bel hem even?', 'Zondag komen we kijken! Succes lieverd.']);
  return {van, soort:'familie', icoon:'👪', tekst, antw:[
    {l:'Dank je mam ❤️', moraal:1, band:{wie:'ouders', n:3}}, {l:'Ja ja, mam...', moraal:0, band:{wie:'ouders', n:-2}}]};
}

function clubBericht(){
  const sp = S.sp; if (sp.clubloos || !sp.club && sp.club !== 0) return null;
  const c = club(); if (!c) return null;
  if (sp.contract <= 1 && (S.ronde === WINTER || S.ronde === AANTAL_RONDES - 6))
    return {van:c.n, soort:'club', icoon:'🏟️', tekst:sp.contract <= 0 ? 'Technisch directeur: je contract loopt af. Kom even langs, dan praten we over je toekomst.' : 'Technisch directeur: je contract loopt nog maar een jaar. We willen binnenkort met je praten.'};
  const fx = fixture(S.ronde); if (!fx) return null;
  if (sp.blessure > 0) return {van:c.n, soort:'club', icoon:'🏟️', tekst:'Medische staf: morgen om 9 uur bij de fysio. Niet vergeten!'};
  return {van:c.n, soort:'club', icoon:'🏟️', tekst:`${fx.thuis ? 'Thuis' : 'Uit'} tegen ${naamClub(fx.opp)}. Verzamelen ${fx.thuis ? 'om 12:30 in het stadion' : 'om 9:00 bij de bus'}.`};
}

function agentBericht(){
  const sp = S.sp; if (sp.leeftijd < 17) return null;
  const a = mijnAgent(); if (!a) return null;
  if (sp.contract <= 1) return {van:a.n, soort:'agent', icoon:'💼', tekst:pick(['Er bellen een paar clubs over je. Rustig blijven, ik houd je op de hoogte.', 'Je contract loopt af: dit is ons moment. Speel goed, dan stijgt je prijs.'])};
  return rnd() < .5 ? {van:a.n, soort:'agent', icoon:'💼', tekst:pick(['Scouts zaten zondag op de tribune. Blijf zo spelen.', 'Even checken: alles goed? Laat me weten als je ergens mee zit.'])} : null;
}

function mediaBericht(t){
  const it = (S.nieuws || [])[0]; if (!it || !it.kop) return null;
  if (t.laatsteKop === it.kop) return null;
  return {van:it.bron || 'Nieuws', soort:'media', icoon:'📰', tekst:it.kop};
}

export function telefoonWeek(){
  if (!S || !S.sp) return;
  const t = telefoon(), sleutel = `${S.jaar}-${S.ronde}`;
  if (t.week === sleutel) return; t.week = sleutel;
  const w = sindsVorigeWeek(t);
  // kandidaten met een kans; de eerste twee die "vallen" komen binnen, plus misschien een krantenkop
  const kand = [
    [w && (w.goals > 0 || (w.cijfer != null && w.cijfer < 5.5)) ? .9 : .4, vriendBericht],
    [S.sp.relatie && (S.sp.relatie.band ?? 50) < 35 ? .7 : .35, partnerBericht],
    [.35, oudersBericht],
    [.5, clubBericht],
    [.18, agentBericht],
  ];
  // (niet twee keer achter elkaar precies hetzelfde bericht van dezelfde afzender)
  const herhaling = b => { const vorige = [...t.berichten].reverse().find(x => x.van === b.van); return vorige && vorige.tekst === b.tekst; };
  let n = 0;
  for (const [kans, f] of kand){
    if (n >= 2) break;
    if (rnd() > kans) continue;
    const b = f(w); if (b && !herhaling(b)){ stuurBericht(b); n++; }
  }
  const m = mediaBericht(t); if (m && rnd() < .6){ t.laatsteKop = m.tekst; stuurBericht(m); }
}
