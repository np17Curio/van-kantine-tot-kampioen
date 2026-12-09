import { S } from '../../core/state.js';
import { keuzeKnop } from '../../core/ui.js';
import { clamp, esc } from '../../core/utils.js';
import { POS_KIND } from '../../game/prive/kindvoetbal.js';
import { drukLabel, erfgenaamOpties, generatieVan, isErfgenaam, startErfgenaam, vergelijking } from '../../game/nacarriere/erfgenaam.js';
import '../../styles/erfgenaam.css';

/* ===================== Nieuw spel+: de keuze, het paneel in de week en de stamboom ===================== */

// Op het eindscherm: verder als je kind (of een neefje/nichtje). Het nieuwe spel komt in dezelfde opslagplek.
export function vErfgenaamKeuze(){
  if (!S || !S.sp) return '';
  const opties = erfgenaamOpties(); if (!opties.length) return '';
  const neef = opties[0].soort === 'neef';
  const bevestig = 'data-bevestig="Je carrière wordt afgesloten en bewaard in de stamboom. Je speelt verder als de volgende generatie." data-ja="Ja, verder"';
  const knoppen = opties.map(o => {
    const wie = o.soort === 'neef' ? (o.vrouw ? 'je nichtje' : 'je neefje') : (o.vrouw ? 'je dochter' : 'je zoon');
    const sub = o.soort === 'neef' ? 'Het kind van je broer of zus. Een bekende achternaam, maar iets minder van jouw talent.'
      : [`${o.leeftijd} jaar`, o.pos ? POS_KIND[o.pos] : '', o.talent != null ? `talent ${o.talent}` : '', o.leeftijd < 15 ? 'je speelt verder als het kind 15 is' : o.leeftijd > 15 ? 'het verhaal begint toen het kind 15 was' : ''].filter(Boolean).join(' · ');
    return keuzeKnop(`${o.vrouw ? '👧' : '👦'} Verder als ${wie} ${esc(o.naam)}`, sub, () => startErfgenaam(o), bevestig);
  }).join('');
  return `<div class="paneel erf-keuze"><span class="label">Nieuw spel+ · de volgende generatie</span>
    <p>${neef ? 'Je hebt geen kinderen, maar je familienaam kan voortleven.' : 'Je naam leeft voort.'} Je speelt verder als een nieuwe speler van 15, met jouw achternaam en een deel van jouw talent. Maar iedereen kent die naam: verwacht vergelijkingen.</p>
    <div class="keuzes">${knoppen}</div>${vDynastie(true)}</div>`;
}

// De stamboom: alle afgesloten generaties (en op het eindscherm ook de huidige carrière)
export function vDynastie(metHuidig = false){
  if (!S) return '';
  const rijen = [...(S.dynastie || [])]; if (metHuidig && S.sp) rijen.push({...generatieVan(S), huidig:true});
  if (rijen.length < 2 && !(S.dynastie || []).length) return '';
  return `<div class="erf-stamboom"><span class="label">Stamboom</span><ol>${rijen.map((g, i) => `<li class="${g.huidig ? 'huidig' : ''}">
    <span class="erf-gen">${i + 1}</span><div><b>${esc(g.naam)}</b> <span class="muted klein-tekst">${g.van}–${g.tot}${g.huidig ? ' · nu' : ''}</span>
    <div class="klein-tekst">${g.wed} wed · ${g.g} goals · ${g.a} assists · klasse ${g.maxOvr}${g.nPrijzen ? ` · ${g.nPrijzen} ${g.nPrijzen === 1 ? 'prijs' : 'prijzen'}` : ''}</div>
    ${g.clubs.length ? `<div class="muted klein-tekst">${g.clubs.map(esc).join(' → ')}</div>` : ''}
    ${g.legende.length ? `<div class="klein-tekst erf-legende">★ Clublegende bij ${g.legende.map(esc).join(', ')}</div>` : ''}</div></li>`).join('')}</ol></div>`;
}

// In het weekscherm: je ouder, de druk van de naam en hoe je ervoor staat
export function vErfgenaamPaneel(){
  if (!isErfgenaam()) return '';
  const E = S.sp.erfgenaam, o = E.ouder, v = vergelijking(), d = Math.round(E.druk);
  const rij = (l, [jij, hij]) => `<tr><td class="muted">${l}</td><td class="${jij > hij ? 'goedtxt' : ''}"><b>${jij}</b></td><td class="${hij > jij ? 'goedtxt' : ''}"><b>${hij}</b></td></tr>`;
  return `<div class="paneel erf-paneel"><span class="label">De naam ${esc(String(S.sp.naam).split(' ').slice(1).join(' ') || S.sp.naam)} · generatie ${E.gen}</span>
    <div class="erf-druk" title="Hoe meer druk, hoe meer moraal en focus het kost. Goed spelen en sterke antwoorden halen de druk weg."><span class="dk">Druk van de naam</span>
      <span class="erf-balk"><i style="width:${clamp(d, 0, 100)}%" class="${d >= 75 ? 'hoog' : d >= 55 ? 'mid' : ''}"></i></span><b>${drukLabel(d)}</b></div>
    <table class="tabel erf-tabel"><thead><tr><th></th><th>Jij</th><th>Je ${esc(o.rel)}</th></tr></thead><tbody>
      ${rij('Goals', v.g)}${rij('Wedstrijden', v.wed)}${rij('Hoogste klasse', v.ovr)}${rij('Prijzen', v.prijzen)}</tbody></table>
    <p class="muted klein-tekst">${esc(o.naam)}${o.legende.length ? ` · clublegende bij ${o.legende.map(esc).join(', ')}` : ''}${E.beter ? ' · jij bent nu beter' : ''}</p>
    ${(S.dynastie || []).length > 1 ? vDynastie() : ''}</div>`;
}
