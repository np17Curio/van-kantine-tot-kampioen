import { S, tmp } from '../../core/state.js';
import { act, keuzeKnop, knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS } from '../../data/gegevens.js';
import { fixture } from '../../game/competitie/competitie.js';
import { POSTS, post, social, volgersTxt } from '../../game/prive/social.js';
import { beantwoord, gesprekken, krantGezien, markeerGelezen, nieuwNieuws, ongelezen, telefoon } from '../../game/telefoon.js';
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

// Social: je profiel, posten (1 keer per week, net als in Privé) en je feed met wat je gepost hebt (nieuwste bovenaan).
// tmp.telPost = het postscherm staat open (kies wat je post).
const telWeek = (j, r) => j === S.jaar ? `wk ${r + 1}` : `wk ${r + 1} · ${j}`;
function vPostKaart(p, naam){
  const d = p.delta || 0;
  return `<li class="tel-post"><div class="tel-post-kop"><span class="tel-avatar">⚽</span><b>@${naam}</b><small>${telWeek(p.jaar, p.ronde)}</small></div>
    <div class="tel-post-beeld" aria-hidden="true">${p.icoon || '📱'}</div>
    <p>${esc(p.tekst)}</p>
    <div class="tel-post-voet"><span>❤️ ${volgersTxt(p.likes || 0)}</span><span class="${d < 0 ? 'fouttxt' : 'goedtxt'}">${d < 0 ? '−' + volgersTxt(-d) : '+' + volgersTxt(d)} volgers</span></div></li>`;
}
function vSocialApp(){
  const s = social(), w = S.week, naam = esc(String(S.sp.naam || '').toLowerCase().replace(/[^a-z0-9]+/g, ''));
  const feed = (s.feed || []).slice().reverse(), kanPosten = !!w && !w.post;
  if (tmp.telPost && kanPosten) return `<div class="tel-kop"><button class="tel-terug" data-i="${act(() => { tmp.telPost = false; })}" aria-label="Terug">‹</button><b>Nieuwe post</b></div>
    <div class="keuzes tel-postkeuze">${POSTS.map(x => keuzeKnop(x.l, x.d, () => { post(x.id); tmp.telPost = false; })).join('')}</div>`;
  tmp.telPost = false;
  return `<div class="tel-social"><div class="tel-profiel"><span class="tel-avatar groot">⚽</span><b>@${naam}</b></div>
    <div class="tel-tellers"><span><b>${volgersTxt(s.volgers)}</b>volgers</span><span><b>${s.posts || 0}</b>posts</span></div>
    ${kanPosten ? knop('➕ Iets posten', () => { tmp.telPost = true; }, 'klein') : w ? `<p class="muted klein-tekst">Je hebt deze week al iets gepost.</p>` : ''}
    ${feed.length ? `<ul class="tel-feed">${feed.map(p => vPostKaart(p, naam)).join('')}</ul>` : `<p class="tel-leeg">Nog geen posts. Je eerste post komt hier te staan.</p>`}</div>`;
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
  const n = ongelezen(), krantNieuw = app !== 'krant' && nieuwNieuws();
  if (app === 'krant') krantGezien();
  return `<section class="telefoonvak" aria-label="Telefoon">
    <div class="telefoon">
      ${statusbalk()}
      <div class="tel-scherm">${scherm}</div>
      <nav class="tel-apps">${APPS.map(([k, i, l]) => `<button class="tel-app${k === app ? ' aan' : ''}" data-i="${act(() => { tmp.telApp = k; tmp.telChat = null; })}" aria-label="${l}"><span>${i}</span><small>${l}</small>${k === 'berichten' && n && k !== app ? `<span class="telbadge">${n}</span>` : ''}${k === 'krant' && krantNieuw ? '<span class="telbadge stip" aria-label="nieuw"></span>' : ''}</button>`).join('')}</nav>
      <div class="tel-home">${knop('Telefoon wegleggen', sluit, 'klein')}</div>
    </div></section>`;
}
