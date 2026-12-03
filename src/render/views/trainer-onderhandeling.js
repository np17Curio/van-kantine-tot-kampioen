import { S } from '../../core/state.js';
import { keuzeKnop, knop } from '../../core/ui.js';
import { esc, geldTxt } from '../../core/utils.js';
import { CLUBS } from '../../data/gegevens.js';
import { POS_NAAM } from '../../game/competitie/spelers.js';
import { metVoorletter } from '../../game/media/nieuws.js';
import { AGENTEN, BOD_STAPPEN, DOORVERKOOP, LOON_STAPPEN, ROLLEN, TEKENGELD, TERMIJN_RENTE, betaling, bodBedrag, doeBod, doeVoorstel, extraKost, loonBedrag, neemLoonEis, neemTegenbod, onderh, teken, tekengeld, trekLabel, trekTerug, zetAanbod, zetExtra } from '../../game/trainer/onderhandeling.js';
import { vensterSleutel } from '../../game/trainer/transfers.js';

/* ===================== Trainer: de onderhandeling over een aankoop (bovenaan de tab Transfers) ===================== */
// zeg = fn => () => { tmp.trMelding = fn(); } (zoals in render/views/trainer.js)
const WIE = {club:'Club', agent:'Zaakwaarnemer', speler:'Speler', jij:'Jij', info:''};
const STAPPEN = [['club', 'De club'], ['speler', 'De speler'], ['deal', 'Deal']];

// Een meter (geduld als bolletjes, stemming als balk)
const bolletjes = (n, max) => `<span class="oh-bollen" aria-label="${n} van ${max}">${Array.from({length:max}, (_, i) => `<i class="${i < n ? 'aan' : ''}"></i>`).join('')}</span>`;
const stemmingKlas = s => s >= 65 ? 'r-veilig' : s >= 35 ? 'r-gem' : 'r-riskant';
const stemmingTxt = s => s >= 65 ? 'Ontspannen' : s >= 35 ? 'Geïrriteerd' : 'Op ontploffen';
function meters(geduld, max, stemming){
  return `<div class="oh-meters"><span class="oh-meter"><span class="label">Geduld</span>${bolletjes(geduld, max)}</span>
    <span class="oh-meter"><span class="label">Stemming</span><span class="oh-balk"><span class="${stemmingKlas(stemming)}" style="width:${Math.max(4, stemming)}%"></span></span><span class="risico ${stemmingKlas(stemming)}">${stemmingTxt(stemming)}</span></span></div>`;
}
function gesprek(O){
  const naam = w => w === 'club' ? esc(O.dir) : w === 'agent' && O.ag ? esc(O.ag.naam) : w === 'speler' ? esc(metVoorletter(O)) : '';
  return `<div class="oh-log">${O.log.slice().reverse().map(r => r.w === 'info' ? `<p class="oh-info">${esc(r.t)}</p>`
    : `<div class="oh-regel oh-${r.w}"><span class="oh-wie">${r.w === 'jij' ? WIE.jij : `<b>${naam(r.w)}</b> <span class="muted">${WIE[r.w]}</span>`}</span><p>${esc(r.t)}</p></div>`).join('')}</div>`;
}
const stappen = fase => `<div class="oh-stappen">${STAPPEN.map(([k, l], i) => { const nu = STAPPEN.findIndex(s => s[0] === fase), j = nu < 0 ? 1 : nu;
  return `<span class="oh-stap ${i < j ? 'klaar' : i === j ? 'nu' : ''}">${l}</span>`; }).join('')}</div>`;

export function vOnderhandeling(zeg){
  const T0 = S.trainer, O = onderh();
  // De tweede termijn van een eerdere aankoop is betaald (alleen in het venster waarin dat gebeurde)
  const tb = T0 && T0.termijnBetaald && T0.termijnBetaald.venster === vensterSleutel() ? `<p class="melding klein-tekst">Tweede termijn betaald aan ${esc(T0.termijnBetaald.aan)}: <b>${geldTxt(T0.termijnBetaald.som)}</b></p>` : '';
  if (!O) return tb;
  const pos = POS_NAAM[O.pos].toLowerCase(), klasse = O.kLo != null ? (O.kLo === O.kHi ? `${O.kLo}` : `${O.kLo}-${O.kHi}`) : `${O.k}`;
  const kop = `<div class="oh-kop"><div><span class="label">Onderhandeling</span><h3>${esc(metVoorletter(O))}</h3>
      <p class="klein-tekst muted">${pos} · ${O.lft} jaar · klasse <b>${klasse}</b> · <span>${esc(O.clubNaam)}</span></p></div>${stappen(O.fase)}</div>`;
  const [tl, tk] = trekLabel(O.trek);
  const trek = `<p class="klein-tekst">Interesse van de speler: <span class="risico ${tk}">${tl}</span></p>`;
  const terug = knop(O.fase === 'mislukt' ? 'Sluiten' : 'Terugtrekken', zeg(trekTerug), 'klein tweede', `data-blijf${O.fase === 'mislukt' ? '' : ' title="De club wil deze transferperiode dan niet meer met je praten"'}`);

  if (O.fase === 'club'){
    const b = O.ext.termijnen;
    return `${tb}<div class="paneel onderh oh-fase-club">${kop}
      ${meters(O.geduld, O.geduldMax, O.stemming)}
      ${O.rivaal ? `<p class="oh-rivaal"><span class="tag">Concurrentie</span> <span>${esc(O.rivaal)}</span></p>` : ''}
      ${gesprek(O)}
      <div class="oh-feiten"><span>Vraagprijs <b>${geldTxt(O.vraag)}</b></span>${O.tegen ? `<span>Hun tegenbod <b>${geldTxt(O.tegen)}</b></span>` : ''}<span>Budget <b>${geldTxt(T0.budget)}</b></span></div>
      ${trek}
      <span class="label">Extra's (maken de club soepeler)</span>
      <div class="rij oh-extra">${knop(`${b ? '✓ ' : ''}In termijnen betalen`, zeg(() => zetExtra('termijnen')), `klein${b ? ' actief' : ''}`, `data-blijf title="De helft nu, de rest in de volgende transferperiode. Kost ${Math.round(TERMIJN_RENTE * 100)}% extra."`)}${knop(`${O.ext.doorverkoop ? '✓ ' : ''}Doorverkooppercentage (${DOORVERKOOP}%)`, zeg(() => zetExtra('doorverkoop')), `klein${O.ext.doorverkoop ? ' actief' : ''}`, `data-blijf title="Verkoop je hem later, dan krijgt ${esc(O.clubNaam)} ${DOORVERKOOP}% van de transfersom."`)}</div>
      <span class="label">Jouw bod</span>
      <div class="keuzes oh-boden">${O.tegen ? keuzeKnop(`Tegenbod aannemen: ${geldTxt(O.tegen)}`, b ? `Nu ${geldTxt(betaling(O, O.tegen).nu)}` : '', zeg(neemTegenbod), 'data-blijf') : ''}${BOD_STAPPEN.map(([st, l]) => { const som = bodBedrag(O, st), bt = betaling(O, som);
        return keuzeKnop(geldTxt(som), b ? `${l} · nu ${geldTxt(bt.nu)}` : l, zeg(() => doeBod(st)), `data-blijf${bt.nu > T0.budget ? ' disabled' : ''}`); }).join('')}</div>
      <div class="rij">${terug}</div></div>`;
  }
  if (O.fase === 'speler'){
    const A = O.ag, a = O.aanb, kost = extraKost(O), tot = O.betaal.nu + kost;
    const rij = (label, opties, veld) => `<span class="label">${label}</span><div class="rij oh-opties">${opties.map(([w, l, t]) => knop(l, zeg(() => zetAanbod(veld, w)), `klein${a[veld] === w ? ' actief' : ''}`, `data-blijf${t ? ` title="${esc(t)}"` : ''}`)).join('')}</div>`;
    const lonen = LOON_STAPPEN.map(([st, l]) => [loonBedrag(O, st), `${geldTxt(loonBedrag(O, st))} (${l})`]);
    if (A.tegen && !lonen.some(([w]) => w === A.tegen)) lonen.push([A.tegen, `${geldTxt(A.tegen)} (zijn tegenvoorstel)`]);
    return `${tb}<div class="paneel onderh oh-fase-speler">${kop}
      <p class="klein-tekst">Akkoord met ${esc(O.clubNaam)}: <b>${geldTxt(O.betaal.tot)}</b>${O.betaal.later ? ` <span class="muted">(nu ${geldTxt(O.betaal.nu)}, later ${geldTxt(O.betaal.later)})</span>` : ''}</p>
      <p class="klein-tekst">Zaakwaarnemer <b>${esc(A.naam)}</b> <span class="tag">${AGENTEN[A.type].n}</span></p>
      ${meters(A.geduld, A.geduldMax, A.stemming)}
      ${gesprek(O)}
      ${trek}
      <div class="oh-feiten"><span>Zijn eis <b>${geldTxt(A.wens)}</b> per seizoen</span><span>Hij verwacht: <b>${ROLLEN[A.verwacht].n}</b></span></div>
      ${rij('Salaris per seizoen', lonen, 'loon')}
      ${rij('Contract', [1, 2, 3, 4, 5].map(j => [j, `${j} jaar`]), 'jaren')}
      ${rij('Rol (belofte)', Object.entries(ROLLEN).map(([k, r]) => [k, r.n, r.d]), 'rol')}
      ${rij('Tekengeld', TEKENGELD.map(([f, l]) => [tekengeld(O, f), f ? `${geldTxt(tekengeld(O, f))} (${l})` : l]), 'tg')}
      <p class="klein-tekst muted">Tekengeld en het loon boven zijn huidige salaris (${geldTxt(A.basisLoon)}) betaal je het eerste seizoen uit je transferbudget.</p>
      <div class="oh-feiten"><span>Nu uit je budget <b class="${tot > T0.budget ? 'fouttxt' : ''}">${geldTxt(tot)}</b></span><span>Budget <b>${geldTxt(T0.budget)}</b></span></div>
      <div class="rij">${knop('Voorstel doen', zeg(doeVoorstel), 'hoofd', 'data-blijf')}${A.tegen ? knop(`Zijn eis aannemen (${geldTxt(A.tegen)})`, zeg(neemLoonEis), 'klein', 'data-blijf') : ''}${terug}</div></div>`;
  }
  if (O.fase === 'deal'){
    const a = O.akkoord;
    return `${tb}<div class="paneel onderh oh-fase-deal">${kop}
      <div class="oh-deal"><span class="oh-deal-woord">Deal!</span><p>${esc(metVoorletter(O))} komt naar ${esc(CLUBS[T0.club].n)}.</p></div>
      ${gesprek(O)}
      <div class="oh-feiten oh-samenvatting"><span>Transfersom <b>${geldTxt(O.betaal.tot)}</b></span>${O.betaal.later ? `<span>Tweede termijn <b>${geldTxt(O.betaal.later)}</b></span>` : ''}<span>Salaris <b>${geldTxt(a.loon)}</b> per seizoen</span><span>Contract <b>${a.jaren} jaar</b></span><span>Rol <b>${ROLLEN[a.rol].n}</b></span>${a.tg ? `<span>Tekengeld <b>${geldTxt(a.tg)}</b></span>` : ''}${O.ext.doorverkoop ? `<span>Doorverkoop <b>${DOORVERKOOP}%</b></span>` : ''}</div>
      <div class="rij">${knop('✍ Contract tekenen', zeg(teken), 'hoofd oh-teken')}</div></div>`;
  }
  // mislukt: het verslag blijft staan tot je het sluit
  return `${tb}<div class="paneel onderh oh-fase-mislukt">${kop}${gesprek(O)}<p class="fouttxt">${esc(O.uit)}</p><div class="rij">${terug}</div></div>`;
}
