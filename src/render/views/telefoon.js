import { S, tmp } from '../../core/state.js';
import { act, keuzeKnop, knop } from '../../core/ui.js';
import { esc } from '../../core/utils.js';
import { AANTAL_RONDES, CLUBS } from '../../data/gegevens.js';
import { fixture } from '../../game/competitie/competitie.js';
import { POSTS, post, social, volgersTxt } from '../../game/prive/social.js';
import { beantwoord, gesprekken, opruimbaar, verborgen, verwijderGelezen, verwijderGesprek, krantGezien, markeerGelezen, nieuwNieuws, ongelezen, telefoon } from '../../game/telefoon.js';
import { exFlirt, flirt, flirts, gevoelens, hervatBlok, hervatFlirt, zelfAppen, zelfAppenOver, zelfAppOpties } from '../../game/prive/flirt.js';
import { vGevoelensMeter } from './gevoelens.js';
import { vBubbel, vTypt } from './telefoon-bubbel.js';
import { vContactSchrijf, vContactenApp, vNieuweContacten, vLegeContactChat } from './telefoon-contact.js';
import { isContact } from '../../game/telefoon-contact.js';
import { karakterInfo } from '../../game/prive/flirt-karakter.js';
import { verhaalTekst } from '../../game/prive/affaire-einde.js';
import '../../styles/telefoon.css';

/* ===================== Telefoon ===================== */
// Een pixeltelefoon met vier apps: Berichten (gesprekken per afzender, als chatbubbels), Krant, Social en Agenda.
// Open: tmp.telefoon = true (vTelefoonKnop); zolang hij open is, neemt vTelefoon de plek van het weekscherm in.
// tmp.telApp = welke app ('berichten', 'krant', 'social', 'agenda'), tmp.telChat = het open gesprek (de afzender).

const APPS = [['berichten', '💬', 'Berichten'], ['contacten', '👥', 'Contacten'], ['krant', '📰', 'Krant'], ['social', '📱', 'Social'], ['agenda', '📅', 'Agenda']];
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

// In de chat met je partner of je flirt: de gevoelensmeter (klein) in de kop
const metGevoel = van => { try { const g = gevoelens(); return (g.partner && g.partner.naam === van) || !!flirt(van); } catch (e){ return false; } };
// Zelf een appje sturen (nu alleen naar je flirt): een knop, en dan een keuze wat je stuurt
function vSchrijf(van){
  const f = flirt(van);
  // iedereen in je telefoon (vriend, partner, ouders, kinderen, zaakwaarnemer, maten): appen en bellen (telefoon-contact.js)
  if (!(f && f.naam === van) && isContact(van)) return vContactSchrijf(van);
  // een oud contact (de flirt of affaire is voorbij): je kunt weer contact zoeken
  if ((!f || f.naam !== van) && exFlirt(van)){ const blok = hervatBlok(van);
    return `<div class="tel-schrijf">${blok ? `<p class="muted klein-tekst">${esc(blok)}</p>` : knop('💬 Weer contact zoeken', () => hervatFlirt(van), 'klein')}</div>`; }
  if (!f || f.naam !== van) return '';
  const over = zelfAppenOver(van);
  if (!over) return `<p class="tel-schrijf muted klein-tekst">Je hebt deze week al genoeg geappt. Wacht maar even af.</p>`;
  if (!tmp.telSchrijf) return `<div class="tel-schrijf">${knop('✏️ Appje sturen', () => { tmp.telSchrijf = true; }, 'klein')}</div>`;
  return `<div class="tel-schrijf"><span class="muted klein-tekst">Wat stuur je? (nog ${over} deze week)</span><div class="tel-antw">${zelfAppOpties(van).map(o => `<button class="tel-optie" data-i="${act(() => { tmp.telSchrijf = false; zelfAppen(o.k, van); })}">${esc(o.l)}</button>`).join('')}<button class="tel-optie" data-i="${act(() => { tmp.telSchrijf = false; })}">Annuleren</button></div></div>`;
}
// Onder de kop van een chat met een flirt: wat voor type het is, en hoe het verhaal ervoor staat (affaire-einde.js)
function vFlirtInfo(van){
  const f = flirt(van); if (!f) return '';
  let k = null, v = ''; try { k = karakterInfo(f); } catch {} try { v = verhaalTekst(f); } catch {}
  const delen = [k && k.naam ? `${k.icoon || ''} ${k.naam}` : '', v].filter(Boolean);
  return delen.length ? `<p class="tel-flirtinfo muted klein-tekst">${delen.map(esc).join(' · ')}</p>` : '';
}
function vBerichten(){
  const g = gesprekken();
  if (tmp.telChat){
    const gs = g.find(x => x.van === tmp.telChat);
    // (nog geen gesprek met je flirt: een lege chat waarin jij als eerste appt)
    const fl = flirt(tmp.telChat);
    if (!gs && fl) return `<div class="tel-kop"><button class="tel-terug" data-i="${act(() => { tmp.telChat = null; })}" aria-label="Terug">‹</button><span class="tel-avatar">😏</span><b>${esc(fl.naam)}</b>${vGevoelensMeter({compact:true, naam:fl.naam})}</div>
      <p class="tel-leeg">Nog geen berichten. Stuur jij het eerste appje?</p>${vSchrijf(fl.naam)}`;
    if (!gs && isContact(tmp.telChat)) return vLegeContactChat(tmp.telChat);
    // (een oud geheim contact uit Contacten, zonder gesprek: lege chat met "Weer contact zoeken")
    if (!gs && exFlirt(tmp.telChat)) return `<div class="tel-kop"><button class="tel-terug" data-i="${act(() => { tmp.telChat = null; })}" aria-label="Terug">‹</button><span class="tel-avatar">💭</span><b>${esc(tmp.telChat)}</b></div>
      <p class="tel-leeg">Nog geen berichten.</p>${vSchrijf(tmp.telChat)}`;
    if (!gs){ tmp.telChat = null; return vBerichten(); }
    markeerGelezen(gs.van);
    // (vinkjes: blauw als de ander daarna nog iets stuurde; "typt…" als een flirt nog moet reageren op jouw laatste appje)
    const lijst = gs.lijst.slice(-12), laatsteIn = lijst.reduce((m, b, i) => b.eigen ? m : i, -1);
    const bubbels = lijst.map((b, i) => {
      if (b.eigen) return vBubbel(b, {laatsteEigen:i > laatsteIn}); // (een appje dat jij zelf stuurde)
      const in_ = vBubbel(b);
      if (!b.antw) return in_;
      if (b.beantwoord != null) return in_ + vBubbel({eigen:true, tekst:b.antw[b.beantwoord].l, ronde:b.ronde}, {laatsteEigen:i === lijst.length - 1});
      return in_ + `<div class="tel-antw">${b.antw.map((a, i) => `<button class="tel-optie" data-i="${act(() => beantwoord(b.id, i))}">${esc(a.l)}</button>`).join('')}</div>`;
    }).join('');
    // gesprek verwijderen: eerst bevestigen
    const wegVraag = tmp.telWeg === gs.van ? `<div class="tel-weg"><span>Gesprek met <b>${esc(gs.van)}</b> verwijderen?</span><span class="tel-weg-knoppen"><button class="tel-optie" data-i="${act(() => { verwijderGesprek(gs.van); tmp.telWeg = null; tmp.telChat = null; })}">🗑️ Ja, verwijderen</button><button class="tel-optie" data-i="${act(() => { tmp.telWeg = null; })}">Annuleren</button></span></div>` : '';
    return `<div class="tel-kop"><button class="tel-terug" data-i="${act(() => { tmp.telChat = null; tmp.telWeg = null; })}" aria-label="Terug">‹</button><span class="tel-avatar">${gs.laatste.icoon || '👤'}</span><b>${esc(gs.van)}</b>${metGevoel(gs.van) ? vGevoelensMeter({compact:true, naam:gs.van}) : ''}<button class="tel-prullenbak" data-i="${act(() => { tmp.telWeg = gs.van; })}" aria-label="Gesprek verwijderen" title="Gesprek verwijderen">🗑️</button></div>${wegVraag}${vFlirtInfo(gs.van)}
      <div class="tel-chat">${bubbels}${flirt(gs.van) && lijst.length && lijst[lijst.length - 1].eigen ? vTypt(gs.van) : ''}</div>${vSchrijf(gs.van)}`;
  }
  const nieuwGesprek = flirts().filter(fl => !g.some(x => x.van === fl.naam) && !verborgen(fl.naam)).map(fl => `<li><button class="tel-gesprek" data-i="${act(() => { tmp.telChat = fl.naam; })}"><span class="tel-avatar">😏</span><span class="tel-naam"><b>${esc(fl.naam)}</b><small>Nieuw nummer · stuur een appje</small></span></button></li>`).join('');
  const nieuwContact = vNieuweContacten(g.map(x => x.van));
  if (!g.length && !nieuwGesprek && !nieuwContact) return `<p class="tel-leeg">Nog geen berichten.</p>`;
  // opruimen: alle gelezen gesprekken in één keer weg (met bevestiging)
  const nOp = opruimbaar().length;
  const opruimen = !nOp ? '' : tmp.telOpruim ? `<div class="tel-weg"><span>${nOp} gelezen ${nOp === 1 ? 'gesprek' : 'gesprekken'} verwijderen?</span><span class="tel-weg-knoppen"><button class="tel-optie" data-i="${act(() => { verwijderGelezen(); tmp.telOpruim = false; })}">🧹 Ja, opruimen</button><button class="tel-optie" data-i="${act(() => { tmp.telOpruim = false; })}">Annuleren</button></span></div>`
    : `<div class="tel-opruim"><button class="tel-optie" data-i="${act(() => { tmp.telOpruim = true; })}">🧹 Gelezen gesprekken opruimen (${nOp})</button></div>`;
  return `${opruimen}<ul class="tel-lijst">${nieuwGesprek}${g.map(x => `<li><button class="tel-gesprek${x.nieuw ? ' nieuw' : ''}" data-i="${act(() => { tmp.telChat = x.van; })}">
    <span class="tel-avatar">${x.laatste.icoon || '👤'}</span><span class="tel-naam"><b>${esc(x.van)}</b><small>${esc(x.laatste.tekst)}</small></span>${x.nieuw ? `<span class="telbadge">${x.nieuw}</span>` : ''}</button></li>`).join('')}${nieuwContact}</ul>`;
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
  const scherm = {berichten:vBerichten, contacten:vContactenApp, krant:vKrantApp, social:vSocialApp, agenda:vAgendaApp}[app]();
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
