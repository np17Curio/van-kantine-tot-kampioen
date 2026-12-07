import { S, tmp } from '../../core/state.js';
import { act, knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS } from '../../data/gegevens.js';
import { fixture } from '../../game/competitie/competitie.js';
import { social, volgersTxt } from '../../game/prive/social.js';
import { beantwoord, gesprekken, markeerGelezen, ongelezen, telefoon } from '../../game/telefoon.js';
import '../../styles/telefoon.css';

/* ===================== Telefoon ===================== */
// Een pixeltelefoon met vier apps: Berichten (gesprekken per afzender, als chatbubbels), Krant, Social en Agenda.
// Open: tmp.telefoon = true (vTelefoonKnop); zolang hij open is, neemt vTelefoon de plek van het weekscherm in.
// tmp.telApp = welke app ('berichten', 'krant', 'social', 'agenda'), tmp.telChat = het open gesprek (de afzender).

const APPS = [['berichten', '💬', 'Berichten'], ['krant', '📰', 'Krant'], ['social', '📱', 'Social'], ['agenda', '📅', 'Agenda']];
const sluit = () => { tmp.telefoon = false; tmp.telChat = null; };

// De knop (voor in de HUD of het weekscherm), met het aantal ongelezen berichten
export function vTelefoonKnop(){
  if (!S || !S.sp) return '';
  const n = ongelezen();
  return `<button class="telknop${n ? ' nieuw' : ''}" data-i="${act(() => { tmp.telefoon = !tmp.telefoon; tmp.telChat = null; })}" aria-label="Telefoon${n ? ` · ${n} nieuw` : ''}" title="Telefoon">📱${n ? `<span class="telbadge">${n > 9 ? '9+' : n}</span>` : ''}</button>`;
}

function statusbalk(){
  return `<div class="tel-status"><span>${S.ronde < AANTAL_RONDES ? `wk ${S.ronde + 1}` : 'zomer'}</span><span class="tel-klok">${String(8 + (S.ronde * 7) % 14).padStart(2, '0')}:${String((S.ronde * 13) % 60).padStart(2, '0')}</span><span class="tel-batt" aria-hidden="true"><i></i></span></div>`;
}

function vBerichten(){
  const g = gesprekken();
  if (tmp.telChat){
    const gs = g.find(x => x.van === tmp.telChat);
    if (!gs){ tmp.telChat = null; return vBerichten(); }
    markeerGelezen(gs.van);
    const bubbels = gs.lijst.slice(-12).map(b => {
      const in_ = `<div class="bubbel in"><p>${esc(b.tekst)}</p><small>wk ${b.ronde + 1}</small></div>`;
      if (!b.antw) return in_;
      if (b.beantwoord != null) return in_ + `<div class="bubbel uit"><p>${esc(b.antw[b.beantwoord].l)}</p></div>`;
      return in_ + `<div class="tel-antw">${b.antw.map((a, i) => `<button class="tel-optie" data-i="${act(() => beantwoord(b.id, i))}">${esc(a.l)}</button>`).join('')}</div>`;
    }).join('');
    return `<div class="tel-kop"><button class="tel-terug" data-i="${act(() => { tmp.telChat = null; })}" aria-label="Terug">‹</button><span class="tel-avatar">${gs.laatste.icoon || '👤'}</span><b>${esc(gs.van)}</b></div>
      <div class="tel-chat">${bubbels}</div>`;
  }
  if (!g.length) return `<p class="tel-leeg">Nog geen berichten.</p>`;
  return `<ul class="tel-lijst">${g.map(x => `<li><button class="tel-gesprek${x.nieuw ? ' nieuw' : ''}" data-i="${act(() => { tmp.telChat = x.van; })}">
    <span class="tel-avatar">${x.laatste.icoon || '👤'}</span><span class="tel-naam"><b>${esc(x.van)}</b><small>${esc(x.laatste.tekst)}</small></span>${x.nieuw ? `<span class="telbadge">${x.nieuw}</span>` : ''}</button></li>`).join('')}</ul>`;
}

function vKrantApp(){
  const l = (S.nieuws || []).slice(0, 8);
  if (!l.length) return `<p class="tel-leeg">Nog geen nieuws.</p>`;
  return `<ul class="tel-nieuws">${l.map(it => `<li><small>${esc(it.bron || '')} · ${esc(it.wanneer || '')}</small><b>${esc(it.kop || '')}</b>${it.tekst ? `<p>${esc(it.tekst)}</p>` : ''}</li>`).join('')}</ul>`;
}

function vSocialApp(){
  const s = social();
  return `<div class="tel-social"><div class="tel-profiel"><span class="tel-avatar groot">⚽</span><b>@${esc(String(S.sp.naam || '').toLowerCase().replace(/[^a-z0-9]+/g, ''))}</b></div>
    <div class="tel-tellers"><span><b>${volgersTxt(s.volgers)}</b>volgers</span><span><b>${s.posts || 0}</b>posts</span></div>
    ${knop('Iets posten', () => { sluit(); tmp.weekTab = 'prive'; }, 'klein')}</div>`;
}

function vAgendaApp(){
  const rijen = [];
  for (let w = S.ronde; w < AANTAL_RONDES && rijen.length < 6; w++){
    let fx = null; try { fx = S.sp.clubloos ? null : fixture(w); } catch (e){ fx = null; }
    rijen.push(`<li class="${w === S.ronde ? 'nu' : ''}"><span>wk ${w + 1}</span>${fx ? `<b>${fx.thuis ? 'Thuis' : 'Uit'} · ${esc((CLUBS[fx.opp] || {}).n || '?')}</b>` : '<b class="muted">Speelvrij</b>'}</li>`);
  }
  return rijen.length ? `<ul class="tel-agenda">${rijen.join('')}</ul>` : `<p class="tel-leeg">Het seizoen zit erop.</p>`;
}

export function vTelefoon(){
  if (!S || !S.sp) return '';
  telefoon();
  const app = APPS.some(([k]) => k === tmp.telApp) ? tmp.telApp : 'berichten';
  const scherm = {berichten:vBerichten, krant:vKrantApp, social:vSocialApp, agenda:vAgendaApp}[app]();
  const n = ongelezen();
  return `<section class="telefoonvak" aria-label="Telefoon">
    <div class="telefoon">
      ${statusbalk()}
      <div class="tel-scherm">${scherm}</div>
      <nav class="tel-apps">${APPS.map(([k, i, l]) => `<button class="tel-app${k === app ? ' aan' : ''}" data-i="${act(() => { tmp.telApp = k; tmp.telChat = null; })}" aria-label="${l}"><span>${i}</span><small>${l}</small>${k === 'berichten' && n && k !== app ? `<span class="telbadge">${n}</span>` : ''}</button>`).join('')}</nav>
      <div class="tel-home">${knop('Telefoon wegleggen', sluit, 'klein')}</div>
    </div></section>`;
}
