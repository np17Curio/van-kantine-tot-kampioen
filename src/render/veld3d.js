import * as THREE from 'three';
import { hashGetal, jijLeeftijd, jijSpier, jijTattoo, tenueVoor, uiterlijkVoor } from './pixel/uiterlijk.js';
import { anker, FIGUUR_PX, frame, frameOp, lookVan } from './pixel/atlas.js';
import { BAL_VOOR } from './pixel/animaties.js';
import { BAL as BAL_PX, inkleuren, spierVan } from './pixel/rig.js';

/* ===================== 3D-veld ===================== */
// Tekent dezelfde toestand als het 2D-veld (spelers en bal in meters: x 0-105, y 0-68, z = hoogte), maar dan in 3D.
// Er is één WebGL-renderer met één canvas. Bij elke weergave wordt dat canvas in het nieuwe veld gehangen:
// browsers staan maar een handvol WebGL-contexten toe, dus elke keer een nieuwe maken zou het spel laten vastlopen.
// De keepersduik (zie het tekenen van de spelers): hoe lang de sprong duurt, welk deel daarvan afzetten is en hoe lang het opstaan duurt
const DUIK_MS = 620, AFZET = .14, OPSTA_MS = 280;
// Het weer in het veld: lucht (en mist in dezelfde kleur), licht, en een laagje op het gras (sneeuw: wit, regen: donker en nat).
// Zonder weer (training, proefwedstrijd) blijft het zoals het was: een avond onder de lichtmasten
const N_REGEN = 1800, N_SNEEUW = 2200;
const WEER_LOOK = {
  geen:{lucht:0x0b1020, mist:[0x0b1020, 90, 190], hemi:1.15, zon:1.5, zonKl:0xffffff, gras:0xffffff, laag:0x000000, rand:0x23552f},
  zon:{lucht:0x78b4ea, mist:[0x9cc8ee, 120, 240], hemi:1.35, zon:1.95, zonKl:0xfff1d6, gras:0xffffff, laag:0x000000, rand:0x2c6338},
  bewolkt:{lucht:0x8a96a6, mist:[0x8a96a6, 95, 210], hemi:1.12, zon:.7, zonKl:0xffffff, gras:0xf2f5f2, laag:0x000000, rand:0x284f33},
  regen:{lucht:0x525d6b, mist:[0x5b6573, 55, 160], hemi:.95, zon:.38, zonKl:0xdde6ff, gras:0xc6d2cc, laag:0x000000, rand:0x1f4029},
  sneeuw:{lucht:0xa3abb5, mist:[0xb3bac3, 50, 150], hemi:1.15, zon:.55, zonKl:0xffffff, gras:0xffffff, laag:0x8e949c, rand:0xd6dce3},
};
// Avond: een donkere lucht, weinig maanlicht en de lichtmasten aan (vier spots op het veld en een gloed rond elke lamp).
// Overdag staan de lampen uit. wit: na de winterstop ligt er nog sneeuw, ook als het niet sneeuwt
const AVOND = {lucht:0x070b1c, mist:[0x070b1c, 85, 185], hemi:.62, zon:.32, zonKl:0xb8c6ff};
function zetWeer(w){
  const soort = w && WEER_LOOK[w.soort] ? w.soort : 'geen', avond = soort === 'geen' || !!(w && w.avond), wit = soort === 'sneeuw' || !!(w && w.wit);
  const sleutel = soort + (avond ? '|avond' : '') + (wit ? '|wit' : ''); if (R.weer === sleutel) return; R.weer = sleutel;
  const L = {...WEER_LOOK[soort]};
  if (wit && soort !== 'sneeuw') Object.assign(L, {gras:WEER_LOOK.sneeuw.gras, laag:0x767c84, rand:WEER_LOOK.sneeuw.rand});
  if (avond && soort !== 'geen') Object.assign(L, AVOND, {hemi:L.hemi * .55, zon:L.zon * .3});
  for (const sp of R.spots) sp.visible = avond && soort !== 'geen'; R.halo.forEach(h => { h.visible = avond; });
  R.lampM.color.set(avond ? 0xfff6d8 : 0x8b93a6);
  R.plassen.visible = soort === 'regen';
  R.renderer.setClearColor(L.lucht); R.scene.fog.color.set(L.mist[0]); R.scene.fog.near = L.mist[1]; R.scene.fog.far = L.mist[2];
  R.hemi.intensity = L.hemi; R.zon.intensity = L.zon; R.zon.color.set(L.zonKl);
  R.veldM.color.set(L.gras); R.veldM.emissive.set(L.laag); R.randM.color.set(L.rand);
  R.regen.visible = soort === 'regen'; R.sneeuw.visible = soort === 'sneeuw';
}
// Regen valt snel en een beetje schuin, sneeuw dwarrelt; wat onder het gras komt, begint weer bovenaan
function weerBeweegt(dt, tijd){
  if (R.plassen.visible) R.plassen.children.forEach((p, i) => { p.material.opacity = .3 + Math.sin(tijd * 2.3 + i * 1.7) * .06; });
  if (!dt || dt > .2) return;
  if (R.regen.visible){ const a = R.regen.geometry.attributes.position, p = a.array;
    for (let i = 0; i < p.length; i += 6){ const dy = 24 * dt; p[i + 1] -= dy; p[i + 4] -= dy; p[i] += 3 * dt; p[i + 3] += 3 * dt; if (p[i + 4] < 0){ p[i + 1] += 28; p[i + 4] += 28; p[i] -= 3.5; p[i + 3] -= 3.5; } }
    a.needsUpdate = true; }
  if (R.sneeuw.visible){ const a = R.sneeuw.geometry.attributes.position, p = a.array;
    for (let i = 0, n = 0; i < p.length; i += 3, n++){ p[i + 1] -= 1.5 * dt; p[i] += Math.sin(tijd * .8 + n) * .5 * dt; p[i + 2] += Math.cos(tijd * .6 + n * 1.7) * .3 * dt; if (p[i + 1] < 0) p[i + 1] += 28; }
    a.needsUpdate = true; }
}
// ---------- het publiek ----------
// T.publiek (render/pitch.js publiekInfo): {derby, thuis, legende, spandoek:[tekst, tekst]}. Bij een derby houdt elke kant sjaals omhoog
// in de eigen clubkleuren; na een goal springt de kant die juicht op, met een golf die over de tribune loopt (±3 s);
// ben je hier een clublegende, dan hangen er spandoeken met je naam bij de thuisfans
const GOLF_S = 3.2;
function pubKleuren(P, tenues){
  if (!P || !P.derby || !tenues) return [null, null];
  const k = t => t && t.shirt ? [t.shirt, t.accent && t.accent !== t.shirt ? t.accent : '#ffffff'] : null;
  const wij = k(tenues.wij), zij = k(tenues.zij);
  return P.thuis !== false ? [wij, zij] : [zij, wij]; // [thuisfans, uitvak]
}
function zetPubliek(P, tenues){
  const [thuis, uit] = pubKleuren(P, tenues), pub = R.pub;
  // de texturen per kant (thuis: tribune 0 en 1, uit: tribune 2); alleen opnieuw tekenen als de kleuren veranderen
  for (const [kant, kl, tribs] of [['thuis', thuis, [0, 1]], ['uit', uit, [2]]]){
    const sl = kl ? kl.join() : '-'; if (pub.kleur[kant] === sl) continue;
    const oud = pub.tex && pub.tex[kant]; pub.kleur[kant] = sl; pub.tex = pub.tex || {};
    const nieuw = kl ? {basis:publiekTex({sjaal:kl}), juich:publiekTex({sjaal:kl, juich:true})} : R.pubTex;
    for (const t of tribs) for (const v of ['basis', 'juich']){ R.pubM[t][v].map = nieuw[v]; R.pubM[t][v].needsUpdate = true; }
    if (oud && oud !== R.pubTex){ oud.basis.dispose(); oud.juich.dispose(); } pub.tex[kant] = nieuw;
  }
  // spandoeken: bij de thuisfans als jij thuis speelt, anders in het uitvak
  const doek = P && P.legende && P.spandoek && P.spandoek.length ? P.spandoek : null, ons = P && P.thuis === false ? [2] : [0, 1];
  const kl = tenues && tenues.wij ? [tenues.wij.shirt || '#c62828', tenues.wij.accent && tenues.wij.accent !== tenues.wij.shirt ? tenues.wij.accent : '#ffffff'] : ['#c62828', '#ffffff'];
  const sleutel = doek ? doek.join('|') + '|' + kl.join() + '|' + ons.join() : '';
  if (pub.doek === sleutel) return; pub.doek = sleutel;
  for (const d of R.spandoeken){
    const aan = !!doek && ons.includes(d.trib); d.mesh.visible = aan;
    if (d.mesh.material.map){ d.mesh.material.map.dispose(); d.mesh.material.map = null; }
    if (aan){ d.mesh.material.map = spandoekTex(doek[d.nr % doek.length], kl[0], kl[1]); }
    d.mesh.material.needsUpdate = true;
  }
}
function publiekBeweegt(T, nu){
  if (!R.pubSeg || !R.pubSeg.length) return;
  const P = T.publiek || null, tijd = nu / 1000, pub = R.pub;
  zetPubliek(P, T.ploegen && T.ploegen.tenues);
  // een nieuw juichmoment: [thuiskant, uitkant]. Wij scoren: onze kant juicht (thuis: tribune 0 en 1, uit: het uitvak)
  const wij = T.tekst === 'GOAL!' || /^Raak/.test(T.tekst || ''), zij = T.tekst === 'Tegengoal', wijThuis = !P || P.thuis !== false;
  const juicht = [wijThuis ? wij : zij, wijThuis ? zij : wij];
  for (let k = 0; k < 2; k++){ if (juicht[k] && !pub.was[k]) pub.t0[k] = tijd; pub.was[k] = juicht[k]; if (pub.t0[k] != null && (tijd < pub.t0[k] || tijd - pub.t0[k] > GOLF_S)) pub.t0[k] = null; }
  const derby = !!(P && P.derby);
  if (pub.t0[0] == null && pub.t0[1] == null && !derby){ if (pub.rust) return; pub.rust = true; for (const s of R.pubSeg){ s.mesh.position.z = .04; s.mesh.material = R.pubM[s.trib].basis; } return; }
  pub.rust = false;
  for (const s of R.pubSeg){
    const t0 = pub.t0[s.trib === 2 ? 1 : 0], a = t0 != null ? tijd - t0 : null;
    let dz = 0;
    if (a != null){
      const uit = Math.max(0, 1 - Math.max(0, a - GOLF_S + .6) / .6);                         // (op het eind zakt iedereen weer)
      const golf = Math.exp(-(((s.u - (a / 1.4) % 1) * 6) ** 2));                             // (de golf loopt over de tribune)
      dz = (.22 * Math.abs(Math.sin(tijd * 9 + s.i * 1.7)) + .95 * golf) * uit;
      s.mesh.material = R.pubM[s.trib].juich;
    } else {
      if (derby) dz = .07 * (1 + Math.sin(tijd * 2.4 + s.u * 11 + s.trib)); // (sjaals deinen rustig mee)
      s.mesh.material = R.pubM[s.trib].basis;
    }
    s.mesh.position.z = .04 + dz;
  }
}
const KOP_KLAP_MS = 160; // (hoe lang de klap van een kopbal te zien is, daarna komt hij uit)
// Hoe ver (in pixels van het figuur) het laagste stukje van een plaatje onder zijn draaipunt komt als het rot gedraaid is
// (three.js draait een sprite tegen de klok in: een punt (x, y) gaat naar y' = x·sin + y·cos). De omtrek (per rij de buitenste
// pixel links en rechts) wordt één keer per plaatje gemeten
const OMTREK = new WeakMap();
function onderGrond(cv, ank, rot, bouw){
  let pt = OMTREK.get(cv);
  if (!pt){
    pt = []; const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, ax = ank.x * w, ay = (1 - ank.y) * h;
    for (let y = 0; y < h; y++){ let l = -1, r = -1; for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 0){ if (l < 0) l = x; r = x; }
      if (l >= 0){ pt.push([l + .5 - ax, ay - y - .5], [r + .5 - ax, ay - y - .5]); } }
    OMTREK.set(cv, pt);
  }
  const sn = Math.sin(rot), cs = Math.cos(rot); let laagst = 0;
  for (const [x, y] of pt) laagst = Math.min(laagst, x * bouw * sn + y * cs);
  return -laagst;
}
const SCHAAL = 1.45;          // spelers iets groter dan echt, anders zijn ze vanaf de tribune te klein
const BAL_R = .2, BAL_S = .62; // (de bal is een pixelsprite van BAL_S meter, iets groter dan echt: anders zie je hem niet)
let R = null;                  // null = nog niet geprobeerd, false = geen WebGL
const wx = x => x - 52.5, wz = y => 34 - y; // veldmeters naar wereld

export function beschikbaar(){
  if (R === null){ try { R = maak(); } catch (e){ console.warn('3D-veld niet beschikbaar, terug naar 2D', e); R = false; } }
  return !!R;
}

export function canvasTex(w, h, teken){
  const c = document.createElement('canvas'); c.width = w; c.height = h; teken(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Gras met banen en alle lijnen, op één textuur (4 meter uitloop rondom)
export function veldTex(max){
  const M = 4, PX = 18, W = (105 + 2 * M) * PX, H = (68 + 2 * M) * PX;
  const t = canvasTex(W, H, (g) => {
    for (let i = -1; i < 15; i++){ g.fillStyle = (i + 20) % 2 ? '#2f7d3f' : '#378c48'; g.fillRect((M + i * 7.5) * PX, 0, 7.5 * PX, H); }
    const p = (x, y) => [(M + x) * PX, (M + 68 - y) * PX];
    g.strokeStyle = 'rgba(255,255,255,.88)'; g.lineWidth = .12 * PX; g.lineCap = 'round';
    const lijn = pts => { g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = p(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); };
    lijn([[0, 0], [105, 0], [105, 68], [0, 68], [0, 0]]); lijn([[52.5, 0], [52.5, 68]]);
    g.beginPath(); g.arc(...p(52.5, 34), 9.15 * PX, 0, Math.PI * 2); g.stroke();
    for (const [x0, dx] of [[0, 1], [105, -1]]){
      lijn([[x0, 13.84], [x0 + dx * 16.5, 13.84], [x0 + dx * 16.5, 54.16], [x0, 54.16]]);
      lijn([[x0, 24.84], [x0 + dx * 5.5, 24.84], [x0 + dx * 5.5, 43.16], [x0, 43.16]]);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(...p(x0 + dx * 11, 34), .2 * PX, 0, Math.PI * 2); g.fill();
      // halve cirkel buiten het strafschopgebied
      const [cx, cy] = p(x0 + dx * 11, 34), a = Math.acos(5.5 / 9.15);
      g.beginPath(); dx > 0 ? g.arc(cx, cy, 9.15 * PX, -a, a) : g.arc(cx, cy, 9.15 * PX, Math.PI - a, Math.PI + a); g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(...p(52.5, 34), .25 * PX, 0, Math.PI * 2); g.fill();
  });
  t.anisotropy = max; return {t, w:105 + 2 * M, h:68 + 2 * M};
}
// Publiek op de tribune: een zee van gekleurde stipjes
// Het publiek als textuur: stipjes (hoofden en shirts). juich: iedereen met de armen omhoog; sjaal: [kleur1, kleur2], dan houden
// de fans sjaals in de clubkleuren boven hun hoofd (bij een derby). Zonder opties is het de gewone, rustige tribune
export function publiekTex(opt = {}){
  const t = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#1a2238'; g.fillRect(0, 0, w, h);
    const kl = ['#c6f432', '#e8ecf5', '#38bdf8', '#e05252', '#8c97b0', '#f5c84c', '#2a3654'];
    for (let i = 0; i < 2600; i++){ g.fillStyle = kl[(i * 7 + (i >> 3)) % kl.length]; g.globalAlpha = .35 + ((i * 13) % 10) / 20; g.fillRect((i * 37) % w, (i * 53 % h), 2, 2); }
    g.globalAlpha = 1;
    if (!opt.juich && !opt.sjaal) return;
    const huid = ['#f1c9a5', '#d9a47c', '#a86b47', '#6e452c'];
    for (let r = 0; r < 8; r++) for (let k = 0; k < 42; k++){
      const x = k * 12.2 + (r % 2) * 6 + ((k * 7 + r * 3) % 4), y = r * 16 + 9 + ((k + r) % 3), op = opt.juich ? 4 : 0;
      if (opt.juich){ g.fillStyle = huid[(k + r * 5) % 4]; g.fillRect(x, y - 6, 2, 6); g.fillRect(x + 8, y - 6, 2, 6); } // (armen omhoog)
      if (opt.sjaal && (k + r) % 3 !== 2){ for (let j = 0; j < 5; j++){ g.fillStyle = opt.sjaal[j % 2]; g.fillRect(x + j * 2, y - 4 - op, 2, 3); } } // (een gestreepte sjaal boven het hoofd)
    }
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}
// Een spandoek met tekst (jouw naam als je een clublegende bent), in de clubkleuren
export function spandoekTex(tekst, bg = '#c62828', fg = '#ffffff'){
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.fillRect(0, 6, w, 4); g.fillRect(0, h - 10, w, 4);
    let px = 60; g.textAlign = 'center'; g.textBaseline = 'middle';
    do { g.font = `900 ${px}px system-ui,sans-serif`; px -= 4; } while (px > 20 && g.measureText && g.measureText(tekst).width > w - 30);
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.45)'; g.strokeText(tekst, w / 2, h / 2 + 2); g.fillStyle = fg; g.fillText(tekst, w / 2, h / 2 + 2);
  });
}
function netTex(){
  return canvasTex(128, 128, (g, w, h) => { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++){ g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); } });
}
function maak(){
  const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'low-power'});
  renderer.setClearColor(0x0b1020);
  const cv = renderer.domElement; cv.setAttribute('aria-label', 'Het veld in 3D, gezien vanaf de tribune');
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R = false; });
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x0b1020, 90, 190);
  const camera = new THREE.PerspectiveCamera(25, 2, .5, 400);
  const hemi = new THREE.HemisphereLight(0xe6eeff, 0x2a4a2e, 1.15); scene.add(hemi);
  const zon = new THREE.DirectionalLight(0xffffff, 1.5); zon.position.set(-20, 60, 40); scene.add(zon);
  // omgeving: donker gras rondom, veld, tribunes, lichtmasten
  const randM = new THREE.MeshLambertMaterial({color:0x23552f}), rand = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), randM); rand.rotation.x = -Math.PI / 2; rand.position.y = -.02; scene.add(rand);
  const vt = veldTex(renderer.capabilities.getMaxAnisotropy());
  const veldM = new THREE.MeshLambertMaterial({map:vt.t}), veld = new THREE.Mesh(new THREE.PlaneGeometry(vt.w, vt.h), veldM); veld.rotation.x = -Math.PI / 2; scene.add(veld);
  // het weer (game/wedstrijd/weer.js): regen als korte schuine streepjes, sneeuw als vlokjes; ze vallen in een blok rond het veld
  const regenPos = new Float32Array(N_REGEN * 6);
  for (let i = 0; i < N_REGEN; i++){ const x = (Math.random() - .5) * 130, y = Math.random() * 28, z = (Math.random() - .5) * 90; regenPos.set([x, y, z, x + .12, y - .8, z], i * 6); }
  const regenG = new THREE.BufferGeometry(); regenG.setAttribute('position', new THREE.BufferAttribute(regenPos, 3));
  const regen = new THREE.LineSegments(regenG, new THREE.LineBasicMaterial({color:0xcfd8e6, transparent:true, opacity:.55, depthWrite:false})); regen.visible = false; regen.frustumCulled = false; scene.add(regen);
  const sneeuwPos = new Float32Array(N_SNEEUW * 3);
  for (let i = 0; i < N_SNEEUW; i++) sneeuwPos.set([(Math.random() - .5) * 130, Math.random() * 28, (Math.random() - .5) * 90], i * 3);
  const sneeuwG = new THREE.BufferGeometry(); sneeuwG.setAttribute('position', new THREE.BufferAttribute(sneeuwPos, 3));
  const sneeuw = new THREE.Points(sneeuwG, new THREE.PointsMaterial({color:0xffffff, size:.38, transparent:true, opacity:.95, depthWrite:false})); sneeuw.visible = false; sneeuw.frustumCulled = false; scene.add(sneeuw);
  const plassen = new THREE.Group(); plassen.visible = false; scene.add(plassen);
  { let zaad = 7; const rnd = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
    const plekken = [[5, 34], [9, 30], [100, 36], [96, 38], [52.5, 34], [48, 30], [58, 39], [20, 12], [84, 56], [30, 50], [75, 18], [14, 44], [91, 25], [40, 22], [66, 46]];
    for (const [px, py] of plekken){
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({color:0x8fa6c4, transparent:true, opacity:.32, depthWrite:false}));
      m.rotation.x = -Math.PI / 2; m.position.set(wx(px + (rnd() - .5) * 3), .012, wz(py + (rnd() - .5) * 3)); m.scale.set(1.2 + rnd() * 2.4, .7 + rnd() * 1.3, 1); plassen.add(m);
    } }
  // Het publiek: per tribune een rij vakken van ±10 m (die kunnen apart opspringen voor een golf), op een donkere achterkant.
  // Alle vakken van een tribune delen twee materialen (rustig en juichend); de uv's van elk vak wijzen naar zijn eigen stuk textuur.
  // Tribune 0 (lang, achter) en 1 (links) zijn van de thuisploeg, tribune 2 (rechts) is het uitvak
  const pubBasis = publiekTex(), pubJuich = publiekTex({juich:true}), achterM = new THREE.MeshLambertMaterial({color:0x141a2c});
  const pubM = [0, 1, 2].map(() => ({basis:new THREE.MeshLambertMaterial({map:pubBasis}), juich:new THREE.MeshLambertMaterial({map:pubJuich})}));
  const pubSeg = [], spandoeken = [];
  const tribune = (lengte, x, z, ry, trib) => {
    const g = new THREE.Group(), rang = new THREE.Group(); rang.rotation.x = -.62; rang.position.y = 7; g.add(rang);
    rang.add(new THREE.Mesh(new THREE.PlaneGeometry(lengte, 16), achterM));
    const n = Math.max(1, Math.round(lengte / 10)), sl = lengte / n;
    for (let i = 0; i < n; i++){
      const geo = new THREE.PlaneGeometry(sl, 16), uv = geo.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setX(j, (i * sl + uv.getX(j) * sl) / 30 + trib * .37);
      const m = new THREE.Mesh(geo, pubM[trib].basis); m.position.set(-lengte / 2 + sl * (i + .5), 0, .04); rang.add(m);
      pubSeg.push({mesh:m, trib, u:(i + .5) / n, i: i + trib * 17});
    }
    // spandoeken (alleen zichtbaar als je een clublegende bent): onderaan het vak, net voor het publiek
    for (const sx of lengte > 120 ? [-lengte * .22, lengte * .22] : [0]){
      const d = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.1), new THREE.MeshLambertMaterial({side:THREE.DoubleSide}));
      d.position.set(sx, -5.4, .12); d.visible = false; rang.add(d); spandoeken.push({mesh:d, trib, nr:spandoeken.length});
    }
    const dak = new THREE.Mesh(new THREE.BoxGeometry(lengte, .6, 9), new THREE.MeshLambertMaterial({color:0x10172a})); dak.position.set(0, 15.5, -4); g.add(dak);
    const reclame = new THREE.Mesh(new THREE.BoxGeometry(lengte, 1, .2), new THREE.MeshBasicMaterial({color:0x172036})); reclame.position.set(0, .5, 6.5); g.add(reclame);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  };
  tribune(150, 0, -50, 0, 0); tribune(100, -66, 0, Math.PI / 2, 1); tribune(100, 66, 0, -Math.PI / 2, 2);
  const lampM = new THREE.MeshBasicMaterial({color:0xfff6d8}), spots = [], halo = [];
  const haloTex = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,246,216,.95)'); r.addColorStop(.25, 'rgba(255,240,200,.45)'); r.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  for (const [x, z] of [[-62, -46], [62, -46], [-62, 46], [62, 46]]){
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 34, 6), new THREE.MeshLambertMaterial({color:0x2a3654})); mast.position.set(x, 17, z); scene.add(mast);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(5, 2.4, .6), lampM); lamp.position.set(x, 34, z); lamp.lookAt(0, 0, 0); scene.add(lamp);
    const gloed = new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false})); gloed.scale.set(16, 16, 1); gloed.position.set(x * .985, 34, z * .985); scene.add(gloed); halo.push(gloed);
    const spot = new THREE.SpotLight(0xfff1d0, .55, 0, .62, .55, 0); spot.position.set(x, 34, z); spot.target.position.set(x * .25, 0, z * .2); scene.add(spot, spot.target); spots.push(spot);
  }
  // doelen met een net dat naar achter bolt bij een goal
  const wit = new THREE.MeshLambertMaterial({color:0xffffff}), netM = new THREE.MeshBasicMaterial({map:netTex(), transparent:true, opacity:.55, side:THREE.DoubleSide, depthWrite:false});
  netM.map.wrapS = netM.map.wrapT = THREE.RepeatWrapping; netM.map.repeat.set(6, 2);
  const doelen = {};
  for (const [kant, x0, dx] of [['L', 0, -1], ['R', 105, 1]]){
    const g = new THREE.Group(), X = wx(x0);
    const paal = (z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.44, 8), wit); m.position.set(X, 1.22, z); g.add(m); };
    paal(wz(30.34)); paal(wz(37.66));
    const lat = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 7.32, 8), wit); lat.rotation.x = Math.PI / 2; lat.position.set(X, 2.44, 0); g.add(lat);
    const achter = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44, 28, 10), netM); achter.rotation.y = Math.PI / 2; achter.position.set(X + dx * 1.8, 1.22, 0); g.add(achter);
    const dak = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 7.32, 8, 28), netM); dak.rotation.x = Math.PI / 2; dak.position.set(X + dx * .9, 2.44, 0); g.add(dak);
    const zijden = [wz(30.34), wz(37.66)].map(z => { const zij = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.44, 8, 10), netM); zij.position.set(X + dx * .9, 1.22, z); g.add(zij); return zij; });
    for (const m of [achter, dak, ...zijden]) m.userData.basis = m.geometry.attributes.position.array.slice(); // (de rechte stand, om de bolling op te tekenen)
    scene.add(g); doelen[kant] = {achter, dak, zijden, X, dx};
  }
  // bal en schaduwen
  const schaduwM = new THREE.MeshBasicMaterial({color:0x000000, transparent:true, opacity:.32, depthWrite:false});
  // de bal: dezelfde pixelvoetbal als in de animaties (rig.js BAL); hij draait mee als hij rolt
  const balTex = new THREE.CanvasTexture(inkleuren(BAL_PX.outline(107), {}));
  balTex.colorSpace = THREE.SRGBColorSpace; balTex.magFilter = THREE.NearestFilter; balTex.minFilter = THREE.NearestFilter;
  const bal = new THREE.Sprite(new THREE.SpriteMaterial({map:balTex, alphaTest:.5})); bal.scale.set(BAL_S, BAL_S, 1); // (rolt via material.rotation)
  const balSchaduw = new THREE.Mesh(new THREE.CircleGeometry(BAL_R * 1.2, 16), schaduwM.clone()); balSchaduw.rotation.x = -Math.PI / 2;
  scene.add(bal, balSchaduw);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.95, 1.15, 32), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.9, depthWrite:false}));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .02; scene.add(ring);
  const kaartM = new THREE.MeshBasicMaterial({color:0xffd400, side:THREE.DoubleSide});
  const kaart = new THREE.Mesh(new THREE.PlaneGeometry(.45, .62), kaartM); kaart.visible = false; scene.add(kaart);
  // twee dug-outs langs de zijlijn (wij links, zij rechts van de middenlijn): een schot aan de voorkant (daar vallen de benen van wie zit
  // achter weg), een achterwand, stoeltjes en een plexiglas dakje
  const dugM = {frame:new THREE.MeshLambertMaterial({color:0x2b3140}), stoel:new THREE.MeshLambertMaterial({color:0x3a4a6a}),
    glas:new THREE.MeshLambertMaterial({color:0xcfe6ff, transparent:true, opacity:.28, depthWrite:false}), wand:new THREE.MeshLambertMaterial({color:0x1d2230})};
  for (const x0 of [44, 54]){
    const g = new THREE.Group(), L = 7, cx = wx(x0 + L / 2), zv = wz(72.0), za = wz(73.7);
    const doos = (w, h, d, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); g.add(me); return me; };
    doos(L, .62, .08, dugM.wand, cx, .31, zv);                                // het schot aan de voorkant: dicht (daar vallen de benen achter weg)
    doos(L, .3, .08, dugM.glas, cx, .77, zv);                                 // met plexiglas erboven
    doos(L, .08, .1, dugM.frame, cx, .94, zv);                                 // en een rand erop
    doos(L, 2.5, .1, dugM.wand, cx, 1.25, za);                                 // de achterwand
    for (const dx of [-L / 2, L / 2]) doos(.1, 2.5, za - zv, dugM.frame, cx + dx, 1.25, (zv + za) / 2); // de zijkanten
    const dak = doos(L + .2, .06, za - zv + .5, dugM.glas, cx, 2.5, (zv + za) / 2 + .2); dak.rotation.x = -.12;
    doos(L - .2, .12, .5, dugM.stoel, cx, .5, wz(73.05));                      // de bank (de zitting; wie zit, staat er vóór: veld3d tekent sprites plat)
    doos(L - .2, .6, .08, dugM.stoel, cx, .85, wz(73.4));                      // de rugleuning
    scene.add(g);
  }
  return {renderer, scene, camera, doelen, bal, balSchaduw, bankjes:{}, ring, kaart, kaartM, schaduwM, spelers:{}, vorigeBal:null, vorigeNu:0, nr:null, nrSprite:null, camX:null,
    hemi, zon, veldM, randM, regen, sneeuw, weer:undefined, lampM, spots, halo, plassen,
    pubM, pubSeg, spandoeken, pubTex:{basis:pubBasis, juich:pubJuich}, pub:{kleur:{}, doek:'', t0:[null, null], was:[false, false], rust:true}};
}

// Een speler: een platte pixelsprite (pixel/rig.js, in de stijl van art/chibi_anims.px.js) die altijd naar de camera kijkt,
// met de voeten op het gras. Welk plaatje hij laat zien, kiest teken3D (lopen, schieten, duiken, een houding uit het script).
const HOOGTE = 1.8 * SCHAAL;   // zo hoog is een figuur van FIGUUR_PX pixels (bij lengte 1)
const TEX = new WeakMap(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
function texVan(cv){
  let t = TEX.get(cv);
  if (!t){ t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; TEX.set(cv, t); }
  return t;
}
function maakSpeler(){
  const mat = new THREE.SpriteMaterial({alphaTest:.5, transparent:false}), sprite = new THREE.Sprite(mat);
  return {root:sprite, sprite, mat, look:null, sleutel:null, x:null, y:null, kijk:0, flip:false, fase:0, pose:null, poseStart:0, rust:0, naam:null, i:0};
}
function schaduw(){ const m = new THREE.Mesh(new THREE.CircleGeometry(.62 * SCHAAL, 18), R.schaduwM); m.rotation.x = -Math.PI / 2; m.position.y = .015; R.scene.add(m); return m; }
// Het wisselbord van de vierde official: een zwart lichtbord met boven in rood het nummer dat eruit gaat (▼)
// en onder in groen het nummer dat erin komt (▲), zoals bij echt voetbal
function bordSprite(uit, erin){
  const tex = canvasTex(192, 224, (g, w, h) => {
    g.fillStyle = '#2a2d33'; g.fillRect(0, 0, w, h); g.fillStyle = '#07080a'; g.fillRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#2a2d33'; g.fillRect(8, h / 2 - 3, w - 16, 6); // (de rand tussen de twee helften)
    const rij = (txt, y, kleur, pijl) => {
      g.font = '900 78px ui-monospace,Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = kleur; g.shadowBlur = 14; g.fillStyle = kleur; g.fillText(txt, w / 2 + 14, y);
      g.font = '900 34px system-ui,sans-serif'; g.fillText(pijl, 30, y); g.shadowBlur = 0;
    };
    rij(uit != null ? String(uit) : '–', h * .27, '#ff3b30', '▼');
    rij(erin != null ? String(erin) : '–', h * .75, '#3cff5a', '▲');
  });
  tex.magFilter = THREE.LinearFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true})); s.scale.set(1.3, 1.52, 1); return s;
}
// Boven je rivaal: een oranje ster met zijn naam, zodat je meteen ziet dat hij het is
function rivaalSprite(naam, icoon = '★ ', kleur = '#ff8a3d'){
  const t = icoon + naam, w = Math.min(1024, 60 + t.length * 34);
  const tex = canvasTex(w, 72, (g, W, H) => { g.font = '900 50px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t, W / 2, H / 2 + 2); g.fillStyle = kleur; g.fillText(t, W / 2, H / 2 + 2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, depthTest:false, transparent:true})); s.scale.set(w / 72 * .85, .85, 1); s.renderOrder = 5; return s;
}
function nummerSprite(nr){
  const tex = canvasTex(128, 64, (g, w, h) => { g.font = '900 52px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(String(nr), w / 2, h / 2 + 2); g.fillStyle = '#fff'; g.fillText(String(nr), w / 2, h / 2 + 2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, depthTest:false, transparent:true})); s.scale.set(1.3, .65, 1); return s;
}

// Het canvas in het veld hangen (vervangt het lege canvas uit de HTML) en de tekstlagen klaarzetten
export function koppel3D(el, b, h, dpr){
  if (!beschikbaar()) return null;
  const vak = el.querySelector('.pitchvak') || el, oud = vak.querySelector('canvas'), cv = R.renderer.domElement;
  if (oud !== cv){ if (oud) oud.replaceWith(cv); else vak.prepend(cv); }
  for (const k of ['pitchfx', 'pitchonder']) if (!vak.querySelector('.' + k)){ const d = document.createElement('div'); d.className = k; d.setAttribute('aria-hidden', 'true'); cv.after(d); }
  R.dpr = dpr; R.renderer.setPixelRatio(Math.min(dpr, 2)); R.renderer.setSize(b, h);
  R.camera.aspect = b / h; R.camera.updateProjectionMatrix();
  R.sceneNr = (R.sceneNr || 0) + 1; // elke nieuwe scène (de spelers staan dan opnieuw opgesteld)
  R.vak = vak; R.vorigeNu = 0; R.camX = null; R.kijkZ = null; R.vorigeBal = null;
  for (const id in R.spelers) R.spelers[id].x = null;
  cv._3d = true; return cv;
}

// Houdingen uit de animatiescripts (namen staan ook in POSES in pitch.js; de plaatjes in pixel/animaties.js, met dezelfde naam).
// boven: een houding van het bovenlichaam (rent hij hard, dan zie je gewoon het rennen) · loopt: de animatie heeft zelf lopende benen
// vast: niet omdraaien · camera: naar de kijker (niet gespiegeld) · duur: na zoveel ms weer normaal
const POSE = {
  duw:{duur:650}, struikel:{}, val:{vast:true}, sliding:{vast:true}, steek:{duur:600}, schouder:{boven:true}, trek:{boven:true}, borst:{boven:true},
  kopstoot:{duur:500, boven:true}, lach:{boven:true}, roep:{boven:true}, kalm:{boven:true}, wijs:{boven:true}, protest:{boven:true}, wuif:{boven:true},
  kaart:{boven:true}, sorry:{boven:true, vast:true}, kniel:{vast:true}, ssst:{boven:true, vast:true}, juich:{boven:true}, klap:{boven:true}, praat:{boven:true},
  vang:{boven:true}, blok:{}, omhaal:{vast:true}, volley:{duur:700}, spreid:{vast:true}, jockey:{boven:true},
  // juichdansen (game/wedstrijd/dansen.js; script in pitch.js, soort 'dans')
  zit:{vast:true, camera:true},
  heupwieg:{camera:true}, vliegtuig:{loopt:true}, kracht:{camera:true}, knieslide:{vast:true}, shirtUit:{camera:true, vast:true}, shirtZwaai:{camera:true}, robot:{camera:true}, kangoeroe:{camera:true},
  pirouette:{camera:true}, boogschutter:{camera:true}, polonaise:{loopt:true},
  // voorbij dribbelen (stijlbron 'voorbij'): over de sliding springen, en de verdediger die balend blijft liggen
  overspring:{vast:true}, balen:{vast:true},
};
export const POSE_NAMEN = Object.keys(POSE);
// ---------- wie is wie ----------
// Wie is dit (voor een vast uiterlijk): jij, of een speler van een club
function sleutelVan(e, T){
  const p = T.ploegen || {};
  if (e.id === 'J' && (e.rol === 'wij' || e.rol === 'k' || !e.rol)) return 'jij|' + (p.jij || 'x') + (p.jijUit ? '|' + [p.jijUit.huid, p.jijUit.haar, p.jijUit.kapsel, p.jijUit.lengte || '', p.jijUit.bmi || '', p.jijUit.schoen ?? '', p.jijUit.baard || ''].join(',') : '') + (p.band ? '|C' : '') + '|L' + jijLeeftijd() + '|T' + jijTattoo() + '|M' + spierVan(jijSpier()); // (ouder worden: pixel/leeftijd.js; tattoos: pixel/tattoo.js)
  if (e.rol === 'R') return 'scheids|' + (p.zij ?? '');
  if (T.rivaal && e.id === T.rivaal.id) return 'rivaal|' + T.rivaal.naam; // (je rivaal ziet er altijd hetzelfde uit)
  if (T.vriend && e.id === T.vriend.id) return 'vriend|' + T.vriend.naam; // (en je jeugdvriend ook)
  const club = e.rol === 'wij' || e.rol === 'k' ? p.wij : p.zij;
  return 'c' + club + '|' + e.id;
}
// Naam en rugnummer op het shirt: jij met je eigen naam en nummer, je rivaal en je jeugdvriend met de hunne, de keeper met de
// keeper van de club, en de anderen elk vast een van de basisspelers (op hun id: dezelfde stip is steeds dezelfde speler)
function rugVan(e, T, jij, keeper){
  const p = T.ploegen || {}, wij = e.rol === 'wij' || e.rol === 'k';
  if (e.rol === 'R') return {nr:'', naam:''};
  if (jij) return {nr:T.nr || '', naam:p.jijNaam || ''};
  const lijst = (wij ? p.rugWij : p.rugZij) || [], vind = n => lijst.find(x => x.n && n && n.endsWith(x.n));
  const bekend = T.rivaal && e.id === T.rivaal.id ? T.rivaal.naam : T.vriend && e.id === T.vriend.id ? T.vriend.naam : null;
  if (bekend){ const x = vind(bekend); return {nr:x ? x.nr : 2 + hashGetal(bekend) % 30, naam:bekend}; }
  if (!lijst.length) return {nr:keeper ? 1 : 2 + hashGetal(e.id + (e.rol || '')) % 20, naam:''};
  if (keeper){ const k = lijst.find(x => x.pos === 'K'); return {nr:k ? k.nr : 1, naam:k ? k.n : ''}; }
  const veld = lijst.filter(x => x.pos !== 'K'), x = veld[hashGetal(e.id + '|' + (e.rol || '')) % veld.length];
  return x ? {nr:x.nr || '', naam:x.n} : {nr:'', naam:''};
}
// Het uiterlijk en tenue van deze speler (een vaste dobbelsteen per sleutel: dezelfde speler ziet er altijd hetzelfde uit)
function kleed(s, e, T){
  const p = T.ploegen || {};
  // live coachen (pitch.js, T.coach): jij staat als trainer langs de lijn, met jouw uiterlijk, in pak en met een das in de clubkleur
  if (e.id === 'J' && T.coach){ const das = tenueVoor('wij', p.tenues).shirt, sl = 'coach|' + (p.jij || 'x') + '|' + JSON.stringify(p.jijUit || {}) + '|L' + jijLeeftijd() + '|' + das;
    if (s.sleutel === sl) return;
    s.look = lookVan(uiterlijkVoor('jij|' + (p.jij || 'x'), p.jijUit), null, {kleding:'pak', nr:hashGetal('pak' + (p.jij || 'x')) % 6, das}); s.sleutel = sl; s.rust = 0; return; }
  const sl = sleutelVan(e, T), tenue = tenueVoor(e.rol, p.tenues);
  const sleutel = sl + '#' + e.rol + '#' + [tenue.shirt, tenue.accent, tenue.patroon, tenue.broek, tenue.sok].join(',') + (e.id === 'J' ? '#' + (T.nr || '') : '');
  if (s.sleutel === sleutel) return;
  const jij = sl.startsWith('jij|'), keeper = e.rol === 'K' || e.rol === 'k';
  const uit = uiterlijkVoor(jij ? 'jij|' + (p.jij || 'x') : sl, jij ? p.jijUit : null);
  const rug = rugVan(e, T, jij, keeper);
  s.look = lookVan(uit, tenue, {handschoen:keeper, band:jij && !!p.band, rugnummer:rug.nr, rugnaam:rug.naam}); s.sleutel = sleutel; s.rust = (hashGetal(sleutel) % 1000) / 250;
}
// Een foto (voor de krant) met dezelfde renderer, maar in een eigen buffer: het canvas van het veld blijft ongemoeid
// en er komt geen tweede WebGL-context bij. Geeft een 2D-canvas terug (of null zonder WebGL).
export const renderer3D = () => beschikbaar() ? R.renderer : null;
export function fotoRender(scene, camera, w, h){
  if (!beschikbaar()) return null;
  const r = R.renderer, rt = new THREE.WebGLRenderTarget(w, h, {samples:4});
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const oud = r.getRenderTarget();
  try {
    r.setRenderTarget(rt); r.clear(); r.render(scene, camera);
    const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); // WebGL leest van onder naar boven
    g.putImageData(img, 0, 0);
    return c;
  } finally { r.setRenderTarget(oud); rt.dispose(); }
}
// De wisselspelers in de dug-outs (zittend), en de trainers langs de lijn bij hun dug-out
const BANK_Z = 72.5; // (net vóór de zitting: een sprite is plat, anders snijdt de bank door hem heen)
function tekenBanken(T, tijd){
  const p = T.ploegen || {};
  const sprite = (cv, look, naam) => { const ank = anker(naam), mpp = HOOGTE * (look.lengte || 1) / FIGUUR_PX;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map:texVan(cv), alphaTest:.5})); s.center.set(ank.x, ank.y); s.scale.set(ank.w * mpp, ank.h * mpp, 1); R.scene.add(s); return s; };
  for (const [kant, x0, rol] of [['wij', 44, 'wij'], ['zij', 54, 'zij']]){
    const club = p[kant], tenue = tenueVoor(rol, p.tenues), sl = kant + '|' + club + '|' + JSON.stringify(tenue);
    let b = R.bankjes[kant];
    if (!b || b.sl !== sl){
      if (b){ b.sprites.forEach(s => R.scene.remove(s)); R.scene.remove(b.trainer); }
      const sprites = [0, 1, 2, 3].map(i => { const look = lookVan(uiterlijkVoor('bank|' + club + '|' + i), tenue); return sprite(frame(look, 'zit', 0, false), look, 'zit'); });
      // de trainer: in pak, met een das in de clubkleur
      const tl = lookVan(uiterlijkVoor('trainer|' + club), null, {kleding:'pak', nr:hashGetal('tr' + club) % 6, das:tenue.shirt});
      b = R.bankjes[kant] = {sl, sprites, tlook:tl, trainer:sprite(frame(tl, 'sta', 0, false), tl, 'sta'), rust:(hashGetal('trr' + club) % 100) / 10};
    }
    const zicht = club != null;
    // vier plekken; in het midden (x0 + 3, pitch.js DUGOUT) blijft een stoeltje vrij voor jou
    [.8, 1.7, 4.3, 5.2].forEach((d, i) => { const s = b.sprites[i]; s.visible = zicht; s.position.set(wx(x0 + d), -.42, wz(BANK_Z)); });
    // de trainer staat in zijn vak langs de lijn: meestal rustig, af en toe roept of wijst hij
    const t = tijd + b.rust, fase = t % 9, naam = fase > 7.4 ? 'roep' : fase > 6 ? 'wijs' : 'sta', cv = frame(b.tlook, naam, frameOp(naam, t), kant === 'zij');
    const tex = texVan(cv); if (b.trainer.material.map !== tex){ b.trainer.material.map = tex; const ank = anker(naam, kant === 'zij'); b.trainer.center.set(ank.x, ank.y); }
    b.trainer.visible = zicht && !(kant === 'wij' && T.coach); b.trainer.position.set(wx(x0 + (kant === 'wij' ? 1.2 : 5.8)), 0, wz(70.2)); // (aan de buitenkant van zijn dug-out: in het midden staat de vierde official)
  }
}
export const kwaliteit = () => 0; // (er is geen automatische kwaliteit meer: pixelsprites zijn licht)
// Handig bij debuggen en voor de automatische speltest (net als window.__S): welk plaatje elke speler nu laat zien
if (typeof window !== 'undefined') window.__veld3d = () => { if (!R) return null; const spelers = {};
  for (const id in R.spelers){ const sp = R.spelers[id]; if (sp.root.visible) spelers[id] = {anim:sp.naam, frame:sp.i, flip:sp.flip, rot:+sp.mat.rotation.toFixed(2), pos:[+sp.root.position.x.toFixed(2), +sp.root.position.y.toFixed(2), +sp.root.position.z.toFixed(2)]}; }
  return {scene:R.sceneNr || 0, spelers}; };
const hoekVerschil = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
// De bewegingseditor: een camera die om jouw speler draait (hoek ten opzichte van zijn kijkrichting, afstand en hoogte in meters)
function vrijeCamera(T){
  const cv = T.camVrij, sj = R.spelers.J; if (!cv || !T.ents.J || !sj) return;
  // cv.wereld: een vaste kijkrichting (vrij trainen: altijd richting het doel), die de speler rustig volgt
  const px = wx(T.ents.J.x), pz = wz(T.ents.J.y), a = cv.wereld ? cv.hoek : sj.kijk + cv.hoek;
  const doel = [px + Math.sin(a) * cv.afstand, cv.hoogte, pz + Math.cos(a) * cv.afstand, px + (cv.vooruit || 0) * -Math.sin(a), pz + (cv.vooruit || 0) * -Math.cos(a)];
  const c = R.vrijCam = cv.wereld && R.vrijCam && cv.dt !== undefined ? R.vrijCam.map((x, i) => x + (doel[i] - x) * Math.min(1, cv.dt * 5)) : doel;
  R.camera.position.set(c[0], c[1], c[2]); R.camera.lookAt(c[3], cv.kijkHoogte ?? 1.4, c[4]); R.camAfstand = cv.afstand;
}
// Alleen de camera bijwerken en opnieuw tekenen (de editor op pauze: de spelers blijven staan zoals ze stonden)
export function kijk3D(T){ if (!R) return; vrijeCamera(T); R.renderer.render(R.scene, R.camera); }
export function teken3D(T, nu){
  if (!R) return;
  const echtDt = R.vorigeNu ? (nu - R.vorigeNu) / 1000 : 0;
  zetWeer(T.weer); weerBeweegt(echtDt, nu / 1000);
  try { publiekBeweegt(T, nu); } catch (e){ if (!R.pubFout){ R.pubFout = true; console.warn('publiek', e); } } // (het publiek is versiering: nooit het veld laten vastlopen)
  const dt = Math.min(.1, Math.max(0, echtDt)); R.vorigeNu = nu;
  const tijd = nu / 1000, bal = T.bal, gezien = new Set();
  const juichWij = T.tekst === 'GOAL!' || /^Raak/.test(T.tekst || ''), juichZij = T.tekst === 'Tegengoal';
  // de rechterkant van het beeld, in de wereld: daarmee weten we of een speler naar links of naar rechts in beeld kijkt
  const m = R.camera.matrixWorld.elements, rechtsX = m[0], rechtsZ = m[2];
  let balAanVoet = null, balVast = false; // (balVast: de keeper ligt met de bal in zijn handen, dan tekent hij hem zelf) // (dribbelen: de bal ligt dan per frame op de afstand uit de stijlbron)
  for (const e of Object.values(T.ents)){
    let s = R.spelers[e.id];
    if (!s){ s = R.spelers[e.id] = maakSpeler(); s.schaduw = schaduw(); R.scene.add(s.root); }
    kleed(s, e, T);
    s.root.visible = s.schaduw.visible = true; gezien.add(e.id);
    const keeper = e.rol === 'K' || e.rol === 'k', z = e.z || 0;
    if (!(z > .25) || keeper) s.kopRaak = null; // (de kopbal is voorbij: de volgende begint weer met aanspannen)
    const nieuw = s.x === null, vx = nieuw || !dt ? 0 : (e.x - s.x) / dt, vy = nieuw || !dt ? 0 : (e.y - s.y) / dt;
    s.x = e.x; s.y = e.y;
    const v = Math.hypot(vx, vy);
    // houding uit het script: duurt hij maar even (duw, tackle), dan valt hij na 'duur' ms vanzelf weg
    const P0 = e.pose && POSE[e.pose] ? POSE[e.pose] : null;
    const actief = P0 && !(P0.duur && nu - (e.poseT0 || 0) > P0.duur) ? e.pose : null;
    if (actief !== s.pose){ s.pose = actief; s.poseStart = e.poseT0 && actief ? Math.min(nu, e.poseT0) : nu; }
    const info = actief ? POSE[actief] : {};
    // kijkrichting in de wereld (x = x, z = -y): waar hij heen loopt, anders naar de bal; keepers kijken het veld in
    const naarBal = Math.atan2(bal.x - e.x, -(bal.y - e.y));
    const doel = keeper ? (e.rol === 'K' ? -Math.PI / 2 : Math.PI / 2) : v > .6 ? Math.atan2(vx, -vy) : naarBal;
    if (nieuw) s.kijk = doel; else if (!info.vast) s.kijk += hoekVerschil(s.kijk, doel) * Math.min(1, dt * 8);
    // naar links of rechts in beeld (het plaatje kijkt naar rechts; een beetje marge, anders flikkert hij als hij naar de camera kijkt)
    const opzij = Math.sin(s.kijk) * rechtsX + Math.cos(s.kijk) * rechtsZ;
    // loopt hij vooral naar de camera toe of ervan af, dan zie je hem van voren of van achteren (met een marge tegen flikkeren)
    const naarCamera = Math.sin(s.kijk) * m[8] + Math.cos(s.kijk) * m[10], drempel = s.richting && s.richting !== 'zij' ? 1 : 1.3;
    s.richting = Math.abs(naarCamera) > drempel * Math.abs(opzij) ? (naarCamera > 0 ? 'voor' : 'achter') : 'zij';
    if (keeper && z > .25) s.flip = false; // (een duik: het plaatje wordt gedraaid in plaats van gespiegeld, zie hieronder)
    else if (info.camera) s.flip = false;
    else if (!info.vast && Math.abs(opzij) > .15) s.flip = opzij < 0;
    // welk plaatje
    const tr = T.trap && T.trap.id === e.id && nu >= T.trap.t0 && nu <= T.trap.t0 + T.trap.dur ? (nu - T.trap.t0) / T.trap.dur : null;
    let naam, i = 0, lift = z, rot = 0;
    if (actief && !(info.boven && v > 2.5)){ naam = actief; i = frameOp(naam, (nu - s.poseStart) / 1000); }
    else if (tr !== null){ const kc = T.trap.kc || .4; naam = 'schiet'; i = tr < kc ? Math.min(3, Math.floor(tr / kc * 4)) : Math.min(7, 4 + Math.floor((tr - kc) / (1 - kc) * 4)); }
    else if (keeper && (z > .04 || s.duikT0)){
      // Een echte duik. Het script zegt alleen hoe hoog de bal is (z); hier maken we er een sprong van: eerst afzetten (door de
      // knieën), dan een boog door de lucht (het hoogst halverwege, hoger bij een hoge bal), steeds platter, en dan landt hij
      // languit op het gras en blijft even liggen tot hij opstaat. Meestal langs de doellijn, dus vanuit de tv-camera de diepte
      // in: het gestrekte lichaam kantelt naar de kant waar hij op het scherm heen springt
      // (een nieuwe duik: ook als hij net weer opstond, of als de tijd terugsprong, bij het opnieuw afspelen)
      if (z > .04 && (!s.duikT0 || s.opstaT0 || nu < s.duikT0)){ s.duikT0 = nu; s.duikMax = 0; s.opstaT0 = null; s.duikVang = undefined; }
      if (z > .04) s.duikMax = Math.max(s.duikMax, z);
      const tempo = T.snel || 1, p = (nu - s.duikT0) / (DUIK_MS * tempo); // (in een vertraagde herhaling duurt de sprong langer)
      if (z <= .04){ s.opstaT0 = s.opstaT0 || nu; if (nu - s.opstaT0 > OPSTA_MS * tempo) s.duikT0 = s.opstaT0 = null; naam = 'duik'; i = 1; } // (weer opstaan: door de knieën)
      else if (p < AFZET){ naam = 'duik'; i = 1; }                                                                                    // afzetten
      else {
        naam = 'duikStrek';
        const q = Math.min(1, (p - AFZET) / (1 - AFZET)), top = Math.min(1.6, .45 + s.duikMax * 1.2);
        i = q < .2 ? 0 : q < .45 ? 1 : q < .8 ? 2 : 3;                    // (afzetten, vliegen, het hoogste punt, landen: niet één stijve houding)
        // Geland: heeft hij de bal (die ligt dan bij hem), dan klemt hij hem tegen zijn borst; ging de bal naast of erin, dan komen
        // zijn armen terug langs zijn lijf. (Eén keer kiezen bij het landen, dan blijft het zo tot hij opstaat)
        if (q >= .8){ if (s.duikVang === undefined) s.duikVang = Math.hypot(bal.x - e.x, bal.y - e.y) < 2.2 && (bal.z || 0) < 2.4; i = s.duikVang ? 4 : 5; if (s.duikVang) balVast = true; }
        else s.duikVang = undefined;
        lift = top * Math.sin(Math.PI * q);                              // de boog: omhoog, het hoogst halverwege, terug op het gras
        const plat = .45 + .55 * Math.min(1, q * 1.7);                   // (bij het afzetten nog half rechtop, in de lucht al snel plat)
        // Langs de doellijn duiken, naar de kant van de bal: niet in de richting waarin hij beweegt (het script schuift hem ook
        // naar achteren, naar zijn lijn, en dan viel hij half het doel in)
        if (q < .6){ const zij = Math.abs(vy) > .3 ? Math.sign(vy) : Math.sign(bal.y - e.y) || (s.duikDir ? -s.duikDir[1] : 1); s.duikDir = [0, -zij]; }
        const d = s.duikDir || [0, 1], px = wx(e.x), pz = wz(e.y);
        const a = V1.set(px, lift + .8, pz).project(R.camera), b = V2.set(px + d[0], lift + .8, pz + d[1]).project(R.camera);
        const sx = (b.x - a.x) * R.camera.aspect, sy = b.y - a.y;
        // (hoogstens iets voorbij horizontaal: recht naar de camera toe zou hem anders ondersteboven zetten)
        rot = Math.max(-1.75, Math.min(1.75, Math.atan2(-sx, sy))) * plat;
        // Nooit het doel in: wijst zijn lijf (van de voeten naar het hoofd) op het scherm naar zijn eigen doel, dan spiegelen we de
        // duik, zodat hij vóór het doel ligt. (Een duik langs de doellijn gaat vanuit de camera bijna recht de diepte in: dan bepaalt
        // een klein verschil of hij links of rechts valt, en dat was vaak het net in)
        { const naarDoel = e.x > 52.5 ? 1 : -1, g1 = V1.set(px, lift + .8, pz).project(R.camera), g2 = V2.set(px + naarDoel, lift + .8, pz).project(R.camera);
          const gx = (g2.x - g1.x) * R.camera.aspect, gy = g2.y - g1.y;
          if (-Math.sin(rot) * gx + Math.cos(rot) * gy > 0) rot = -rot; }
      }
    }
    else if (z > .25){
      // Een kopbal: geen vaste plaatjes op hoogte, maar de beweging op de bal. Komt de bal eraan, dan spant hij aan (hoofd en rug naar
      // achteren); is hij bij zijn hoofd, dan de klap (het hoofd vooruit tegen de bal); daarna komt hij uit (het hoofd blijft voor)
      naam = 'kop'; lift = Math.max(0, z * 1.1 - .55);
      const tempo = T.snel || 1, db = Math.hypot(bal.x - e.x, bal.y - e.y), dichtbij = db < 1.2 && (bal.z || 0) > .6;
      if (dichtbij && !s.kopRaak) s.kopRaak = nu;
      const sinds = s.kopRaak ? nu - s.kopRaak : null;
      i = sinds === null ? 8 : sinds < KOP_KLAP_MS * tempo ? 9 : 10;
    }
    else if (v > .25){
      // rennen of wandelen, met de beeldjes op de afgelegde afstand (anders glijden de voeten)
      s.fase += v * dt; const ren = v > 2.6, pas = ren ? 2.2 + v * .1 : 1.5;
      naam = actief === 'juich' || (!actief && ((juichWij && e.rol === 'wij') || (juichZij && e.rol === 'zij')) && !keeper && !(T.geenJuichJ && e.id === 'J')) ? 'renJuich' : T.balVolg === e.id ? 'dribbel' : ren ? 'ren' : 'loop';
      i = Math.floor(s.fase / pas * 8) % 8;
      if (s.richting !== 'zij'){ naam += '_' + s.richting; s.flip = false; }
    }
    else if (!actief && ((juichWij && e.rol === 'wij') || (juichZij && e.rol === 'zij')) && !keeper && !(T.geenJuichJ && e.id === 'J')){ naam = 'juich'; i = frameOp(naam, tijd + s.rust); } // (na jouw goal kies je zelf je juichdans)
    else { naam = keeper ? 'keeperKlaar' : 'sta'; i = frameOp(naam, tijd + s.rust); }
    if (naam === 'zit') lift = -.42;
    s.naam = naam; s.i = i; s.mat.rotation = rot;
    if (naam.startsWith('dribbel')){ const d = BAL_VOOR[i] * HOOGTE * (s.look.lengte || 1) / FIGUUR_PX; balAanVoet = {x:wx(e.x) + Math.sin(s.kijk) * d, z:wz(e.y) + Math.cos(s.kijk) * d}; }
    const cv = frame(s.look, naam, i, s.flip), tex = texVan(cv);
    if (s.mat.map !== tex){ const eerst = !s.mat.map; s.mat.map = tex; if (eerst) s.mat.needsUpdate = true; }
    const ank = anker(naam, s.flip), mpp = HOOGTE * (s.look.lengte || 1) / FIGUUR_PX;
    // Een duik: het plaatje draait om zijn voeten, dus een deel van zijn lijf komt onder dat draaipunt. Precies zo ver tillen we hem op
    // (gemeten aan de echte omtrek van dit beeld bij deze hoek): dan ligt hij op het gras, niet erin en niet erboven zwevend
    if (naam === 'duikStrek') lift = Math.max(lift, onderGrond(cv, ank, rot, s.look.bouw || 1) * mpp);
    s.sprite.center.set(ank.x, ank.y); s.sprite.scale.set(ank.w * mpp * (s.look.bouw || 1), ank.h * mpp, 1);
    s.sprite.position.set(wx(e.x), lift, wz(e.y));
    s.schaduw.position.set(wx(e.x), .015, wz(e.y)); s.schaduw.scale.setScalar(1 - Math.min(.5, lift * .3));
    if (e.id === 'J'){ R.ring.visible = true; R.ring.position.set(wx(e.x), .02, wz(e.y));
      if (T.nr && R.nr !== T.nr){ if (R.nrSprite){ R.scene.remove(R.nrSprite); R.nrSprite.material.map.dispose(); R.nrSprite.material.dispose(); } R.nrSprite = nummerSprite(T.nr); R.scene.add(R.nrSprite); R.nr = T.nr; }
      if (R.nrSprite){ R.nrSprite.visible = !!T.nr; R.nrSprite.position.set(wx(e.x), lift + HOOGTE * (s.look.lengte || 1) + .45, wz(e.y)); } }
  }
  for (const id in R.spelers) if (!gezien.has(id)){ R.spelers[id].root.visible = false; R.spelers[id].schaduw.visible = false; }
  tekenBanken(T, tijd);
  if (!gezien.has('J')){ R.ring.visible = false; if (R.nrSprite) R.nrSprite.visible = false; }
  // je rivaal (oranje ster) en je jeugdvriend (blauw hartje): de naam boven zijn hoofd
  R.labels = R.labels || {};
  for (const [sl, info, icoon, kleur] of [['rivaal', T.rivaal, '★ ', '#ff8a3d'], ['vriend', T.vriend, '♥ ', '#5be7ff']]){
    const L = R.labels[sl] = R.labels[sl] || {}, sp = info && gezien.has(info.id) ? R.spelers[info.id] : null;
    if (!sp){ if (L.sprite) L.sprite.visible = false; continue; }
    if (L.naam !== info.naam){ if (L.sprite){ R.scene.remove(L.sprite); L.sprite.material.map.dispose(); L.sprite.material.dispose(); } L.sprite = rivaalSprite(info.naam, icoon, kleur); R.scene.add(L.sprite); L.naam = info.naam; }
    const ligt = ['sliding', 'balen', 'val', 'duikStrek', 'kniel'].includes(sp.naam); // (ligt hij op de grond, dan zakt de naam mee)
    L.sprite.visible = true; L.sprite.position.set(sp.sprite.position.x, sp.sprite.position.y + (ligt ? 1.3 : HOOGTE * (sp.look.lengte || 1) + .45), sp.sprite.position.z);
  }
  // wisselbord: de vierde official (R) houdt het omhoog zolang hij in de houding 'kaart' staat (pitch.js, soort 'wissel')
  const Rf = T.bord && T.ents.R, bordOp = !!(Rf && Rf.pose === 'kaart');
  if (bordOp){ const sl = `${T.bord.uit}|${T.bord.in}`;
    if (R.bordSl !== sl){ if (R.bord){ R.scene.remove(R.bord); R.bord.material.map.dispose(); R.bord.material.dispose(); } R.bord = bordSprite(T.bord.uit, T.bord.in); R.scene.add(R.bord); R.bordSl = sl; }
    const op = Math.min(1, (nu - (Rf.poseT0 || nu)) / 250); // (het bord gaat omhoog)
    R.bord.position.set(wx(Rf.x) + .85, 2.75 - (1 - op) * .7, wz(Rf.y) + .1); R.bord.visible = true; } // (de onderkant in zijn opgestoken hand)
  else if (R.bord) R.bord.visible = false;
  // kaart: de scheidsrechter (of anders de speler) houdt hem omhoog
  if (T.kaart){ const wie = T.ents.R || T.ents[T.kaartOp || 'J']; if (wie){ R.kaart.visible = true; R.kaartM.color.set(T.kaart === 'rood' ? 0xe23b3b : 0xffd400); R.kaart.position.set(wx(wie.x) + .5, 2.75 * SCHAAL, wz(wie.y)); R.kaart.lookAt(R.camera.position); } } else R.kaart.visible = false;
  // bal: rolt mee met de beweging
  const bx = balAanVoet ? balAanVoet.x : wx(bal.x), bz = balAanVoet ? balAanVoet.z : wz(bal.y), by = BAL_S / 2 + (bal.z || 0);
  if (R.vorigeBal){ const dx = bx - R.vorigeBal.x, dz = bz - R.vorigeBal.z, d = Math.hypot(dx, dz);
    // rollen: de bal draait precies zo ver als hij over het gras gaat (afstand / straal); naar rechts met de klok mee
    if (d > 1e-4 && d < 20 && !(bal.z > .3)){ const naarRechts = Math.abs(dx) > Math.abs(dz) * .25 ? dx >= 0 : dz < 0; R.bal.material.rotation -= Math.min(.35, d / (BAL_S / 2)) * (naarRechts ? 1 : -1); } } // (hooguit .35 per beeld: sneller zie je het niet meer draaien, alleen flikkeren)
  R.vorigeBal = {x:bx, z:bz};
  R.bal.position.set(bx, by, bz); R.bal.visible = !balVast; R.balSchaduw.visible = !balVast;
  R.balSchaduw.position.set(bx, .016, bz); R.balSchaduw.material.opacity = .32 * Math.max(.25, 1 - (bal.z || 0) / 4);
  // net bolt na een doelpunt
  // Het net bolt waar de bal het raakt: het achternet bolt naar achter rond dat punt, en het dak en de zijnetten rekken mee
  // (de camera kijkt van opzij: vooral dat meerekken van de zijkant en het dak zie je). Het deint daarna nog even na
  for (const k of ['L', 'R']){
    const d = R.doelen[k], b = k === T.netKant ? (T.netBol || 0) : 0;
    if (b > 0 && !d.raak) d.raak = {z:bz, h:Math.min(2.3, Math.max(.15, by))}; // (waar de bal het net raakte: z in de wereld, h de hoogte)
    if (b <= 0) d.raak = null;
    if (!b && !d.gebold) continue;
    const r = d.raak || {z:0, h:1.2}, deining = .75 + .25 * Math.cos((1 - b) * 22); // (het net zwiept nog een paar keer na)
    // hoeveel verder naar achter het net op (z, h) hangt: overal een beetje, rond de plek van de bal veel
    const bol = (z, h) => { const dz = (z - r.z) / 1.7, dh = (h - r.h) / 1; return b * deining * (.3 + 1.1 * Math.exp(-(dz * dz + dh * dh) / 2)); };
    const diep = 1.8;
    // achternet: lokaal x = -z in de wereld, lokaal y = hoogte - 1,22, lokaal z = naar achter (het doel uit)
    { const A = d.achter, pos = A.geometry.attributes.position, basis = A.userData.basis;
      for (let i = 0; i < pos.count; i++){ const z = -basis[i * 3], h = basis[i * 3 + 1] + 1.22; pos.array[i * 3 + 2] = bol(z, h) * (k === 'R' ? 1 : -1) * (d.dx * d.dx); }
      pos.needsUpdate = true; }
    // dak en zijnetten: lokaal x loopt van de doellijn (diepte 0) naar achter (diepte 1,8); rekt mee met de bolling achteraan
    const rek = (m, zVan, hVan) => { const pos = m.geometry.attributes.position, basis = m.userData.basis;
      for (let i = 0; i < pos.count; i++){ const lx = basis[i * 3], ly = basis[i * 3 + 1], dep = d.dx > 0 ? diep / 2 + lx : diep / 2 - lx;
        const nieuw = dep * (diep + bol(zVan(ly), hVan(ly))) / diep; pos.array[i * 3] = d.dx > 0 ? nieuw - diep / 2 : diep / 2 - nieuw; }
      pos.needsUpdate = true; };
    rek(d.dak, ly => ly, () => 2.44);                                   // (het dak is gekanteld: lokaal y = z in de wereld)
    d.zijden.forEach(zij => rek(zij, () => zij.position.z, ly => ly + 1.22));
    d.gebold = b > 0;
  }
  // camera: schuin vanaf de tribune, volgt de bal rustig
  // ingezoomd zoals een tv-camera; bij een doel schuift het beeld iets op zodat het doel in beeld blijft
  // Ver weg (normaal): volgt de bal en schuift bij een doel iets op, zodat het doel in beeld blijft.
  // Dichtbij (duels, tackles, juichen, toespraak): volgt jou, ook in de diepte
  // In de herhaling: eerst op jou, maar zodra de bal bij je weg is (het schot) volgt de camera de bal tot in het doel
  if ((T.knip || 0) !== (R.knip || 0)){ R.knip = T.knip || 0; R.camX = null; R.kijkZ = null; R.zoom = undefined; } // (een harde knip: bij live coachen naar jou langs de lijn)
  const zoom = T.zoom || 1, Jent = zoom < 1 && T.ents.J, J = Jent && T.herhaling && T.bal && Math.hypot(T.bal.x - Jent.x, T.bal.y - Jent.y) > 3 ? T.bal : Jent;
  const cam = T.cam ?? 52.5, doelX = J ? wx(J.x) : wx(cam) + (cam > 70 ? (cam - 70) * .25 : cam < 35 ? -(35 - cam) * .25 : 0);
  // T.cam is in pitch.js al afgevlakt; hier alleen nog een klein beetje, en een stukje vooruit kijken naar waar de bal heen gaat
  const vooruit = J || R.vorigeBalX === undefined || !dt ? 0 : Math.max(-6, Math.min(6, (bx - R.vorigeBalX) / dt * .25)); R.vorigeBalX = bx;
  R.camX = R.camX === null ? doelX : R.camX + (doelX + vooruit - R.camX) * Math.min(1, dt * (J ? 3 : 7));
  // kijkY (pitch.js): speel je op de flank, dan kijkt de camera naar jouw kant en schuift hij half mee met de bal (een voorzet naar de zestien)
  const kijkDoel = J ? wz(J.y) : T.kijkY != null ? Math.max(-20, Math.min(20, wz(T.kijkY) * .55 + bz * .45)) : 2;
  R.kijkZ = R.kijkZ === undefined || R.kijkZ === null || !dt ? kijkDoel : R.kijkZ + (kijkDoel - R.kijkZ) * Math.min(1, dt * 3);
  R.zoom = R.zoom === undefined || !dt ? zoom : R.zoom + (zoom - R.zoom) * Math.min(1, dt * 3);
  R.camera.position.set(R.camX, 14 * R.zoom, R.kijkZ + 40 * R.zoom); R.camera.lookAt(R.camX, 0, R.kijkZ);
  R.camAfstand = Math.hypot(14, 40) * R.zoom;
  vrijeCamera(T);
  // teksten als HTML-laag: scherp en in de stijl van het spel
  if (R.vak){
    const fx = R.vak.querySelector('.pitchfx'), on = R.vak.querySelector('.pitchonder');
    if (fx){ const t = T.tekst || ''; if (fx.textContent !== t){ fx.textContent = t; fx.classList.toggle('lang', t.length > 12); fx.classList.toggle('goal', t === 'GOAL!'); } fx.style.color = T.tekstKleur || '#fff'; fx.style.opacity = t ? Math.min(1, (T.tekstT ?? 1) * 2) : 0; fx.style.transform = `translate(-50%,-50%) scale(${.85 + Math.min(1, (T.tekstT ?? 1)) * .15})`; }
    if (on){ const t = T.onder || ''; if (on.textContent !== t){ on.textContent = t; on.classList.toggle('herhaling', t.startsWith('⟲')); } on.style.display = t ? '' : 'none'; }
  }
  R.renderer.render(R.scene, R.camera);
}
