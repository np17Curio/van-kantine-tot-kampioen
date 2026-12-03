import { S } from '../../core/state.js';
import { esc } from '../../core/utils.js';
import { CLUBS, DIVS, LAAGSTE, ligaVan, rondesVan } from '../../data/gegevens.js';
import { cupNaam, thuisLand } from '../../data/landen.js';
import { stand } from '../competitie/spelers.js';
import { ZONES, zone, zoneNaam } from '../media/nieuws.js';

/* ===================== Trainer: wie promoveert, wie degradeert? ===================== */
// De regels van je land (LIGA in gegevens.js), precies zoals bepaalPromotie (seizoen/kampioen.js) en de nacompetitie
// (competitie/nacompetitie.js) ze na het seizoen uitvoeren. Elke zin is een eigen tekstblok (voor de vertaling).
const pt = n => `${n} ${n === 1 ? 'punt' : 'punten'}`;
const wed = n => `${n} ${n === 1 ? 'wedstrijd' : 'wedstrijden'}`;

// De regels van league t, als losse zinnen
export function promotieRegels(t){
  const L = ligaVan(thuisLand()), po = L.po, n = stand(t).length;
  if (po.soort === 'geen' || (!L.omhoog && !L.omlaag)) return [`Geen promotie of degradatie: de ${DIVS[t]} is een gesloten competitie, net als in het echt.`]
    .concat(t === 1 ? [`Europa: de nummers 1 en 2 gaan volgend seizoen naar de ${cupNaam('cl')}, de nummers 3 en 4 naar de ${cupNaam('eur')}.`] : []);
  const r = [];
  if (t === 1){
    r.push(`Europa: de nummers 1 en 2 gaan volgend seizoen naar de ${cupNaam('cl')}, de nummers 3 en 4 naar de ${cupNaam('eur')}.`);
    const a = n - L.omlaag + 1;
    r.push(L.omlaag === 1 ? `Degradatie: de nummer ${n} degradeert direct naar de ${DIVS[LAAGSTE]}.` : L.omlaag === 2 ? `Degradatie: de nummers ${a} en ${n} degraderen direct naar de ${DIVS[LAAGSTE]}.` : `Degradatie: de nummers ${a} tot en met ${n} degraderen direct naar de ${DIVS[LAAGSTE]}.`);
    if (po.soort === 'barrage') r.push(`Barrage: de nummer ${po.boven} speelt na het seizoen één wedstrijd tegen de nummer ${po.onder} van de ${DIVS[LAAGSTE]}. Bij verlies degradeert de nummer ${po.boven}.`);
    return r;
  }
  r.push(L.omhoog === 1 ? `Promotie: alleen de kampioen promoveert direct naar de ${DIVS[t - 1]}.` : L.omhoog === 2 ? `Promotie: de nummers 1 en 2 promoveren direct naar de ${DIVS[t - 1]}.` : `Promotie: de nummers 1 tot en met ${L.omhoog} promoveren direct naar de ${DIVS[t - 1]}.`);
  if (po.soort === 'barrage') r.push(`Barrage: de nummer ${po.onder} speelt na het seizoen één wedstrijd tegen de nummer ${po.boven} van de ${DIVS[t - 1]}. Bij winst promoveert de nummer ${po.onder}.`);
  else if (po.soort === 'playoff') r.push(`Play-offs: de nummers ${po.van} tot en met ${po.tot} spelen halve finales (${po.van} tegen ${po.tot}, ${po.van + 1} tegen ${po.tot - 1}) en een finale. Alleen de winnaar promoveert.`);
  r.push(t >= LAAGSTE ? `Degraderen kan niet: de ${DIVS[t]} is de laagste league in het spel.` : '');
  return r.filter(Boolean);
}

// Waar sta jij ten opzichte van die plekken? (na de eerste wedstrijd)
export function promotieStatus(id, t){
  const st = stand(t), n = st.length, i = st.indexOf(id), p = i + 1, e = S.tab[id];
  if (i < 0 || !e || !e.g) return [];
  const L = ligaVan(thuisLand()), po = L.po, dicht = po.soort === 'geen' || (!L.omhoog && !L.omlaag);
  const ptn = k => (S.tab[st[k]] || {pt:0}).pt, over = k => Math.max(0, rondesVan(t) - ((S.tab[st[k]] || {}).g || 0));
  const kanNog = achter => achter <= over(i) * 3; // (inhalen: je moet het verschil nog kunnen goedmaken)
  const r = [];
  const nogTe = over(i);
  if (t === 1 || dicht){
    r.push(p === 1 ? (n > 1 ? `Jij staat 1e. Voorsprong op de nummer 2: ${pt(ptn(0) - ptn(1))}.` : 'Jij staat 1e.') : (ptn(0) > e.pt ? `Jij staat ${p}e: ${pt(ptn(0) - e.pt)} achter koploper ${CLUBS[st[0]].n}.` : `Jij staat ${p}e, met evenveel punten als koploper ${CLUBS[st[0]].n}.`));
    if (t === 1){
      if (p <= 2) r.push(`Nu een plek in de ${cupNaam('cl')}.`);
      else if (p <= 4) r.push(`Nu een plek in de ${cupNaam('eur')}.`);
      else if (n >= 4 && ptn(3) > e.pt) r.push(`Nog ${pt(ptn(3) - e.pt)} achter de nummer 4 (${cupNaam('eur')}).`);
      if (!dicht){
        const veilig = (po.soort === 'barrage' ? po.boven - 1 : n - L.omlaag) - 1, z = zone(t, i, n); // (veilig: de laagste plek zonder degradatie of barrage)
        if (z === 'degr' || z === 'pod'){
          r.push(z === 'degr' ? 'Je staat op een degradatieplek.' : 'Nu zou je de barrage tegen degradatie spelen.', ptn(veilig) > e.pt ? `Nog ${pt(ptn(veilig) - e.pt)} achter de nummer ${veilig + 1} (veilig).` : `Evenveel punten als de nummer ${veilig + 1} (veilig).`);
        } else if (veilig + 1 < n) r.push(`Voorsprong op de nummer ${veilig + 2} (${po.soort === 'barrage' ? 'barrage' : 'degradatie'}): ${pt(e.pt - ptn(veilig + 1))}.`);
      }
    }
    if (nogTe) r.push(`Nog ${wed(nogTe)} te spelen: maximaal ${nogTe * 3} punten erbij.`);
    return r;
  }
  // De tweede league: promotie
  const laatsteDirect = L.omhoog - 1, z = zone(t, i, n);
  if (i <= laatsteDirect){
    const volg = laatsteDirect + 1;
    if (volg >= n) r.push(`Jij staat ${p}e: een directe promotieplek.`);
    else { const voor = e.pt - ptn(volg);
      r.push(`Jij staat ${p}e: een directe promotieplek.`, voor > 0 ? `Voorsprong op de nummer ${volg + 1}: ${pt(voor)}.` : `Evenveel punten als de nummer ${volg + 1}: het doelsaldo beslist.`);
      // Zeker? Geen enkele club vanaf de nummer volg+1 kan je nog inhalen
      if (st.slice(volg).every((x, k) => ptn(volg + k) + over(volg + k) * 3 < e.pt)) r.push('Promotie is binnen! Niemand kan jullie nog van een promotieplek halen.');
    }
  } else {
    const achter = ptn(laatsteDirect) - e.pt;
    r.push(achter > 0 ? `Jij staat ${p}e: nog ${pt(achter)} achter de nummer ${laatsteDirect + 1} (directe promotie).` : `Jij staat ${p}e, met evenveel punten als de nummer ${laatsteDirect + 1} (directe promotie).`);
    // de laagste plek die nog iets oplevert: de barrage of de laatste plek in de play-offs (of anders de laatste promotieplek)
    const k = Math.min(n - 1, po.soort === 'barrage' ? po.onder - 1 : po.soort === 'playoff' ? po.tot - 1 : laatsteDirect);
    if (z === 'po') r.push(po.soort === 'barrage' ? 'Nu zou je de barrage om promotie spelen.' : 'Nu zou je de play-offs om promotie spelen.');
    else if (k > laatsteDirect && k < i && ptn(k) > e.pt) r.push(`Nog ${pt(ptn(k) - e.pt)} achter de nummer ${k + 1} (${po.soort === 'barrage' ? 'barrage' : 'play-offs'}).`);
    if (k < i && !kanNog(ptn(k) - e.pt)) r.push(k > laatsteDirect ? 'Promotie is niet meer haalbaar: ook de nacompetitie is buiten bereik.' : 'Promotie is niet meer haalbaar.');
    else if (!kanNog(achter)) r.push(k > laatsteDirect ? 'Directe promotie is niet meer haalbaar, de nacompetitie nog wel.' : 'Promotie is niet meer haalbaar.');
  }
  if (nogTe) r.push(`Nog ${wed(nogTe)} te spelen: maximaal ${nogTe * 3} punten erbij.`);
  return r;
}

// Welke zones komen in league t voor? Voor de uitleg onder de stand (precies de zones die zone() geeft)
export function vZoneLegenda(t){
  const n = stand(t).length, ks = new Set(); for (let i = 0; i < n; i++){ const z = zone(t, i, n); if (z) ks.add(z); }
  const l = Object.keys(ZONES).filter(k => ks.has(k));
  return l.length ? `<div class="zones">${l.map(k => `<span class="z-${k}">${esc(zoneNaam(k))}</span>`).join('')}</div>` : '';
}
// Een paneel: de regels en jouw positie. o23: bij de O23 promoveert niemand. kort: alleen de regels
export function vPromotiePaneel(T0, kort = false){
  if (T0.o23) return `<div class="paneel"><span class="label">Promotie en degradatie</span><p class="klein-tekst">In de O23-competitie promoveert en degradeert niemand. Je wordt beoordeeld op je klassering en op de talenten die je klaarstoomt voor het eerste elftal.</p></div>`;
  const t = CLUBS[T0.club].t, regels = promotieRegels(t), st = kort ? [] : promotieStatus(T0.club, t);
  return `<div class="paneel"><span class="label">Promotie en degradatie · ${esc(DIVS[t])}</span>
    ${st.map(x => `<p><b>${esc(x)}</b></p>`).join('')}
    ${regels.map(x => `<p class="klein-tekst">${esc(x)}</p>`).join('')}</div>`;
}
