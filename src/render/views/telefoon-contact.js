import { tmp } from '../../core/state.js';
import { act, knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { appOpties, appOver, bel, belOpties, belOver, contact, contactLabel, contacten, stuurAan } from '../../game/telefoon-contact.js';
import '../../styles/telefoon-contact.css';

/* ===================== Telefoon: zelf appen en bellen naar je contacten ===================== */
// Onder een chat met iemand die geen flirt is: "✏️ Appje sturen" en "📞 Bellen" (game/telefoon-contact.js).
// tmp.telContact = 'app' | 'bel' | null (wat er openstaat), tmp.telContactVan = voor wie, tmp.telBelUit = {van, tekst} (laatste gesprek).

export function vContactSchrijf(van){
  const c = contact(van); if (!c) return '';
  if (c.blok) return `<p class="tel-schrijf muted klein-tekst">🚫 ${esc(van)} heeft je geblokkeerd.</p>`;
  if (tmp.telContactVan !== van){ tmp.telContact = null; tmp.telContactVan = van; }
  const nApp = c.app ? appOver(van) : 0, nBel = c.bel ? belOver(van) : 0;
  const uit = tmp.telBelUit && tmp.telBelUit.van === van ? `<p class="tel-beluit muted klein-tekst">${esc(tmp.telBelUit.tekst)}</p>` : '';
  const dicht = () => { tmp.telContact = null; };
  if (tmp.telContact === 'app' && nApp){
    return `${uit}<div class="tel-schrijf"><span class="muted klein-tekst">Wat stuur je? (nog ${nApp} deze week)</span><div class="tel-antw">${appOpties(van).map(o => `<button class="tel-optie" data-i="${act(() => { dicht(); stuurAan(van, o.k); })}">${esc(o.l)}</button>`).join('')}<button class="tel-optie" data-i="${act(dicht)}">Annuleren</button></div></div>`;
  }
  if (tmp.telContact === 'bel' && nBel){
    return `${uit}<div class="tel-schrijf"><span class="muted klein-tekst">Hoe bel je?</span><div class="tel-antw">${belOpties(van).map(o => `<button class="tel-optie" data-i="${act(() => { dicht(); const t = bel(van, o.k); if (t) tmp.telBelUit = {van, tekst:t}; })}">${esc(o.l)}</button>`).join('')}<button class="tel-optie" data-i="${act(dicht)}">Annuleren</button></div></div>`;
  }
  const delen = [];
  if (c.app) delen.push(nApp ? knop('✏️ Appje sturen', () => { tmp.telContact = 'app'; }, 'klein') : `<span class="muted klein-tekst">Genoeg geappt deze week.</span>`);
  else delen.push(`<span class="muted klein-tekst">Heeft nog geen eigen telefoon.</span>`);
  if (c.bel) delen.push(nBel ? knop('📞 Bellen', () => { tmp.telContact = 'bel'; }, 'klein') : `<span class="muted klein-tekst">Deze week al gebeld.</span>`);
  return `${uit}<div class="tel-schrijf"><div class="tel-contact-knoppen">${delen.join('')}</div></div>`;
}

// Rijen voor Berichten: contacten met wie je nog geen gesprek hebt (klik: lege chat openen)
export function vNieuweContacten(bestaandeVan = []){
  const al = bestaandeVan instanceof Set ? bestaandeVan : new Set(bestaandeVan);
  return contacten().filter(c => !al.has(c.van)).map(c => `<li><button class="tel-gesprek tel-contact-nieuw" data-i="${act(() => { tmp.telChat = c.van; })}"><span class="tel-avatar">${c.icoon || '👤'}</span><span class="tel-naam"><b>${esc(c.van)}</b><small>${esc(contactLabel(c))} · ${c.app ? 'stuur een appje' : 'bellen'}</small></span></button></li>`).join('');
}

// Een lege chat met een contact (nog geen berichten): kop, melding en de knoppen
export function vLegeContactChat(van){
  const c = contact(van); if (!c) return '';
  return `<div class="tel-kop"><button class="tel-terug" data-i="${act(() => { tmp.telChat = null; })}" aria-label="Terug">‹</button><span class="tel-avatar">${c.icoon || '👤'}</span><b>${esc(c.van)}</b></div>
    <p class="tel-leeg">Nog geen berichten. ${c.app ? 'Stuur jij het eerste appje?' : 'Bel even?'}</p>${vContactSchrijf(van)}`;
}
