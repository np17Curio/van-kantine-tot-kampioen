import { S } from '../../core/state.js';
import { AANTAL_RONDES } from '../../data/gegevens.js';

/* ===================== Datehistorie ===================== */
// Elke date die je hebt (een eerste date als single, een avond uit met je partner, een stiekeme afspraak met een flirt)
// komt in S.sp.dates = [{wie, wat, uit, soort:'eerste'|'partner'|'stiekem', jaar, ronde}], de nieuwste achteraan (hooguit 80).
// Getoond in het Privé-tabblad: render/views/dates.js.
const MAX = 80;
export const dates = () => (S && S.sp && S.sp.dates) || [];

// De eerste zin van een uitkomsttekst (kort genoeg voor de lijst)
const kort = t => { const s = String(t || '').split(/(?<=[.!?])\s/)[0]; return s.length > 140 ? s.slice(0, 137) + '…' : s; };
// Het label van een keuze zonder de uitleg tussen haakjes ("Koffie in een rustig café (weinig risico)" → "Koffie in een rustig café")
const schoon = l => String(l || '').replace(/\s*\([^)]*\)\s*$/, '');

export function noteerDate(wie, wat, uit, soort){
  if (!S || !S.sp || !wie) return;
  const l = S.sp.dates || (S.sp.dates = []);
  l.push({wie, wat:schoon(wat), uit:kort(uit), soort, jaar:S.jaar, ronde:S.ronde});
  if (l.length > MAX) l.splice(0, l.length - MAX);
}

// Een date-event: elke keuze (behalve afzeggen) wordt na afloop in de historie gezet
export function metHistorie(ev, wie, soort, overslaan = /afzeggen/i){
  if (!ev || !ev.opts) return ev;
  for (const o of ev.opts){
    if (overslaan.test(o.l)) continue;
    const f = o.f;
    o.f = function(){ const t = f.call(this); noteerDate(wie, o.l, t, soort); return t; };
  }
  return ev;
}

/* ===================== Liefdesgeschiedenis ===================== */
// Met wie had je allemaal een relatie, een affaire of een flirt? S.sp.liefdes = [{naam, soort:'relatie'|'affaire'|'flirt',
//   start:{jaar, ronde}|null, eind:{jaar, ronde}|null (null = loopt nog), getrouwd, hoe (hoe het eindigde)}].
// liefdesBijwerken() vergelijkt elke week (en bij het tonen) je partner en je geheime contacten met de lijst: wie nieuw is
// komt erbij, wie weg is wordt afgesloten. Oude saves: je exen (sp.exen) en oude contacten (sp.flirtOud) komen er zonder datum in.
const nu = () => ({jaar:S.jaar, ronde:S.ronde});
// (hoe lang loopt het al? terugrekenen vanaf nu, voor een relatie of contact dat er al was)
const terug = w => { let jaar = S.jaar, ronde = S.ronde - (w || 0); while (ronde < 0){ jaar--; ronde += AANTAL_RONDES; } return {jaar, ronde}; };
export const wekenTussen = (a, b) => a && b && a.jaar != null && b.jaar != null ? Math.max(0, (b.jaar - a.jaar) * AANTAL_RONDES + b.ronde - a.ronde) : null;
export const liefdes = () => (S && S.sp && S.sp.liefdes) || [];
export function liefdesBijwerken(){
  const sp = S && S.sp; if (!sp) return [];
  let l = sp.liefdes;
  if (!l){
    l = sp.liefdes = [];
    const r0 = sp.relatie && !sp.relatie.uit ? sp.relatie.naam : null;
    for (const n of sp.exen || []) if (n !== r0) l.push({naam:n, soort:'relatie', start:null, eind:{}, hoe:'uit elkaar'});
    for (const [n, o] of Object.entries(sp.flirtOud || {})) if (n !== r0) l.push({naam:n, soort:o.fase === 'affaire' || o.nachten ? 'affaire' : 'flirt', start:null, eind:{}, hoe:'voorbij'});
  }
  const open = (n, soorten) => l.find(x => !x.eind && x.naam === n && soorten.includes(x.soort));
  const r = sp.relatie && !sp.relatie.uit ? sp.relatie : null;
  // je partner
  for (const x of l) if (!x.eind && x.soort === 'relatie' && (!r || x.naam !== r.naam)){ x.eind = nu(); x.hoe = x.getrouwd ? 'gescheiden' : 'uit elkaar'; }
  if (r){
    let x = open(r.naam, ['relatie']);
    if (!x){
      const f = open(r.naam, ['affaire', 'flirt']); if (f){ f.eind = nu(); f.hoe = 'werd je partner'; }
      x = {naam:r.naam, soort:'relatie', start:terug(r.weken), eind:null}; l.push(x);
    }
    if (r.getrouwd) x.getrouwd = true; if (r.verloofd) x.verloofd = true;
  }
  // je geheime contacten
  const fl = (sp.flirts || []).filter(f => f.fase !== 'voorbij');
  for (const x of l) if (!x.eind && x.soort !== 'relatie' && !fl.some(f => f.naam === x.naam)){ x.eind = nu(); x.hoe = r && r.naam === x.naam ? 'werd je partner' : 'voorbij'; }
  for (const f of fl){
    const soort = f.fase === 'affaire' || f.nachten ? 'affaire' : 'flirt';
    const x = open(f.naam, ['affaire', 'flirt']);
    if (!x) l.push({naam:f.naam, soort, start:terug(f.weken), eind:null, metPartner:!!r});
    else if (soort === 'affaire') x.soort = 'affaire';
  }
  return l;
}
