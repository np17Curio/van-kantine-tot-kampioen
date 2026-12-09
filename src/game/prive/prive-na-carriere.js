import { S } from '../../core/state.js';
import { familieWeek } from './familie.js';
import { geefNaam, relatieWeek } from './gezin.js';
import { onsWeek } from './onenightstand.js';
import { vreemdWeek } from './vreemdgaan.js';
import { spanningWeek } from './relatie-spanning.js';
import { exVriendWeek } from './ex-vrienden.js';
import { flirtWeek } from './flirt.js';
import { argwaanWeek } from './argwaan.js';
import { liefdesBijwerken } from './dates.js';
import { intiemWeek } from './intiem.js';
import { partnerWeek } from './partner.js';
import { kinderenWeek } from './kinderen.js';
import { geheimKindWeek } from './geheim-kind.js';
import { stilteWeek } from '../telefoon-contact.js';
import { priveTelefoonWeek } from '../telefoon-bronnen.js';

/* ===================== Je privéleven na je spelerscarrière ===================== */
// Als trainer of clubeigenaar heb je nog steeds een partner, flirts, je kinderen, je ouders en je telefoon.
// Dit draait dezelfde privé-onderdelen als een spelersweek (game/week.js), zonder het voetbal van een speler.
// alles: ook relatieWeek en familieWeek (de trainer doet die zelf al: trainer/prive.js).
const probeer = (n, f) => { try { f(); } catch (e){ console.error('prive ' + n, e); } };
export function priveWeekNaCarriere(alles = false){
  const sp = S && S.sp; if (!sp) return;
  if (alles){ probeer('relatie', () => relatieWeek(false)); probeer('familie', () => familieWeek(false)); }
  probeer('partner', () => partnerWeek(false));
  probeer('ons', () => onsWeek(false));
  probeer('vreemd', () => vreemdWeek(false));
  probeer('spanning', () => spanningWeek(false));
  probeer('exvriend', () => exVriendWeek(false));
  probeer('flirt', () => { flirtWeek(false); argwaanWeek(false); liefdesBijwerken(); intiemWeek(false); });
  probeer('kinderen', () => { kinderenWeek(false); geheimKindWeek(false); });
  probeer('stilte', () => stilteWeek(false));
  probeer('telefoon', () => priveTelefoonWeek());
}

// Clubeigenaar: een seizoen gaat in blokken (eigenaar-seizoen.js). Per gespeelde ronde een privéweek; een geboorte
// en hooguit één gebeurtenis per blok verschijnen daarna als event, en dan ga je terug naar waar je was (S.priveTerug).
export function eigenaarPriveWeek(){
  const sp = S && S.sp; if (!sp) return;
  S.weekNr = (S.weekNr || 0) + 1;
  S.week = {gedaan:true, tekst:[], school:null, eigenaar:true};
  const bewaar = S.wachtEv; S.wachtEv = null;
  priveWeekNaCarriere(true);
  const log = S.priveLog || (S.priveLog = []); for (const t of S.week.tekst) if (t && !log.includes(t)) log.push(t); if (log.length > 8) log.splice(0, log.length - 8);
  if (bewaar) S.wachtEv = bewaar; // (de eerste gebeurtenis van het blok blijft staan)
}
export function geboorteEvent(){
  const g = S.sp && S.sp.geboorte; if (!g || !g.opties) return null;
  return {soort:'prive', tekst:`Je bent ${S.sp.vrouw ? 'moeder' : 'vader'} geworden! Het is een ${g.jongen ? 'jongen' : 'meisje'}. Hoe gaat ${g.jongen ? 'hij' : 'ze'} heten?`,
    opts:g.opties.map((n, i) => ({l:n, sim:i === 0, f(){ geefNaam(n); return `Welkom op de wereld, ${n}!`; }}))};
}
// Na een blok: eerst een geboorte, dan een gebeurtenis. terug: de fase waar je daarna naartoe gaat.
export function toonPriveEvent(terug){
  const ev = geboorteEvent() || S.wachtEv; if (!ev) return false;
  if (ev === S.wachtEv) S.wachtEv = null;
  S.ev = ev; S.priveTerug = terug; S.fase = 'event';
  return true;
}
