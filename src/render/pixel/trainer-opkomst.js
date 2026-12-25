/* ===================== De opkomst van de trainer in pixels (belangrijke wedstrijden als trainer) ===================== */
// In de stijl van de opkomst en het debuut (stijlbron art/chibi_anims.px.js): 's avonds in een vol stadion. Jij (in pak, met
// een das in de clubkleur) komt uit de spelerstunnel en loopt langs de lijn naar de dug-outs; het publiek springt op, de camera
// zoomt in op jou (een gouden naambalk), dan kijkt de camera naar het bestuur in de bestuurskamer op de tribune, en tot slot
// loopt de trainer van de tegenstander naar je toe voor een hand. Boven de tribune hangt een spandoek met wat er op het spel
// staat (DERBY, FINALE, TITELSTRIJD …). 98 beelden van 220×124 op 10 fps.
import { Doek, GROND, Img, inkleuren, speler, sprite } from './rig.js';
import { donker, lookVan } from './atlas.js';
import { fans } from './mensen.js';
import { loopCyclus } from './animaties.js';
import { regelBreedte, tekst, zonderAccent } from './font.js';
import { vertaalPixel } from '../../core/taal.js';

export const TW = 220, TH = 124, T_FPS = 10, T_FRAMES = 98;
// Belangrijke beelden (voor de teksten en de flitsen in trainer-opkomstscene.js)
export const T_MOMENT = {loop:4, aan:30, zoom:36, balk:36, bestuur:50, tegen:60, stop:76, hand:76, schud:78, klaar:92};
const VOET = 106, JIJ_START = 14, JIJ_X = 96, TEGEN_START = 246;
const K = s => s.charCodeAt(0);

// ---------- kleuren ----------
const STIJL = {K:'#0b1022', k:'#1a1414', b:'#3c4a6e', M:'#ffe9a8', w:'#ffffff', C:'#1d1f2c', c:'#2b2e3e', g:'#2f7d3f', G:'#378c48',
  s:'#f7c9a8', S:'#e3a07e', h:'#b5541c', r:'#e0262b', R:'#a3161b', v:'#2b3f9e', i:'#a8744f', n:'#2a1f1c', o:'#ffd84a', O:'#d9a91c', d:'#7a4a2a',
  y:'#ffd21a', Y:'#e39a0c', x:'#c9ced8', z:'#3a3a44', Z:'#16182a', m:'#8fa3bf', I:'#6f4630', t:'#a3161b', e:'#20283c'};

// ---------- het stadion 's avonds ----------
// zaad: andere fans op andere plekken (twee versies om en om: het publiek springt op en neer)
function stadion(info, zaad){
  return sprite(TW, TH, c => {
    c.rect(0, 0, TW, 26, 'K');
    for (let i = 0; i < 22; i++) c.px((i * 47 + 11) % TW, (i * 13 + 3) % 20, 'w');                                          // sterren
    for (const x of [30, 140]){ c.rect(x, 0, 2, 20, 'b'); c.rect(x - 6, 1, 14, 5, 'M'); c.hline(x - 6, 1, 14, 'w'); }       // lichtmasten
    c.rect(0, 22, TW, 42, 'C'); for (let y = 28; y < 62; y += 8) c.hline(0, y, TW, 'c');
    fans(c, zaad % 2, 0, 23, TW, 40, 7);                                         // de volle tribune
    // het spandoek: wat er vandaag op het spel staat, in de clubkleuren
    const sd = vertaalPixel(info.spandoek || ''), schaal = regelBreedte(sd, {scale:2}) + 14 <= 148 ? 2 : 1;
    if (sd){ const bw = Math.max(60, regelBreedte(sd, {scale:schaal}) + 14), x0 = Math.round(80 - bw / 2), y0 = schaal === 2 ? 27 : 30, bh = schaal === 2 ? 15 : 10;
      c.rect(x0, y0, bw, bh, '1'); c.hline(x0, y0, bw, '2'); c.hline(x0, y0 + bh - 1, bw, '2'); c.vline(x0, y0, bh, '2'); c.vline(x0 + bw - 1, y0, bh, '2');
      tekst(c, 80, y0 + 3, sd, '3', {align:'c', scale:schaal}); }
    // de bestuurskamer op de tribune: een glazen loge met een bordje
    c.rect(160, 23, 54, 7, 'o'); c.hline(160, 23, 54, 'O'); tekst(c, 187, 24, 'BESTUUR', 'k', {align:'c'});
    c.rect(160, 30, 54, 20, 'x'); c.rect(162, 32, 50, 16, 'e'); c.hline(162, 44, 50, 'm'); c.hline(162, 45, 50, 'b');
    // de spelerstunnel links: een donkere opening in de tribune
    c.rect(2, 42, 28, 28, 'x'); c.rect(4, 44, 24, 26, 'k'); c.rect(4, 44, 24, 3, 'Z'); c.rect(2, 40, 28, 2, '1');
    // reclamebord in de clubkleuren
    c.rect(30, 62, TW - 30, 8, '1'); c.hline(30, 62, TW - 30, '2'); c.hline(30, 69, TW - 30, '2');
    { const naam = info.clubNaam || ''; const w = regelBreedte(vertaalPixel(naam)) + 18; for (let x = 36; x < TW; x += w) tekst(c, x, 64, naam, '3'); }
    let y = 70, h = 4, i = 0; while (y < TH){ c.rect(0, y, TW, h, i % 2 ? 'G' : 'g'); y += h; h += 2; i++; }                 // gras met banen
    c.hline(0, 113, TW, 'w');                                                                                              // de zijlijn
    // de dug-outs: een plexiglas kap met een bank, links die van jou (clubkleur), rechts die van de tegenstander
    for (const [x, k] of [[36, '1'], [150, '4']]){ c.rect(x, 70, 38, 2, 'm'); c.rect(x, 72, 2, 12, 'm'); c.rect(x + 36, 72, 2, 12, 'm'); c.rect(x + 2, 72, 34, 12, 'e'); c.rect(x + 3, 78, 32, 3, k); c.hline(x + 2, 84, 34, 'z'); }
  });
}
// een bestuurslid in de loge (klein, zoals de fans): een hoofd met een gezicht, een pak en een das
const BAAS = sprite(9, 11, c => { c.rect(1, 0, 7, 2, 'n'); c.rect(1, 1, 7, 5, 's'); c.hline(1, 1, 7, 'n'); c.px(1, 2, 'n'); c.px(7, 2, 'n'); c.px(3, 3, 'k'); c.px(6, 3, 'k'); c.hline(4, 5, 2, 'k'); c.rect(0, 7, 9, 4, 'z'); c.rect(1, 6, 7, 1, 'z'); c.rect(3, 6, 3, 2, 'w'); c.vline(4, 7, 4, 't'); });

// ---------- de figuren ----------
const POSE = {
  staan:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-8, 10], aR:[8, 10]},
  zwaai:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-8, 10], aR:[150, 20], arm:1.3, emo:'blij'},
  zwaai2:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-8, 10], aR:[120, 30], arm:1.3, emo:'blij'},
  zstaan:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-4, 8], aR:[4, 8], zij:true},
  zhand:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-5, 10], aR:[80, 5], zij:true},
  zhand2:{x:35, lL:[-4, 4], lR:[4, 4], aL:[-5, 10], aR:[74, 8], zij:true},
};
loopCyclus(35).forEach((p, k) => { POSE['l' + k] = p; });
// look (atlas.js lookVan) → sprites per pose, met de plek van de voorste hand (na de omlijning; gespiegeld als flip)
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
const glad = (a, e, x) => { const q = Math.min(1, Math.max(0, (x - a) / (e - a))); return q * q * (3 - 2 * q); };

// info = {uit (jouw uiterlijk), tegenUit (de andere trainer), tenue (jouw club), tegenTenue, clubNaam, tegenNaam, naam (jij),
//   spandoek (wat er op het spel staat, in hoofdletters), nr (welk pak), tegenNr}
// Geeft {teken(g, f): beeld f op een context van (TW+2)×(TH+2), flitsen(f), W, H, frames}
export function maakTrainerOpkomst(info = {}){
  const t = info.tenue || {shirt:'#e0262b', accent:'#ffffff'}, ot = info.tegenTenue || {shirt:'#2b3f9e', accent:'#ffd84a'};
  const das = kl => kl.shirt === '#ffffff' || kl.shirt === '#f2f2f2' ? kl.accent : kl.shirt;
  const pal = {...STIJL, 1:t.shirt, 2:donker(t.shirt, .3), 3:t.accent || '#ffffff', 4:ot.shirt, 5:ot.accent || '#ffffff'};
  const achter = [inkleuren(stadion(info, 0), pal), inkleuren(stadion(info, 1), pal)];
  const ik = figuur(lookVan(info.uit || {}, null, {kleding:'pak', das:das(t), nr:info.nr || 0}));
  const tegen = figuur(lookVan(info.tegenUit || {}, null, {kleding:'pak', das:das(ot), nr:info.tegenNr || 3}));
  // waar de andere trainer stopt: zijn hand net naast de jouwe
  const jijHand = handOp(ik('zhand'), JIJ_X), tHand = tegen('zhand', true).hand, TEGEN_X = jijHand[0] + 3 - (tHand[0] - 36), MIDDEN = (JIJ_X + TEGEN_X) / 2;
  const baas = inkleuren(BAAS.outline(K('k')), pal);
  // balken op het scherm (niet ingezoomd): bovenin de wedstrijd, onderin jouw naam
  const titel = zonderAccent(`${info.clubNaam || ''}  -  ${info.tegenNaam || ''}`);
  const titelCv = inkleuren(sprite(TW, 11, c => { c.rect(0, 0, TW, 11, 'K'); c.hline(0, 10, TW, '1'); tekst(c, TW / 2, 3, titel, 'w', {align:'c'}); }), pal);
  const naam = zonderAccent(info.naam || 'TRAINER');
  const naamCv = inkleuren(sprite(TW, 14, c => { c.rect(0, 0, TW, 14, 'O'); c.hline(0, 0, TW, 'w'); c.hline(0, 13, TW, 'Y');
    const lbl = 'TRAINER', lw = regelBreedte(vertaalPixel(lbl)) + 8; c.rect(6, 3, lw, 8, 'K'); tekst(c, 10, 5, lbl, 'y');
    tekst(c, 6 + lw + 6, 5, naam, 'k'); }), STIJL);
  const flitsCv = inkleuren(sprite(9, 9, c => { c.line(4, 0, 4, 8, 'w'); c.line(0, 4, 8, 4, 'w'); c.rect(3, 3, 3, 3, 'w'); c.px(4, 4, 'y'); c.px(2, 2, 'y'); c.px(6, 2, 'y'); c.px(2, 6, 'y'); c.px(6, 6, 'y'); }), STIJL);
  const M = T_MOMENT;
  const binnen = document.createElement('canvas'); binnen.width = TW; binnen.height = TH;
  const b = binnen.getContext('2d'); b.imageSmoothingEnabled = false;
  // de camera: [beeld, zoom, midden x, midden y]; daartussen vloeiend
  const CAM = [[0, 1, 110, 62], [10, 1, 110, 62], [30, 1.5, JIJ_X, 62], [M.zoom, 2, JIJ_X, 60], [M.bestuur - 2, 2, JIJ_X, 60], [M.bestuur + 4, 2.4, 187, 40],
    [M.tegen + 2, 2.4, 187, 40], [M.tegen + 8, 1.2, MIDDEN + 10, 62], [M.stop, 1.3, MIDDEN, 62], [M.schud + 4, 1.9, MIDDEN, 60], [T_FRAMES, 1.9, MIDDEN, 60]];
  function camera(f){
    let i = 0; while (i < CAM.length - 2 && CAM[i + 1][0] <= f) i++;
    const [fa, za, xa, ya] = CAM[i], [fb, zb, xb, yb] = CAM[i + 1], q = glad(fa, fb, f);
    return {z:za + (zb - za) * q, cx:xa + (xb - xa) * q, cy:ya + (yb - ya) * q};
  }
  function teken(g, f){
    // het publiek springt op als je naar buiten komt en bij de hand
    const juich = (f >= M.loop + 4 && f < M.bestuur) || f >= M.schud;
    b.drawImage(achter[juich && (f >> 1) % 2 ? 1 : 0], 0, 0);
    // het bestuur in de loge: de middelste knikt, de rechter klapt mee als je zwaait
    [168, 184, 200].forEach((x, i) => b.drawImage(baas, x - 1, 35 + (i === 1 && f >= M.bestuur && (f >> 2) % 2 ? 1 : 0) + (i === 2 && f >= M.zoom && f < M.bestuur && f % 2 ? 1 : 0)));
    // jij: uit de tunnel, langs de lijn naar de dug-outs, zwaaien naar het publiek, en dan een hand
    const schud = f >= M.schud && f < M.klaar, pomp = schud && (f >> 1) % 2;
    if (f < M.loop) zet(b, ik('zstaan'), JIJ_START);
    else if (f < M.aan) zet(b, ik('l' + (f % 8)), JIJ_START + (JIJ_X - JIJ_START) * (f - M.loop) / (M.aan - M.loop));
    else if (f < M.zoom) zet(b, ik('staan'), JIJ_X);
    else if (f < M.bestuur) zet(b, ik((f >> 1) % 2 ? 'zwaai' : 'zwaai2'), JIJ_X);
    else zet(b, ik(f >= M.hand ? (pomp ? 'zhand2' : 'zhand') : 'zstaan'), JIJ_X);
    // de trainer van de tegenstander komt van rechts (vanaf zijn dug-out) en steekt zijn hand uit
    if (f >= M.tegen){
      const x = TEGEN_START + (TEGEN_X - TEGEN_START) * Math.min(1, (f - M.tegen) / (M.stop - M.tegen));
      zet(b, f < M.stop ? tegen('l' + (f % 8), true) : tegen(pomp ? 'zhand2' : f >= M.hand ? 'zhand' : 'zstaan', true), f < M.stop ? x : TEGEN_X);
    }
    // de fotografen flitsen als je zwaait en bij de hand
    if ((f >= M.zoom && f < M.bestuur) || (f >= M.schud && f < M.klaar + 4)) for (let k = 0; k < 2; k++){ const h = KORREL(f * 7 + k); if (h % 3 === 0) b.drawImage(flitsCv, 12 + h % (TW - 30), 26 + (h >> 8) % 36); }
    // naar het scherm, met de camera (scherpe pixels)
    const {z, cx, cy} = camera(f), sw = Math.round(TW / z), sh = Math.round(TH / z);
    const sx = Math.round(Math.max(0, Math.min(TW - sw, cx - sw / 2))), sy = Math.round(Math.max(0, Math.min(TH - sh, cy - sh / 2)));
    g.clearRect(0, 0, TW + 2, TH + 2); g.fillStyle = STIJL.k; g.fillRect(1, 0, TW, TH + 2); g.fillRect(0, 1, TW + 2, TH);
    g.imageSmoothingEnabled = false; g.drawImage(binnen, sx, sy, sw, sh, 1, 1, TW, TH);
    if (f < 16) g.drawImage(titelCv, 1, 1);
    if (f >= M.balk && f < M.bestuur + 2) g.drawImage(naamCv, 1, TH + 1 - 16);
  }
  const flitsen = f => f === M.zoom + 2 || f === M.schud || f === M.schud + 6;
  return {teken, flitsen, W:TW + 2, H:TH + 2, frames:T_FRAMES};
}
