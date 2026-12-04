import { tmp } from '../../core/state.js';
import { spierVan } from '../../render/pixel/rig.js';

/* ===================== Groeimomenten voor de pop-up ===================== */
// Gaat een eigenschap omhoog (week.js verhoog) of kom je een spierniveau hoger (de sportschool), dan komt dat in een
// wachtrij: tmp.groei = [{soort:'attr', k, van, naar} | {soort:'spier', van, naar}]. render/groeipopup.js laat die na
// het tekenen zien (na de trainingsanimatie), alles van één klik samen in één pop-up. Tijdens het simuleren: niets.
export function meldGroei(o){
  if (!o || tmp.simBezig) return;
  if (o.soort === 'spier' && spierVan(o.naar) <= spierVan(o.van)) return; // (alleen een nieuw niveau is een moment)
  if (!(o.naar > o.van)) return;
  const rij = tmp.groei || (tmp.groei = []);
  // dezelfde eigenschap twee keer omhoog in één klap: één regel, van het oudste naar het nieuwste getal
  const er = rij.find(x => x.soort === o.soort && x.k === o.k);
  if (er) er.naar = o.naar; else rij.push({...o});
}
