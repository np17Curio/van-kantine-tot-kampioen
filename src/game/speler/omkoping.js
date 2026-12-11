import { S, club, mod, seizoenLabel } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { ik } from '../../core/geslacht.js';
import { AANTAL_RONDES, CLUBS } from '../../data/gegevens.js';
import { KRANTEN } from '../media/nieuws.js';
import { krantMelding } from '../media/roddel.js';
import { stuurBericht } from '../telefoon.js';
import { fixture } from '../competitie/competitie.js';
import { statusPunten } from './status.js';
import { modFans } from '../wedstrijd/fans-pers.js';
import { sorteerEv } from '../wedstrijd/wedstrijd.js';

/* ===================== Omkoping en matchfixing ===================== */
// Heel af en toe benadert een vreemde je: een gele kaart pakken, een penalty veroorzaken of een wedstrijd verliezen.
// Weigeren, melden of ja zeggen. Ja = de volgende week moet je het doen (of terugkrabbelen: dan zijn ze boos).
// Daarna blijft het een geheim dat kan uitlekken: onderzoek door de bond, een lange schorsing, boete, ontbinding.
// S.sp.omkoping = {laatste, deal, keer, laatsteFix, verdiend, onderzoek, gehoord, dreiging, chantage, lek, gemeld, betrapt, naTekst}

const VAN = 'Onbekend nummer';
export const omkoping = () => {
  const sp = S.sp;
  const o = sp.omkoping || (sp.omkoping = {});
  for (const [k, v] of [['laatste', -99], ['keer', 0], ['verdiend', 0], ['onderzoek', 0], ['chantage', 0], ['gemeld', 0]]) if (o[k] == null) o[k] = v;
  return o;
};
const krantBron = () => KRANTEN[clamp(club().t ?? 1, 0, 2)] || KRANTEN[2];
const r1000 = x => Math.round(x / 1000) * 1000;

// Wat ze bieden: hoe groter de daad, hoe meer geld (en altijd genoeg om je te verleiden)
export const SOORTEN = {
  geel:      {f:.03, min:2500},
  penalty:   {f:.12, min:10000},
  verliezen: {f:.4,  min:30000},
};
export function omkoopBedrag(soort){
  const s = SOORTEN[soort], sal = S.sp.salaris || 0;
  return r1000(Math.max(s.min, sal * s.f) * (.85 + rnd() * .3));
}
const watTekst = d => d.soort === 'geel' ? `een gele kaart pakken in minuut ${d.min}` : d.soort === 'penalty' ? 'een penalty veroorzaken' : 'de wedstrijd verliezen';

/* ---------- De kans dat iemand je benadert ---------- */
export function benaderKans(){
  const sp = S.sp, o = omkoping();
  if (o.betrapt || o.deal || sp.clubloos || sp.o23 || (sp.leeftijd || 0) < 18) return 0;
  if ((S.weekNr || 0) - o.laatste < 40 || (S.ronde || 0) >= AANTAL_RONDES - 2) return 0;
  let k = .004;
  if ((sp.geld || 0) < 10000) k *= 2;                       // weinig geld
  const v = sp.verl; if (v && (v.keer >= 3 || v.netto < -20000)) k *= 1.7; // gokken
  if ((club().t ?? 1) >= 2) k *= 1.5;                       // lagere league
  if (o.gemeld) k *= .5;                                    // je staat bekend als iemand die het meldt
  return k;
}

/* ---------- Elke week (game/week.js) ---------- */
export function omkopingWeek(eerste){
  const sp = S && S.sp; if (eerste || !sp || (S.trainer && !S.trainer.gestopt)) return;
  const o = omkoping(), w = S.week;
  if (o.naTekst && w){ w.tekst.push(o.naTekst); o.naTekst = null; }
  if (o.onderzoek > 0) o.onderzoek--;
  if (o.dreiging) o.dreiging.over--;
  if (o.lek > 0) o.lek--;
  if (S.wachtEv) return;
  const nr = S.weekNr || 0;
  // 1. Je zei ja: deze week is het zover
  if (o.deal && o.deal.status === 'akkoord' && !sp.clubloos && fixture(S.ronde)){ S.wachtEv = zoverEvent(o.deal); return; }
  // 2. Het komt uit
  if (o.keer > 0 && !o.betrapt){
    const sinds = nr - (o.laatsteFix ?? nr);
    const k = .0015 * o.keer * Math.max(.25, 1 - sinds / 200) + (o.onderzoek > 0 ? .03 + .01 * o.keer : 0);
    if (o.lek === 0 || rnd() < k){ o.lek = null; S.wachtEv = betraptEvent(false); return; }
    // 3. Een onderzoek loopt: de bond wil je spreken
    if (o.onderzoek > 0 && !o.gehoord && rnd() < .25){ o.gehoord = true; S.wachtEv = hoorzittingEvent(); return; }
  }
  // 4. Dreigementen
  if (o.dreiging && o.dreiging.over <= 0){ const z = o.dreiging.zwaar; o.dreiging = null; S.wachtEv = dreigEvent(z); return; }
  // 5. Chantage: ze hebben iets op je
  if (o.keer > 0 && !o.betrapt && !o.deal && o.chantage < 2 && !sp.clubloos && nr - (o.laatsteFix ?? nr) > 6 && rnd() < .004 * o.keer){ o.chantage++; S.wachtEv = chantageEvent(); return; }
  // 6. Een vreemde benadert je
  if (rnd() < benaderKans()){ o.laatste = nr; S.wachtEv = benaderEvent(); }
}

/* ---------- De benadering ---------- */
function nieuweDeal(soort, factor = 1){
  const bedrag = r1000(omkoopBedrag(soort) * factor);
  return {soort, bedrag, voorschot:r1000(bedrag * .3), min:randInt(12, 78), status:'akkoord', wacht:0};
}
export function benaderEvent(){
  const sp = S.sp, o = omkoping(), soort = pick(['geel', 'geel', 'geel', 'geel', 'geel', 'penalty', 'penalty', 'penalty', 'verliezen', 'verliezen']);
  const d = nieuweDeal(soort), prof = (club().t ?? 1) <= 2;
  const telefoon = rnd() < .5;
  const voorstel = `"${d.soort === 'geel' ? `Volgende week, minuut ${d.min}. Een gele kaart. Meer niet.` : d.soort === 'penalty' ? 'Volgende week. Eén domme overtreding in de zestien. Meer niet.' : 'Volgende week. Jullie verliezen. Hoe, dat maakt ons niet uit.'} ${geldTxt(d.bedrag)}, contant. ${geldTxt(d.voorschot)} vooraf."`;
  const tekst = telefoon
    ? `Een appje van een onbekend nummer. "Wij hebben een voorstel voor je. Niemand hoeft het te weten." Even later nog een: ${voorstel}`
    : prof
      ? `In de hotellobby voor een uitwedstrijd gaat een man in een donker pak naast je zitten. Hij kijkt niet naar je. ${voorstel}`
      : `Na de training staat er een man bij de kantine die je nog nooit hebt gezien. Hij loopt met je mee naar je auto. ${voorstel}`;
  if (telefoon) stuurBericht({van:VAN, tekst:'Wij hebben een voorstel voor je. Niemand hoeft het te weten. 🤫', soort:'overig', icoon:'❓'});
  return {soort:'prive', beeld:telefoon ? 'berichten' : undefined, tekst, opts:[
    {sim:true, l:'Weigeren', f(){ mod('moraal', -1);
      return telefoon ? 'Je blokkeert het nummer. Je handen trillen een beetje.' : 'Je schudt je hoofd en loopt weg. Je kijkt niet om, maar je hart bonst.'; }},
    {l:'Weigeren en melden bij de bond', f(){
      o.gemeld++; mod('rep', 4); mod('vert', 3); mod('moraal', 2); statusPunten(2);
      S.car.hist.push(`${seizoenLabel()}: omkooppoging gemeld bij de bond`);
      krantMelding(`${sp.naam} meldt omkooppoging`, `${sp.naam} is benaderd om een wedstrijd te beïnvloeden en stapte direct naar de bond. "Dit hoort niet bij voetbal." De bond prijst ${ik.zijn} eerlijkheid.`, krantBron());
      if (rnd() < .35) o.dreiging = {over:randInt(2, 6), zwaar:false};
      return 'Je vertelt alles aan de bond en de club. De voorzitter schudt je de hand. Maar ergens zit iemand die dit niet leuk vindt.'; }},
    {l:`Ja zeggen (${geldTxt(d.bedrag)})`, f(){
      o.deal = d; sp.geld = (sp.geld || 0) + d.voorschot; o.verdiend += d.voorschot;
      mod('moraal', -5); mod('focus', -6);
      stuurBericht({van:VAN, tekst:`📍 Afgesproken. ${d.soort === 'geel' ? `Minuut ${d.min}.` : d.soort === 'penalty' ? 'Eén penalty.' : 'Verliezen.'} Geen fouten. Geen woord tegen wie dan ook.`, soort:'overig', icoon:'❓'});
      return `Een envelop met ${geldTxt(d.voorschot)} verdwijnt in je tas. Je hebt ja gezegd. Volgende week moet je ${watTekst(d)}.`; }},
  ]};
}

/* ---------- Vlak voor de wedstrijd: doe je het echt? ---------- */
export function zoverEvent(d){
  const sp = S.sp, o = omkoping(), fx = fixture(S.ronde), tegen = fx && CLUBS[fx.opp] ? CLUBS[fx.opp].n : 'de tegenstander';
  return {soort:'prive', beeld:'berichten', tekst:`Een appje van het onbekende nummer: "Deze week, tegen ${tegen}. Je weet wat je moet doen." Je hebt al ${geldTxt(d.voorschot)} van ze gehad. De afspraak: ${watTekst(d)}.`, opts:[
    {sim:true, l:'Het doen', f(){ d.status = 'doen'; mod('focus', -5); mod('moraal', -3);
      return 'Je slaapt slecht. Je speelt het steeds opnieuw af in je hoofd. Zaterdag gaat het gebeuren.'; }},
    {l:'Terugkrabbelen en het voorschot terugstorten', f(){
      if ((sp.geld || 0) < d.voorschot){ d.status = 'doen'; return 'Zoveel geld heb je niet meer. Je kunt niet meer terug.'; }
      sp.geld -= d.voorschot; o.verdiend -= d.voorschot; o.deal = null; mod('moraal', 2);
      o.dreiging = {over:randInt(1, 4), zwaar:false};
      stuurBericht({van:VAN, tekst:'Dit vergeten we niet.', soort:'overig', icoon:'❓'});
      return 'Je stort het geld terug en appt dat je niet meedoet. Het blijft lang stil. Dan: "Dit vergeten we niet."'; }},
    {l:'Terugkrabbelen en het geld houden', f(){
      o.deal = null; mod('moraal', -2); mod('focus', -4);
      o.dreiging = {over:randInt(1, 3), zwaar:true};
      stuurBericht({van:VAN, tekst:'Jij denkt dat je slim bent. 🔪', soort:'overig', icoon:'❓'});
      return 'Je appt dat je niet meedoet. Het geld hou je. Het antwoord komt binnen een minuut: "Jij denkt dat je slim bent." Je doet die nacht de deur twee keer op slot.'; }},
  ]};
}

/* ---------- In de wedstrijd (wedstrijd.js startWedstrijd, na planWedstrijd) ---------- */
export function omkopingAftrap(M){
  const sp = S.sp, o = sp && sp.omkoping, d = o && o.deal;
  if (!d || !(d.status === 'doen' || d.status === 'akkoord') || M.inter || M.o23 || M.beker || M.selectie) return;
  if (!(M.rol === 'basis' || M.rol === 'invaller')) return;
  const inval = M.ev.find(e => e.type === 'inval'), start = M.rol === 'invaller' && inval ? inval.min : 1;
  const minuut = x => clamp(x, Math.min(start + 2, 88), 88);
  d.status = 'bezig'; M.omkoping = d.soort;
  if (d.soort === 'geel'){
    M.ev.push({type:'huurInfo', min:minuut(d.min), t:'Je kijkt even naar het scorebord. Het is zover. Je gaat er veel te laat in, met gestrekt been. Gele kaart. Je teamgenoten kijken je verbaasd aan.'});
  } else if (d.soort === 'penalty'){
    const m = minuut(randInt(15, 80));
    M.ev.push({type:'huurInfo', min:m, t:'Een onschuldige bal in je eigen zestien. Je duwt je tegenstander er zonder reden in de rug af. PENALTY! Je kijkt naar de grond.'});
    if (rnd() < .8) M.ev.push({type:'them', min:m, varPen:true, omgezet:true});
    else M.ev.push({type:'huurInfo', min:m, t:'De penalty gaat over! Je weet niet of je moet juichen of huilen.'});
  } else {
    // Verliezen: jij speelt slordig en een deel van de goals van je ploeg wordt een gemiste kans
    for (let i = 0; i < 2; i++){
      const m = minuut(randInt(15, 85));
      M.ev.push({type:'huurInfo', min:m, t:pick(['Je laat je man expres lopen. Niemand ziet het, behalve jij.', 'Je speelt de bal zomaar in de voeten van de tegenstander. "Wat doe je nou?!" roept de aanvoerder.', 'Je loopt net te laat in. Een halve meter. Genoeg.'])});
      if (rnd() < .85) M.ev.push({type:'them', min:m, varPen:true, omgezet:true});
    }
    for (const e of M.ev) if (e.type === 'us' && e.min > start && rnd() < .5) e.type = 'kansUs';
  }
  sorteerEv(M);
}

/* ---------- Na de wedstrijd (wedstrijd.js eindeWedstrijd, voor de cijfers) ---------- */
export function omkopingNaWedstrijd(M, speelde){
  const sp = S.sp, o = sp && sp.omkoping, d = o && o.deal; if (!d) return;
  if (d.status !== 'bezig'){
    if (d.status !== 'doen' && d.status !== 'akkoord') return;
    // Je speelde niet: dan de volgende keer. Twee keer niet? Dan willen ze hun geld terug
    if (++d.wacht < 2){ stuurBericht({van:VAN, tekst:'Je speelde niet. Volgende wedstrijd dan. Zelfde afspraak.', soort:'overig', icoon:'❓'}); return; }
    const terug = Math.min(d.voorschot, sp.geld || 0); sp.geld -= terug; o.verdiend -= terug; o.deal = null;
    stuurBericht({van:VAN, tekst:'Laat maar. We hebben ons geld teruggehaald. Volgende keer wel.', soort:'overig', icoon:'❓'});
    o.naTekst = `De mannen van het onbekende nummer hebben hun voorschot teruggehaald: ${geldTxt(terug)} van je rekening, je weet niet eens hoe.`;
    return;
  }
  o.deal = null;
  if (d.soort === 'geel'){ if (!M.geel && !M.rood) M.geel = true; M.cijfer -= .3; }
  else if (d.soort === 'penalty') M.cijfer -= 1;
  else M.cijfer -= 1.5;
  const gelukt = d.soort !== 'verliezen' || M.us < M.them;
  o.keer++; o.laatsteFix = S.weekNr || 0;
  mod('moraal', -6); mod('focus', -8);
  if (gelukt){
    const rest = d.bedrag - d.voorschot; sp.geld = (sp.geld || 0) + rest; o.verdiend += rest;
    stuurBericht({van:VAN, tekst:'✅ Netjes. De rest ligt klaar. Wij spreken elkaar nog.', soort:'overig', icoon:'❓'});
    o.naTekst = `Er ligt een envelop in je brievenbus: ${geldTxt(rest)}. Je telt het niet eens. Je wilt er niet naar kijken.`;
  } else {
    o.dreiging = {over:randInt(1, 3), zwaar:true};
    stuurBericht({van:VAN, tekst:'Jullie wonnen. Dat was niet de afspraak.', soort:'overig', icoon:'❓'});
    o.naTekst = 'Jullie wonnen toch. Je teamgenoten juichen, jij niet. De rest van het geld komt niet, en dat is nog het minste probleem.';
  }
  // Rare gokpatronen vallen op: de bond start een onderzoek
  if (rnd() < (d.soort === 'verliezen' ? .45 : d.soort === 'penalty' ? .3 : .15)){
    o.onderzoek = randInt(6, 15); o.gehoord = false;
    krantMelding('Bond onderzoekt verdachte gokpatronen', `Bij een wedstrijd van ${club().n} werd opvallend veel gegokt op ${d.soort === 'geel' ? 'een gele kaart' : d.soort === 'penalty' ? 'een penalty' : 'een nederlaag'}. De bond is een onderzoek gestart.`, krantBron());
  }
}

/* ---------- De bond wil je spreken ---------- */
export function hoorzittingEvent(){
  return {soort:'prive', tekst:'Een brief van de bond: je wordt uitgenodigd voor een gesprek over "een wedstrijd met opvallende gokpatronen". Je advocaat zegt dat je niets hoeft te zeggen.', opts:[
    {sim:true, l:'Alles ontkennen', f(){ mod('focus', -6); mod('moraal', -3);
      if (rnd() < .3){ S.volgEv = betraptEvent(false); return 'De onderzoeker schuift een uitdraai van je telefoon over tafel. Je gezicht verraadt alles.'; }
      return 'Je blijft rustig en zegt dat je nergens van weet. De onderzoeker kijkt je lang aan. "We houden contact."'; }},
    {l:'Opbiechten', f(){ S.volgEv = betraptEvent(true); return 'Je kunt het niet meer. Je vertelt alles: de man, het geld, de wedstrijd.'; }},
  ]};
}

/* ---------- Dreigementen ---------- */
export function dreigEvent(zwaar){
  const sp = S.sp, o = omkoping();
  const beveiliging = r1000(Math.max(5000, (sp.salaris || 0) * .03));
  let tekst;
  if (zwaar){
    const weg = r1000(Math.min((sp.geld || 0) * .05, 25000));
    sp.geld = Math.max(0, (sp.geld || 0) - weg); mod('moraal', -10); mod('focus', -8);
    tekst = `Je komt thuis. De voordeur staat open. Laden open, kasten leeg${weg ? `, ${geldTxt(weg)} aan spullen weg` : ''}. Op je kussen ligt een foto van jou op de training. Op de achterkant: "We vergeten niks."`;
  } else {
    mod('focus', -5);
    tekst = 'Een appje van een onbekend nummer. Een foto van je voordeur, genomen vanaf de overkant. "Verklikker. We weten waar je woont."';
    stuurBericht({van:VAN, tekst:'Verklikker. We weten waar je woont. 📸', soort:'overig', icoon:'❓'});
  }
  return {soort:'prive', beeld:zwaar ? undefined : 'berichten', tekst, opts:[
    {sim:true, l:'Aangifte doen bij de politie', f(){ mod('moraal', -2);
      if (rnd() < .3){ o.dreiging = {over:randInt(4, 10), zwaar:false}; return 'De politie neemt het op. "We rijden vaker langs." Het voelt niet veilig.'; }
      return 'De politie neemt het serieus en houdt je huis in de gaten. Na een paar weken wordt het stil.'; }},
    {l:`Beveiliging inhuren (${geldTxt(beveiliging)})`, f(){
      if ((sp.geld || 0) < beveiliging) return 'Zoveel geld heb je niet.';
      sp.geld -= beveiliging; mod('moraal', 3);
      return 'Camera\'s, een alarm en een man in een auto voor de deur. Je slaapt eindelijk weer.'; }},
    {l:'Niks doen en hopen dat het overwaait', f(){ mod('focus', -4);
      if (rnd() < .4) o.dreiging = {over:randInt(3, 8), zwaar:zwaar && rnd() < .5};
      return 'Je doet alsof er niks is gebeurd. Maar bij elke auto die langzaam langs je huis rijdt, kijk je op.'; }},
  ]};
}

/* ---------- Chantage: nog één keer ---------- */
export function chantageEvent(){
  const sp = S.sp, o = omkoping();
  return {soort:'prive', beeld:'berichten', tekst:'Het onbekende nummer is terug. Een geluidsopname: jouw stem, jullie afspraak. "Nog één keer. Volgende week. Anders krijgt de bond dit."', opts:[
    {l:'Nog één keer meedoen', f(){
      o.deal = nieuweDeal(pick(['penalty', 'verliezen']), .5); sp.geld = (sp.geld || 0) + o.deal.voorschot; o.verdiend += o.deal.voorschot;
      mod('moraal', -6);
      return `Je zegt ja. Wat moet je anders? Volgende week moet je ${watTekst(o.deal)}. Je weet: dit wordt nooit de laatste keer.`; }},
    {sim:true, l:'Weigeren', f(){ mod('focus', -4);
      if (rnd() < .5){ o.lek = randInt(1, 4); return '"Jouw keuze," staat er. Daarna niks meer. Dat is erger dan een dreigement.'; }
      return 'Je hoort niks meer. Misschien bluften ze. Misschien niet.'; }},
    {l:'Zelf naar de bond stappen en alles opbiechten', f(){ S.volgEv = betraptEvent(true); return 'Je bent het zat om bang te zijn. Je belt de bond en vertelt alles.'; }},
  ]};
}

/* ---------- Het komt uit ---------- */
export function betraptEvent(zelf){
  const sp = S.sp, o = omkoping(), oud = club();
  const tekst = zelf
    ? `Je hebt alles opgebiecht. De bond start een tuchtzaak tegen je. Je advocaat zegt dat eerlijkheid helpt, maar dat dit hoe dan ook groot nieuws wordt.`
    : `Om zeven uur 's ochtends staat de bond met de politie aan de deur. Ze hebben berichten, bankafschriften en een getuige. Jij hebt wedstrijden gemanipuleerd${o.keer > 1 ? `, ${o.keer} keer` : ''}. Binnen een uur staat het overal.`;
  const straf = () => {
    o.betrapt = true; o.deal = null; o.onderzoek = 0; o.lek = null; o.dreiging = null;
    const f = zelf ? .6 : 1;
    const wed = Math.round(clamp(8 + o.keer * 6, 8, 30) * f);
    const boete = Math.min(sp.geld || 0, r1000(Math.max(10000, o.verdiend * 2, (sp.salaris || 0) * .25) * f));
    sp.geschorst = (sp.geschorst || 0) + wed; sp.geld = Math.max(0, (sp.geld || 0) - boete);
    mod('rep', zelf ? -15 : -25); mod('moraal', -20); mod('focus', -15); modFans(zelf ? -20 : -35); statusPunten(-10);
    const weg = (sp.sponsors || []).map(x => x.merk); sp.sponsors = [];
    S.car.hist.push(`${seizoenLabel()}: ${wed} wedstrijden geschorst wegens matchfixing`);
    krantMelding(zelf ? `${sp.naam} bekent matchfixing` : `SCHANDAAL: ${sp.naam} betrapt op matchfixing`,
      `${sp.naam} krijgt een schorsing van ${wed} wedstrijden en een boete van ${geldTxt(boete)}. ${zelf ? `"Ik schaam me kapot," zegt ${ik.hij}.` : `Het voetbal is geschokt.`}${weg.length ? ` Sponsors ${weg.join(', ')} trekken zich terug.` : ''}`, krantBron());
    let t = `Je bent ${wed} wedstrijden geschorst en krijgt een boete van ${geldTxt(boete)}.${weg.length ? ` Al je sponsors stoppen: ${weg.join(', ')}.` : ''}`;
    // De club: bij huur of in de jeugd geen ontbinding; als je het zelf opbiecht soms een tweede kans
    if (!sp.huur && !sp.o23 && !sp.clubloos && (!zelf || rnd() < .5)){
      S.car.hist.push(`${seizoenLabel()}: contract ontbonden door ${oud.n} wegens matchfixing`);
      sp.ontbonden = true; sp.imago = 80; sp.contract = 0; sp.salaris = Math.round((sp.salaris || 0) * .1);
      S.naVenster = true;
      t += ` ${oud.n} ontbindt je contract met directe ingang.`;
    } else if (!sp.clubloos) t += ` ${oud.n} houdt je, maar je zit voorlopig alleen op de tribune.`;
    return t;
  };
  return {soort:'prive', tekst, opts:[
    {sim:true, l:'Publiek je excuses aanbieden', f(){ const t = straf(); mod('rep', 4); mod('moraal', -3);
      return `${t} Op de persconferentie kijk je in de camera's en zeg je sorry. Sommige fans waarderen het. De meesten niet.`; }},
    {l:'Blijven ontkennen', f(){ const t = straf(); mod('rep', -5); modFans(-5);
      return `${t} Je blijft volhouden dat je onschuldig bent. Niemand gelooft je.`; }},
  ]};
}
