import { S, mod } from '../core/state.js';
import { clamp } from '../core/utils.js';

/* ===================== Telefoon: berichten ===================== */
// Eén plek waar iedereen je een bericht stuurt (je vriend, partner, zaakwaarnemer, club, teamgenoten, familie).
// render/views/telefoon.js toont ze als een app-achtig scherm. Bewaard in S.telefoon (de laatste 80).
// stuurBericht({van, tekst, soort, icoon, antw}) — soort: 'vriend' | 'partner' | 'agent' | 'club' | 'team' | 'familie' | 'media' | 'overig'
// antw (optioneel): [{l:'Antwoordtekst', moraal:+2, band:{wie:'vriend'|'partner'|'ouders', n:+3}}] — één keer te kiezen (beantwoord)
export const MAX_BERICHTEN = 80;
export const telefoon = () => S.telefoon || (S.telefoon = {berichten:[], gelezen:0});
export function stuurBericht({van, tekst, soort = 'overig', icoon = '', antw = null} = {}){
  if (!S || !S.sp || !tekst) return;
  const t = telefoon();
  const b = {van:van || 'Onbekend', tekst, soort, icoon, jaar:S.jaar, ronde:S.ronde, id:(t.teller = (t.teller || 0) + 1)};
  if (antw && antw.length) b.antw = antw;
  if (t.verborgen && t.verborgen[b.van]) delete t.verborgen[b.van]; // (verwijderd gesprek: een nieuw appje zet de naam weer in je telefoon)
  t.berichten.push(b);
  if (t.berichten.length > MAX_BERICHTEN) t.berichten.splice(0, t.berichten.length - MAX_BERICHTEN);
  return b;
}
const isGelezen = (t, b) => b.gelezen || b.id <= (t.gelezen || 0);
// Nieuws (soort 'media') hoort in de Krant-app, niet tussen je berichten (oude saves kunnen ze nog hebben)
const inBerichten = b => b.soort !== 'media';
export const ongelezen = (van) => { if (!S || !S.telefoon) return 0; const t = S.telefoon; return t.berichten.filter(b => inBerichten(b) && !isGelezen(t, b) && (van == null || b.van === van)).length; };
export function markeerGelezen(van){
  const t = telefoon();
  if (van == null){ t.gelezen = t.teller || 0; return; }
  for (const b of t.berichten) if (b.van === van) b.gelezen = true;
}
// Een gesprek verwijderen, zoals bij WhatsApp: alle berichten weg (ook vragen die nog openstonden) en de naam verdwijnt uit Berichten.
// Stuurt die persoon later weer iets (of app jij zelf), dan staat de naam er weer, met alleen het nieuwe gesprek (stuurBericht).
// Was het een geheim contact? Dan onthoudt flirt.js (flirtOud) dat je die persoon kende, zodat je later nog contact kunt zoeken.
export const verborgen = van => !!(S && S.telefoon && S.telefoon.verborgen && S.telefoon.verborgen[van]);
export function verwijderGesprek(van){
  const t = telefoon();
  const weg = t.berichten.filter(b => b.van === van);
  (t.verborgen || (t.verborgen = {}))[van] = true;
  if (!weg.length) return 1;
  const sp = S.sp;
  if (sp && weg.some(b => b.soort === 'flirt') && !(sp.flirts || []).some(f => f.naam === van)){ const fo = sp.flirtOud || (sp.flirtOud = {}); if (!fo[van]) fo[van] = {gevoel:40, fase:'voorbij'}; }
  t.berichten = t.berichten.filter(b => !weg.includes(b));
  return weg.length;
}
// Alle gesprekken die helemaal gelezen zijn en waar niks meer openstaat
export function opruimbaar(){ return gesprekken().filter(g => !g.nieuw && !g.lijst.some(b => b.antw && b.beantwoord == null)); }
export function verwijderGelezen(){ let n = 0; for (const g of opruimbaar()) n += verwijderGesprek(g.van) ? 1 : 0; return n; }
// Gesprekken: per afzender de berichten (oud → nieuw), het nieuwste gesprek bovenaan
export function gesprekken(){
  const t = telefoon(), per = new Map();
  for (const b of t.berichten.filter(inBerichten)){ if (!per.has(b.van)) per.set(b.van, []); per.get(b.van).push(b); }
  return [...per.entries()].map(([van, lijst]) => ({van, lijst, laatste:lijst[lijst.length - 1], nieuw:lijst.filter(b => !isGelezen(t, b)).length}))
    .sort((a, b) => b.laatste.id - a.laatste.id);
}
// Acties bij een antwoord: een ander bestand registreert een functie (registreerActie('flirt', fn)); een antwoord met
// actie:'flirt' (en eventueel data) roept die aan met (bericht, antwoord). Zo kan een appje een afspraak of keuze starten.
const ACTIES = {};
export const registreerActie = (k, fn) => { ACTIES[k] = fn; };
// Een antwoord kiezen (eenmalig): klein effect op moraal en de band met wie het stuurde
export function beantwoord(id, i){
  const t = telefoon(), b = t.berichten.find(x => x.id === id); if (!b || !b.antw || b.beantwoord != null) return;
  const a = b.antw[i]; if (!a) return;
  b.beantwoord = i; b.gelezen = true;
  const sp = S.sp;
  if (a.moraal) mod('moraal', a.moraal);
  if (a.band){
    const n = a.band.n || 0;
    if (a.band.wie === 'vriend' && sp.vriend) sp.vriend.band = clamp((sp.vriend.band ?? 60) + n, 0, 100);
    if (a.band.wie === 'partner' && sp.relatie) sp.relatie.band = clamp((sp.relatie.band ?? 50) + n, 0, 100);
    if (a.band.wie === 'ouders' && sp.ouders) sp.ouders.band = clamp((sp.ouders.band ?? 70) + n, 0, 100);
  }
  if (a.actie && ACTIES[a.actie]) ACTIES[a.actie](b, a);
}
// Krant: is er een kop die je nog niet in de Krant-app hebt gezien?
export const nieuwNieuws = () => { const k = ((S && S.nieuws) || [])[0]; return !!(k && k.kop && telefoon().krantKop !== k.kop); };
export function krantGezien(){ const k = (S.nieuws || [])[0]; if (k) telefoon().krantKop = k.kop; }
