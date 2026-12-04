import { S, club } from '../core/state.js';
import { geldTxt } from '../core/utils.js';
import { SPONSOR_CAT } from '../data/gegevens.js';
import { huurOuder } from './speler/o23.js';
import { ck, vreemdeClub } from './transfers/buitenland.js';

/* ===================== Lopende zaken ===================== */
// Alles wat nog loopt en hoe lang nog, in één lijstje voor het weekoverzicht (render/views/week.js vLopend).
// Puur lezen: hier wordt niks aan de state veranderd. Een item: {i (emoji), t (tekst), d (looptijd of ''), soort ('goed' | 'let op' | '')}
const nog = (n, een, meer) => `nog ${n} ${n === 1 ? een : meer}`;
const wk = n => nog(n, 'week', 'weken');

export function lopendeZaken(){
  const sp = S && S.sp; if (!sp) return [];
  const uit = [], z = (i, t, d = '', soort = '') => uit.push({i, t, d, soort});
  const los = sp.clubloos && !sp.clubloos.tijdelijk;
  // ---------- club en contract ----------
  if (los) z('🔍', 'Zonder club', `${sp.clubloos.weken || 0} ${sp.clubloos.weken === 1 ? 'week' : 'weken'}`, 'let op');
  else if (sp.club != null && !sp.clubloos){
    if (sp.huur){ let o = ''; try { o = huurOuder().n; } catch (e){} z('🔁', o ? `Op huurbasis, van ${o}` : 'Op huurbasis', 'tot de zomer'); }
    if (sp.o23) z('🧢', 'Bij de O23, tot de trainer je terughaalt', '', 'let op');
    if (sp.contract > 0) z('📝', sp.salaris > 0 ? `Contract bij ${club().n}: ${geldTxt(sp.salaris)} per jaar` : `Contract bij ${club().n}`, sp.contract <= 1 ? 'loopt af na dit seizoen' : nog(sp.contract, 'jaar', 'jaar'), sp.contract <= 1 ? 'let op' : '');
    if (sp.clausule && sp.clausule.club === sp.club) z('🔓', `Afkoopclausule: ${geldTxt(sp.clausule.bedrag)}`);
    if (sp.transferlijst) z('📋', 'Je staat op de transferlijst', '', 'let op');
  }
  if (sp.scout && !los){ let c = null; try { c = vreemdeClub(sp.scout.land, sp.scout.club); } catch (e){}
    z('🔭', c ? `Scouts van ${c.n} (${sp.scout.land}) volgen je` : `Scouts uit ${sp.scout.land} volgen je`, 'bod in de zomer', 'goed'); }
  // ---------- lichaam en straf ----------
  if (sp.blessure > 0) z(sp.verlof ? '🤰' : '🩹', sp.verlof ? 'Zwangerschapsverlof' : sp.blesSoort && sp.blesSoort.n ? `Geblesseerd: ${sp.blesSoort.n.toLowerCase()}` : 'Geblesseerd', wk(sp.blessure), sp.verlof ? '' : 'let op');
  if (sp.geschorst > 0) z('🟥', 'Geschorst', nog(sp.geschorst, 'wedstrijd', 'wedstrijden'), 'let op');
  const tu = sp.tucht; if (tu && tu.fase >= 2 && !los && tu.club === ck(sp.club)) z('⚠️', 'Laatste waarschuwing van de trainer', '', 'let op');
  if (sp.imago > 0) z('🗞️', 'Clubs kijken nog naar je slechte naam', wk(sp.imago), 'let op');
  // ---------- gezin ----------
  const r = sp.relatie;
  if (sp.zwanger > 0) z('🤰', 'Je bent zwanger', wk(sp.zwanger), 'goed');
  if (r && r.zwanger > 0) z('👶', `${r.naam} is zwanger`, wk(r.zwanger), 'goed');
  if (r && r.adoptie > 0) z('🏡', 'Jullie adoptiekindje komt thuis', wk(r.adoptie), 'goed');
  if (sp.exZw && sp.exZw.weken > 0) z('👶', `${sp.exZw.naam} is zwanger van jullie kindje`, wk(sp.exZw.weken), 'goed');
  if (sp.slaap > 0) z('🍼', 'Gebroken nachten met de baby', wk(sp.slaap));
  // ---------- one night stand (een gevolg dat nog niet zichtbaar is, blijft een verrassing) ----------
  const o = sp.ons;
  if (o){
    if (o.alimentatie) z('💸', `Alimentatie voor ${o.alimentatie.naam}: ${geldTxt(o.alimentatie.perWeek)} per week`);
    const g = o.gevolg; if (g && g.soort === 'stalker' && g.stap > 0) z('👀', `${g.naam} blijft je lastigvallen`, '', 'let op');
    const cv = o.contactverbod; if (cv && S.jaar <= cv.tot) z('🚫', `Contactverbod tegen ${cv.naam} (tot ${cv.tot})`);
  }
  // ---------- verleidingen ----------
  const v = sp.verl;
  if (v && v.hulp > 0) z('💬', 'Gesprekken met een verslavingscoach', wk(v.hulp), 'goed');
  else if (v && v.meter >= 50) z('🎰', v.meter >= 70 ? 'Gokken en feesten beheersen je leven' : 'Je denkt vaak aan gokken en feesten', '', 'let op');
  // ---------- school ----------
  const w = S.week;
  if (w && w.school && !w.school.klaar) z('📚', 'Je schoolwerk is nog niet af', 'deze week', 'let op');
  if (sp.leeftijd < 18 && sp.school) z('🎓', 'Naar school, tot je diploma', nog(18 - sp.leeftijd, 'jaar', 'jaar'));
  // ---------- sponsors ----------
  for (const d of sp.sponsors || []){
    const cat = SPONSOR_CAT[d.cat], wat = cat ? cat.n.toLowerCase() : '';
    z('🏷️', `Sponsordeal met ${d.merk}${wat ? ` (${wat})` : ''}: ${geldTxt(d.bedrag)} per jaar`, d.levenslang ? 'levenslang' : d.jaren <= 1 ? 'loopt af na dit seizoen' : nog(d.jaren, 'seizoen', 'seizoenen'), d.levenslang ? 'goed' : '');
  }
  return uit;
}
