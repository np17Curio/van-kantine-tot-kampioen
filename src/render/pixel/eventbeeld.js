/* ===================== Eventbeeld: een klein pixelplaatje bij een event ===================== */
// Bij elk event (views/week.js: vEvent) staat links van de tekst (op een smal scherm erboven) een plaatje van 96×56 pixels
// in twee beelden, die om de beurt te zien zijn: een telefoon die trilt, een pen die tekent, een handdruk die schudt.
// Welk plaatje: ev.beeld (als een event zelf iets kiest, bv. 'test' of 'camera'), anders volgt het de soort van het event.
// Geen woorden in beeld (het pixelfont wordt niet vertaald): alleen cijfers en tekens. Elk plaatje wordt één keer getekend.
import { Img, Doek, inkleuren, sprite } from './rig.js';
import { tekst } from './font.js';

export const EB_W = 96, EB_H = 56;
const K = s => s.charCodeAt(0);
// De kleuren (sleutels). 1 en 2 = de achtergrond (donker en het lichtere vlak achter het voorwerp): die verschillen per beeld
const PAL = {k:'#1a1414', w:'#ffffff', W:'#d8dde8', g:'#8c97b0', G:'#55525e', d:'#2b3350', D:'#1c2238', l:'#c6f432', L:'#8fb81e',
  r:'#e0262b', R:'#a3161b', y:'#ffd21a', Y:'#d9a40e', o:'#f08a24', s:'#f7c9a8', S:'#e3a07e', u:'#c08a54', U:'#8a5a32', v:'#6b4426',
  h:'#b5541c', a:'#9fdcff', A:'#3a7bd5', B:'#1e4fa0', n:'#378c48', N:'#2a6b38', P:'#f0508c', p:'#ffb3cf', f:'#efe4cc', F:'#dccdae', m:'#3a2a4a'};
// per soort: [achtergrond, het lichtere vlak]
const ACHTER = {contract:['#1a2440', '#26345a'], telefoon:['#14263a', '#1f3b57'], chat:['#2a1830', '#40244a'], handdruk:['#16281e', '#22402e'],
  trofee:['#2a2010', '#4a3a16'], foto:['#2a1f1a', '#3d2e26'], klembord:['#132a1c', '#1d4029'], krant:['#1e1e26', '#30303c'],
  berichten:['#22162e', '#3a2450'], test:['#24182a', '#3d2846'], camera:['#2a1216', '#47202a']};

// ---------- tekenhulpjes ----------
// een voorwerp op een eigen laag, met 1px zwarte omlijning eromheen (het beeld groeit 1 pixel aan elke kant)
const los = (w, h, ...stappen) => sprite(w, h, ...stappen).outline(K('k'));
// een rechthoek met afgeronde hoeken (1 pixel eraf)
function rond(c, x, y, w, h, k){ c.rect(x + 1, y, w - 2, h, k); c.rect(x, y + 1, w, h - 2, k); }
// een kader: zwarte rand, gevuld
function kader(c, x, y, w, h, k, vul){ c.rect(x, y, w, h, k); c.rect(x + 1, y + 1, w - 2, h - 2, vul); }
// een stuk van een cirkelrand: van hoek a0 tot a1 (graden, 0 = rechts, 90 = onder)
function boog(c, cx, cy, r, a0, a1, k){
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++){
    const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI;
    if (Math.abs(d - r) < .6 && a >= a0 && a <= a1) c.px(x, y, k);
  }
}
// een vonkje: een kruisje van 3 (klein) of 5 pixels (groot) met een wit hart
function vonk(c, x, y, k, groot = false){ const n = groot ? 2 : 1; c.rect(x - n, y, n * 2 + 1, 1, k); c.rect(x, y - n, 1, n * 2 + 1, k); c.px(x, y, 'w'); }
// een hartje van 7×6 of 9×8
const HART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const HART_GROOT = ['.###.###.', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
function hartje(c, x, y, k, groot = false){ (groot ? HART_GROOT : HART).forEach((rij, r) => [...rij].forEach((b, i) => { if (b === '#') c.px(x + i, y + r, k); })); c.px(x + 1, y + 1, 'w'); }
// de achtergrond: donker met een lichter ovaal achter het voorwerp en wat stipjes
function achter(c, licht = true){
  c.rect(0, 0, EB_W, EB_H, '1');
  if (licht) c.ellipse(48, 28, 36, 22, '2');
  for (let i = 0; i < 14; i++){ const x = (i * 37 + 11) % EB_W, y = (i * 23 + 5) % EB_H; if (!c.is(x, y, '2')) c.px(x, y, '2'); }
}
// een tafelblad onderaan (vanaf y)
function tafel(c, y){ c.rect(0, y, EB_W, EB_H - y, 'u'); c.hline(0, y, EB_W, 'k'); c.hline(0, y + 1, EB_W, 'f'); for (let x = 3; x < EB_W; x += 17) c.hline(x, y + 4 + (x % 3), 7, 'U'); }

// Een smartphone (breedte w, hoogte h) met wat er op het scherm staat (scherm(c, x0, y0, sw, sh): het scherm begint op x0, y0)
function telefoon(w, h, scherm){
  return los(w, h, c => {
    rond(c, 0, 0, w, h, 'd'); c.rect(1, 1, 1, h - 2, 'D');
    c.rect(2, 4, w - 4, h - 8, 'k'); c.rect(3, 5, w - 6, h - 10, 'a');
    c.hline(Math.floor(w / 2) - 2, 2, 4, 'G');                           // de luidspreker
    c.hline(Math.floor(w / 2) - 3, h - 3, 6, 'g');                       // de balk onderaan
    scherm(c, 3, 5, w - 6, h - 10);
  });
}

// ---------- de beelden: (c, f) met f = 0 of 1 ----------
const BEELDEN = {
  // transfer: een contract met een pen die tekent, munten ernaast, een kop koffie
  contract(c, f){
    achter(c); tafel(c, 44);
    c.stamp(los(30, 40, p => {
      p.rect(0, 0, 30, 40, 'f'); p.rect(25, 0, 5, 5, 'F'); p.line(25, 0, 29, 4, 'g'); p.rect(26, 0, 4, 4, '\0'); // (omgevouwen hoek)
      p.rect(4, 4, 16, 2, 'G');
      [[4, 9, 21], [4, 12, 19], [4, 15, 22], [4, 18, 16], [4, 21, 20], [4, 24, 12]].forEach(([x, y, n]) => p.hline(x, y, n, 'g'));
      p.circ(7, 32, 3, 'r'); p.circ(7, 32, 1, 'R');                       // het zegel
      p.hline(13, 35, 14, 'G');                                            // de handtekeningregel
      const krabbel = [[13, 33], [15, 31], [16, 34], [18, 31], [19, 33], [21, 31], [22, 34], [24, 32]];
      for (let i = 1; i < (f ? krabbel.length : 4); i++) p.line(krabbel[i - 1][0], krabbel[i - 1][1], krabbel[i][0], krabbel[i][1], 'B');
    }), 26, 6);
    // de pen: de punt op het einde van de handtekening
    const [tx, ty] = f ? [27 + 24, 7 + 32] : [27 + 18, 7 + 31];
    c.line(tx + 1, ty - 1, tx + 15, ty - 17, 'k', 5); c.line(tx + 2, ty - 2, tx + 14, ty - 16, 'B', 3); c.line(tx + 8, ty - 9, tx + 13, ty - 15, 'A', 1);
    c.line(tx + 11, ty - 15, tx + 14, ty - 12, 'g', 2);                 // de klem
    c.px(tx, ty, 'k'); c.px(tx + 1, ty - 1, 'G'); c.px(tx + 2, ty - 1, 'k'); c.px(tx + 1, ty - 2, 'k');
    // munten
    c.stamp(los(16, 13, m => { for (let i = 0; i < 3; i++){ const y = 8 - i * 3; m.ellipse(8, y + 1, 7, 2, 'Y'); m.ellipse(8, y, 7, 2, 'y'); m.hline(3, y + 1, 10, 'Y'); } m.hline(5, 1, 3, 'w'); }), 70, 33);
    vonk(c, f ? 84 : 72, f ? 30 : 33, 'y', !f);
    // koffie, met stoom
    c.stamp(los(10, 9, k => { k.rect(0, 0, 8, 9, 'w'); k.rect(1, 1, 6, 2, 'v'); k.rect(8, 2, 2, 1, 'w'); k.rect(9, 2, 1, 4, 'w'); k.rect(8, 5, 2, 1, 'w'); k.hline(1, 7, 6, 'W'); }), 7, 36);
    for (let i = 0; i < 3; i++) c.px(10 + ((i + f) % 2) * 2, 32 - i * 2, 'W'), c.px(13 - ((i + f) % 2), 31 - i * 2, 'g');
  },
  // een telefoon die gaat: hij trilt heen en weer, met golfjes ernaast
  telefoon(c, f){
    achter(c);
    const dx = f ? 1 : -1;
    c.stamp(telefoon(24, 42, (s, x, y, w, h) => {
      s.rect(x, y, w, 5, 'B'); s.hline(x + 2, y + 2, 6, 'a');             // de balk bovenaan
      const mx = x + Math.floor(w / 2);
      s.circ(mx, y + 19, 7, 'W'); s.circ(mx, y + 18, 3, 's'); s.rect(mx - 3, y + 14, 7, 2, 'h'); s.ellipse(mx, y + 24, 5, 2, 'A'); s.rect(mx - 5, y + 25, 11, 1, 'W');
      s.circ(x + 4, y + h - 5, 3, 'k'); s.circ(x + 4, y + h - 5, 2, 'n'); s.hline(x + 3, y + h - 5, 3, 'w');      // opnemen
      s.circ(x + w - 5, y + h - 5, 3, 'k'); s.circ(x + w - 5, y + h - 5, 2, 'r'); s.hline(x + w - 6, y + h - 5, 3, 'w'); // ophangen
    }), 35 + dx, 6);
    // golfjes: om de beurt dichtbij en verder weg
    for (const [cx, kant] of [[48 + dx, 1], [48 + dx, -1]]){
      const r0 = f ? 19 : 17;
      for (const r of f ? [r0, r0 + 5] : [r0]) kant > 0 ? boog(c, cx, 27, r, -35, 35, 'l') : (boog(c, cx, 27, r, 145, 180, 'l'), boog(c, cx, 27, r, -180, -145, 'l'));
    }
    // trillijntjes onder de telefoon
    c.hline(39 - dx, 51, 3, 'g'); c.hline(53 - dx, 51, 3, 'g'); if (f) c.hline(46, 52, 4, 'g');
  },
  // privé: een telefoon met chatballonnen en een hartje dat opstijgt
  chat(c, f){
    achter(c);
    c.stamp(telefoon(26, 44, (s, x, y, w) => {
      s.rect(x, y, w, 5, 'm'); s.circ(x + 3, y + 2, 1, 'p'); s.hline(x + 6, y + 2, 6, 'W');
      const bal = (bx, by, bw, k, rk) => { rond(s, bx, by, bw, 6, rk); rond(s, bx + 1, by + 1, bw - 2, 4, k); };
      bal(x + 1, y + 7, 13, 'W', 'g'); bal(x + 6, y + 15, 13, 'p', 'P'); bal(x + 1, y + 23, 10, 'W', 'g');
      if (f) bal(x + 9, y + 31, 10, 'p', 'P');
      else for (let i = 0; i < 3; i++) s.px(x + 3 + i * 2, y + 33, 'g');   // (typt...)
      s.rect(x + 3, y + 9, 1, 1, 'P');
    }), 22, 5);
    // een hartje dat opstijgt, en kleintjes eromheen
    const hy = f ? 9 : 13;
    c.stamp(los(9, 8, h => hartje(h, 0, 0, 'P', true)), 58, hy);
    c.stamp(los(7, 6, h => hartje(h, 0, 0, 'p')), f ? 74 : 72, f ? 26 : 30);
    if (f) c.stamp(los(7, 6, h => hartje(h, 0, 0, 'P')), 62, 34);
    // een ballon met drie puntjes naast de telefoon
    c.stamp(los(14, 10, b => { rond(b, 0, 0, 14, 8, 'w'); b.rect(2, 8, 2, 1, 'w'); b.px(1, 9, 'w'); for (let i = 0; i < 3; i++) if (i <= f + 1) b.rect(3 + i * 3, 3, 2, 2, 'P'); }), 4, 12);
    vonk(c, f ? 86 : 88, f ? 12 : 16, 'p');
  },
  // sponsor: een handdruk (een pak en een sportmouw), die op en neer schudt
  handdruk(c, f){
    achter(c);
    const dy = f ? 2 : -1;
    // links: het pak (donkerblauw, witte manchet); rechts: de sportmouw van het merk (lime)
    c.stamp(los(28, 14, m => { m.rect(0, 0, 28, 14, 'B'); m.rect(0, 0, 28, 2, 'A'); m.rect(25, 0, 3, 14, 'w'); m.rect(25, 0, 1, 14, 'W'); m.rect(8, 4, 1, 4, 'g'); }), -1, 22 + dy);
    c.stamp(los(28, 14, m => { m.rect(0, 0, 28, 14, 'l'); m.rect(0, 11, 28, 3, 'L'); m.rect(0, 0, 3, 14, 'w'); m.rect(6, 2, 22, 2, 'w'); }), 69, 23 + dy);
    // de rechterhand (achter): de handpalm, met de vingertoppen die onder de linkerhand uitsteken
    c.stamp(los(40, 15, h => { rond(h, 18, 0, 22, 13, 'u'); h.rect(18, 10, 22, 3, 'U'); rond(h, 0, 9, 22, 6, 'u'); h.hline(1, 13, 20, 'U'); for (const x of [5, 10, 15]) h.vline(x, 10, 4, 'U'); }), 31, 25 + dy);
    // de linkerhand (voor): de vingers om de andere hand heen, met knokkels
    c.stamp(los(30, 12, h => { rond(h, 0, 0, 30, 12, 's'); h.rect(0, 9, 30, 3, 'S'); for (const x of [17, 21, 25]) h.vline(x, 2, 9, 'S'); h.hline(17, 1, 12, 'w'); }), 26, 24 + dy);
    // de duim van de rechterhand bovenop
    c.stamp(los(12, 5, d => { rond(d, 0, 0, 12, 5, 'u'); d.hline(1, 4, 10, 'U'); d.hline(2, 1, 4, 'S'); }), 42, 21 + dy);
    // schudlijntjes en vonkjes
    for (const x of [44, 50]) c.vline(x, f ? 13 : 45, 3, 'W');
    vonk(c, 20, 12, 'y', !!f); vonk(c, 78, 10, 'y', !f); vonk(c, 84, 46, 'l', !!f); vonk(c, 12, 46, 'l', !f);
  },
  // hoogtepunt: een gouden beker met een ster, stralen erachter en vonkjes
  trofee(c, f){
    c.rect(0, 0, EB_W, EB_H, '1');
    // stralen vanuit het midden (om de beurt verschoven)
    for (let i = 0; i < 12; i++){ const a = (i / 12 + (f ? 1 / 24 : 0)) * Math.PI * 2; if (i % 2) continue;
      c.poly([48, 26, 48 + Math.cos(a - .14) * 70, 26 + Math.sin(a - .14) * 70, 48 + Math.cos(a + .14) * 70, 26 + Math.sin(a + .14) * 70], '2'); }
    c.ellipse(48, 52, 26, 4, 'D');                                         // schaduw
    c.stamp(los(34, 44, t => {
      // de handvatten
      for (const [x, d] of [[5, -1], [28, 1]]){ t.ellipse(x, 12, 5, 6, 'Y'); t.ellipse(x, 12, 3, 4, '\0'); }
      // de kom
      t.poly([5, 3, 29, 3, 27, 14, 23, 20, 11, 20, 7, 14], 'y'); t.rect(5, 2, 24, 3, 'y'); t.hline(5, 2, 24, 'w');
      t.poly([22, 5, 27, 5, 26, 14, 22, 19], 'Y'); t.rect(9, 5, 2, 9, 'w');
      // de steel, de knop en de voet
      t.rect(15, 20, 4, 8, 'Y'); t.rect(15, 20, 1, 8, 'y'); t.rect(12, 27, 10, 3, 'y'); t.hline(12, 29, 10, 'Y');
      t.rect(8, 31, 18, 11, 'v'); t.rect(8, 31, 18, 2, 'U'); t.rect(12, 35, 10, 4, 'y'); t.hline(12, 38, 10, 'Y');
      // de ster op de kom
      const ster = ['..#..', '.###.', '#####', '.###.', '##.##']; ster.forEach((r, y) => [...r].forEach((b, x) => { if (b === '#') t.px(15 + x, 8 + y, 'w'); }));
    }), 31, 6);
    vonk(c, f ? 22 : 18, f ? 12 : 18, 'w', !!f); vonk(c, f ? 74 : 78, f ? 20 : 12, 'w', !f); vonk(c, 26, 40, 'y', !f); vonk(c, 72, 42, 'y', !!f);
    // confetti
    const kl = ['r', 'l', 'a', 'P'];
    for (let i = 0; i < 10; i++){ const x = (i * 29 + 7) % EB_W, y = ((i * 17 + 3) + f * 3) % 50; if (x > 30 && x < 66) continue; c.rect(x, y, 2, 1 + (i + f) % 2, kl[i % 4]); }
  },
  // verhaal: een fotolijstje aan de muur (een veldje met een doeltje, een bal en een klein spelertje), met een glimlijn
  foto(c, f){
    c.rect(0, 0, EB_W, EB_H, '1');
    for (let x = 4; x < EB_W; x += 8) c.vline(x, 0, EB_H, '2');            // behang
    c.line(48, 3, 33, 9, 'G'); c.line(48, 3, 63, 9, 'G'); c.px(48, 2, 'g'); // het touwtje en de spijker
    c.stamp(los(42, 38, l => {
      l.rect(0, 0, 42, 38, 'u'); l.rect(0, 0, 42, 2, 'f'); l.rect(0, 0, 2, 38, 'f'); l.rect(40, 0, 2, 38, 'U'); l.rect(0, 36, 42, 2, 'U');
      l.rect(4, 4, 34, 30, 'k'); l.rect(5, 5, 32, 28, 'a');
      l.circ(32, 10, 3, 'y');                                              // zon
      l.rect(5, 22, 32, 11, 'n'); for (let x = 5; x < 37; x += 8) l.rect(x, 22, 4, 11, 'N'); l.hline(5, 22, 32, 'k');
      l.rect(8, 14, 1, 9, 'w'); l.rect(8, 14, 9, 1, 'w'); l.rect(16, 14, 1, 9, 'w');  // het doeltje
      for (let y = 16; y < 22; y += 2) l.hline(9, y, 7, 'W');
      // het spelertje
      l.circ(26, 17, 2, 's'); l.rect(25, 14, 3, 1, 'h'); l.rect(24, 20, 5, 4, 'r'); l.rect(24, 24, 5, 2, 'w'); l.rect(24, 26, 1, 3, 's'); l.rect(28, 26, 1, 3, 's');
      l.circ(31, 29, 1, 'w'); l.px(31, 29, 'k');                           // de bal
      // de glimlijn over het glas
      const [gx, gy] = f ? [7, 31] : [7, 12]; for (let i = 0; i < 4; i++){ l.px(gx + i, gy - i, 'w'); l.px(gx + i + 3, gy - i, 'w'); }
    }), 27, 8);
    // een dagboekje met een lintje op de plank eronder
    c.rect(0, 50, EB_W, 6, 'U'); c.hline(0, 50, EB_W, 'k'); c.hline(0, 51, EB_W, 'u');
    c.stamp(los(14, 5, b => { b.rect(0, 0, 14, 5, 'R'); b.rect(1, 1, 12, 1, 'f'); b.vline(9, 0, 5, 'y'); }), 72, 44);
    c.stamp(los(9, 9, b => hartje(b, 1, 1, 'P')), 12, 40 + f);
  },
  // bij de club: een klembord met een tactiek en een fluitje
  klembord(c, f){
    achter(c);
    c.stamp(los(36, 46, b => {
      rond(b, 0, 2, 36, 44, 'u'); b.rect(0, 40, 36, 4, 'U');
      b.rect(3, 6, 30, 34, 'k'); b.rect(4, 7, 28, 32, 'n');
      for (let y = 7; y < 39; y += 8) b.rect(4, y, 28, 4, 'N');
      b.hline(4, 22, 28, 'w'); b.circ(18, 22, 4, 'w'); b.circ(18, 22, 3, 'N'); b.hline(15, 22, 7, 'w');
      b.rect(11, 7, 14, 5, 'w'); b.rect(12, 7, 12, 4, 'n'); b.rect(11, 34, 14, 5, 'w'); b.rect(12, 35, 12, 4, 'n');
      // kruisjes en rondjes
      const kruis = (x, y) => { b.px(x - 1, y - 1, 'r'); b.px(x + 1, y - 1, 'r'); b.px(x, y, 'r'); b.px(x - 1, y + 1, 'r'); b.px(x + 1, y + 1, 'r'); };
      const rondje = (x, y) => { b.rect(x - 1, y - 1, 3, 3, 'y'); b.px(x, y, 'n'); };
      kruis(9, 16); kruis(27, 17); kruis(18, 27); rondje(9, 30); rondje(26, 30); rondje(14, 15);
      // de pijl: wordt langer
      const eind = f ? 12 : 18; b.line(9, 29, 9 + (f ? 4 : 2), eind + 4, 'w'); b.line(9 + (f ? 4 : 2), eind + 4, 18, eind, 'w');
      b.px(17, eind - 1, 'w'); b.px(18, eind + 1, 'w'); b.px(16, eind, 'w');
      // de klem
      b.rect(11, 0, 14, 6, 'g'); b.rect(11, 0, 14, 1, 'W'); b.rect(15, 1, 6, 2, 'G');
    }), 18, 4);
    // het fluitje aan een rood koord
    c.line(56, 10, 62, 22, 'r', 2); c.line(62, 22, 66, 28, 'r', 2);
    c.stamp(los(18, 11, w => { w.circ(5, 5, 5, 'g'); w.rect(5, 1, 13, 5, 'g'); w.rect(5, 1, 13, 1, 'W'); w.circ(4, 4, 2, 'W'); w.rect(8, 3, 3, 2, 'G'); w.circ(5, 5, 1, 'G'); }), 62, 26);
    if (f){ for (const [x0, y0, x1, y1] of [[83, 26, 87, 22], [84, 30, 89, 30], [83, 34, 87, 38]]) c.line(x0, y0, x1, y1, 'w'); }
    else for (const [x0, y0, x1, y1] of [[83, 28, 85, 26], [84, 31, 86, 31]]) c.line(x0, y0, x1, y1, 'W');
  },
  // de krant: een voorpagina met een kop (blokjes, geen letters) en een foto, met een knipperend sterretje '!'
  krant(c, f){
    achter(c);
    c.stamp(los(50, 44, p => {
      p.rect(0, 0, 50, 44, 'f'); p.rect(47, 0, 3, 44, 'F');
      p.rect(8, 3, 34, 4, 'k'); for (let x = 11; x < 42; x += 6) p.vline(x, 3, 4, 'f');   // de naam van de krant
      p.hline(3, 9, 44, 'k'); p.hline(3, 11, 44, 'k');
      p.rect(3, 13, 12, 3, 'r');
      p.rect(3, 18, 44, 3, 'k'); p.rect(3, 22, 30, 3, 'r');                // de kop, de laatste regel rood
      for (const x of [9, 17, 25, 36, 43]) p.vline(x, 18, 3, 'f'); for (const x of [10, 20]) p.vline(x, 22, 3, 'f');
      p.rect(3, 27, 20, 14, 'k'); p.rect(4, 28, 18, 12, 'g'); p.rect(4, 36, 18, 4, 'N');   // de foto
      p.circ(13, 31, 2, 's'); p.rect(11, 34, 5, 4, 'r'); p.rect(15, 31, 1, 3, 's');        // (een juichend spelertje)
      for (let y = 28; y < 41; y += 2) p.hline(25, y, y % 4 ? 21 : 18, 'g');
    }), 22, 7);
    // de knipperende ster met een uitroepteken
    const ster = los(17, 17, s => {
      for (let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2 + (f ? .2 : 0); s.line(8, 8, 8 + Math.round(Math.cos(a) * 8), 8 + Math.round(Math.sin(a) * 8), 'y', 2); }
      s.circ(8, 8, 5, 'y'); s.rect(8, 4, 2, 5, 'r'); s.rect(8, 10, 2, 2, 'r');
    });
    c.stamp(ster, f ? 64 : 65, f ? 2 : 3);
    vonk(c, 14, 14, 'w', !!f); vonk(c, 82, 44, 'w', !f);
  },
  // een telefoon vol meldingen: een rood bolletje met een getal, en hij trilt
  berichten(c, f){
    achter(c);
    const dx = f ? 1 : -1;
    c.stamp(telefoon(26, 44, (s, x, y, w) => {
      s.rect(x, y, w, 4, 'm');
      // (in het tweede beeld schuift er bovenaan een nieuwe melding bij)
      for (let i = 0; i < 4 + f; i++){ const yy = y + 5 + i * 6, j = i + 1 - f;
        rond(s, x + 1, yy, w - 2, 5, 'w'); s.rect(x + 2, yy + 1, 3, 3, ['r', 'P', 'A', 'l', 'o'][j]); s.hline(x + 6, yy + 1, 10 - (j % 3) * 2, 'G'); s.hline(x + 6, yy + 3, 12, 'W'); }
    }), 34 + dx, 7);
    // het rode bolletje met het aantal
    const n = f ? '99+' : '98', bw = f ? 17 : 13;
    c.stamp(los(bw, 9, b => { rond(b, 0, 0, bw, 9, 'r'); tekst(b, 3, 2, n, 'w'); }), 52 + dx, 2);
    // uitroeptekens en trillijntjes
    for (const [x, y] of f ? [[20, 14], [76, 34]] : [[22, 28], [74, 18]]){ c.stamp(los(3, 8, e => { e.rect(0, 0, 3, 5, 'y'); e.rect(0, 6, 3, 2, 'y'); }), x, y); }
    for (const x of [30, 64]) c.vline(x + (x < 48 ? -dx : dx) * 2, 22, 10, 'g');
    if (f){ c.vline(26, 24, 6, 'g'); c.vline(68, 24, 6, 'g'); }
  },
  // een zwangerschapstest: eerst één streepje, dan een tweede en een plusje
  test(c, f){
    achter(c);
    c.ellipse(48, 41, 32, 3, '1');                                         // schaduw
    c.stamp(los(66, 16, t => {
      rond(t, 0, 0, 66, 16, 'w'); t.rect(0, 12, 66, 4, 'W'); t.rect(2, 13, 62, 2, 'W');
      rond(t, 46, 0, 20, 16, 'A'); t.rect(46, 12, 20, 4, 'B'); for (let x = 50; x < 64; x += 3) t.vline(x, 3, 9, 'B');   // de dop met ribbels
      rond(t, 8, 4, 16, 8, 'k'); t.rect(9, 5, 14, 6, 'W');                 // het venster met de streepjes
      t.rect(18, 5, 2, 6, 'P'); if (f) t.rect(13, 5, 2, 6, 'P'); else t.rect(13, 5, 2, 6, 'W');
      rond(t, 28, 4, 9, 8, 'k'); t.rect(29, 5, 7, 6, 'W');                 // het tweede venster: een plusje
      if (f){ t.rect(31, 7, 3, 1, 'A'); t.rect(32, 6, 1, 3, 'A'); } else t.rect(31, 7, 3, 1, 'g');
      t.rect(3, 2, 40, 1, 'w');
    }), 14, 22);
    if (f){ c.stamp(los(9, 8, h => hartje(h, 0, 0, 'p', true)), 22, 6); c.stamp(los(7, 6, h => hartje(h, 0, 0, 'P')), 70, 10); vonk(c, 50, 10, 'y', true); }
    else { c.stamp(los(5, 7, q => { q.rect(0, 0, 5, 1, 'W'); q.rect(4, 0, 1, 3, 'W'); q.rect(2, 2, 3, 1, 'W'); q.rect(2, 2, 1, 2, 'W'); q.rect(2, 5, 1, 2, 'W'); }), 30, 6);
      c.stamp(los(5, 7, q => { q.rect(0, 0, 5, 1, 'W'); q.rect(4, 0, 1, 3, 'W'); q.rect(2, 2, 3, 1, 'W'); q.rect(2, 2, 1, 2, 'W'); q.rect(2, 5, 1, 2, 'W'); }), 62, 8); }
  },
  // chantage: een camera die flitst
  camera(c, f){
    achter(c);
    if (f){ // de flits: een felle straal vanuit het flitslicht
      for (let i = 0; i < 10; i++){ const a = i / 10 * Math.PI * 2; c.line(33, 13, 33 + Math.round(Math.cos(a) * 16), 13 + Math.round(Math.sin(a) * 12), 'y', 2); }
      c.circ(33, 13, 6, 'w');
    }
    c.stamp(los(48, 32, k => {
      rond(k, 0, 5, 48, 27, 'G'); k.rect(0, 5, 48, 4, 'g'); k.rect(0, 28, 48, 4, 'D');
      rond(k, 6, 0, 12, 7, 'G'); rond(k, 8, 1, 8, 5, f ? 'w' : 'W');      // het flitslicht
      rond(k, 33, 2, 8, 4, 'r');                                           // de knop
      k.rect(0, 13, 48, 3, 'D');
      k.circ(26, 18, 11, 'k'); k.circ(26, 18, 10, 'g'); k.circ(26, 18, 8, 'k'); k.circ(26, 18, 7, 'B'); k.circ(26, 18, 4, 'A');
      k.rect(22, 14, 3, 2, 'w'); k.px(29, 21, 'a');
      k.circ(42, 11, 1, f ? 'r' : 'R');                                    // het lampje
    }), 24 + (f ? -1 : 0), 14);
    vonk(c, 80, 10, 'r', !!f); vonk(c, 14, 46, 'r', !f);
    if (f) c.stamp(los(3, 8, e => { e.rect(0, 0, 3, 5, 'r'); e.rect(0, 6, 3, 2, 'r'); }), 82, 32);
  },
};
// Welk beeld bij welke soort event
const PER_SOORT = {transfer:'contract', prive:'chat', sponsor:'handdruk', hoogtepunt:'trofee', verhaal:'foto'};
export const beeldNaam = ev => ev && BEELDEN[ev.beeld] ? ev.beeld : ev && PER_SOORT[ev.soort] || 'klembord';
export const EB_NAMEN = Object.keys(BEELDEN);

// Eén beeld als sleutelafbeelding (Img) en het palet erbij: voor het inkleuren (en de testjes)
export function tekenEventBeeld(naam, f){
  const img = sprite(EB_W, EB_H, c => (BEELDEN[naam] || BEELDEN.klembord)(c, f ? 1 : 0));
  const [a, b] = ACHTER[naam] || ACHTER.klembord;
  return {img, pal:{...PAL, 1:a, 2:b}};
}

// De twee beelden als png (data-url), één keer per beeld
const CACHE = new Map();
function frames(naam){
  let fr = CACHE.get(naam);
  if (!fr){ fr = [0, 1].map(f => { const {img, pal} = tekenEventBeeld(naam, f); return inkleuren(img, pal).toDataURL('image/png'); }); CACHE.set(naam, fr); }
  return fr;
}
// De kaart: het beeld (links, op een smal scherm erboven) en de inhoud (html) ernaast
export function eventKaart(ev, inhoud){
  let fr = null;
  try { if (typeof document !== 'undefined') fr = frames(beeldNaam(ev)); } catch (e){ console.error('eventbeeld', e); }
  if (!fr) return inhoud;
  return `<div class="eb-kaart"><div class="eb-beeld" aria-hidden="true"><img src="${fr[0]}" alt=""><img class="eb-f2" src="${fr[1]}" alt=""></div><div class="eb-tekst">${inhoud}</div></div>`;
}
