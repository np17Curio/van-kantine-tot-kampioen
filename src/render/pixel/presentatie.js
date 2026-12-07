/* ===================== De presentatie van een nieuwe speler in pixels (als trainer) ===================== */
// Overdag in een vol stadion: jij (in pak, met een das in de clubkleur) komt met je nieuwe aanwinst uit de spelerstunnel. Boven
// de tribune hangt een spandoek "WELKOM <NAAM>". Hij zet zijn handtekening op de map die jij vasthoudt, jullie geven elkaar een
// hand, en samen houden jullie zijn nieuwe shirt omhoog (met zijn naam en het rugnummer dat jij koos). Daarna gaat hij in het
// tenue van de club hooghouden voor het publiek (een spelletje: render/presentatiescene.js). 220×124, 10 beelden per seconde.
import { BAL, Doek, GROND, Img, inkleuren, speler, sprite, vuist } from './rig.js';
import { donker, lookVan } from './atlas.js';
import { fans } from './opkomst.js';
import { loopCyclus } from './animaties.js';
import { regelBreedte, tekst, zonderAccent } from './font.js';
import { shirtMetNaam } from './contract.js';
import { vertaalPixel } from '../../core/taal.js';

export const PW = 220, PH = 124, P_FPS = 10;
// de vaste stukken (in beelden): binnenlopen, tekenen, de hand, het shirt
export const P_DUUR = {loop:34, teken:26, hand:14, shirt:30};
const VOET = 106, START = 14, JIJ_X = 88, MIDDEN = 110;
const K = s => s.charCodeAt(0);

const STIJL = {K:'#0b1022', k:'#1a1414', b:'#3c4a6e', M:'#ffe9a8', w:'#ffffff', C:'#4a5068', c:'#5a6078', g:'#3f9a4f', G:'#48a958',
  s:'#f7c9a8', S:'#e3a07e', h:'#b5541c', r:'#e0262b', R:'#a3161b', v:'#2b3f9e', i:'#a8744f', n:'#2a1f1c', o:'#ffd84a', O:'#d9a91c', d:'#7a4a2a',
  y:'#ffd21a', Y:'#e39a0c', x:'#c9ced8', z:'#3a3a44', Z:'#16182a', m:'#8fa3bf', I:'#6f4630', t:'#a3161b', e:'#20283c',
  L:'#8fd0f4', l:'#bfe6fa', f:'#efe4cc', F:'#dccdae'};

// ---------- het stadion overdag ----------
function stadion(info, zaad){
  return sprite(PW, PH, c => {
    c.rect(0, 0, PW, 24, 'L'); c.rect(0, 0, PW, 8, 'l');
    for (const [x, y] of [[20, 4], [120, 9], [180, 3]]){ c.rect(x, y, 16, 4, 'w'); c.rect(x + 4, y - 2, 8, 2, 'w'); }        // wolkjes
    c.rect(0, 22, PW, 42, 'C'); for (let y = 28; y < 62; y += 8) c.hline(0, y, PW, 'c');
    fans(c, 0, 0, 23, PW, 40, 5 + zaad); fans(c, 1, 0, 23, PW, 40, 31 + zaad * 3);
    // het spandoek: WELKOM <NAAM>, in de clubkleuren
    const sd = zonderAccent(`${vertaalPixel('WELKOM')} ${info.achternaam || ''}`).trim(), schaal = regelBreedte(sd, {scale:2}) + 14 <= 170 ? 2 : 1;
    const bw = Math.max(60, regelBreedte(sd, {scale:schaal}) + 14), x0 = Math.round(MIDDEN - bw / 2), y0 = schaal === 2 ? 27 : 30, bh = schaal === 2 ? 15 : 10;
    c.rect(x0, y0, bw, bh, '1'); c.hline(x0, y0, bw, '2'); c.hline(x0, y0 + bh - 1, bw, '2'); c.vline(x0, y0, bh, '2'); c.vline(x0 + bw - 1, y0, bh, '2');
    tekst(c, MIDDEN, y0 + 3, sd, '3', {align:'c', scale:schaal});
    // de spelerstunnel links
    c.rect(2, 42, 28, 28, 'x'); c.rect(4, 44, 24, 26, 'k'); c.rect(4, 44, 24, 3, 'Z'); c.rect(2, 40, 28, 2, '1');
    // reclameborden met de clubnaam
    c.rect(30, 62, PW - 30, 8, '1'); c.hline(30, 62, PW - 30, '2'); c.hline(30, 69, PW - 30, '2');
    { const naam = info.clubNaam || ''; const w = regelBreedte(zonderAccent(naam)) + 18; for (let x = 36; x < PW; x += w) tekst(c, x, 64, zonderAccent(naam), '3'); }
    let y = 70, h = 4, i = 0; while (y < PH){ c.rect(0, y, PW, h, i % 2 ? 'G' : 'g'); y += h; h += 2; i++; }
    // de middencirkel (een stukje) en de middenlijn
    for (let a = 0; a < 360; a += 2){ const r = a * Math.PI / 180; c.px(Math.round(MIDDEN + Math.cos(r) * 46), Math.round(104 + Math.sin(r) * 12), 'w'); }
    c.vline(MIDDEN, 72, PH - 72, 'w');
  });
}

// ---------- de figuren ----------
const POSE = {
  staan:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-8, 10], aR:[8, 10]},
  zstaan:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-4, 8], aR:[4, 8], zij:true},
  zhand:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-5, 10], aR:[80, 5], zij:true},
  zhand2:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-5, 10], aR:[74, 8], zij:true},
  pen1:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-5, 10], aR:[66, 30], zij:true},
  pen2:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-5, 10], aR:[60, 36], zij:true},
  zwaai:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-8, 10], aR:[150, 20], arm:1.3, emo:'blij'},
  zwaai2:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-8, 10], aR:[120, 30], arm:1.3, emo:'blij'},
  klap1:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-20, 120], aR:[20, 110], emo:'blij'},
  klap2:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-35, 100], aR:[35, 95], emo:'blij'},
  // het shirt omhoog: jij met je rechterhand, hij met zijn linkerhand (de handen zitten achter het shirt; de vuisten worden erop getekend)
  shirtJij:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-8, 10], aR:[100, 40], arm:1.1, emo:'blij'},
  shirtHem:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-100, 40], aR:[8, 10], arm:1.1, emo:'blij'},
  // hooghouden: rustig staan, en de bal op de wreef (het rechterbeen omhoog)
  hoog0:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-30, 20], aR:[30, 20]},
  hoog1:{x:35, lL:[-4, 4], lR:[40, 30], aL:[-40, 30], aR:[35, 25], emo:'focus'},
  hoog2:{x:35, lL:[-4, 4], lR:[60, 20], aL:[-45, 35], aR:[40, 30], emo:'focus'},
  val:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-10, 150], aR:[10, 150]},
};
loopCyclus(35).forEach((p, k) => { POSE['l' + k] = p; });
function figuur(look){
  const v = {kapsel:look.kapsel, vrouw:look.vrouw, baard:look.baard, kleding:look.kleding, patroon:look.patroon}, cache = new Map();
  return (naam, flip = false) => {
    const sl = naam + (flip ? 'f' : ''); let r = cache.get(sl); if (r) return r;
    const img = new Img(70, 90), c = new Doek(img), [hx, hy] = speler(c, POSE[naam], v);
    let o = img.outline(K('k')); if (flip) o = o.flipX();
    r = {cv:inkleuren(o, look.kleuren), hand:[flip ? o.w - 2 - hx : hx + 1, hy + 1]}; cache.set(sl, r); return r;
  };
}
const zet = (g, fig, x) => g.drawImage(fig.cv, Math.round(x) - 36, VOET - GROND - 1);
const handOp = (fig, x) => [Math.round(x) - 36 + fig.hand[0], VOET - GROND - 1 + fig.hand[1]];
const KORREL = n => { let h = (n * 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };

// de map met het contract (die jij vasthoudt) en de flits van de fotografen
const MAP = sprite(12, 9, c => { c.rect(0, 0, 12, 9, 'd'); c.rect(1, 1, 10, 7, 'w'); c.hline(2, 3, 7, 'x'); c.hline(2, 5, 5, 'x'); c.rect(4, 0, 4, 1, 'z'); });
const FLITS = sprite(9, 9, c => { c.line(4, 0, 4, 8, 'w'); c.line(0, 4, 8, 4, 'w'); c.rect(3, 3, 3, 3, 'w'); c.px(4, 4, 'y'); c.px(2, 2, 'y'); c.px(6, 2, 'y'); c.px(2, 6, 'y'); c.px(6, 6, 'y'); });
const SNIPPER = ['1', '3', 'y', 'w', '2'];

// info = {uit (jij), hemUit (de nieuwe speler), tenue (de club), clubNaam, achternaam, rugnaam, nr (rugnummer), pak (welk pak)}
// Geeft {teken(g, s), W, H, zetNummer(nr)}; s = {fase:'loop'|'nummer'|'teken'|'hand'|'shirt'|'hoog'|'klaar', f (beeld in de fase),
//   bal (hoogte van de bal boven de voet, in pixels), schop (0-2: hoe hoog zijn been is), gevallen, juich, snippers}
export function maakPresentatie(info = {}){
  const t = info.tenue || {shirt:'#e0262b', accent:'#ffffff', patroon:'strepen', broek:'#ffffff', sok:'#e0262b'};
  const das = t.shirt === '#ffffff' || t.shirt === '#f2f2f2' ? t.accent : t.shirt;
  const pal = {...STIJL, 1:t.shirt, 2:donker(t.shirt, .3), 3:t.accent || '#ffffff'};
  const achter = [inkleuren(stadion(info, 0), pal), inkleuren(stadion(info, 1), pal)];
  const jij = figuur(lookVan(info.uit || {}, null, {kleding:'pak', das, nr:info.pak || 0}));
  const hemCasual = figuur(lookVan(info.hemUit || {}, null, {kleding:'casual'}));
  const hemTenue = figuur(lookVan(info.hemUit || {}, t));
  const mapCv = inkleuren(MAP.outline(K('k')), STIJL), flitsCv = inkleuren(FLITS, STIJL), balCv = inkleuren(BAL, STIJL);
  const shirtKl = {'(':t.shirt, ')':donker(t.shirt, .3), '[':t.accent || '#ffffff'};
  let shirtCv = null;
  const zetNummer = nr => { shirtCv = inkleuren(shirtMetNaam(info.rugnaam || '', nr, t.patroon === 'strepen').outline(K('k')), {...STIJL, ...shirtKl}); };
  zetNummer(info.nr);
  const vuistCv = kl => inkleuren(sprite(5, 5, c => vuist(c, 2, 2, 's')).outline(K('k')), {...STIJL, s:kl});
  const vuisten = [vuistCv('#f7c9a8')];
  // waar hij staat bij de hand: zijn hand net naast de jouwe
  const jijHand = handOp(jij('zhand'), JIJ_X), hHand = hemCasual('zhand', true).hand, HEM_X = jijHand[0] + 3 - (hHand[0] - 36);
  const binnen = document.createElement('canvas'); binnen.width = PW; binnen.height = PH;
  const b = binnen.getContext('2d'); b.imageSmoothingEnabled = false;
  // de camera: in het begin het hele stadion, daarna iets ingezoomd op jullie twee
  const camVan = s => s.fase === 'loop' ? {z:1 + .3 * Math.min(1, Math.max(0, (s.f - 20) / 14)), cx:MIDDEN, cy:64}
    : s.fase === 'hoog' || s.fase === 'klaar' ? {z:1.4, cx:MIDDEN - 8, cy:80} : {z:1.3, cx:MIDDEN, cy:64};

  function teken(g, s){
    const f = s.f || 0, juich = s.juich || s.fase === 'loop' && f > 6 || s.fase === 'shirt' || s.fase === 'hand';
    b.drawImage(achter[juich && (f >> 1) % 2 ? 1 : 0], 0, 0);
    if (s.fase === 'loop'){
      const q = Math.min(1, f / (P_DUUR.loop - 6)), xJ = START + (JIJ_X - START) * q, xH = START - 18 + (HEM_X - START + 18) * q;
      if (q < 1){ zet(b, hemCasual('l' + (f % 8)), xH); zet(b, jij('l' + ((f + 4) % 8)), xJ); }
      else { zet(b, hemCasual('zstaan', true), HEM_X); zet(b, jij((f >> 1) % 2 ? 'zwaai' : 'zwaai2'), JIJ_X); }
    } else if (s.fase === 'nummer'){
      zet(b, hemCasual('zstaan', true), HEM_X); zet(b, jij('zstaan'), JIJ_X);
    } else if (s.fase === 'teken'){
      // jij houdt de map vast, hij tekent (de handtekening groeit)
      const jf = jij('zhand'), [mx, my] = handOp(jf, JIJ_X);
      zet(b, jf, JIJ_X); b.drawImage(mapCv, mx - 4, my - 7);
      b.fillStyle = '#1b2138'; for (let i = 0; i < Math.min(8, Math.floor(f / 2)); i++) b.fillRect(mx - 2 + i, my - 4 - ((i * 3) % 2), 1, 1);
      zet(b, hemCasual(f % 4 < 2 ? 'pen1' : 'pen2', true), HEM_X + 2);
    } else if (s.fase === 'hand'){
      const pomp = (f >> 1) % 2;
      zet(b, jij(pomp ? 'zhand2' : 'zhand'), JIJ_X); zet(b, hemCasual(pomp ? 'zhand2' : 'zhand', true), HEM_X);
    } else if (s.fase === 'shirt'){
      // samen het shirt omhoog, van voren; de fotografen flitsen
      const xJ = MIDDEN - 24, xH = MIDDEN + 24;
      zet(b, jij('shirtJij'), xJ); zet(b, hemCasual('shirtHem'), xH);
      const sx = MIDDEN - Math.floor(shirtCv.width / 2), sy = 60 - (f < 3 ? 3 - f : 0);
      b.drawImage(shirtCv, sx, sy); b.drawImage(vuisten[0], sx - 2, sy - 1); b.drawImage(vuisten[0], sx + shirtCv.width - 3, sy - 1);
    } else {
      // hooghouden: hij in het tenue, jij klapt aan de kant
      const xH = MIDDEN + 6, gevallen = !!s.gevallen;
      zet(b, jij(juich && (f >> 1) % 2 ? 'klap1' : 'klap2'), MIDDEN - 44);
      zet(b, hemTenue(gevallen ? 'val' : s.schop === 2 ? 'hoog2' : s.schop === 1 ? 'hoog1' : 'hoog0'), xH);
      const by = VOET - 12 - Math.round(s.bal || 0), bx = gevallen ? xH + 14 + Math.min(20, f) : xH + 9;
      b.drawImage(balCv, bx - 5, gevallen ? VOET - 8 : by - 5);
    }
    // de fotografen flitsen bij de hand en het shirt
    if (s.fase === 'hand' || s.fase === 'shirt') for (let k = 0; k < 2; k++){ const h = KORREL(f * 7 + k + (s.fase === 'shirt' ? 99 : 0)); if (h % 3 === 0) b.drawImage(flitsCv, 12 + h % (PW - 30), 26 + (h >> 8) % 36); }
    // snippers als het feest is (na het shirt en een mooie reeks)
    if (s.snippers) for (let k = 0; k < 40; k++){ const h = KORREL(k * 31 + 7), x = (h % PW + Math.sin((f + k) / 3) * 3) | 0, y = ((h >> 9) % 80 + f * (1 + k % 3)) % (PH - 10);
      b.fillStyle = pal[SNIPPER[k % SNIPPER.length]]; b.fillRect(x, y, 2, 1 + (k + f) % 2); }
    const {z, cx, cy} = camVan(s), sw = Math.round(PW / z), sh = Math.round(PH / z);
    const sx = Math.round(Math.max(0, Math.min(PW - sw, cx - sw / 2))), sy = Math.round(Math.max(0, Math.min(PH - sh, cy - sh / 2)));
    g.clearRect(0, 0, PW + 2, PH + 2); g.fillStyle = STIJL.k; g.fillRect(1, 0, PW, PH + 2); g.fillRect(0, 1, PW + 2, PH);
    g.imageSmoothingEnabled = false; g.drawImage(binnen, sx, sy, sw, sh, 1, 1, PW, PH);
  }
  return {teken, zetNummer, W:PW + 2, H:PH + 2};
}
