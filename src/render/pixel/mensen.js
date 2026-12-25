import { Doek, Img, ORIGINEEL, inkleuren, sprite } from './rig.js';

/* ===================== Fans, journalisten en fotografen ===================== */
// Alle mensen om je heen op één plek, met een donker randje, een gezicht en een eigen kapsel, net als de spelers:
//  fans(...)      een volle tribune met kleine fans (opkomst, huldiging, krant, parade, afscheid …)
//  fanGroot(...)  een fan van dichtbij (de tribune bij een mijlpaal)
//  persMens(...)  een journalist of fotograaf op de rug gezien (persconferentie, contract, gala)
// De kleuren van huid, haar en jassen hebben eigen sleutels (codes 4-31), zodat ze nooit botsen met de kleuren van een scène.
// 1/2/3 zijn de clubkleuren van de scène, 4/5 die van de andere club.
const RAND = '\x04', MOND = '\x17', WIT = '\x18', STOEL = '\x19', STOEL2 = '\x1a';
const HUID = [['\x05', '\x06'], ['\x07', '\x08'], ['\x0b', '\x0c'], ['\x0e', '\x0f']], HAAR = ['\x10', '\x11', '\x12', '\x13', '\x14'], JAS = ['\x15', '\x16'];
Object.assign(ORIGINEEL, {[RAND]:'#14121a', [MOND]:'#7a1f24', [WIT]:'#ffffff', [STOEL]:'#3a4256', [STOEL2]:'#2a3042',
  '\x05':'#f7c9a8', '\x06':'#dc9f7e', '\x07':'#dba67f', '\x08':'#b57d58', '\x0b':'#a86b47', '\x0c':'#824e31', '\x0e':'#754a30', '\x0f':'#4f2f1d',
  '\x10':'#2a1f1c', '\x11':'#5e3a22', '\x12':'#b5541c', '\x13':'#e7c36a', '\x14':'#a2a2ac', '\x15':'#2b3452', '\x16':'#5a5f6e'});
const mix = n => { let h = Math.imul(n | 0, 0x9e3779b1) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
const hash = (a, b, s) => mix(mix(a * 73 + 11) ^ Math.imul(b + 5, 40503) ^ Math.imul(s + 1, 0x27d4eb2f));

// ---------- een kleine fan (15×21, het midden van het hoofd op x 7) ----------
const FB = 15, FH = 21, KOL = 11, RIJ = 11;
const FANS = new Map();
function fanKlein(h, juicht, uit){
  const huid = h % 4, haar = (h >>> 2) % (huid > 1 ? 2 : 5), kapsel = (h >>> 5) % 7, kl = (h >>> 8) % 12, houding = (h >>> 12) % 5, sjaal = (h >>> 15) % 3 === 0;
  const sl = [huid, haar, kapsel, kl, houding, sjaal, juicht, uit].join(); let img = FANS.get(sl); if (img) return img;
  const [s, S] = HUID[huid], hr = HAAR[haar], [a, b] = kl < 6 ? ['1', '3'] : kl < 9 ? ['3', '1'] : kl === 9 ? ['2', '3'] : kl === 10 && uit ? ['4', '5'] : [JAS[haar % 2], '1'];
  const im = new Img(FB - 2, FH - 2), c = new Doek(im), x = 6, y = 5; // (x = midden, y = bovenkant van het hoofd; de rand komt er later omheen)
  // het lijf: schouders, een shirt met een baan of streep, en een schaduw aan de zijkant
  c.rect(x - 4, y + 7, 9, 7, a); c.rect(x - 3, y + 6, 7, 1, a);
  if (kl % 3 === 1) c.vline(x, y + 7, 7, b); else if (kl % 3 === 2) c.rect(x - 4, y + 10, 9, 2, b);
  if (a === '1') c.vline(x + 4, y + 8, 6, '2');
  c.rect(x - 1, y + 6, 3, 1, S);
  // het hoofd
  c.rect(x - 3, y, 7, 6, s); c.vline(x + 3, y + 2, 4, S);
  if (kapsel === 0){ c.rect(x - 3, y - 1, 7, 2, hr); c.px(x - 3, y + 1, hr); c.px(x + 3, y + 1, hr); }                                 // kort
  else if (kapsel === 1){ c.rect(x - 3, y - 1, 7, 2, hr); c.vline(x - 3, y, 7, hr); c.vline(x + 3, y, 7, hr); }                        // lang
  else if (kapsel === 2){ c.rect(x - 3, y - 1, 7, 2, '1'); c.hline(x - 3, y, 7, '3'); c.px(x, y - 2, '3'); }                          // een muts met een bol
  else if (kapsel === 3){ c.rect(x - 3, y - 1, 7, 2, '2'); c.hline(x - 1, y + 1, 5, RAND); }                                          // een pet
  else if (kapsel === 4){ c.rect(x - 3, y - 1, 7, 2, hr); c.rect(x - 2, y - 2, 5, 1, hr); c.px(x - 3, y + 1, hr); c.px(x + 3, y + 1, hr); c.px(x + 3, y + 2, hr); } // krullen
  else if (kapsel === 5){ c.hline(x - 2, y - 1, 5, s); }                                                                               // kaal
  else { c.rect(x - 3, y - 1, 7, 2, hr); c.rect(x - 1, y - 3, 3, 2, hr); }                                                             // een knot
  c.px(x - 1, y + 2, RAND); c.px(x + 2, y + 2, RAND);
  if (juicht){ c.rect(x, y + 4, 2, 1, MOND); } else c.hline(x, y + 4, 2, S);
  if (kapsel === 5 && haar % 2 === 0) { c.hline(x - 2, y + 5, 5, HAAR[haar]); c.px(x - 2, y + 4, HAAR[haar]); }                        // met een baard
  // de sjaal om de nek
  if (sjaal && houding !== 0){ for (let i = -3; i < 4; i++) c.px(x + i, y + 6, i & 1 ? '1' : '3'); c.px(x - 2, y + 7, '1'); c.px(x - 2, y + 8, '3'); c.px(x - 2, y + 9, '1'); }
  // de armen
  if (!juicht){ if (houding === 3){ c.rect(x - 2, y + 9, 5, 1, a); c.rect(x - 1, y + 9, 3, 2, s); } }                                 // handen voor de buik
  else if (houding === 0){ c.vline(x - 5, y, 8, s); c.vline(x + 5, y, 8, s); for (let i = -6; i < 7; i++) c.rect(x + i, y - 4, 1, 2, (i + 6 >> 1) & 1 ? '3' : '1'); c.vline(x - 5, y - 2, 2, s); c.vline(x + 5, y - 2, 2, s); } // de sjaal omhoog
  else if (houding === 1 || houding === 4){ c.vline(x - 5, y - 1, 8, a); c.vline(x + 5, y - 1, 8, a); c.rect(x - 6, y - 3, 2, 2, s); c.rect(x + 5, y - 3, 2, 2, s); } // twee armen omhoog
  else if (houding === 2){ c.vline(x + 5, y - 1, 8, a); c.rect(x + 5, y - 3, 2, 2, s); }                                               // een vuist
  else { c.rect(x - 3, y + 8, 7, 1, a); c.rect(x - 1, y + 7, 3, 2, s); }                                                               // klappen
  img = im.outline(4); FANS.set(sl, img); return img;
}
// Een tribune vol fans in het vak (x, y, b, h). fase 0/1: de ene of de andere helft juicht (om en om: dan leeft de tribune).
// o = {leeg (nog maar een derde bezet: lege stoelen), uit (false: geen fans van de andere club), juich ('allemaal' of 'niemand')}. Is b een veelvoud van 11, dan sluit de strook naadloos
export function fans(c, fase, x, y, b, h, seed = 3, o = {}){
  const doek = new Img(b, h), n = Math.ceil(b / KOL);
  const plak = (img, px, py) => { for (let yy = 0; yy < img.h; yy++) for (let xx = 0; xx < img.w; xx++){ const v = img.d[yy * img.w + xx]; if (v) doek.set(px + xx, py + yy, v); } };
  const stoel = sprite(9, 8, k => { k.rect(0, 0, 9, 8, STOEL2); k.rect(1, 1, 7, 6, STOEL); });
  for (let r = 0, py = -8; py < h; py += RIJ, r++) for (let k = -1; k <= n; k++){
    const i = ((k % n) + n) % n, ha = hash(i, r, seed), px = k * KOL + (r % 2 ? 5 : 0) - 2;
    if (o.leeg && ha % 3){ plak(stoel, px + 3, py + 12); continue; }
    const juicht = o.juich === 'allemaal' || o.juich !== 'niemand' && ((ha >>> 20) + fase) % 2 === 0;
    plak(fanKlein(ha >>> 3, juicht, o.uit !== false), px, py + (juicht ? 0 : 1) + ((ha >>> 24) % 2));
  }
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < b; xx++){ const v = doek.d[yy * b + xx]; if (v) c.img.set(x + xx, y + yy, v); }
}

// ---------- een fan van dichtbij ----------
// x = midden, y = bovenkant van het hoofd; soort 0 sjaal boven het hoofd, 1 vuist, 2 beide armen omhoog; hoog = net een sprongetje; shirt = '1' of '3'
export function fanGroot(c, x, y, nr, soort, hoog, shirt){
  const h = mix(nr + 77), [s, S] = HUID[h % 4], hr = HAAR[(h >>> 3) % (h % 4 > 1 ? 2 : 5)], kapsel = (h >>> 6) % 6, b = shirt === '1' ? '3' : '1', top = y - (hoog ? 9 : 6);
  // armen achter het lijf langs omhoog, met een mouw
  const arm = (zij, hx) => { c.line(x + zij * 7, y + 14, x + hx, top + 3, s, 3); c.line(x + zij * 7, y + 15, x + zij * 8, y + 10, shirt, 4); };
  if (soort !== 1) arm(-1, -10); else c.line(x - 8, y + 14, x - 9, y + 24, shirt, 3);
  arm(1, 10);
  // het shirt: een kraag, een baan of strepen, schaduw rechts
  c.rect(x - 7, y + 12, 15, 16, shirt); c.rect(x - 5, y + 11, 11, 1, shirt);
  if (h % 3 === 0) c.rect(x - 7, y + 17, 15, 3, b); else if (h % 3 === 1) for (const d of [-4, 0, 4]) c.rect(x + d, y + 12, 1, 16, b); else c.rect(x - 7, y + 12, 5, 16, b);
  if (shirt === '1') c.vline(x + 7, y + 13, 15, '2');
  c.rect(x - 2, y + 10, 5, 2, S); c.hline(x - 3, y + 12, 7, b);
  // het hoofd, met oren
  c.rect(x - 5, y, 11, 11, s); c.rect(x - 4, y + 11, 9, 1, S); c.vline(x + 5, y + 3, 8, S); c.rect(x - 6, y + 5, 1, 3, s); c.rect(x + 6, y + 5, 1, 3, S);
  if (kapsel === 0){ c.rect(x - 5, y - 1, 11, 3, hr); c.rect(x - 4, y - 2, 9, 1, hr); c.vline(x - 5, y + 2, 2, hr); c.vline(x + 5, y + 2, 2, hr); }
  else if (kapsel === 1){ c.rect(x - 5, y - 2, 11, 3, hr); c.rect(x - 6, y - 1, 2, 12, hr); c.rect(x + 5, y - 1, 2, 12, hr); c.rect(x - 4, y + 1, 4, 1, hr); }
  else if (kapsel === 2){ c.rect(x - 5, y - 2, 11, 4, '1'); c.rect(x - 5, y + 1, 11, 2, '3'); c.rect(x - 1, y - 4, 3, 2, '3'); }
  else if (kapsel === 3){ c.rect(x - 5, y - 2, 11, 4, '2'); c.rect(x - 5, y + 2, 11, 1, RAND); c.px(x, y, '3'); }
  else if (kapsel === 4){ c.rect(x - 5, y - 2, 11, 3, hr); c.rect(x - 6, y - 1, 2, 5, hr); c.rect(x + 5, y - 1, 2, 5, hr); c.rect(x - 3, y - 3, 3, 1, hr); c.rect(x + 2, y - 3, 3, 1, hr); }
  else { c.rect(x - 4, y - 1, 9, 1, s); c.rect(x - 4, y + 9, 9, 3, hr); c.vline(x - 5, y + 6, 4, hr); c.vline(x + 5, y + 6, 4, hr); c.px(x - 2, y, WIT); }
  // ogen met wit, wenkbrauwen, blosjes en een juichende mond; soms strepen in de clubkleur op de wangen
  for (const e of [-3, 2]){ c.rect(x + e, y + 4, 2, 2, WIT); c.px(x + e + 1, y + 5, RAND); c.px(x + e + 1, y + 4, RAND); }
  c.rect(x - 2, y + 7, 5, hoog ? 3 : 2, MOND); c.hline(x - 2, y + 7, 5, WIT);
  if (h % 4 === 0){ c.hline(x - 5, y + 7, 2, '1'); c.hline(x - 5, y + 8, 2, '3'); c.hline(x + 4, y + 7, 2, '1'); c.hline(x + 4, y + 8, 2, '3'); }
  // de handen, of de sjaal strak erboven
  if (soort === 0){ for (let i = 0; i < 23; i++) c.rect(x - 11 + i, top - 1 + (hoog && i % 7 === 3 ? -1 : 0), 1, 4, (i >> 2) % 2 ? '3' : '1'); c.vline(x - 12, top, 4, '1'); c.vline(x + 12, top, 4, '1'); }
  if (soort !== 1) c.rect(x - 11, top + (soort ? -1 : 0), 3, 4, s);
  c.rect(x + 9, top + (soort ? -1 : 0), 3, 4, s); c.vline(x + 11, top + (soort ? -1 : 0), 4, S);
}

// ---------- de pers en het publiek vooraan, op de rug gezien ----------
export const PERS_B = 26, PERS_H = 42; // (het midden op x 13, de schouders lopen tot de onderkant)
const P_HUID = [['#f7c9a8', '#dc9f7e'], ['#e3b18a', '#bd8560'], ['#b07a52', '#875637'], ['#754a30', '#4f2f1d']];
const P_HAAR = [['#3a2a24', '#5a4238', '#241814'], ['#6b4526', '#8d6038', '#4b2e18'], ['#b5541c', '#dc7a3c', '#7e3410'], ['#dfb95c', '#f7dc8e', '#ab8433'], ['#a6a6b0', '#cfcfd8', '#7c7c88'], ['#1c1820', '#3a3440', '#0e0c12']];
const P_KLEER = [['#33507f', '#24395c'], ['#3d4250', '#292d38'], ['#7a3b3b', '#562727'], ['#4d6b4c', '#354a35'], ['#8a6a45', '#64492c'], ['#59557a', '#3f3b59'], ['#c9ccd6', '#9a9eac'], ['#2b3c5e', '#1c2942']];
const P_NET = [['#23252e', '#15161c'], ['#26314a', '#182033'], ['#43313d', '#2c1f28'], ['#3a3733', '#262421']];
const BLOK = ['#e0262b', '#2f62d6', '#f0a020', '#1f8a5a', '#7a4ad0'];
// i = wie (vast uiterlijk); soort: 'p' journalist, 'f' fotograaf; o = {hand (steekt de hand op), net (gala: pak of jurk)}
export function persMens(i, soort, o = {}){
  const h = mix(i * 31 + 5), kapsel = o.net ? [0, 1, 6, 0, 2, 4, 3][i % 7] : [0, 2, 3, 1, 0, 6, 4, 5, 3, 2, 1, 0][i % 12], hu = P_HUID[(h >>> 4) % 4], ha = P_HAAR[(h >>> 4) % 4 > 1 ? [0, 5][i % 2] : (i * 5) % 6], kl = (o.net ? P_NET : P_KLEER)[i % (o.net ? 4 : 8)], blok = BLOK[i % 5];
  const pal = {s:hu[0], S:hu[1], h:ha[0], j:ha[1], H:ha[2], v:kl[0], V:kl[1], w:'#f4f4f8', z:'#4a4d5a', Z:'#2a2c36', X:'#8f93a3', b:'#8fd0f0', B:'#4f9fce', r:'#e0262b', q:blok, k:'#14121a'};
  const im = new Img(PERS_B - 2, PERS_H - 1), c = new Doek(im), x = 12, y = 16; // (y = bovenkant van het hoofd)
  // schouders en rug: een mouwnaad, een rugnaad en schaduw
  c.poly([x - 11, 41, x - 11, y + 21, x - 8, y + 17, x - 3, y + 15, x + 4, y + 15, x + 9, y + 17, x + 12, y + 21, x + 12, 41], 'v');
  c.poly([x + 7, 41, x + 7, y + 17, x + 9, y + 17, x + 12, y + 21, x + 12, 41], 'V'); c.vline(x - 7, y + 21, 6, 'V'); c.vline(x, y + 19, 8, 'V');
  c.rect(x - 2, y + 12, 5, 4, 'S'); c.hline(x - 4, y + 15, 9, o.net || i % 3 === 0 ? 'w' : 'V');
  // het achterhoofd met oren
  c.rect(x - 6, y + 1, 13, 12, 's'); c.rect(x - 5, y, 11, 14, 's'); c.vline(x + 6, y + 2, 10, 'S'); c.rect(x - 7, y + 6, 1, 4, 's'); c.rect(x + 7, y + 6, 1, 4, 'S'); c.hline(x - 4, y + 13, 9, 'S');
  const bol = (onder, k = 'h') => { c.rect(x - 6, y, 13, onder, k); c.rect(x - 5, y - 1, 11, 1, k); };
  const glans = () => { c.hline(x - 4, y, 5, 'j'); c.hline(x - 5, y + 1, 2, 'j'); c.vline(x + 6, y + 1, 7, 'H'); };
  if (kapsel === 0){ bol(8); c.rect(x - 5, y + 8, 11, 2, 'H'); c.rect(x - 3, y + 10, 7, 1, 'H'); glans(); c.px(x, y - 2, 'h'); c.px(x + 1, y - 2, 'h'); }             // kort, opgeschoren in de nek
  else if (kapsel === 1){ bol(17); c.rect(x - 7, y + 3, 15, 13, 'h'); glans(); c.vline(x - 3, y + 6, 11, 'H'); c.vline(x + 2, y + 5, 12, 'H'); c.vline(x - 5, y + 4, 9, 'j'); c.vline(x + 7, y + 4, 12, 'H'); } // lang haar
  else if (kapsel === 2){ bol(10); glans(); c.rect(x - 1, y + 6, 3, 2, 'q'); c.rect(x - 2, y + 8, 5, 10, 'h'); c.vline(x - 1, y + 9, 7, 'j'); c.vline(x + 2, y + 8, 10, 'H'); c.rect(x - 1, y + 18, 3, 1, 'H'); } // een staart
  else if (kapsel === 3){ bol(9); for (const [a, b] of [[-6, 1], [-4, -1], [0, -2], [4, -1], [6, 2], [-6, 6], [6, 7]]) c.circ(x + a, y + b, 2, 'h'); for (const [a, b] of [[-3, 1], [1, 0], [-5, 4], [0, 4], [3, 7]]) c.px(x + a, y + b, 'j'); for (const [a, b] of [[4, 3], [-2, 7], [6, 6], [2, 9], [-4, 9]]) c.px(x + a, y + b, 'H'); } // krullen
  else if (kapsel === 4){ c.hline(x - 4, y + 1, 4, 'w'); c.rect(x - 6, y + 6, 13, 4, 'h'); c.rect(x - 4, y + 10, 9, 1, 'H'); c.vline(x + 6, y + 6, 4, 'H'); }          // kaal met een kransje
  else if (kapsel === 5){ bol(6, 'q'); c.rect(x - 2, y + 4, 5, 2, 's'); c.hline(x - 6, y + 6, 13, 'k'); c.rect(x - 6, y + 7, 13, 2, 'h'); c.rect(x - 4, y + 9, 9, 1, 'H'); c.hline(x - 4, y, 5, 'w'); } // een pet
  else { bol(8); glans(); c.circ(x, y - 3, 3, 'h'); c.px(x - 1, y - 5, 'j'); c.hline(x - 1, y, 3, 'H'); c.rect(x - 4, y + 8, 9, 2, 'H'); }                               // een knot
  if (soort === 'f'){
    // de camera boven het hoofd, met op het schermpje de foto; de armen erheen en de draagriem
    c.line(x - 9, y + 20, x - 10, y + 4, 'v', 4); c.line(x + 10, y + 20, x + 11, y + 4, 'V', 4); c.line(x - 10, y + 4, x - 8, y - 5, 'v', 3); c.line(x + 11, y + 4, x + 9, y - 5, 'V', 3);
    c.rect(x - 7, y - 11, 15, 10, 'z'); c.rect(x - 3, y - 14, 7, 3, 'z'); c.rect(x - 2, y - 14, 5, 1, 'X'); c.hline(x - 7, y - 11, 15, 'X'); c.rect(x - 7, y - 3, 15, 2, 'Z');
    c.rect(x - 4, y - 9, 8, 6, 'b'); c.rect(x - 4, y - 5, 8, 2, 'B'); c.rect(x - 1, y - 7, 2, 4, 'k'); c.px(x + 6, y - 9, 'r'); c.px(x + 6, y - 6, 'X');
    c.rect(x - 9, y - 8, 3, 6, 's'); c.rect(x + 7, y - 8, 3, 6, 'S'); c.hline(x - 9, y - 6, 3, 'S');
  } else if (o.hand){
    c.line(x + 9, y + 21, x + 10, y + 2, 'v', 4); c.rect(x + 8, y - 4, 4, 5, 's'); c.hline(x + 8, y + 1, 4, 'w'); c.vline(x + 11, y - 3, 4, 'S'); c.rect(x + 9, y - 9, 1, 5, 'q');  // de hand op, met een pen
  } else if (!o.net && i % 4 === 1){ // een microfoon met een blokje van de zender
    c.line(x + 9, y + 21, x + 10, y + 13, 'v', 4); c.vline(x + 10, y + 4, 7, 'Z'); c.rect(x + 9, y - 1, 3, 4, 'z'); c.px(x + 9, y - 1, 'X'); c.rect(x + 8, y + 3, 5, 4, 'q'); c.hline(x + 9, y + 5, 3, 'w'); c.rect(x + 8, y + 10, 4, 4, 's');
  } else if (!o.net && i % 4 === 3){ // een telefoon die meefilmt
    c.line(x - 9, y + 21, x - 9, y + 12, 'v', 4); c.rect(x - 11, y + 1, 5, 9, 'Z'); c.rect(x - 10, y + 2, 3, 6, 'b'); c.px(x - 9, y + 4, 'k'); c.rect(x - 11, y + 8, 4, 4, 's');
  } else if (!o.net && i % 4 === 2){ c.rect(x - 7, y + 4, 2, 6, 'Z'); c.rect(x + 6, y + 4, 2, 6, 'Z'); c.vline(x - 6, y + 5, 4, 'q'); c.vline(x + 7, y + 5, 4, 'q'); c.hline(x - 5, y - 1, 11, 'Z'); } // een koptelefoon
  return inkleuren(im.outline(107), pal);
}
