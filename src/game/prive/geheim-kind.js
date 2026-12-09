import { S, mod } from '../../core/state.js';
import { clamp, geldTxt, pick, randInt, rnd } from '../../core/utils.js';
import { ik, pa } from '../../core/geslacht.js';
import { eindRelatie } from '../gebeurtenissen.js';
import { roddel } from '../media/roddel.js';
import { modArgwaan } from './argwaan.js';

/* ===================== Een kind dat niemand kent ===================== */
// Krijg je een kind met iemand uit een affaire (of een one night stand), dan weet de pers dat niet: er komt geen
// "weer vader!" in de krant. Pas als de moeder (of vader) het zelf vertelt, wordt het nieuws. Dat kan na een tijdje
// gebeuren: je kunt zwijggeld betalen, het eerst zelf aan je partner vertellen, of het laten gebeuren.

// Is dit kind geheim? Ja als de andere ouder niet je partner is en ook geen bekende ex.
export function isGeheimeOuder(ouder){
  const sp = S.sp; if (!sp || !ouder) return false;
  if (sp.relatie && !sp.relatie.uit && sp.relatie.naam === ouder) return false;
  return !(sp.exen || []).includes(ouder);
}
// Bij de geboorte (gezin.js: geefNaam): onthouden, en over een tijdje kan het uitlekken
export function geheimGeboren(kind, ouder){
  kind.geheim = true;
  (S.sp.geheimeKinderen || (S.sp.geheimeKinderen = [])).push({naam:kind.naam, ouder, over:randInt(8, 40)});
}
const zwijggeld = () => Math.round(Math.max(20000, (S.sp.geld || 0) * .08) / 1000) * 1000;
const kindVan = naam => (S.sp.kinderen || []).find(k => k.naam === naam);
function bekend(g){
  const k = kindVan(g.naam); if (k) k.geheim = false;
  S.sp.geheimeKinderen = (S.sp.geheimeKinderen || []).filter(x => x !== g);
}
function krant(g, zelf){
  const sp = S.sp, k = kindVan(g.naam), z = k && k.jongen ? 'zoon' : 'dochter';
  roddel(zelf ? `${sp.naam} vertelt over ${z} ${g.naam}` : `Geheim kind van ${sp.naam}!`,
    zelf ? `"Ik heb een ${z} uit een eerdere relatie. Ik hou van ${k && k.jongen ? 'hem' : 'haar'} en ik ga er niet meer over zwijgen."` : `${g.ouder} vertelt alles: "${sp.naam} is de ${ik.vader} van mijn ${z} ${g.naam}. Niemand mocht het weten."`);
}

// Elke week (game/week.js en prive-na-carriere.js): telt af. Klaar? Dan vertelt de moeder het misschien de krant.
export function geheimKindWeek(eerste){
  const sp = S && S.sp; if (eerste || !sp || !(sp.geheimeKinderen || []).length || S.wachtEv) return;
  for (const g of sp.geheimeKinderen){
    if (--g.over > 0) continue;
    g.over = randInt(10, 30); // (gebeurt het nu niet, dan later misschien wel)
    if (rnd() > .6) continue;
    S.wachtEv = lekEvent(g); return;
  }
}
function lekEvent(g){
  const sp = S.sp, r0 = sp.relatie && !sp.relatie.uit ? sp.relatie : null, p = zwijggeld();
  const weet = !!(r0 && r0.weetKind === g.ouder); // (je partner weet het al: dan gaat het alleen nog om de buitenwereld)
  const r = weet ? null : r0;
  const opts = [
    {l:`Zwijggeld betalen (${geldTxt(p)})`, f(){
      if ((sp.geld || 0) < p) return 'Zoveel geld heb je niet.';
      sp.geld -= p; g.over = randInt(25, 50); mod('moraal', -3);
      return `Je maakt het geld over. "Oké," appt ${g.ouder}. "Voor nu." Je weet dat dit niet de laatste keer is.`; }},
    {l:'Het zelf naar buiten brengen', f(){ bekend(g); krant(g, true); mod('rep', -2);
      if (r){ r.band = clamp((r.band ?? 50) - 20, 0, 100); modArgwaan(15);
        if (rnd() < .35) return eindRelatie(`Je vertelt ${r.naam} alles voordat het in de krant staat. ${pa.Ze} luistert, staat op en pakt een tas. "Een kind. En je zei niks."`);
        return `Je vertelt ${r.naam} alles voordat het in de krant staat. Het wordt een lange, zware nacht. Maar ${pa.ze} blijft.`; }
      return `Je geeft zelf een verklaring. Het is even groot nieuws, maar je hebt eindelijk niks meer te verbergen.`; }},
    {sim:true, l:'Het laten gebeuren', f(){ bekend(g); krant(g, false); mod('rep', -4); mod('moraal', -4);
      if (r){ r.band = clamp((r.band ?? 50) - 30, 0, 100); modArgwaan(25);
        if (rnd() < .6) return eindRelatie(`${r.naam} leest het in de krant: je hebt een kind met ${g.ouder}. ${pa.Ze} zegt geen woord meer tegen je. Een dag later is ${pa.ze} weg.`);
        return `${r.naam} leest het in de krant. Er wordt geschreeuwd, gehuild en gezwegen. ${pa.Ze} blijft, maar het vertrouwen is weg.`; }
      return `De volgende ochtend staat het in alle bladen. Je telefoon staat roodgloeiend.`; }},
  ];
  if (weet) opts.forEach(o => { const f = o.f; o.f = function(){ const t = f.call(this); if (!/geld/.test(o.l) && r0){ r0.band = clamp((r0.band ?? 50) - 5, 0, 100); return t + ` ${r0.naam} wist het al, maar vindt het vreselijk om het overal te lezen.`; } return t; }; });
  return {soort:'prive', beeld:'berichten', tekst:`${g.ouder} belt je. "Een journalist vroeg naar ${g.naam}. Ik ben het zat om te liegen. Ik ga het vertellen${r ? `, en dan weet ${r.naam} het ook` : ''}."`, opts};
}
