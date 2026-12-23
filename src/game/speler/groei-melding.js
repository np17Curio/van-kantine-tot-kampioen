import { S, tmp } from '../../core/state.js';
import { spierVan } from '../../render/pixel/rig.js';

/* ===================== Groeimomenten voor de pop-up ===================== */
// Gaat een eigenschap omhoog (week.js verhoog) of kom je een spierniveau hoger (de sportschool), dan komt dat in een
// wachtrij: tmp.groei = [{soort:'attr', k, van, naar} | {soort:'spier', van, naar}]. render/groeipopup.js laat die na
// het tekenen zien (na de trainingsanimatie), alles van één klik samen in één pop-up. Tijdens het simuleren: niets.
export function meldGroei(o){
  if (o && o.soort === 'spier') gymBezoek();
  if (!o || tmp.simBezig) return;
  if (o.soort === 'spier' && spierVan(o.naar) <= spierVan(o.van)) return; // (alleen een nieuw niveau is een moment)
  if (!(o.naar > o.van)) return;
  const rij = tmp.groei || (tmp.groei = []);
  // dezelfde eigenschap twee keer omhoog in één klap: één regel, van het oudste naar het nieuwste getal
  const er = rij.find(x => x.soort === o.soort && x.k === o.k);
  if (er) er.naar = o.naar; else rij.push({...o});
}
// Wanneer je naar de sportschool ging (S.sp.gymWeken: de weeknummers van je laatste 12 bezoeken). Zo weet het simuleren
// (seizoensim.js) hoe vaak jij gewoonlijk gaat, en doet het dat tijdens het simuleren ook
function gymBezoek(){
  const sp = S.sp; if (!sp) return;
  const g = sp.gymWeken || (sp.gymWeken = []), w = S.weekNr || 0;
  if (g[g.length - 1] !== w) g.push(w); if (g.length > 12) g.shift();
}
// Hoe vaak je gaat (0-1): je bezoeken van de laatste 20 weken, en minstens wat je spieren laten zien (zo zakt het niet weg
// na een paar keer simuleren, en werkt het ook voor oude opslag zonder bijgehouden bezoeken)
export function gymGewoonte(){
  const sp = S.sp, g = sp.gymWeken || [], w = S.weekNr || 0, spier = (sp.spier || 0) >= 5 ? Math.min(.35, .12 + sp.spier / 400) : 0;
  return Math.max(spier, g.filter(x => x > w - 20).length / 20);
}
