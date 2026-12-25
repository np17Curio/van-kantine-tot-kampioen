import { CLUBS } from './gegevens.js';
import { clubTenue, kleurAfstand } from './tenues.js';

/* ===================== Clublogo's ===================== */
// Elk club een eigen wapen (inline SVG), gemaakt uit de naam en de clubkleuren: een vorm, een indeling (rond embleem met de
// clubnaam in de rand, schild met een balk, twee helften, een lint …) en een groot symbool dat bij de naam past (een molen voor
// Molenburg, een koe voor Koeienwei). Het symbool en de letters staan altijd op een effen vlak; strepen en blokken krijgen
// hun eigen deel van het wapen. Klein (tabellen) valt alles weg behalve de vorm, de kleuren en het symbool.
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
// Vormen in een vak van 100 bij 100 (met ruimte voor de rand)
const VORMEN = {
  klassiek:'M50 6C62 12 75 14 89 13V50C89 73 71 86 50 95C29 86 11 73 11 50V13C25 14 38 12 50 6Z',
  recht:'M12 8H88V52C88 74 70 86 50 95C30 86 12 74 12 52Z',
  wapen:'M11 15Q25 15 31 6Q50 15 69 6Q75 15 89 15V50C89 73 71 86 50 95C29 86 11 73 11 50Z',
  spits:'M16 8H84Q85 17 92 21C92 56 78 80 50 95C22 80 8 56 8 21Q15 17 16 8Z',
  zeshoek:'M50 5L89 25V75L50 95L11 75V25Z',
  rond:'M50 5A45 45 0 1 1 49.9 5Z',
};
export const VORM_NAMEN = Object.keys(VORMEN);
const SCHILDEN = ['klassiek', 'recht', 'wapen', 'spits', 'zeshoek'];
// Symbolen rond (0,0), ongeveer 30 bij 30. k = kleur van het symbool, p = de kleur eronder (voor de details erin)
const om = (n, f) => Array.from({length:n}, (_, i) => f(360 / n * i)).join('');
const lijn = (d, k, w) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const vlak = (d, k) => `<path d="${d}" fill="${k}"/>`;
const SYMBOLEN = {
  bal: (k, p) => `<circle r="14" fill="${k}"/>${vlak('M0-5.5L5.2-1.7L3.2 4.5H-3.2L-5.2-1.7Z', p)}${om(5, a => `<g transform="rotate(${a})">${lijn('M0-5.5V-10', p, 1.6)}${vlak('M-4.6-13.2L0-9.6L4.6-13.2A14 14 0 0 0-4.6-13.2Z', p)}</g>`)}`,
  ster: (k, p) => vlak('M0-15L4.2-5.2L14.6-4.4L6.7 2.5L9.1 12.6L0 7.2L-9.1 12.6L-6.7 2.5L-14.6-4.4L-4.2-5.2Z', k) + `<path d="M0-15V0L4.2-5.2ZM14.6-4.4L0 0L6.7 2.5ZM9.1 12.6L0 0V7.2ZM-9.1 12.6L0 0L-6.7 2.5ZM-14.6-4.4L0 0L-4.2-5.2Z" fill="${p}" opacity=".28"/>`,
  kroon: (k, p) => vlak('M-13 6L-15-7L-7.5-1.5L0-12L7.5-1.5L15-7L13 6Z', k) + `<circle cx="-15" cy="-8.5" r="2.3" fill="${k}"/><circle cx="15" cy="-8.5" r="2.3" fill="${k}"/><circle cy="-13" r="2.6" fill="${k}"/><rect x="-13" y="8" width="26" height="5" rx="1.2" fill="${k}"/><circle cx="-7" cy="3" r="1.5" fill="${p}"/><circle cx="7" cy="3" r="1.5" fill="${p}"/><path d="M0-.5L2.4 2.6L0 5.6L-2.4 2.6Z" fill="${p}"/>`,
  molen: (k, p) => vlak('M-7 15L-4-1Q0-6 4-1L7 15Z', k) + vlak('M-2 15V10.5Q0 8 2 10.5V15Z', p) + `<g transform="translate(0 -3) rotate(28)">${om(4, a => `<g transform="rotate(${a})"><path d="M0 0V-14" stroke="${p}" stroke-width="4"/><path d="M0 0V-14" stroke="${k}" stroke-width="1.8"/><path d="M.4-13.6H5.6V-4H.4Z" fill="${k}" stroke="${p}" stroke-width=".8"/><path d="M.8-10.4H5.4M.8-7.2H5.4M3-13.4V-4.2" stroke="${p}" stroke-width=".8"/></g>`)}</g><circle cy="-3" r="2.2" fill="${k}" stroke="${p}" stroke-width="1"/>`,
  golf: k => [-7, 0, 7].map(y => lijn(`M-14 ${y + 1}Q-10.5 ${y - 5}-7 ${y + 1}T0 ${y + 1}T7 ${y + 1}T14 ${y + 1}`, k, 3.4)).join(''),
  anker: k => `<circle cy="-11.5" r="3" fill="none" stroke="${k}" stroke-width="2.6"/>${lijn('M0-8.5V13M-7-4H7', k, 3.2)}${lijn('M-11.5 4Q-10 13.5 0 13.5Q10 13.5 11.5 4', k, 3.2)}${vlak('M-15.5 6.5L-11.6-1.5L-7 5.6ZM15.5 6.5L11.6-1.5L7 5.6Z', k)}`,
  klaproos: (k, p) => lijn('M0 4Q1 10-1 15', k, 2.4) + vlak('M0 13Q3 6 9 8Q7 14 0 13Z', k) + `<g stroke="${p}" stroke-width="1">${vlak('M0-5C-7-17 7-17 0-5Z', k)}<circle cx="-6.2" cy="-4" r="6.6" fill="${k}"/><circle cx="6.2" cy="-4" r="6.6" fill="${k}"/><path d="M-7-10Q0-18 7-10Q6-3 0-3Q-6-3-7-10Z" fill="${k}"/><path d="M-7.5-1Q0-7 7.5-1Q5 6 0 6Q-5 6-7.5-1Z" fill="${k}"/></g><circle cy="-4" r="2.7" fill="${p}"/>`,
  heide: k => lijn('M0 15V-6M0 9L-8 1M0 9L8 1M0 4L-5-4M0 4L5-4', k, 1.9) + [[0, -13], [-3, -9], [3, -9], [0, -6.5], [-9, -2], [-11, 1.5], [-7, 2.5], [9, -2], [11, 1.5], [7, 2.5], [-5.5, -7], [5.5, -7], [-6.5, -3.5], [6.5, -3.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="${k}"/>`).join(''),
  koe: (k, p) => lijn('M-9-9Q-16-9-14-15M9-9Q16-9 14-15', k, 3) + `<ellipse cx="-13" cy="-4.5" rx="4.8" ry="2.8" transform="rotate(-14 -13 -4.5)" fill="${k}"/><ellipse cx="13" cy="-4.5" rx="4.8" ry="2.8" transform="rotate(14 13 -4.5)" fill="${k}"/>${vlak('M-9-10Q0-13 9-10Q11-1 8 5Q8 14 0 14Q-8 14-8 5Q-11-1-9-10Z', k)}${vlak('M-9-9.8Q-4-11.5-1-11.4Q-1-4-5-1.5Q-9-1-9.6-3Q-10-7-9-9.8Z', p)}<circle cx="-5" cy="-4.5" r="1.7" fill="${k}"/><circle cx="5" cy="-4.5" r="1.7" fill="${p}"/><ellipse cy="8.3" rx="6" ry="3.9" fill="${p}"/><circle cx="-2.4" cy="8" r="1.3" fill="${k}"/><circle cx="2.4" cy="8" r="1.3" fill="${k}"/>`,
  klomp: (k, p) => vlak('M-15 3Q-15-7-7-7Q-1-7 3-3Q8 1 12-2Q16-5 15.5 1Q15 11 6 11H-9Q-15 11-15 3Z', k) + vlak('M-12.5-2.5Q-11-5.5-7-5.3Q-2.5-5 .5-1.5Q-5 2.5-12.5-2.5Z', p) + lijn('M3 6Q8 6 12 2.6M-11 7H-2', p, 1.4),
  bier: (k, p) => vlak('M-10-5H6V12Q6 14 4 14H-8Q-10 14-10 12Z', k) + `<path d="M6-1H9.5Q13-1 13 2.5V6Q13 9.5 9.5 9.5H6" fill="none" stroke="${k}" stroke-width="2.8"/><path d="M-6 0V10M-2 0V10M2 0V10" stroke="${p}" stroke-width="1.7" stroke-linecap="round"/>` + `<g fill="${k}" stroke="${p}" stroke-width="1"><path d="M-11.5-4.5Q-14-10-8.5-11Q-6-15-1.5-13Q3-15.5 5-11Q10-10 7.5-4.5Q5-2.5 3-4.5Q0-2-2.5-4.5Q-5-1.5-7-4.5Q-9.5-2.5-11.5-4.5Z"/></g>`,
  paraplu: (k, p) => vlak('M-15 2A15 14.5 0 0 1 15 2Q11.2-2 7.5 2Q3.7-2 0 2Q-3.7-2-7.5 2Q-11.2-2-15 2Z', k) + lijn('M0-15V-12M0 1V10.5Q0 14 3.2 14Q6.4 14 6.4 10.5', k, 2.4) + lijn('M-7.5 1Q-6.5-8 0-12.2Q6.5-8 7.5 1', p, 1.2),
  brug: (k, p) => vlak('M-16-2H16V5H14V12H10.5A5 5.5 0 0 0 .8 12H-.8A5 5.5 0 0 0-10.5 12H-14V5H-16Z', k) + `<path d="M-15.5-5H15.5" stroke="${k}" stroke-width="2"/><path d="M-13-5V-1M-6.5-5V-1M0-5V-1M6.5-5V-1M13-5V-1" stroke="${k}" stroke-width="1.8"/><path d="M-14 1.5H14" stroke="${p}" stroke-width="1.1"/>${vlak('M-1.2-5V-14L6-11.5L-1.2-9Z', k)}`,
  helm: (k, p) => lijn('M-11-7Q-9-15 0-15Q9-15 11-7', k, 3) + vlak('M-10-1Q-10-11.5 0-11.5Q10-11.5 10-1V7L4.5 15L2 6V1.5L0 0L-2 1.5V6L-4.5 15L-10 7Z', k) + vlak('M-8-.5Q-4-2.5-1.8 1Q-5 3.2-8-.5ZM8-.5Q4-2.5 1.8 1Q5 3.2 8-.5Z', p) + lijn('M0-11.5V-3', p, 1.4),
  bliksem: k => vlak('M5-16L-11 2.5H-2L-5 16L11-3.5H2Z', k),
  klaver: k => lijn('M0 1Q1 10 6 14.5', k, 2.6) + [0, 120, 240].map(a => `<g transform="rotate(${a} 0 -1)">${vlak('M0-1C-5-5-8-8-6.5-12C-5-15.5-1-15 0-12C1-15 5-15.5 6.5-12C8-8 5-5 0-1Z', k)}</g>`).join(''),
  zon: (k, p) => om(8, a => `<g transform="rotate(${a})">${vlak('M-3.1-8.8L0-16L3.1-8.8Z', k)}</g>`) + om(8, a => `<g transform="rotate(${a + 22.5})">${lijn('M0-10V-12.5', k, 1.8)}</g>`) + `<circle r="7.6" fill="${k}"/><circle r="5.2" fill="none" stroke="${p}" stroke-width="1.1"/>`,
  toren: (k, p) => vlak('M-14 14V-3H-12V-6H-9.5V-3H-7V-9H-8V-14H-4.5V-11H-1.8V-14H1.8V-11H4.5V-14H8V-9H7V-3H9.5V-6H12V-3H14V14Z', k) + vlak('M-3.5 14V7Q-3.5 3 0 3Q3.5 3 3.5 7V14Z', p) + `<path d="M0-7V-3.5M-10.5 2V5M10.5 2V5" stroke="${p}" stroke-width="1.8" stroke-linecap="round"/>`,
  boom: (k, p) => vlak('M-2.2 4H2.2L3.2 13L7 15H-7L-3.2 13Z', k) + vlak('M0-15.5C5-15.5 8-12 7.5-9C12-9 14.5-4.5 12-1C13 3 9 6.5 5 5.5C3 7-3 7-5 5.5C-9 6.5-13 3-12-1C-14.5-4.5-12-9-7.5-9C-8-12-5-15.5 0-15.5Z', k) + lijn('M0 6V-6M0 1L5-3M0-1L-5-5', p, 1.4),
  lauwer: (k, p) => lijn('M-2 14Q-13 10-12-4M2 14Q13 10 12-4', k, 1.6) + [-1, 1].map(z => [[11.5, -9, 10], [14, -3, 30], [13.4, 3.5, 50], [10, 9, 70], [8.4, -2.5, -25], [8.6, 3.5, -5]].map(([x, y, r]) => `<ellipse cx="${z * x}" cy="${y}" rx="1.9" ry="4" transform="rotate(${z * r} ${z * x} ${y})" fill="${k}"/>`).join('')).join('') + `<g transform="translate(0 -1) scale(.44)">${vlak('M0-15L4.2-5.2L14.6-4.4L6.7 2.5L9.1 12.6L0 7.2L-9.1 12.6L-6.7 2.5L-14.6-4.4L-4.2-5.2Z', k)}</g>`,
  adelaar: (k, p) => vlak('M0-14C3-14 4.5-11.5 3.5-8.5L5-5C8-6 11-10 12-14C16-9 16.5-3 14 1L11.5.5L11 4L8.3 3L7 6L4 5L3.5 8L7 14L2.5 12.5L0 15.5L-2.5 12.5L-7 14L-3.5 8L-4 5L-7 6L-8.3 3L-11 4L-11.5.5L-14 1C-16.5-3-16-9-12-14C-11-10-8-6-5-5L-3.5-8.5C-4-11-3.5-11.5-6-10.5C-5.5-13-3-14 0-14Z', k) + `<circle cx="-1" cy="-11" r="1" fill="${p}"/>${lijn('M-2.2-3L0-1.5L2.2-3M-2.2 .5L0 2L2.2 .5M-2 4L0 5.5L2 4M8-3L11.5-7M10-1L13.5-4M-8-3L-11.5-7M-10-1L-13.5-4', p, 1.1)}`,
  leeuw: (k, p) => vlak('M0-16L4-13L8.5-13.5L10-9.5L14-7L13-2.5L15 1.5L11.5 4.5L10.5 9L6 10L3 14.5L0 13L-3 14.5L-6 10L-10.5 9L-11.5 4.5L-15 1.5L-13-2.5L-14-7L-10-9.5L-8.5-13.5L-4-13Z', k) + `<path d="M-7.5-7Q-9.5-10-6-10L-4-8.5Q0-10 4-8.5L6-10Q9.5-10 7.5-7Q9.5-1 5.5 3.5Q5 9 0 9Q-5 9-5.5 3.5Q-9.5-1-7.5-7Z" fill="none" stroke="${p}" stroke-width="1.5" stroke-linejoin="round"/>` + vlak('M-3 1.5H3L0 4.8ZM-5.5-3.2L-1.8-1.8L-4.6-.9ZM5.5-3.2L1.8-1.8L4.6-.9Z', p) + lijn('M0 4.5V6M-2.6 7Q-1 7.4 0 6Q1 7.4 2.6 7', p, 1.2),
  paard: (k, p) => vlak('M-7 15C-8 8-2 5-2-.5C-5 1-7 3.5-10 3.5C-13 3-13.5-.5-12-3C-10-7-8-11-3-13L-1.5-16.5L2-13C10-11 13-2 11 15Z', k) + `<circle cx="-4.5" cy="-6.5" r="1.3" fill="${p}"/>${lijn('M3-9Q8-3 6 12M-10.5 .2L-9.2 .8', p, 1.5)}`,
  vis: (k, p) => vlak('M-16 1C-11-7-1-9 7-2L15-8Q12 0 15 8L7 3C-1 10-11 8-16 1Z', k) + vlak('M-4-7L2-11.5L4-4.5Z', k) + `<circle cx="-10.5" cy="-.6" r="1.4" fill="${p}"/>${lijn('M-6.5-4.5Q-4.5 .8-6.5 5.2M-1.5-2.5Q0 .5-1.5 3.6M3-1.5Q4 .4 3 2.4', p, 1.3)}`,
  zeilboot: (k, p) => vlak('M-14 6H14Q12 13 7 13H-7Q-12 13-14 6Z', k) + vlak('M1.2-15Q11-5 12 3.5H1.2ZM-1.6-11Q-8-3-9.5 3.5H-1.6Z', k) + lijn('M1.5-3H8.4M-8 9.4H8', p, 1.2),
  vuurtoren: (k, p) => vlak('M-6 15L-3.8-5H3.8L6 15Z', k) + `<rect x="-3" y="-10" width="6" height="4" fill="${k}"/>${vlak('M-4.2-10.5L0-15L4.2-10.5Z', k)}${vlak('M-5.4 9.5L-4.8 4.5H4.8L5.4 9.5ZM-4.3 .5L-4-2.5H4L4.3 .5Z', p)}${vlak('M-5-9L-15-13V-4L-5-7ZM5-9L15-13V-4L5-7Z', k)}`,
  meeuw: k => vlak('M-16-7C-10-12-4-9 0-2C4-9 10-12 16-7C10-7.5 5-4 1.8 3.5L0 6L-1.8 3.5C-5-4-10-7.5-16-7Z', k) + lijn('M-12 12Q-9 8-6 12T0 12T6 12T12 12', k, 2.6),
  koren: (k, p) => lijn('M0 15V-7', k, 1.9) + vlak('M0-16Q3.4-11.5 0-7Q-3.4-11.5 0-16Z', k) + [-6, -1, 4].map(y => vlak(`M.6 ${y + 5}Q0 ${y - 1} 7.6 ${y - 4}Q8.4 ${y + 3} .6 ${y + 5}ZM-.6 ${y + 5}Q0 ${y - 1}-7.6 ${y - 4}Q-8.4 ${y + 3}-.6 ${y + 5}Z`, k)).join('') + lijn('M0 14Q6 13 9 9M0 14Q-6 13-9 9', k, 1.9),
  schep: k => `<g transform="rotate(38)">${lijn('M0-11V4M-3.6-14H3.6L0-10Z', k, 2.4)}${vlak('M-5 2H5V8Q5 13 0 16Q-5 13-5 8Z', k)}</g><g transform="rotate(-38)">${lijn('M0-11V4M-3.6-14H3.6L0-10Z', k, 2.4)}${vlak('M-5 2H5V8Q5 13 0 16Q-5 13-5 8Z', k)}</g>`,
  hamer: (k, p) => [-1, 1].map(z => `<g transform="rotate(${z * 42})"><path d="M0-9V15" stroke="${p}" stroke-width="5.4" stroke-linecap="round"/><path d="M0-9V15" stroke="${k}" stroke-width="3.2" stroke-linecap="round"/><path d="M-6.5-14H4L8.5-9.5V-7H-6.5Z" fill="${k}"/></g>`).join(''),
  hoeve: (k, p) => vlak('M-16-1L-9-12H9L16-1L13.6 .6L12.5-1V13H-12.5V-1L-13.6 .6Z', k) + vlak('M-4.5 13V4H4.5V13ZM-10 3H-6.8V7H-10ZM6.8 3H10V7H6.8Z', p) + lijn('M-4 4.5L4 12.5M4 4.5L-4 12.5', k, 1.1) + lijn('M-12-2.4H12', p, 1.2),
  laars: (k, p) => vlak('M-8-15H4V1Q5 4 10 4.5Q15 5.5 15 10.5H-8Z', k) + vlak('M-8 12H15V14.5H4V13.5H1V14.5H-8Z', k) + lijn('M-7-11H3M-4-6V3', p, 1.4),
  bitterbal: (k, p) => `<circle cy="4" r="11" fill="${k}"/>${[[-5, 0], [-1, 6], [4, 2], [6, 7], [-6, 6], [0, 11], [-1, -3], [-8, 2.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.05" fill="${p}"/>`).join('')}${lijn('M1-4L5-16', k, 1.8)}${vlak('M5-16.4L14-13L3.4-9.6Z', k)}`,
  zwaan: (k, p) => vlak('M-6-15C-1-16 2-12 0-7C-2-2-3 1 1 2C4-3 10-6 15-6C14-3 14.5-1 13 1C14 9 7 13 0 13C-8 13-11 8-8 1C-6-4-3-7-4-10C-5-12-7-11-8-10L-13-8.5Q-11-14-6-15Z', k) + `<circle cx="-5" cy="-12.3" r=".9" fill="${p}"/>${lijn('M2 6Q7 6 11 1M3 9.5Q8 9 11 5.5', p, 1.3)}`,
  fakkel: (k, p) => vlak('M-6-1H6L2.5 14.5Q0 16-2.5 14.5Z', k) + `<rect x="-7.5" y="-3.5" width="15" height="3.4" rx="1.2" fill="${k}"/>${vlak('M0-16.5C6-11 8-9 6-5H-6C-8-9-4-10-4-13C-2-12-1-11-1-9.5C1-11 1-14 0-16.5Z', k)}${lijn('M-2.6 3L-1.2 11M2.6 3L1.2 11', p, 1.2)}`,
  tandwiel: (k, p) => om(8, a => `<rect x="-2.9" y="-15.5" width="5.8" height="7" rx=".8" transform="rotate(${a})" fill="${k}"/>`) + `<circle r="11.6" fill="${k}"/><circle r="8.6" fill="${p}"/><g transform="scale(.5)">${vlak('M5-16L-11 2.5H-2L-5 16L11-3.5H2Z', k)}</g>`,
};
export const SYMBOOL_NAMEN = Object.keys(SYMBOLEN);
// Welk symbool hoort bij de naam? (de specifieke woorden eerst, zodat niet bijna elke club golven of een anker krijgt)
const WOORD_SYMBOOL = [[/sparta|achilles|hercules|ajax|troj/i, 'helm'], [/dynamo|lokomotiv|metal/i, 'tandwiel'], [/duinwijk|zandvoor|vuurtoren|phare/i, 'vuurtoren'], [/ruigoord|rapid/i, 'paard'], [/quick|flash/i, 'bliksem'],
  [/molen|polderwind/i, 'molen'], [/koe/i, 'koe'], [/klomp/i, 'klomp'], [/bitterbal/i, 'bitterbal'], [/bier|kantine|zaterdag/i, 'bier'], [/regen/i, 'paraplu'], [/brug|bridge/i, 'brug'], [/turf/i, 'schep'], [/dijkwerker/i, 'hamer'],
  [/haring|vis/i, 'vis'], [/zeewind|zeil/i, 'zeilboot'], [/wadden|kust/i, 'meeuw'], [/waterland|zwaan/i, 'zwaan'], [/modder/i, 'laars'], [/celtic/i, 'klaver'], [/klaproos/i, 'klaproos'], [/heide/i, 'heide'], [/gras|koren|veld/i, 'koren'],
  [/real|victoria|royal/i, 'kroon'], [/haven|harbour|havn|zout|kreek/i, 'anker'], [/olymp/i, 'fakkel'], [/lumi|soleil|alvor|lage/i, 'zon'], [/hoeve/i, 'hoeve'], [/horst|valk|adler|aguila/i, 'adelaar'], [/vellano|maas/i, 'leeuw'],
  [/grens|stein|wacht|kravets|stad|burg|castel/i, 'toren'], [/linden|wei|vallei|woud|bos/i, 'boom'], [/fortuna|union|unión/i, 'lauwer'], [/dijk|zee|duin|vliet/i, 'golf']];
const VOORVOEGSEL = /^(FC|VV|SV|SC|AC|RKSV|RKVV|ASV)$/;
export function initialen(naam){
  const w = naam.replace(/ O19$/, '').split(/[\s-]+/).filter(Boolean);
  return w.map(x => VOORVOEGSEL.test(x) ? x : /^[a-z]/.test(x) ? '' : x[0]).join('').slice(0, 5);
}
// De indeling hangt af van het tenue: twee helften, een deel met strepen of blokken, of juist effen
const INDELING = {helften:['helften'], strepen:['balk', 'balk', 'hoofd'], banen:['balk', 'rond', 'hoofd'], blokken:['balk', 'hoofd', 'balk'], sjerp:['hoofd', 'lint', 'rond'], effen:['rond', 'lint', 'groot'], bies:['groot', 'rond', 'lint']};
export function logoOnderdelen(id){
  const c = CLUBS[id]; if (!c) return null;
  const naam = c.n.replace(/ O19$/, '').replace(/ Vrouwen$/, ''), h = hash('logo|' + naam), t = clubTenue(id);
  const symbool = (WOORD_SYMBOOL.find(([r]) => r.test(naam)) || [null, ['ster', 'bal', 'adelaar', 'leeuw', 'paard', 'toren', 'kroon', 'lauwer'][h % 8]])[1];
  const ind = INDELING[t.logoPatroon || t.patroon] || INDELING.effen, indeling = ind[(h >>> 7) % ind.length];
  const vorm = indeling === 'rond' ? 'rond' : SCHILDEN[(h >>> 3) % SCHILDEN.length];
  return {naam, vorm, indeling, symbool, ini:initialen(naam), jaar:1890 + (h >>> 9) % 116, t};
}
const wit = '#f6f6f6', donker = '#15161c', licht = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) > 150; };
const leesbaar = c => licht(c) ? donker : wit;
// De twee clubkleuren: a = het shirt, b = het accent (lijkt dat te veel op het shirt, dan wit of donker)
// s = het symbool op a, l = de letters op b: gewoon de andere clubkleur, maar is die slecht te zien (blauw op zwart, wit op
// lichtblauw), dan wit of donkerblauw
const helder = c => { const n = parseInt(c.slice(1), 16), f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(n >> 16) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255); };
function logoKleuren(t){
  const a = t.shirt, b = kleurAfstand(t.accent, a) > 150 ? t.accent : leesbaar(a), x = helder(a), y = helder(b), hoog = Math.max(x, y);
  const slecht = (hoog + .05) / (Math.min(x, y) + .05) < (hoog < .2 ? 3.2 : 2.4), kies = c => licht(c) ? '#1b2a52' : wit;
  return {a, b, s:slecht ? kies(a) : b, l:slecht ? kies(b) : a};
}
// Het patroon van het tenue in een vak (x, y, b, h)
function patroon(soort, y, kl){
  if (soort === 'strepen') return [0, 1, 2, 3].map(i => `<rect x="${17.5 + i * 20}" y="${y}" width="10" height="${100 - y}" fill="${kl}"/>`).join('');
  if (soort === 'banen') return [0, 1, 2, 3].map(i => `<rect y="${y + 8 + i * 16}" width="100" height="8" fill="${kl}"/>`).join('');
  if (soort === 'blokken') return [0, 1, 2, 3, 4, 5].map(r => [0, 1, 2, 3, 4, 5, 6, 7].map(k => (r + k) % 2 ? `<rect x="${2 + k * 12}" y="${y + r * 12}" width="12" height="12" fill="${kl}"/>` : '').join('')).join('');
  if (soort === 'sjerp') return [0, 1, 2, 3, 4].map(i => `<path d="M${-30 + i * 34} 100L${30 + i * 34} ${y - 10}H${46 + i * 34}L${-14 + i * 34} 100Z" fill="${kl}"/>`).join('');
  return '';
}
const LETTER = `font-family="'Arial Black','Segoe UI Black',Arial,sans-serif" font-weight="900" text-anchor="middle"`;
const letters = (s, x, y, maat, kl, breed) => { const b = s.length * maat * .78; return `<text x="${x}" y="${y}" ${LETTER} font-size="${maat}" fill="${kl}"${b > breed ? ` textLength="${breed}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(s)}</text>`; };
const symb = (n, k, p, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${SYMBOLEN[n](k, p)}</g>`;
// Twee helften: het symbool in de omgekeerde kleuren aan elke kant
const gedeeld = (o, cid, {a, b, s:sa, l:sb}, y, s) => `<rect x="50" width="50" height="100" fill="${b}"/><clipPath id="${cid}l"><rect width="50" height="100"/></clipPath><clipPath id="${cid}r"><rect x="50" width="50" height="100"/></clipPath>`
  + `<g clip-path="url(#${cid}l)">${symb(o.symbool, sa, a, 50, y, s)}</g><g clip-path="url(#${cid}r)">${symb(o.symbool, sb, b, 50, y, s)}</g>`;
// De binnenkant van het wapen. Klein: alleen de kleur en een zo groot mogelijk symbool
function binnen(o, cid, K, klein, maat){
  const {indeling, symbool, ini, naam, jaar} = o, t = {patroon:o.t.logoPatroon || o.t.patroon}, {a, b, s, l} = K;
  if (klein) return indeling === 'helften' ? gedeeld(o, cid, K, 48, 1.85) : symb(symbool, s, a, 50, o.vorm === 'rond' ? 50 : 47, o.vorm === 'rond' ? 1.95 : 1.85);
  if (indeling === 'helften') return gedeeld(o, cid, K, 42, 1.42) + `<path d="M0 66H100V81H0Z" fill="${b}"/><path d="M0 66H100M0 81H100" stroke="${a}" stroke-width="2"/>` + letters(ini, 50, 78.4, 13.5, l, 48);
  if (indeling === 'balk') return `<g>${patroon(t.patroon, 69, b)}</g>` + symb(symbool, s, a, 50, 35, 1.22) + `<rect y="55" width="100" height="17" fill="${b}"/><path d="M0 55H100M0 72H100" stroke="${a}" stroke-width="2"/>` + letters(ini, 50, 68.8, 15, l, 58);
  if (indeling === 'hoofd') return `<rect width="100" height="33" fill="${b}"/><g>${patroon(t.patroon, 33, b)}</g><path d="M0 33H100" stroke="${a}" stroke-width="2"/>` + letters(ini, 50, 28, 15, l, 56)
    + `<circle cx="50" cy="60" r="25" fill="${a}" stroke="${b}" stroke-width="3"/>` + symb(symbool, s, a, 50, 60, 1.2);
  if (indeling === 'lint') return symb(symbool, s, a, 50, 41, 1.38);
  if (indeling === 'groot') return symb(symbool, s, a, 50, 42, 1.5) + letters(ini, 50, 80, 14, s, 36);
  // rond: een brede rand met de clubnaam erin (alleen als hij groot genoeg is om te lezen), het symbool in het midden
  const lees = maat >= 60, r = lees ? 29 : 35, L = naam.toUpperCase(), fs = Math.min(8.8, 122 / (L.length * .8)).toFixed(1); // (een lange naam: kleinere letters)
  return `<rect width="100" height="100" fill="${b}"/><circle cx="50" cy="50" r="${r}" fill="${a}"/><circle cx="50" cy="50" r="${r + 2.2}" fill="none" stroke="${a}" stroke-width="1.4"/>` + symb(symbool, s, a, 50, 50, lees ? 1.4 : 1.72)
    + (lees ? `<path id="${cid}n" d="M18.4 60A33.2 33.2 0 1 1 81.6 60" fill="none"/><path id="${cid}j" d="M9.6 50A40.4 40.4 0 0 0 90.4 50" fill="none"/>`
      + `<text ${LETTER} font-size="${fs}" fill="${l}"><textPath href="#${cid}n" startOffset="50%">${esc(L)}</textPath></text>`
      + `<text ${LETTER} font-size="7.6" fill="${l}" letter-spacing="1"><textPath href="#${cid}j" startOffset="50%">★ ${jaar} ★</textPath></text>` : '');
}
function teken(o, cid, klein, maat, extra){
  const d = VORMEN[o.vorm], K = logoKleuren(o.t), {a, b} = K, buiten = licht(b) ? donker : wit, w = klein ? 13 : 8;
  return `<svg ${extra} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${maat}" height="${maat}">`
    + `<defs><clipPath id="${cid}"><path d="${d}"/></clipPath></defs>`
    + `<path d="${d}" fill="${a}" stroke="${buiten}" stroke-width="${klein ? 9 : 6}" stroke-linejoin="round"/>`
    + `<g clip-path="url(#${cid})">${binnen(o, cid, K, klein, maat)}`
    + (o.indeling === 'rond' && !klein ? '' : `<path d="${d}" fill="none" stroke="${a}" stroke-width="${w + 4}"/>`)
    + `<path d="${d}" fill="none" stroke="${b}" stroke-width="${w}"/>`
    // een lichte schaduw op de rechterhelft en een glans langs de linkerrand: dan is het geen plat plaatje
    + (klein ? '' : `<rect x="50" width="50" height="100" fill="#000" opacity=".1"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2" opacity=".35"/>`) + `</g>`;
}
// Het lint met de initialen, over de onderkant van het wapen heen
function lint(o){
  const {a, b, l} = logoKleuren(o.t), rand = licht(b) ? donker : wit;
  return `<g stroke="${rand}" stroke-width="1.6" stroke-linejoin="round"><path d="M4 69L17 66V83L4 86L9 77.5ZM96 69L83 66V83L96 86L91 77.5Z" fill="${a}"/><path d="M12 63Q50 71 88 63V80Q50 88 12 80Z" fill="${b}"/></g>` + letters(o.ini, 50, 80.6, 14, l, 58);
}
const cache = {};
export function clubLogo(id, maat = 28){
  const key = id + '|' + maat + '|' + (CLUBS[id] ? CLUBS[id].n : ''); if (cache[key]) return cache[key];
  const o = logoOnderdelen(id); if (!o) return '';
  const klein = maat < 32;
  return cache[key] = teken(o, 'lg' + id + 'x' + maat + 'n' + hash(o.naam).toString(36), klein, maat, `class="logo" role="img" aria-label="Logo van ${esc(o.naam)}"`) + (!klein && o.indeling === 'lint' ? lint(o) : '') + '</svg>';
}
// Als data-URL (voor een <img> of om op een canvas te tekenen)
export const logoURL = (id, maat = 128) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(clubLogo(id, maat));
