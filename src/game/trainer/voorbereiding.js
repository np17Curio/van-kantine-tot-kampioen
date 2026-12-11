import { S } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS, divClubs, geldF } from '../../data/gegevens.js';
import { simGoals } from '../competitie/competitie.js';
import { KRANTEN, metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { elfKracht, fit, jeugdSpeler, mijnSel, opst, refKracht } from './ploeg.js';
import { BUDGET } from './transfers.js';

/* ===================== Trainer: de voorbereiding op het seizoen ===================== */
// Vóór de eerste competitiewedstrijd: een trainingskamp (thuis, de bergen of de zon), een of twee voorvallen in het kamp
// en twee oefenwedstrijden. Alles als een reeks events (S.ev, daarna S.volgEv). Het resultaat is vooral
// S.trainer.ingespeeld = {jaar, w}: een bonus op de teamkracht die de eerste weken van het seizoen meetelt (ingespeeldBonus).
// De stand van de voorbereiding zelf staat in S.trainer.voorb = {jaar, kamp, land, n (voorvallen), talent, uit:[uitslagen]}.

const WEKEN = 6; // zo lang telt de ingespeeldheid mee (aflopend)
const vind = n => mijnSel().find(x => x.n === n) || null;
const nm = x => metVoorletter(x);
const moraal = d => { const T0 = S.trainer; T0.moraal = clamp((T0.moraal ?? 60) + d, 20, 100); };
const bestuur = d => { const T0 = S.trainer; T0.bestuur = clamp((T0.bestuur ?? 60) + d, 0, 100); };
const speel = d => { const V = S.trainer.voorb; V.w = clamp((V.w || 0) + d, -.5, 2); }; // ingespeeldheid tijdens de voorbereiding
const fitAlle = (d, l = mijnSel()) => l.forEach(x => { if (!(x.bles > 0)) x.fit = clamp(fit(x) + d, 20, 100); });
const teken = d => (d >= 0 ? '+' : '') + d;
const ev = (tekst, opts, info) => ({soort:'club', tekst, opts, ...(info ? {info} : {})});

// ---------- De kampen ----------
export const KAMPEN = {
  thuis:{n:'Thuis', d:'Gratis. Trainen op je eigen velden, slapen in je eigen bed.', f:0},
  bergen:{n:'In de bergen (Oostenrijk)', d:'Hoogtetraining: iedereen fitter, de ploeg beter op elkaar ingespeeld. Zwaar, dus de sfeer lijdt iets.', f:.025},
  zon:{n:'In de zon (Spanje of Turkije)', d:'Zon, zwembad en lange trainingen: goed voor de sfeer, maar meer verleiding in het hotel.', f:.05},
};
// Wat een kamp kost: naar het niveau van de club (het transferbudget per seizoen). De O23 gaat op kosten van de club.
export function kampKosten(k){
  const T0 = S.trainer, K = KAMPEN[k]; if (!K || !K.f || T0.o23) return 0;
  const t = clamp(CLUBS[T0.club].t, 0, BUDGET.length - 1);
  return Math.max(Math.round(2000 * geldF()), Math.round(BUDGET[t] * geldF() * K.f / 1000) * 1000);
}
// Betalen van het transferbudget; is dat te weinig, dan springt het bestuur bij (en is daar niet blij mee)
function betaal(k){
  const T0 = S.trainer, van = Math.min(Math.max(0, T0.budget || 0), k); T0.budget = (T0.budget || 0) - van;
  if (T0.sz && typeof T0.sz.saldo === 'number') T0.sz.saldo -= van;
  if (van < k){ bestuur(-4); return ' Je budget was niet genoeg: het bestuur betaalde de rest en is daar niet blij mee (bestuur -4).'; }
  return k ? ` Het kamp kost ${geldTxt(k)} van je budget.` : '';
}

// ---------- Start ----------
// Aan het begin van een seizoen (ronde 0): zet het eerste event klaar. Halverwege een seizoen (na een ontslag elders) niet.
export function startVoorbereiding(){
  const T0 = S.trainer; if (!T0 || T0.gestopt || S.ronde > 0) return false;
  if (T0.voorb && T0.voorb.jaar === S.jaar) return false; // (al gedaan dit seizoen)
  T0.voorb = {jaar:S.jaar, kamp:null, land:null, n:0, w:0, talent:null, uit:[]};
  T0.ingespeeld = {jaar:S.jaar, w:0};
  S.week = {gedaan:true, tekst:[], school:null, trainer:true};
  const e = kampEvent();
  if (S.ev || S.fase === 'event'){ if (!S.wachtEv) S.wachtEv = e; return true; }
  S.ev = e; S.fase = 'event';
  return true;
}
// Zonder keuzes (simuleren): de gewone keuzes, achter elkaar. Geeft de resultaatteksten terug.
export function voorbereidingAuto(){
  const T0 = S.trainer; if (!T0 || S.ronde > 0 || (T0.voorb && T0.voorb.jaar === S.jaar)) return [];
  T0.voorb = {jaar:S.jaar, kamp:null, land:null, n:0, w:0, talent:null, uit:[]};
  T0.ingespeeld = {jaar:S.jaar, w:0};
  const uit = []; let e = kampEvent();
  for (let i = 0; e && i < 10; i++){
    S.volgEv = null;
    const o = e.opts.find(x => x.sim) || e.opts[0];
    uit.push(o.f.call(o));
    e = S.volgEv; S.volgEv = null;
  }
  return uit;
}
// De bonus op de teamkracht: de volle waarde in de eerste competitieweek, daarna steeds minder (na WEKEN weken weg)
export function ingespeeldBonus(){
  const T0 = S.trainer, I = T0 && T0.ingespeeld; if (!I || I.jaar !== S.jaar || !I.w) return 0;
  return I.w * Math.max(0, WEKEN - (S.ronde || 0)) / WEKEN;
}

// ---------- 1. Het kamp kiezen ----------
function kampEvent(){
  const T0 = S.trainer, c = CLUBS[T0.club], wie = T0.o23 ? `de O23 van ${c.n}` : c.n;
  const opts = Object.keys(KAMPEN).filter(k => !(T0.o23 && k === 'zon')).map(k => {
    const kost = kampKosten(k);
    return {l:`${KAMPEN[k].n}${kost ? ` · ${geldTxt(kost)}` : k === 'thuis' ? '' : ' · de club betaalt'}`, sim:k === 'thuis', f(){ return kiesKamp(k); }};
  });
  return ev(`De zomer is bijna voorbij. Over een paar weken begint het seizoen voor ${wie}. Eerst de voorbereiding: waar gaat het trainingskamp heen?`, opts,
    T0.o23 ? null : [{t:`Budget: ${geldTxt(T0.budget || 0)}`}]);
}
function kiesKamp(k){
  const T0 = S.trainer, V = T0.voorb; V.kamp = k; V.land = k === 'bergen' ? 'Oostenrijk' : k === 'zon' ? pick(['Spanje', 'Turkije']) : null;
  const geld = betaal(kampKosten(k)); let t;
  if (k === 'thuis'){ fitAlle(4); moraal(1); speel(.3); t = 'Jullie trainen op het eigen complex. Rustig, vertrouwd en goedkoop.'; }
  else if (k === 'bergen'){ fitAlle(10); moraal(-1); speel(.6); t = `Tien dagen hoogtetraining in ${V.land}. Iedereen kotst bij de bergloop, maar de conditie is top (fitheid +10, moraal -1).`; }
  else { fitAlle(5); moraal(5); speel(.4); t = `Tien dagen ${V.land}: trainen in de ochtend, zwembad in de middag. De groep geniet (moraal +5).`; }
  V.n = k === 'zon' ? 2 : k === 'bergen' ? randInt(1, 2) : 1;
  S.volgEv = voorvalEvent();
  return t + geld;
}

// ---------- 2. Voorvallen in het kamp ----------
// Elk voorval: of het kan (als), de namen erbij (wie), de tekst en de keuzes. De keuzes zoeken de spelers op naam op.
const VOORVAL = {
  uitgaan:{
    kans:k => k === 'zon' ? 3 : k === 'bergen' ? 1 : 1,
    wie(){ const l = mijnSel().filter(x => !(x.bles > 0)); if (l.length < 2) return null; const a = l.splice(randInt(0, l.length - 1), 1)[0], b = pick(l); return {a:a.n, b:b.n}; },
    tekst:(D, V) => `Om drie uur 's nachts betrapt de hotelportier ${D.na} en ${D.nb} die stiekem binnensluipen${V.kamp === 'thuis' ? ' bij het sportcentrum' : ''}. Ze roken naar de disco. De hele groep weet het de volgende ochtend.`,
    opts:[
      {l:'Allebei een flinke boete', sim:true, f(D){ bestuur(1); moraal(-1); [D.a, D.b].forEach(n => { const x = vind(n); if (x) x.ontevreden = Math.max(x.ontevreden || 0, 1); }); return `${D.na} en ${D.nb} betalen mopperend. De regels zijn de regels (moraal -1).`; }},
      {l:'Naar huis sturen: ze missen de oefenwedstrijden', f(D){ moraal(2); speel(-.1); [D.a, D.b].forEach(n => { const x = vind(n); if (x){ x.ontevreden = Math.max(x.ontevreden || 0, 3); x.fit = clamp(fit(x) - 8, 20, 100); } }); return `Een hard signaal. De groep snapt het (moraal +2), maar ${D.na} en ${D.nb} lopen achter met hun conditie en zijn ontevreden.`; }},
      {l:'Door de vingers zien: het is vakantie', f(D){ moraal(-3); speel(-.2); return `${D.na} en ${D.nb} grijnzen. De rest vindt dat je te soft bent en de discipline zakt (moraal -3).`; }}]},
  ruzie:{
    kans:() => 2,
    wie(){ const l = mijnSel().filter(x => !(x.bles > 0)); if (l.length < 2) return null; const a = l.splice(randInt(0, l.length - 1), 1)[0], b = pick(l); return {a:a.n, b:b.n}; },
    tekst:D => `Bij een partijtje gaat ${D.na} er keihard in bij ${D.nb}. Even later staan ze neus aan neus en moeten ze uit elkaar gehaald worden.`,
    opts:[
      {l:'Ze samen laten praten', sim:true, f(D){ if (rnd() < .7){ moraal(3); speel(.1); return `Na een avond praten op het terras geven ze elkaar een hand. De sfeer is beter dan ooit (moraal +3).`; } [D.a, D.b].forEach(n => { const x = vind(n); if (x) x.ontevreden = Math.max(x.ontevreden || 0, 2); }); moraal(-1); return 'Het gesprek loopt uit op nog meer ruzie. Ze zijn allebei ontevreden (moraal -1).'; }},
      {l:'Allebei een extra looprondje in de hitte', f(D){ moraal(1); [D.a, D.b].forEach(n => { const x = vind(n); if (x) x.fit = clamp(fit(x) - 5, 20, 100); }); return `${D.na} en ${D.nb} rennen zwijgend hun rondjes. Kapot, maar de ruzie is vergeten (moraal +1).`; }},
      {l:D => `Partij kiezen voor ${D.na}`, f(D){ const b = vind(D.b); if (b) b.ontevreden = Math.max(b.ontevreden || 0, 5); const a = vind(D.a); if (a) a.ontevreden = 0; moraal(-2); return `${D.na} voelt zich gesteund. ${D.nb} praat de rest van het kamp met niemand (moraal -2).`; }}]},
  talent:{
    kans:() => 2,
    wie(){ const l = mijnSel().filter(x => jeugdSpeler(x) && !(x.bles > 0)).sort((a, b) => b.k - a.k); return l.length ? {a:pick(l.slice(0, 3)).n} : null; },
    tekst:D => `Het jonge talent ${D.na} (${D.lft}) valt op in het kamp. Hij is als eerste op het veld, als laatste eraf, en kapt in het partijtje twee basisspelers uit. Iedereen praat erover.`,
    opts:[
      {l:'Hem een basisplaats geven in de oefenwedstrijden', f(D){ S.trainer.voorb.talent = D.a; const x = vind(D.a); if (x) x.ontevreden = 0; return `${D.na} straalt. In de oefenwedstrijden mag hij laten zien wat hij kan.`; }},
      {l:'Een compliment, maar rustig aan', sim:true, f(D){ const x = vind(D.a); if (x && rnd() < .4){ x.k = clamp(x.k + 1, 25, 95); return `${D.na} groeit van je woorden: klasse ${x.k - 1} → ${x.k}.`; } moraal(1); return `${D.na} knikt bescheiden en traint nog harder door.`; }},
      {l:'Niets zeggen: hij moet met beide benen op de grond blijven', f(D){ const x = vind(D.a); if (x && rnd() < .25){ x.k = clamp(x.k + 1, 25, 95); return `${D.na} wil zich bewijzen en wordt nog beter: klasse ${x.k - 1} → ${x.k}.`; } return `${D.na} vraagt zich af of je hem wel gezien hebt.`; }}]},
  blessure:{
    kans:k => k === 'bergen' ? 3 : 1,
    wie(){ const l = mijnSel().filter(x => x.basis && !(x.bles > 0)); return l.length ? {a:pick(l).n} : null; },
    tekst:D => `${D.na} grijpt bij de looptraining naar zijn hamstring. "Het valt wel mee, trainer," zegt hij. De fysio kijkt bedenkelijk.`,
    opts:[
      {l:'Rust: geen risico', sim:true, f(D){ const x = vind(D.a); if (x) x.fit = Math.min(fit(x), 75); return `${D.na} slaat een paar dagen over. Hij is op tijd fit voor de competitie, maar mist wat conditie.`; }},
      {l:'Doortrainen: hij moet fit zijn voor de eerste wedstrijd', f(D){ const x = vind(D.a); if (!x) return `${D.na} is er niet meer.`; if (rnd() < .6){ speel(.1); return `${D.na} bijt door. Het houdt, en hij is helemaal klaar voor het seizoen.`; } x.bles = randInt(2, 4); return `Mis. ${D.na} scheurt iets en mist de eerste ${x.bles} wedstrijden van het seizoen.`; }},
      {l:'Een specialist laten invliegen', f(D){ const T0 = S.trainer, k = T0.o23 ? 0 : Math.round(Math.min(Math.max(0, T0.budget || 0), 15000 * geldF()) / 1000) * 1000; T0.budget = (T0.budget || 0) - k; const x = vind(D.a); if (x) x.fit = Math.min(fit(x), 90); return `De specialist behandelt ${D.na} in het hotel. Binnen een week traint hij weer mee${k ? ` (${geldTxt(k)} van je budget)` : ''}.`; }}]},
  bonteavond:{
    kans:k => k === 'thuis' ? 1 : 2,
    wie(){ const l = mijnSel(); return l.length ? {a:pick(l).n} : null; },
    tekst:D => `${D.na} wil op de laatste avond van het kamp een bonte avond organiseren, met sketches over de trainers. Ook over jou.`,
    opts:[
      {l:'Meedoen: jij zingt ook een liedje', f(){ moraal(5); return 'Je zingt vals, de groep ligt dubbel. Een avond om nooit te vergeten (moraal +5).'; }},
      {l:'Prima, maar om elf uur naar bed', sim:true, f(){ moraal(2); speel(.05); return 'Een leuke avond, en iedereen ligt op tijd in bed (moraal +2).'; }},
      {l:'"We zijn hier om te werken."', f(){ moraal(-3); speel(.1); return 'De groep druipt af naar de kamers. Wel uitgerust, niet blij (moraal -3).'; }}]},
};
function voorvalEvent(){
  const T0 = S.trainer, V = T0.voorb; V.gehad = V.gehad || [];
  const kand = Object.keys(VOORVAL).filter(s => !V.gehad.includes(s));
  for (let poging = 0; poging < 6 && kand.length; poging++){
    // gewogen loting: de kans hangt van het kamp af
    const tot = kand.reduce((a, s) => a + VOORVAL[s].kans(V.kamp), 0); let r = rnd() * tot, s = kand[kand.length - 1];
    for (const x of kand){ r -= VOORVAL[x].kans(V.kamp); if (r <= 0){ s = x; break; } }
    kand.splice(kand.indexOf(s), 1);
    const D = VOORVAL[s].wie(); if (!D) continue;
    const a = vind(D.a), b = D.b && vind(D.b); D.na = a ? nm(a) : D.a; D.lft = a ? a.lft : ''; if (D.b) D.nb = b ? nm(b) : D.b;
    V.gehad.push(s); V.n--;
    return ev(VOORVAL[s].tekst(D, V), VOORVAL[s].opts.map(o => ({l:typeof o.l === 'function' ? o.l(D) : o.l, ...(o.sim ? {sim:true} : {}), f(){ const t = o.f(D); S.volgEv = V.n > 0 ? voorvalEvent() || oefenEvent(0) : oefenEvent(0); return t; }})));
  }
  return oefenEvent(0);
}

// ---------- 3. Twee oefenwedstrijden ----------
export const FOCUS = {
  basis:{n:'Basis inspelen', d:'Je beste elf speelt 70 minuten: zij raken op elkaar ingespeeld.'},
  iedereen:{n:'Iedereen speeltijd', d:'Elke helft een ander elftal: iedereen fitter en tevreden, maar minder ingespeeld.'},
  jong:{n:'Jonge spelers testen', d:'De jeugd krijgt een kans. De uitslag telt minder, het talent groeit misschien.'},
};
const BUITEN = {
  Oostenrijk:['FC Alpenrose', 'SV Bergdorf', 'SK Tiroler Adler', 'Union Gletscher'],
  Spanje:['CD Playa Dorada', 'UD Costa Sol', 'Atlético Bahía', 'CF Sierra Blanca'],
  Turkije:['Antalya Güneş SK', 'Belek Yıldız FK', 'Side Deniz SK', 'Kemer Liman FK'],
  top:['Dinamo Karpaty', 'Sporting Atlântico', 'Rapid Donau', 'Olimpia Baltica'],
  klein:['VV De Zandweg', 'SV Polderboys', 'RKSV Dorpsvreugd', 'VV Het Veenhuis'],
};
// De tegenstander: nr 0 is sterker (een club van hoger niveau of een buitenlandse topclub), nr 1 zwakker, of in het
// buitenland een club van daar. d = het verschil in sterkte met jouw club.
function tegenstander(i){
  const T0 = S.trainer, V = T0.voorb, c = CLUBS[T0.club], andere = [1, 2, 3].flatMap(t => divClubs(t)).filter(id => id !== T0.club && CLUBS[id] && CLUBS[id].n && CLUBS[id].n !== 'Lege plaats');
  const o23 = n => T0.o23 ? `${n} O23` : n;
  if (i === 0){ const l = andere.filter(id => CLUBS[id].s >= c.s + 3); if (l.length && rnd() < .7){ const id = pick(l); return {n:o23(CLUBS[id].n), d:CLUBS[id].s - c.s}; } return {n:pick(BUITEN.top), d:randInt(4, 8), buiten:true}; }
  if (V.land && rnd() < .7) return {n:pick(BUITEN[V.land]), d:randInt(-6, 3), buiten:true};
  const l = andere.filter(id => CLUBS[id].s <= c.s - 5); if (l.length && rnd() < .6){ const id = pick(l); return {n:o23(CLUBS[id].n), d:CLUBS[id].s - c.s}; }
  return {n:pick(BUITEN.klein), d:-randInt(8, 14), klein:true};
}
function oefenEvent(i){
  const T0 = S.trainer, V = T0.voorb, O = V.tegen && V.tegen[i] || (V.tegen = V.tegen || [], V.tegen[i] = tegenstander(i));
  const soort = O.d >= 3 ? 'een sterke tegenstander' : O.d <= -5 ? 'een tegenstander die je moet kunnen verslaan' : 'een tegenstander van ongeveer jouw niveau';
  const tekst = i === 0 ? `De eerste oefenwedstrijd: tegen ${O.n}, ${soort}. Hoe stel je op?` : `De laatste oefenwedstrijd voor het seizoen: tegen ${O.n}, ${soort}. Hoe stel je op?`;
  return ev(tekst, Object.keys(FOCUS).map(k => ({l:`${FOCUS[k].n}: ${FOCUS[k].d}`, ...(k === 'basis' ? {sim:true} : {}), f(){ const t = speelOefen(i, k); if (i === 0) S.volgEv = oefenEvent(1); else return t + ' ' + afronden(); return t; }})),
    [{t:`Moraal ${Math.round(T0.moraal ?? 60)}`}, {t:`Ingespeeld ${teken(Math.round((V.w || 0) * 10) / 10)}`}]);
}
// Speel een oefenwedstrijd: de krachtverhouding als in trainerWedstrijd (bereid), maar zonder thuisvoordeel; de focus kost kracht
function speelOefen(i, focus){
  const T0 = S.trainer, V = T0.voorb, c = CLUBS[T0.club], O = V.tegen[i], sel = mijnSel(), basis = opst().ids;
  let basisT; try { basisT = T0.o23 ? refKracht() + 1.5 : c.s + (elfKracht() - refKracht()) * .9; } catch (e){ basisT = c.s; }
  const T = basisT + ((T0.moraal ?? 60) - 60) / 10 + (V.w || 0) - (focus === 'iedereen' ? 2 : focus === 'jong' ? 4 : 0), Os = basisT + O.d;
  const [a, b] = simGoals(Math.max(10, T), Math.max(10, Os), V.kamp === 'thuis');
  const regels = [`Oefenwedstrijd: ${c.n}${T0.o23 ? ' O23' : ''} - ${O.n} ${a}-${b}${a > b ? ', gewonnen' : a === b ? ', gelijkgespeeld' : ', verloren'}.`];
  if (focus === 'basis'){
    speel(.5); fitAlle(-4, sel.filter(x => basis.includes(x.n))); fitAlle(3, sel.filter(x => !basis.includes(x.n)));
    const bank = sel.filter(x => !basis.includes(x.n) && !jeugdSpeler(x) && x.k >= refKracht() - 3); if (bank.length && rnd() < .5){ const x = pick(bank); x.ontevreden = Math.max(x.ontevreden || 0, 1); }
    if (rnd() < .08){ const l = sel.filter(x => basis.includes(x.n) && !(x.bles > 0)); if (l.length){ const x = pick(l); x.bles = randInt(1, 2); regels.push(`Pech: ${nm(x)} raakt geblesseerd en mist de eerste ${x.bles === 1 ? 'wedstrijd' : `${x.bles} wedstrijden`}.`); } }
    regels.push('Je basiself raakt op elkaar ingespeeld.');
  } else if (focus === 'iedereen'){
    speel(.25); fitAlle(5); moraal(2); sel.forEach(x => { if (x.ontevreden > 0) x.ontevreden--; });
    regels.push('Iedereen speelt mee: de hele groep is fitter en tevreden (moraal +2).');
  } else {
    speel(.1); moraal(1);
    const jong = sel.filter(x => jeugdSpeler(x) && !(x.bles > 0)); let n = 0;
    for (const x of jong){ const kans = x.n === V.talent ? .5 : .2; if (n < 2 && rnd() < kans){ x.k = clamp(x.k + 1, 25, 95); n++; regels.push(`${nm(x)} grijpt zijn kans: klasse ${x.k - 1} → ${x.k}.`); } }
    if (!jong.length) regels.push('Veel jeugd heb je niet: een paar reserves vullen de gaten.');
    else if (!n) regels.push('De jonge spelers doen hun best, maar niemand springt eruit.');
  }
  // de uitslag doet iets met het vertrouwen
  const verschil = a - b;
  if (verschil > 0 && O.d >= 3){ moraal(3); speel(.1); regels.push(`Een knappe zege op een sterkere ploeg geeft vertrouwen (moraal +3).`); }
  else if (verschil < 0 && O.d <= -5 && focus === 'basis'){ moraal(-3); regels.push(`Verliezen van een zwakkere ploeg: dat zorgt voor vragen (moraal -3).`); }
  else if (verschil <= -3){ moraal(-2); regels.push('Een flinke nederlaag. Werk aan de winkel (moraal -2).'); }
  else if (verschil > 0) moraal(1);
  V.uit.push({n:O.n, a, b, focus});
  return regels.join(' ');
}
// Klaar: de ingespeeldheid vastzetten voor de eerste weken, een stukje in de krant
function afronden(){
  const T0 = S.trainer, V = T0.voorb, c = CLUBS[T0.club], w = Math.round(clamp(V.w || 0, -.5, 2) * 10) / 10;
  T0.ingespeeld = {jaar:S.jaar, w};
  const uitslagen = V.uit.map(u => `${u.a}-${u.b} tegen ${u.n}`).join(' en ');
  const naam = T0.o23 ? `de O23 van ${c.n}` : c.n;
  krantMelding(`Voorbereiding ${naam} zit erop`, `Na ${V.kamp === 'thuis' ? 'een trainingskamp op het eigen complex' : `een trainingskamp in ${V.land}`} speelde ${naam} ${uitslagen}. ${w >= 1 ? 'De ploeg lijkt klaar voor het seizoen.' : w > .3 ? 'Er is nog werk aan de winkel.' : 'De trainer heeft nog een hoop werk te doen.'}`, KRANTEN[clamp(c.t, 0, KRANTEN.length - 1)]);
  return `De voorbereiding zit erop. Ingespeeld: ${teken(w)} teamkracht in de eerste competitieweek, daarna steeds minder.`;
}
