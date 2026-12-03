import { S, tmp } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { CLUBS, LAAGSTE, clubNaam, divClubs } from '../../data/gegevens.js';
import { LAND_DATA, SPEEL_LANDEN, thuisLand } from '../../data/landen.js';
import { POS_NAAM, VOORL, landNaam, selectie } from '../competitie/spelers.js';
import { metVoorletter } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { herschik, noteerDeal } from '../transfers/markt.js';
import { mijnSel, pasToe, refKracht } from './ploeg.js';
import { MAX_SEL, herbereken, magKopen, prijs, vensterOpen } from './transfers.js';
import { spelerFoto, stafKosten } from './loopbaan.js';

/* ===================== Trainer: scouts (een gewone scout en een jeugdscout) ===================== */
// Je neemt een scout in dienst (beter = duurder) en geeft een opdracht: welke positie, welk land, hoe oud, hoe duur.
// Elke paar weken komt hij met een rapport: 2-3 spelers die passen. Hoe beter de scout, hoe preciezer zijn inschatting
// (de echte klasse zie je pas als de speler bij je is). Kopen kan als het transfervenster open is.
// Spelers uit je eigen land zijn echte spelers van een club hier; uit het buitenland komen ze van een club daar.

export const SCOUT_SOORT = {
  senior:{n:'Scout', d:'Zoekt spelers voor je eerste elftal: klaar om nu te spelen.'},
  jeugd:{n:'Jeugdscout', d:'Zoekt talenten van 16 tot 19 jaar: nu nog niet zo goed, maar met veel groeipotentie.'},
};
export const SCOUT_NIVEAU = [
  {q:1, n:'Beginnend', f:.4, d:'Goedkoop, maar zijn inschattingen kunnen er flink naast zitten.'},
  {q:2, n:'Ervaren', f:1, d:'Een betrouwbare inschatting en een goed netwerk.'},
  {q:3, n:'Topscout', f:2.2, d:'Ziet bijna precies hoe goed een speler is, en vindt vaker parels.'},
];
// Landen waar je kunt laten scouten: de speellanden en een paar voetballanden daarbuiten (met hun niveau)
export const SCOUT_LANDEN = [...SPEEL_LANDEN, 'Brazilië', 'Argentinië', 'Kroatië', 'Servië', 'Nigeria', 'Marokko', 'Japan'];
const NIVEAU = {Engeland:6, Spanje:5, Duitsland:4, Italië:4, Frankrijk:4, Brazilië:4, Argentinië:3, Portugal:2, Nederland:1, België:1, Kroatië:1, Turkije:0, Mexico:-1,
  'Verenigde Staten':-1, Denemarken:-1, Zwitserland:-1, Servië:-1, Japan:-1, Marokko:-2, Griekenland:-2, Tsjechië:-2, Nigeria:-2, Polen:-3, Noorwegen:-3};
const VER_NAMEN = {
  Brazilië:['Silva','Souza','Oliveira','Lima','Pereira','Costa','Rodrigues','Almeida','Nascimento','Carvalho','Barbosa','Ribeiro','Moura','Teixeira','Cardoso','Araújo'],
  Argentinië:['González','Rodríguez','Fernández','López','Martínez','Romero','Sosa','Álvarez','Acosta','Benítez','Medina','Herrera','Aguirre','Giménez','Molina','Paredes'],
  Kroatië:['Horvat','Kovačević','Babić','Marić','Jurić','Novak','Knežević','Vuković','Perić','Matić','Pavlović','Brozović','Kramarić','Šimić','Vlašić','Perišić'],
  Servië:['Jovanović','Petrović','Nikolić','Marković','Đorđević','Stojanović','Ilić','Pavlović','Milošević','Stanković','Lukić','Tadić','Mitrović','Živković','Gudelj','Racić'],
  Nigeria:['Okafor','Adeyemi','Okonkwo','Eze','Nwosu','Balogun','Olawale','Chukwu','Ighalo','Iwobi','Ndidi','Osimhen','Lookman','Aribo','Onuachu','Ajayi'],
  Marokko:['El Amrani','Benali','Ziyech','Hakimi','Amrabat','Boufal','En-Nesyri','Saiss','Ounahi','Aguerd','Mazraoui','Bounou','Idrissi','Tahiri','Ouali','Chaib'],
  Japan:['Sato','Suzuki','Takahashi','Tanaka','Watanabe','Ito','Yamamoto','Nakamura','Kobayashi','Kato','Yoshida','Kubo','Mitoma','Endo','Minamino','Tomiyasu'],
};
const VER_CLUBS = {
  Brazilië:['EC Litoral', 'SC Planalto', 'Atlético Serrano', 'CR Baía Azul', 'Grêmio Pampa', 'Sertão FC'],
  Argentinië:['CA Pampa Norte', 'Racing del Río', 'Estudiantes del Sur', 'Club Andino', 'Deportivo Plata', 'Atlético Gaucho'],
  Kroatië:['NK Jadran', 'HNK Dalmacija', 'NK Sava', 'GNK Zagorje'], Servië:['FK Dunav', 'FK Šumadija', 'FK Morava', 'OFK Vojvodina Sever'],
  Nigeria:['Lagos Stars FC', 'Niger Delta United', 'Kano Pillars Noord', 'Enugu Rangers Oost'], Marokko:['Raja Atlas', 'Wydad Sahel', 'FUS Rif', 'Moghreb Souss'],
  Japan:['Kanto Rising', 'Kansai Blue Waves', 'Hokkaido Snow FC', 'Kyushu Volcano'],
};
const naamUit = (land, bezet, jeugd) => { if (!VER_NAMEN[land]) return landNaam(land, bezet, jeugd); const l = VER_NAMEN[land].filter(n => !bezet.includes(n)); return pick(l.length ? l : VER_NAMEN[land]); };
const clubUit = land => VER_CLUBS[land] ? pick(VER_CLUBS[land]) : land === 'Nederland' ? 'een Nederlandse club' : clubNaam(pick((LAND_DATA[land] || {}).clubs || ['FC Onbekend']));
const T = () => S.trainer;
export const scouts = () => (T().scouts = T().scouts || {});
export const scoutRapporten = () => (T().scoutRap = T().scoutRap || []);
export const scoutPrijs = q => Math.max(5000, Math.round(stafKosten() * SCOUT_NIVEAU[q - 1].f * .6 / 1000) * 1000);
const SCOUT_NAMEN = ['Henk', 'Ricardo', 'Mehmet', 'Pieter', 'Jürgen', 'Luis', 'Dimitri', 'Kofi', 'Sven', 'Marco', 'Youssef', 'Tom'];

// Een scout in dienst nemen (de kosten gaan van je transferbudget af, per seizoen)
export function neemScout(soort, q){
  const T0 = T(), sc = scouts(), kost = scoutPrijs(q);
  if (T0.o23) return 'Bij de O23 regelt de club het scouten.';
  if (sc[soort]) return `Je hebt al een ${SCOUT_SOORT[soort].n.toLowerCase()}.`;
  if (kost > (T0.budget || 0)) return `Daar is geen budget voor (${geldTxt(kost)} per seizoen).`;
  T0.budget -= kost;
  sc[soort] = {naam:`${pick(SCOUT_NAMEN)} ${landNaam(pick(SCOUT_LANDEN.filter(l => !VER_NAMEN[l])), [], false)}`, q, betaald:S.jaar, opdracht:null, weken:0};
  return `${sc[soort].naam} is je nieuwe ${SCOUT_SOORT[soort].n.toLowerCase()} (${SCOUT_NIVEAU[q - 1].n.toLowerCase()}, ${geldTxt(kost)} per seizoen). Geef hem een opdracht.`;
}
export function ontslaScout(soort){ const sc = scouts(), s = sc[soort]; if (!s) return null; delete sc[soort]; return `${s.naam} vertrekt.`; }
// De opdracht: {pos ('alle'|K|V|M|A), land, lft (max leeftijd, alleen de gewone scout), prijs (max, 0 = maakt niet uit)}
export function zetOpdracht(soort, o){
  const s = scouts()[soort]; if (!s) return;
  s.opdracht = {pos:'alle', land:thuisLand(), lft:0, prijs:0, ...(s.opdracht || {}), ...o}; s.weken = 0;
}
export const duurVan = (s) => Math.max(2, 4 - s.q + (s.opdracht && s.opdracht.land !== thuisLand() ? 1 : 0)); // (weken per rapport)

// Elke week (trainer/prive.js): de scouts werken aan hun opdracht; is er een rapport, dan hoor je dat
export function scoutWeek(){
  const T0 = T(); if (!T0 || T0.o23 || !T0.scouts) return;
  for (const [soort, s] of Object.entries(T0.scouts)){
    if (s.betaald !== S.jaar){ const kost = scoutPrijs(s.q); // een nieuw seizoen: opnieuw betalen, of hij vertrekt
      if ((T0.budget || 0) >= kost){ T0.budget -= kost; s.betaald = S.jaar; } else { delete T0.scouts[soort]; S.week.tekst.push(`Er is geen budget meer voor ${s.naam}. Je ${SCOUT_SOORT[soort].n.toLowerCase()} vertrekt.`); continue; } }
    if (!s.opdracht) continue;
    if (++s.weken < duurVan(s)) continue;
    s.weken = 0;
    const nieuw = zoek(soort, s);
    const R = scoutRapporten(); R.unshift(...nieuw); while (R.length > 14) R.pop();
    S.week.tekst.push(nieuw.length ? `📋 ${s.naam} (${SCOUT_SOORT[soort].n.toLowerCase()}) stuurt een rapport uit ${s.opdracht.land}: ${nieuw.map(x => `${x.v}. ${x.n} (${POS_NAAM[x.pos].toLowerCase()}, ${x.lft})`).join(', ')}. Kijk bij Transfers.`
      : `📋 ${s.naam} vond in ${s.opdracht.land} niemand die aan je wensen voldoet. Misschien is je opdracht te streng?`);
  }
}
// Het zoeken: 2-3 spelers die passen (eigen land: echte spelers van clubs hier; buitenland: van een club daar)
export function zoek(soort, s){
  const T0 = T(), o = s.opdracht, ref = Math.round(refKracht()), jeugd = soort === 'jeugd', thuis = o.land === thuisLand(), bezet = mijnSel().map(x => x.n);
  const R = scoutRapporten(), uit = [], aantal = randInt(2, 3) + (s.q === 3 && rnd() < .4 ? 1 : 0);
  const posOk = p => o.pos === 'alle' || o.pos === p;
  const past = x => posOk(x.pos) && (!o.lft || x.lft <= o.lft) && (!o.prijs || x.prijs <= o.prijs) && !bezet.includes(x.n) && !R.some(r => r.n === x.n && r.v === x.v);
  if (thuis && !jeugd){ // echte spelers in je eigen land, rond jouw niveau (jeugd: jong en met potentie)
    const t = CLUBS[T0.club].t, clubs = [t - 1, t, t + 1, t + 2].filter(x => x >= 1 && x <= LAAGSTE).flatMap(x => divClubs(x)).filter(i => i !== T0.club);
    const kand = clubs.flatMap(i => selectie(i).map(x => ({x, van:i}))).filter(({x}) => jeugd ? (x.lft || 25) <= 19 : x.k >= ref - 7 && x.k <= ref + 10)
      .map(({x, van}) => ({x, van, prijs:Math.round(prijs(x) * (x.basis ? 1.15 : 1) / 1000) * 1000})).filter(m => past({...m.x, prijs:m.prijs}));
    for (let i = 0; i < aantal && kand.length; i++){
      const {x, van, prijs:pr} = kand.splice(Math.floor(rnd() * kand.length), 1)[0];
      if (jeugd && x.pot == null) x.pot = clamp(x.k + randInt(6, 22), x.k, 95);
      uit.push(rapport(s, soort, {v:x.v, n:x.n, pos:x.pos, k:x.k, lft:x.lft || 18, pot:x.pot, land:o.land, club:CLUBS[van].n, van, prijs:pr}));
    }
    return uit;
  }
  // buitenland: een speler van een club daar, met het niveau van dat land
  const lvl = NIVEAU[o.land] ?? 0;
  for (let i = 0, poging = 0; i < aantal && poging < 40; poging++){
    const pos = o.pos === 'alle' ? pick(['K', 'V', 'V', 'M', 'M', 'M', 'A', 'A']) : o.pos;
    const lft = jeugd ? randInt(16, 19) : randInt(o.lft ? Math.min(20, o.lft) : 20, o.lft || 32);
    const k = jeugd ? clamp(ref - randInt(8, 16) + Math.round(lvl / 2), 35, 85) : clamp(ref + randInt(-5, 7) + Math.round(lvl / 2) + (s.q === 3 && rnd() < .3 ? 3 : 0), 35, 92);
    const pot = jeugd ? clamp(k + randInt(8, 18) + lvl + s.q * 2, k + 4, 95) : null;
    const x = {v:pick(VOORL), n:naamUit(o.land, bezet, jeugd), pos, k, lft, pot, land:o.land, club:thuis ? `de jeugd van ${CLUBS[pick(divClubs(Math.min(LAAGSTE, CLUBS[T0.club].t + randInt(0, 1))).filter(i => i !== T0.club))].n}` : clubUit(o.land)};
    x.prijs = Math.round(prijs(x) * (1 + lvl / 20) * (jeugd ? 1.3 : 1) / 1000) * 1000;
    if (!past(x)) continue;
    uit.push(rapport(s, soort, x)); i++;
  }
  return uit;
}
// Wat de scout ervan maakt: een inschatting (bandbreedte) van de klasse (en bij jeugd de potentie), en een korte typering
function rapport(s, soort, x){
  const marge = [0, 6, 3, 1][s.q], fout = randInt(-marge, marge), mid = x.k + Math.round(fout / 2);
  const r = {...x, id:`${S.jaar}-${S.weekNr || 0}-${x.n}-${randInt(0, 9999)}`, soort, scout:s.naam, wk:S.weekNr || 0, kLo:clamp(mid - marge, 25, 99), kHi:clamp(mid + marge, 25, 99)};
  if (x.pot != null){ const pf = randInt(-marge - 2, marge + 2); r.pLo = clamp(x.pot + pf - marge - 2, x.k, 99); r.pHi = clamp(x.pot + pf + marge + 2, r.pLo, 99); }
  r.typering = pick(soort === 'jeugd'
    ? ['Een enorm talent, als hij goed begeleid wordt.', 'Snel, brutaal en technisch. Moet nog sterker worden.', 'Speelt al met de rust van een routinier.', 'Ruwe diamant: nog veel te leren, maar wat een potentie.', 'Werkt harder dan wie dan ook op het trainingsveld.']
    : ['Direct klaar voor jouw basiself.', 'Ervaren en betrouwbaar. Geen spektakel, wel constant.', 'Een leider in de kleedkamer.', 'Technisch sterk, soms wat wisselvallig.', 'Een harde werker die het team beter maakt.', 'Snel en explosief, gevaarlijk in de omschakeling.']);
  return r;
}
export function verwijderRapport(id){ const R = scoutRapporten(), i = R.findIndex(r => r.id === id); if (i >= 0) R.splice(i, 1); }
// Een gescoute speler kopen (alleen als het transfervenster open is)
export function koopGescout(id){
  const T0 = T(), R = scoutRapporten(), r = R.find(x => x.id === id), sel = mijnSel(); if (!r) return null;
  if (!vensterOpen()) return 'Het transfervenster is dicht. Je kunt hem kopen als het weer open is.';
  if (sel.length >= MAX_SEL) return `Je selectie is vol (${MAX_SEL} spelers). Verkoop eerst iemand.`;
  const som = r.tegenbod || r.prijs, mag = magKopen(som); if (mag) return mag;
  if (som > T0.budget) return `Daar heb je het budget niet voor (${geldTxt(T0.budget)} over).`;
  // Wil hij komen? Een sterke club en een goede naam helpen; een jong talent komt graag als hij speeltijd ziet
  const lvl = NIVEAU[r.land] ?? 0, mijnLvl = NIVEAU[thuisLand()] ?? 0;
  const kans = r.tegenbod ? .95 : clamp(.6 + (T0.rep - 50) / 200 + (CLUBS[T0.club].s - r.k) / 40 - Math.max(0, lvl - mijnLvl) * .05 + (r.soort === 'jeugd' ? .1 : 0), .1, .9);
  if (rnd() >= kans){
    if (r.tegenbod){ verwijderRapport(id); return `${r.club} trekt zich terug. ${metVoorletter(r)} blijft waar hij is.`; }
    r.tegenbod = Math.round(r.prijs * 1.2 / 1000) * 1000; return `${r.club} wil ${metVoorletter(r)} niet voor ${geldTxt(r.prijs)} kwijt. Ze vragen ${geldTxt(r.tegenbod)}.`;
  }
  const voor = refKracht(); let x;
  if (r.van != null){ // een echte speler uit je eigen land: weg bij zijn club
    const selV = selectie(r.van), y = selV.find(z => z.n === r.n && z.v === r.v);
    if (!y){ verwijderRapport(id); return `${metVoorletter(r)} is al naar een andere club.`; }
    selV.splice(selV.indexOf(y), 1); herschik(selectie(r.van)); noteerDeal(r.van, T0.club, y, 'trainer', {som});
    x = {...y};
  } else x = {v:r.v, n:sel.some(z => z.n === r.n) ? r.n + ' jr.' : r.n, pos:r.pos, k:r.k, lft:r.lft, g:0, a:0, land:r.land};
  Object.assign(x, {basis:false, fit:100, bles:0, bT:0, nieuwWeek:S.weekNr || 0, gekochtSz:S.jaar, gescout:true});
  if (r.soort === 'jeugd'){ x.jeugd = true; x.pot = r.pot ?? clamp(r.k + 12, r.k, 95); x.plafond = x.pot; }
  sel.push(x); T0.gekochtVenster = (T0.gekochtVenster || 0) + 1;
  T0.budget -= som; T0.sz.saldo -= som; T0.sz.gekocht.push(x.k);
  herbereken(voor); pasToe(); verwijderRapport(id);
  krantMelding(`${CLUBS[T0.club].n} haalt ${r.soort === 'jeugd' ? 'talent ' : ''}${metVoorletter(x)} uit ${r.land}`, `De ${POS_NAAM[x.pos].toLowerCase()} (${x.lft}) komt over van ${r.club} voor ${geldTxt(som)}. Gescout door ${r.scout}. Trainer ${S.sp.naam}: "We volgen hem al een tijdje."`, undefined, spelerFoto(x, T0.club));
  tmp.presentatie = {n:x.n, som, van:r.club}; // (de presentatie in het stadion: core/ui.js)
  return `Gelukt! ${metVoorletter(x)} komt voor ${geldTxt(som)} van ${r.club}. Zijn echte klasse: ${x.k}${r.kLo != null ? ` (je scout schatte ${r.kLo}-${r.kHi})` : ''}.`;
}
