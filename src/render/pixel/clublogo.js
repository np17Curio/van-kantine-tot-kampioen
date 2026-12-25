/* ===================== Het echte clublogo in een pixelscène ===================== */
// In de pixelscènes (contract, persconferentie, opkomst) en de krantenfoto's hangt het echte clublogo (data/logos.js) aan de
// wand. De scène zelf blijft pixelart, maar het beeld wordt een paar keer zo groot getekend: de pixels van de achtergrond
// blokkerig (groot), het logo er scherp overheen (met de letters erop). Een logo van 16 pixels was niet te herkennen.
import { logoURL } from '../../data/logos.js';

// ---------- het logo als <img> (geladen en bewaard per club) ----------
const BRON = new Map(), LADEN = new Map();
export function laadLogoBron(id){
  if (id == null) return Promise.resolve(null);
  if (BRON.has(id)) return Promise.resolve(BRON.get(id));
  if (!LADEN.has(id)) LADEN.set(id, new Promise(ok => {
    const im = new Image(); im.onload = () => { BRON.set(id, im); ok(im); }; im.onerror = () => { BRON.set(id, null); ok(null); }; im.src = logoURL(id, 256);
  }));
  return LADEN.get(id);
}
// (al geladen? dan meteen; anders null, en laadLogoBron(id) laadt hem)
export const logoBron = id => BRON.get(id) || null;
export const logoGeladen = id => id == null || BRON.has(id); // (ook als het laden mislukte: dan niet blijven wachten)

// ---------- groot tekenen ----------
// Een pixelbeeld z× zo groot, met scherpe blokjes
export function groot(cv, z){
  const uit = document.createElement('canvas'); uit.width = cv.width * z; uit.height = cv.height * z;
  const g = uit.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, uit.width, uit.height);
  return uit;
}
// Het echte logo op de borst van een speler die op (x, y) getekend is (cv.logoPlek: rig.js inkleuren). g is al geschaald
export function logoOpBorst(g, cv, img, x, y, maat = 7){
  const p = cv.logoPlek; if (!img || !p) return;
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, x + p.x - maat / 2, y + p.y - maat / 2, maat, maat); g.restore();
}
// Het logo op zo'n groot beeld: x, y en maat in de pixels van de scène; kader = [x, y, b, h] (aan de rand van een wand netjes afgekapt)
export function zetLogo(doel, img, z, x, y, maat, kader){
  if (!img) return;
  const g = doel.getContext('2d'); g.save(); g.scale(z, z); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (kader){ g.beginPath(); g.rect(...kader); g.clip(); }
  g.drawImage(img, x, y, maat, maat); g.restore();
}
