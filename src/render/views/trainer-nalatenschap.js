import { S } from '../../core/state.js';
import { esc } from '../../core/utils.js';
import { bijnaam, grootGemaakt, nalaClubs, nalaStats, nala } from '../../game/trainer/nalatenschap.js';
import { isOudeClubAanbod, oudeClubAanbodTekst } from '../../game/trainer/oude-club.js';

/* ===================== Trainer: jouw nalatenschap (overzicht) ===================== */
const icoon = p => /Trainer van het Jaar|Jeugdtrainer/.test(p) ? '⭐' : /^Kampioen/.test(p) ? '🏆' : '🥇';
const plekTxt = p => p == null ? '–' : `${p}e`;

export function vTrainerNalatenschap(){
  const T0 = S.trainer; if (!T0) return '<div class="paneel"><p class="muted">Je bent (nog) geen trainer geweest.</p></div>';
  const st = nalaStats(), bn = bijnaam(st), clubs = nalaClubs(), groot = grootGemaakt(12), N = nala(), prijzen = T0.prijzen || [];
  const periode = P => `${P.van}${P.tot && P.tot !== P.van ? `–${P.tot}` : P.tot ? '' : '–nu'}`;
  return `<div class="paneel nala-kop"><span class="label">Jouw nalatenschap als trainer</span>
      <p class="nala-bijnaam">De fans noemen je <b>"${esc(bn.n)}"</b></p><p class="muted">${esc(bn.d)}</p></div>
    <div class="feiten" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr))">
      <div><span class="label">Wedstrijden</span><b>${st.wed}</b></div><div><span class="label">Gewonnen</span><b>${st.w} (${st.pct}%)</b></div>
      <div><span class="label">Seizoenen</span><b>${st.seizoenen}</b></div><div><span class="label">Clubs</span><b>${st.clubs}</b></div>
      <div><span class="label">Prijzen</span><b>${st.prijzen}</b></div><div><span class="label">Ontslagen</span><b>${st.ontslagen}</b></div></div>
    <div class="paneel"><span class="label">Prijzen</span>${prijzen.length ? `<div class="prijzen">${prijzen.map(p => `<span class="prijs">${icoon(p)} ${esc(p)}</span>`).join('')}</div>` : '<p class="muted">Nog geen prijzen. Die komen nog.</p>'}</div>
    <div class="paneel"><span class="label">Clubs die je trainde</span>${clubs.length ? `<div class="tabelwrap"><table class="tabel"><thead><tr><th>Club</th><th>Periode</th><th>Sz</th><th>Wed</th><th>Winst</th><th>Beste</th><th>Prijzen</th></tr></thead><tbody>${clubs.slice().reverse().map(P =>
      `<tr class="${P.id === T0.club && !P.tot && !T0.gestopt ? 'mij' : ''}"><td>${esc(P.n)}${P.o23 ? ' O23' : ''}${P.oud ? ' <span class="tag" title="Je oude club als speler">🏠</span>' : ''}${P.land && P.land !== clubs[0].land ? ` <span class="muted klein-tekst">${esc(P.land)}</span>` : ''}</td><td>${periode(P)}</td><td>${P.sz}</td><td>${P.wed}</td><td>${P.pct}%</td><td>${plekTxt(P.beste)}</td><td>${P.prijzen.length ? P.prijzen.map(icoon).join('') : ''}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">Nog geen hele seizoenen bijgehouden.</p>'}</div>
    <div class="paneel"><span class="label">Spelers die je groot maakte</span>${groot.length ? `<div class="tabelwrap"><table class="tabel"><thead><tr><th>Speler</th><th>Club</th><th>Klasse</th><th>Groei</th></tr></thead><tbody>${groot.map(e =>
      `<tr><td>${esc(e.vn || e.n)}${e.lft0 <= 21 ? ' <span class="tag" title="Kwam als talent">🌱</span>' : ''}</td><td class="klein-tekst">${esc(e.club)}${e.o23 ? ' O23' : ''}</td><td>${e.k0} → <b>${e.kMax}</b></td><td class="goedtxt">+${e.groei}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">Nog geen speler die onder jou echt doorbrak. Geef de jeugd een kans!</p>'}</div>
    ${N.seizoenen.length ? `<div class="paneel"><span class="label">Seizoen voor seizoen</span>${N.seizoenen.slice().reverse().map(s => `<p class="muted klein-tekst">${esc(s.s)} · ${esc(s.club)} · ${plekTxt(s.plek)} in de ${esc(s.div)}${s.promo ? ' · gepromoveerd' : s.degr ? ' · gedegradeerd' : ''}${s.prijzen.length ? ` · ${s.prijzen.map(icoon).join('')}` : ''}</p>`).join('')}</div>` : ''}
    ${S.einde && S.einde.trainerSlot ? `<div class="kampioen"><span class="label">Je afscheid</span><p>${esc(S.einde.trainerSlot)}</p></div>` : ''}`;
}
// Het speciale aanbod van je oude club (in vTrainerAanbod, binnen de kaart van het aanbod)
export function vOudeClubBod(a){
  if (!isOudeClubAanbod(a)) return '';
  return `<span class="label oudeclub-label">🏠 Je oude club</span><p class="muted klein-tekst">${esc(oudeClubAanbodTekst(a))}</p>`;
}
