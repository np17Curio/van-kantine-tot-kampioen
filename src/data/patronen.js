/* ===================== Shirtpatronen ===================== */
// Alle designs van een voetbalshirt op één plek. Welk deel krijgt de accentkleur?
//  VLAK[naam](u, v):  op een groot shirt; u = 0 (links) tot 1 (rechts) over de borst, v = 0 (schouders) tot 1 (zoom)
//  PIXEL[naam](x, y): op een pixelspeler; het shirt is daar x 12-29 en y 26-35 (de rijen 30-33 worden twee keer zo hoog)
// De mouwen: MOUW_ACCENT = in de accentkleur; MOUW_HALF = alleen de rechtermouw (een shirt in twee helften of vier kwarten)
export const PATRONEN = ['effen', 'strepen', 'banen', 'helften', 'sjerp', 'blokken', 'bies', 'krijt', 'midden', 'dubbel', 'borstband', 'mouwen', 'kwart', 'punt', 'ruiten', 'zijkant', 'zigzag', 'schouders', 'verloop'];
export const HALZEN = ['v', 'rond', 'polo'];
export const MOUW_ACCENT = new Set(['mouwen', 'schouders']), MOUW_HALF = new Set(['helften', 'kwart']);
// Shirts die van ver evenveel van beide kleuren hebben (voor de vraag of twee tenues op elkaar lijken)
export const DRUK = new Set(['strepen', 'banen', 'helften', 'sjerp', 'blokken', 'kwart', 'ruiten']);
const golf = (x, p) => Math.abs((x % p) - p / 2); // (een zaagtand: p/2 aan de randen, 0 in het midden)
export const VLAK = {
  effen:() => false,
  strepen:u => Math.floor(u * 7) % 2 === 1,
  banen:(u, v) => Math.floor(v * 9) % 2 === 1,
  helften:u => u >= .5,
  sjerp:(u, v) => Math.abs(u - v * .95 - .06) < .15,
  blokken:(u, v) => (Math.floor(u * 6) + Math.floor(v * 7)) % 2 === 1,
  bies:(u, v) => v < .07 || u < .06 || u > .94,
  krijt:u => (u * 8 + .4) % 1 < .17,
  midden:u => Math.abs(u - .5) < .17,
  dubbel:u => Math.abs(Math.abs(u - .5) - .2) < .055,
  borstband:(u, v) => v > .36 && v < .58,
  mouwen:() => false,
  kwart:(u, v) => (u >= .5) !== (v >= .48),
  punt:(u, v) => Math.abs(v - (.62 - Math.abs(u - .5) * .8)) < .075,
  ruiten:(u, v) => golf(u * 4, 1) * 1.1 + golf(v * 4.4, 1) < .42,
  zijkant:u => u < .15 || u > .85,
  zigzag:(u, v) => Math.abs(v - .42 - golf(u * 4, 1) * .18) < .065 || Math.abs(v - .64 - golf(u * 4, 1) * .18) < .035,
  schouders:(u, v) => v < .17,
  verloop:(u, v) => v > .82 || (v > .66 && (Math.floor(u * 14) + Math.floor(v * 14)) % 2 === 0) || (v > .5 && Math.floor(u * 14) % 2 === 0 && Math.floor(v * 14) % 2 === 0),
};
export const PIXEL = {
  effen:() => false,
  strepen:x => ((x - 12) >> 1) % 2 === 1,
  banen:(x, y) => ((y - 26) >> 1) % 2 === 1,
  helften:x => x >= 21,
  sjerp:(x, y) => Math.abs((x - 12) - 2 * (y - 26) - 1) < 3,
  blokken:(x, y) => (((x - 12) >> 1) + ((y - 26) >> 1)) % 2 === 1,
  bies:(x, y) => y === 26 || x === 12 || x === 13 && y < 30,
  krijt:x => (x - 12) % 4 === 2,
  midden:x => x >= 18 && x <= 23,
  dubbel:x => x === 17 || x === 18 || x === 23 || x === 24,
  borstband:(x, y) => y === 31 || y === 32,
  mouwen:() => false,
  kwart:(x, y) => (x >= 21) !== (y >= 31),
  punt:(x, y) => { const d = y - 33 + Math.abs(x - 20.5) * .55; return d >= -1 && d < .8; },
  ruiten:(x, y) => Math.abs((x - 12) % 6 - 2.5) + Math.abs((y - 26) % 5 - 2) < 2,
  zijkant:x => x <= 15 || x >= 26,
  zigzag:(x, y) => y === 31 + ((x >> 1) % 2) || y === 33 && (x >> 1) % 2 === 0,
  schouders:(x, y) => y < 28,
  verloop:(x, y) => y >= 33 || (y >= 31 && (x + y) % 2 === 0) || (y === 30 && x % 4 === 0),
};
