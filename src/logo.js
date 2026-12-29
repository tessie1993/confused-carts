// All drawn art for the interface: logo, crests, icons, landscapes, textures. No image files.
export const C = { ink: '#141528', indigo: '#253050', ver: '#df3022', gold: '#ffba32', cream: '#fff1c9', sak: '#ff95ae', water: '#429bbc', deep: '#0c0d1b', leaf: '#5f8f4e', red2: '#a81c18' };
const { ink, indigo, ver, gold, cream, sak, water, red2 } = C;
const hex = (n) => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : n);
const f1 = (n) => +n.toFixed(1);
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const pol = (cx, cy, r, a) => [f1(cx + Math.cos(a) * r), f1(cy + Math.sin(a) * r)];
const svg = (vb, body, cls = '', extra = '') => `<svg viewBox="${vb}" class="${cls}" aria-hidden="true" ${extra}>${body}</svg>`;

/* ---------- shared shapes ---------- */
export function wheel(cx, cy, r, { rim = gold, spoke = cream, line = ink, n = 8 } = {}) { // ox-cart wheel
  const w = r * 0.2;
  let s = `<circle cx="${cx}" cy="${cy}" r="${f1(r - w / 2)}" fill="none" stroke="${line}" stroke-width="${f1(w + r * 0.17)}"/>`;
  s += range(n, (i) => { const a = (i / n) * Math.PI * 2, [x, y] = pol(cx, cy, r - w, a); return `<path d="M${cx} ${cy}L${x} ${y}" stroke="${line}" stroke-width="${f1(r * 0.25)}"/>`; });
  s += range(n, (i) => { const a = (i / n) * Math.PI * 2, [x, y] = pol(cx, cy, r - w, a); return `<path d="M${cx} ${cy}L${x} ${y}" stroke="${spoke}" stroke-width="${f1(r * 0.11)}"/>`; });
  s += `<circle cx="${cx}" cy="${cy}" r="${f1(r - w / 2)}" fill="none" stroke="${rim}" stroke-width="${f1(w)}"/>`;
  s += range(n, (i) => { const a = ((i + 0.5) / n) * Math.PI * 2, [x, y] = pol(cx, cy, r - w, a), [x2, y2] = pol(cx, cy, r, a); return `<path d="M${x} ${y}L${x2} ${y2}" stroke="${line}" stroke-width="${f1(r * 0.06)}"/>`; });
  s += `<circle cx="${cx}" cy="${cy}" r="${f1(r * 0.3)}" fill="${rim}" stroke="${line}" stroke-width="${f1(r * 0.085)}"/><circle cx="${cx}" cy="${cy}" r="${f1(r * 0.12)}" fill="${line}"/>`;
  return s;
}
export function spiral(cx, cy, r, turns = 2.6, a0 = 0) {
  const n = Math.round(turns * 16); let d = '';
  for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = pol(cx, cy, r * Math.pow(t, 0.92), a0 + t * turns * Math.PI * 2); d += (i ? 'L' : 'M') + x + ' ' + y; }
  return d;
}
const starPath = (cx, cy, r, k = 0.5, n = 5) => 'M' + Array.from({ length: n * 2 }, (_, i) => pol(cx, cy, i % 2 ? r * k : r, -Math.PI / 2 + (i * Math.PI) / n).join(' ')).join('L') + 'Z';

/* ---------- logo ---------- */
const ADV = { C: 0.943, o: 0.76, n: 0.695, f: 0.47, u: 0.695, s: 0.709, e: 0.725, d: 0.734, a: 0.741, r: 0.577, t: 0.513 }; // Dela advance widths
const TILT = [-7, 0, 4, -5, 6, -4, 5, -6], DROP = [2, 0, -4, 3, -3, 4, -2, 3];
let uid = 0;
/** logoSVG({animated, seal}) -> svg string. Uses the embedded Dela and Boku fonts. */
export function logoSVG({ animated = false, seal = true, sun = true, cls = '' } = {}) {
  const id = 'lg' + ++uid, word = (txt, size, x, y, sp, k0) => {
    let px = x; const L = [];
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i], w = ADV[ch] * size, k = (i + k0) % 8;
      L.push({ ch, x: px + w / 2, y: y + DROP[k] * size * 0.011, r: TILT[k] * 0.9, size, i: L.length }); px += w + sp;
    }
    return L;
  };
  const A = word('Confused', 104, 30, 140, -2, 0), B = word('Carts', 138, 98, 262, -3, 3), all = [...A, ...B];
  const isWheel = (l) => l.ch === 'o';
  const glyph = (l, attr) => `<text transform="translate(${f1(l.x)} ${f1(l.y)}) rotate(${f1(l.r)})" font-size="${l.size}" ${attr}>${l.ch}</text>`;
  const layer = (dx, dy, attr, wr) => `<g transform="translate(${dx} ${dy})">` + all.map((l) => (isWheel(l) ? (wr ? `<circle cx="${f1(l.x)}" cy="${f1(l.y - 34)}" r="${wr}" ${attr}/>` : '') : glyph(l, attr))).join('') + '</g>';
  const o = all.find(isWheel);
  const anim = animated ? ' lg-anim' : '';
  return svg('0 0 640 312', `
  <defs>
    <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset=".56" stop-color="#fff6dc"/><stop offset=".56" stop-color="${gold}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ee4a2e"/><stop offset="1" stop-color="#c22318"/></linearGradient>
    <pattern id="${id}h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><circle cx="3.5" cy="3.5" r="1.7" fill="${red2}"/></pattern>
    <clipPath id="${id}c"><circle cx="322" cy="150" r="146"/></clipPath>
  </defs>
  ${sun ? `<g class="lg-sun"><circle cx="322" cy="150" r="150" fill="${ink}"/><circle cx="322" cy="150" r="145" fill="url(#${id}s)"/><g clip-path="url(#${id}c)"><rect x="170" y="196" width="310" height="110" fill="url(#${id}h)"/><g fill="none" stroke="${gold}" stroke-width="3" opacity=".85"><path d="M170 60h118a9 9 0 0 0 0-18h-26M480 84H372a9 9 0 0 1 0-18h34"/></g></g></g>` : ''}
  <g font-family="Dela" text-anchor="middle" stroke-linejoin="round" class="lg-word">
    ${layer(0, 13, `fill="${C.deep}" stroke="${C.deep}" stroke-width="31"`, 55)}
    ${layer(0, 0, `fill="${gold}" stroke="${gold}" stroke-width="31"`, 55)}
    ${layer(0, 0, `fill="${ink}" stroke="${ink}" stroke-width="24"`, 51)}
    ${layer(0, 7, `fill="${ver}" stroke="${ver}" stroke-width="6"`)}
    ${layer(0, 4, `fill="${ink}" stroke="${ink}" stroke-width="5"`)}
    ${layer(0, 0, `fill="url(#${id}f)"`)}
  </g>
  <g class="lg-wheel" style="transform-origin:${f1(o.x)}px ${f1(o.y - 34)}px">${wheel(f1(o.x), f1(o.y - 34), 43, { spoke: '#fff6dc' })}</g>
  <g class="lg-dizzy" style="transform-origin:600px 214px"><circle cx="600" cy="214" r="33" fill="${ink}"/><circle cx="600" cy="214" r="29" fill="${water}"/><path d="${spiral(600, 214, 24, 2.6)}" fill="none" stroke="${ink}" stroke-width="9" stroke-linecap="round"/><path d="${spiral(600, 214, 24, 2.6)}" fill="none" stroke="${cream}" stroke-width="4.6" stroke-linecap="round"/></g>
  ${seal ? `<g transform="translate(24 170) rotate(-4)"><rect x="-4" y="-4" width="62" height="136" fill="${ink}"/><rect width="54" height="128" fill="${ver}"/><rect x="4.5" y="4.5" width="45" height="119" fill="none" stroke="${cream}" stroke-width="2"/><g font-family="Dela" font-size="34" fill="${cream}" text-anchor="middle"><text x="27" y="41">迷</text><text x="27" y="77">走</text><text x="27" y="113">車</text></g></g>` : ''}`,
  'logo' + anim + ' ' + cls, 'role="img" aria-label="Confused Carts"').replace('aria-hidden="true"', '');
}

/* ---------- cart crests ---------- */
const st = (w = 3, c = ink) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const mir = (s) => s + `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
const CREST = {
  crane: () => {
    const fe = (a, L, w) => `<path transform="translate(50 74) rotate(${a})" d="M0 0C${-w} ${-L * 0.45} ${-w} ${-L * 0.8} 0 ${-L}C${w} ${-L * 0.8} ${w} ${-L * 0.45} 0 0Z" fill="${cream}" ${st(2.2)}/>`;
    const tip = (a, L, w) => `<path transform="translate(50 74) rotate(${a})" d="M${-w * 0.7} ${-L * 0.8}C${-w * 0.6} ${-L * 0.92} 0 ${-L} 0 ${-L}S${w * 0.6} ${-L * 0.92} ${w * 0.7} ${-L * 0.8}Q0 ${-L * 0.7} ${-w * 0.7} ${-L * 0.8}Z" fill="${ink}"/>`;
    const A = [[-104, 38, 7], [-88, 44, 7.5], [-72, 50, 8], [-57, 55, 8], [-42, 58, 8], [-28, 59, 7.5]];
    return A.map((q) => fe(...q) + tip(...q) + fe(-q[0], q[1], q[2]) + tip(-q[0], q[1], q[2])).join('') +
      `<path d="M50 88C38 86 33 76 40 66C46 58 47 50 45 41C43 31 49 23 57 25C63 26 65 31 63 35L55 37C54 44 60 54 62 66C64 78 60 87 50 88Z" fill="${cream}" ${st(2.6)}/><path d="M61 27L79 33L61 36Z" fill="${gold}" ${st(2.2)}/><path d="M48 27C52 21 60 22 62 28C57 30 52 30 48 27Z" fill="${ver}" ${st(1.8)}/><circle cx="57" cy="32" r="1.9" fill="${ink}"/><path d="M45 42Q49 45 55 41Q55 50 58 56Q49 58 45 54Q47 48 45 42Z" fill="${ink}"/>`;
  },
  fox: () => `<path d="M50 90C43 87 37 79 31 69C18 61 14 48 19 35L17 9L41 29Q50 26 59 29L83 9L81 35C86 48 82 61 69 69C63 79 57 87 50 90Z" fill="${cream}" ${st(3)}/>` +
    mir(`<path d="M22 19L35 31L24 40Z" fill="${ver}" ${st(2)}/><path d="M25 52Q35 43 45 57Q34 60 25 52Z" fill="${ink}"/><path d="M22 48Q34 38 46 54" fill="none" ${st(2.6, ver)}/><path d="M21 61L32 64M26 69L35 69" ${st(2.6, ver)}/>`) +
    `<path d="M50 31C45 38 46 43 50 48C54 43 55 38 50 31Z" fill="${ver}"/><circle cx="41" cy="38" r="2.6" fill="${gold}"/><circle cx="59" cy="38" r="2.6" fill="${gold}"/><path d="M45 80Q50 77 55 80L50 85Z" fill="${ink}"/><path d="M42 72Q50 76 58 72" fill="none" ${st(1.8)}/>`,
  koi: () => {
    const N = 30, a0 = -2.75, da = 4.35, R = 25, P = (t, off) => { const a = a0 + t * da, [x, y] = pol(50, 52, R + off - t * 3, a); return [x, y]; };
    const wd = (t) => (t < 0.18 ? 13 * Math.sqrt(1 - Math.pow(1 - t / 0.18, 2) * 0.95) : 13 * (1 - Math.pow((t - 0.18) / 0.82, 1.6) * 0.78));
    const out = [], inn = []; for (let i = 0; i <= N; i++) { const t = i / N; out.push(P(t, wd(t)).join(' ')); inn.push(P(t, -wd(t)).join(' ')); }
    const spot = (t0, t1, s0, s1) => { const a = [], b = []; for (let i = 0; i <= 8; i++) { const t = t0 + ((t1 - t0) * i) / 8, e = Math.sin((i / 8) * Math.PI) ** 0.5; a.push(P(t, wd(t) * (s0 + (s1 - s0) * 0.5 + (s1 - s0) * 0.5 * e) * 0.94).join(' ')); b.push(P(t, wd(t) * (s0 + (s1 - s0) * 0.5 - (s1 - s0) * 0.5 * e) * 0.94).join(' ')); } return `<path d="M${a.join('L')}L${b.reverse().join('L')}Z" fill="${ver}"/>`; };
    const [tx, ty] = P(1, 0), [f0x, f0y] = P(0.3, 12), [f1x, f1y] = P(0.3, -12), [e0x, e0y] = P(0.09, 7.5), [e1x, e1y] = P(0.09, -7.5);
    return `<path d="M${tx} ${ty}C${tx + 2} ${ty - 16} ${tx - 8} ${ty - 24} ${tx - 17} ${ty - 26}C${tx - 15} ${ty - 18} ${tx - 17} ${ty - 13} ${tx - 9} ${ty - 9}C${tx - 20} ${ty - 8} ${tx - 24} ${ty - 1} ${tx - 24} ${ty + 6}C${tx - 14} ${ty + 4} ${tx - 4} ${ty + 8} ${tx} ${ty}Z" fill="${cream}" ${st(2.4)}/>
      <path d="M${f0x} ${f0y}q-4 -14 8 -20q8 8 4 19Z" fill="${cream}" ${st(2.4)}/><path d="M${f1x} ${f1y}q-2 12 8 14q2 -8 -1 -14Z" fill="${cream}" ${st(2.2)}/>
      <path d="M${out.join('L')}L${inn.reverse().join('L')}Z" fill="${cream}" ${st(2.8)}/>` + spot(0.13, 0.34, -0.7, 0.9) + spot(0.42, 0.64, -0.2, 1) + spot(0.72, 0.86, -0.9, 0.4) +
      `<g fill="none" ${st(1.3)} opacity=".8">` + range(5, (i) => { const t = 0.28 + i * 0.13, a = P(t, wd(t) * 0.85), b = P(t + 0.05, 0), c = P(t, -wd(t) * 0.85); return `<path d="M${a.join(' ')}Q${b.join(' ')} ${c.join(' ')}"/>`; }) + `</g><circle cx="${e0x}" cy="${e0y}" r="2.7" fill="${ink}"/><circle cx="${e1x}" cy="${e1y}" r="2.7" fill="${ink}"/>`;
  },
  dragon: () => mir(`<path d="M36 28C31 18 22 17 13 5C15 20 22 27 18 25C22 32 28 36 34 36Z" fill="${gold}" ${st(2.6)}/><path d="M28 40L8 38L20 48L5 54L19 60L9 71L26 70Z" fill="${cream}" ${st(2.4)}/>`) +
    `<path d="M50 20C65 20 74 28 75 43C85 51 84 67 74 72C69 86 58 91 50 91C42 91 31 86 26 72C16 67 15 51 25 43C26 28 35 20 50 20Z" fill="#43b39a" ${st(3)}/>` +
    `<path d="M50 8L56 24L50 34L44 24Z" fill="${ver}" ${st(2.4)}/>` +
    mir(`<path d="M27 47C29 37 40 37 47 48C40 47 34 47 27 47Z" fill="${gold}" ${st(2.2)}/><path d="M30 51Q38 46 45 55Q36 60 30 51Z" fill="${cream}" ${st(2)}/><path d="M39 50L39.500 56" ${st(3)}/><path d="${spiral(38, 67, 6, 1.4, 2)}" fill="none" ${st(2.4)}/><path d="M29 71C20 76 14 74 10 82C9 88 16 89 16 84" fill="none" ${st(4.6)}/><path d="M29 71C20 76 14 74 10 82C9 88 16 89 16 84" fill="none" ${st(2, gold)}/><path d="M36 78L38 86L42 79Z" fill="${cream}" ${st(1.8)}/>`) +
    `<path d="M30 76Q50 82 70 76" fill="none" ${st(2.6)}/>`,
  beetle: () => mir(`<path d="M34 52L16 44L10 50M30 64L10 66L7 74M34 78L20 86L20 93" fill="none" ${st(4.5)}/>`) +
    `<ellipse cx="50" cy="69" rx="24" ry="24" fill="#8a63cf" ${st(3)}/><path d="M50 48V92" ${st(2.6)}/>` + mir(`<path d="M34 60C29 68 31 78 37 84" fill="none" ${st(3, '#c9aef2')}/>`) +
    `<path d="M30 50C30 38 40 34 50 34C60 34 70 38 70 50C62 56 38 56 30 50Z" fill="#6b48ad" ${st(3)}/><path d="M46 38L46 26C40 24 32 20 29 8C35 13 41 14 45 13C47 15 49 16 50 16C51 16 53 15 55 13C59 14 65 13 71 8C68 20 60 24 54 26L54 38C52 42 48 42 46 38Z" fill="${gold}" ${st(2.8)}/><circle cx="38" cy="45" r="2.8" fill="${cream}"/><circle cx="62" cy="45" r="2.8" fill="${cream}"/>`,
  tanuki: () => mir(`<circle cx="24" cy="34" r="11" fill="#7a4a28" ${st(3)}/><circle cx="24" cy="34" r="4.500" fill="${ink}"/>`) +
    `<path d="M50 27C72 27 88 41 88 60C88 79 70 90 50 90C30 90 12 79 12 60C12 41 28 27 50 27Z" fill="#c58a52" ${st(3)}/><path d="M50 32C54 44 58 54 72 72C68 84 60 87 50 87C40 87 32 84 28 72C42 54 46 44 50 32Z" fill="${cream}"/>` +
    mir(`<path d="M46 52C36 44 20 50 17 64C21 74 38 72 46 52Z" fill="#4a2b1c"/><circle cx="35" cy="59" r="5.600" fill="${cream}"/><circle cx="36.500" cy="59.500" r="3.200" fill="${ink}"/><circle cx="26" cy="75" r="4.500" fill="${sak}"/>`) +
    `<path d="M43 68Q50 63 57 68Q55 75 50 75Q45 75 43 68Z" fill="${ink}"/><path d="M50 75V79M40 78Q45 84 50 79Q55 84 60 78" fill="none" ${st(2.4)}/><path d="M50 30C36 26 36 12 52 5C64 12 64 26 50 30Z" fill="${C.leaf}" ${st(2.6)}/><path d="M50 29C50 22 51 16 52 9" fill="none" ${st(1.8)}/>`,
  // the six to earn
  daruma: () => `<path d="M50 10C74 10 90 34 90 58C90 80 72 91 50 91C28 91 10 80 10 58C10 34 26 10 50 10Z" fill="${ver}" ${st(3)}/><path d="M50 22C66 22 76 33 75 47C74 60 63 65 50 65C37 65 26 60 25 47C24 33 34 22 50 22Z" fill="${cream}" ${st(2.6)}/><circle cx="38" cy="43" r="7" fill="${cream}" ${st(2.4)}/><circle cx="38" cy="44" r="4" fill="${ink}"/><circle cx="62" cy="43" r="7" fill="${cream}" ${st(2.4)}/>` + mir(`<path d="M27 36Q35 27 47 35" fill="none" ${st(4)}/><path d="M50 55Q40 50 30 58" fill="none" ${st(3)}/>`) + `<path d="M36 76Q50 70 64 76M32 84Q50 80 68 84" fill="none" ${st(3, gold)}/>`,
  kappa: () => `<path d="M50 22C74 22 86 38 86 57C86 78 68 90 50 90C32 90 14 78 14 57C14 38 26 22 50 22Z" fill="#6fb15a" ${st(3)}/><path d="M20 34L26 18L33 28L41 12L50 25L59 12L67 28L74 18L80 34Q50 24 20 34Z" fill="#2f6a34" ${st(2.6)}/><ellipse cx="50" cy="24" rx="16" ry="6" fill="#bfe4ee" ${st(2.4)}/>` + mir(`<circle cx="35" cy="49" r="8" fill="${cream}" ${st(2.4)}/><circle cx="36" cy="50" r="3.800" fill="${ink}"/>`) + `<path d="M50 56C62 58 72 65 68 72C62 80 38 80 32 72C28 65 38 58 50 56Z" fill="${gold}" ${st(2.6)}/><path d="M34 71Q50 78 66 71" fill="none" ${st(2.2)}/>`,
  cat: () => mir(`<path d="M18 46L17 10L44 27Z" fill="${cream}" ${st(3)}/><path d="M22 36L22 19L35 27Z" fill="${ver}"/>`) + `<path d="M50 23C74 23 87 38 87 57C87 77 70 89 50 89C30 89 13 77 13 57C13 38 26 23 50 23Z" fill="${cream}" ${st(3)}/>` + mir(`<path d="M28 52Q36 43 44 52" fill="none" ${st(3.6)}/><path d="M30 62L10 59M30 68L12 73" fill="none" ${st(2)}/>`) + `<path d="M46 60L54 60L50 65Z" fill="${ver}" ${st(1.8)}/><path d="M50 65Q45 74 39 68M50 65Q55 74 61 68" fill="none" ${st(2.6)}/><ellipse cx="50" cy="84" rx="11" ry="9" fill="${gold}" ${st(2.6)}/><path d="M50 79V89" ${st(2.2)}/>`,
  rabbit: () => mir(`<path d="M40 46C28 36 22 8 31 6C40 4 48 28 47 44Z" fill="${cream}" ${st(3)}/><path d="M39 38C33 29 30 14 33 13C38 14 42 27 42 38Z" fill="${sak}"/>`) + `<path d="M50 39C70 39 82 52 82 67C82 82 66 91 50 91C34 91 18 82 18 67C18 52 30 39 50 39Z" fill="${cream}" ${st(3)}/>` + mir(`<circle cx="36" cy="61" r="4.400" fill="${ink}"/><circle cx="27" cy="72" r="5" fill="${sak}"/>`) + `<path d="M46 70L54 70L50 74Z" fill="${ver}"/><path d="M50 74V78M42 78Q46 82 50 78Q54 82 58 78" fill="none" ${st(2.2)}/><path d="M45 80V87H55V80" fill="#fff" ${st(1.8)}/><path d="M50 80V87" ${st(1.4)}/>`,
  kasa: () => `<path d="M50 8C24 16 10 36 7 62Q18 54 28 63Q39 54 50 63Q61 54 72 63Q82 54 93 62C90 36 76 16 50 8Z" fill="#8a76d8" ${st(3)}/><path d="M50 10Q34 30 28 62M50 10Q66 30 72 62M50 10V20" fill="none" ${st(2)}/><circle cx="50" cy="40" r="13" fill="${cream}" ${st(2.8)}/><circle cx="52" cy="42" r="6" fill="${ink}"/><path d="M42 58Q50 56 58 58Q60 74 50 72Q44 70 42 58Z" fill="${ver}" ${st(2.4)}/><path d="M50 72V88" fill="none" ${st(7)}/><path d="M50 73V87" fill="none" ${st(3.4, gold)}/><path d="M38 92H62" ${st(5)}/>`,
  tengu: () => mir(`<path d="M22 40C8 34 5 20 6 10C16 16 28 22 34 30Z" fill="#23243c" ${st(2.6)}/>`) + `<path d="M50 20C72 20 84 36 83 55C82 76 66 90 50 90C34 90 18 76 17 55C16 36 28 20 50 20Z" fill="${ver}" ${st(3)}/><path d="M42 24L50 9L58 24Z" fill="${ink}" ${st(2)}/>` + mir(`<path d="M22 40Q34 30 47 45Q34 42 22 40Z" fill="#fff" ${st(2)}/><circle cx="37" cy="50" r="3.800" fill="${ink}"/><path d="M45 74C34 70 24 76 16 90C30 86 42 84 46 78Z" fill="#fff" ${st(2)}/>`) + `<path d="M44 51C44 46 56 46 56 51L57 76C57 86 43 86 43 76Z" fill="#f0503a" ${st(3)}/>`,
};
/** Round family crest for a cart. col is the cart colour (hex number or css). */
export const crest = (id, col = 0xdf3022, cls = '') => { const c = { crane: '#df3022', fox: '#e07a1c', koi: '#2f7f9f', dragon: '#1d5d50', beetle: '#3a2a68', tanuki: '#e08aa0', daruma: '#3a2a20', kappa: '#1f5a3a', cat: '#c0392b', rabbit: '#3c4a8a', kasa: '#4a3a8a', tengu: '#20223a' }[id] || hex(col); return svg('0 0 100 100', `<circle cx="50" cy="50" r="49" fill="${ink}"/><circle cx="50" cy="50" r="46" fill="${c}"/><circle cx="50" cy="50" r="43.500" fill="none" stroke="${gold}" stroke-width="1.400"/><g transform="translate(50 50) scale(.82) translate(-50 -50)">${(CREST[id] || CREST.crane)()}</g>`, 'crest ' + cls); };
/** The bare beast, no disc. Used large for portraits. */
export const beast = (id, cls = '') => svg('0 0 100 100', (CREST[id] || CREST.crane)(), 'beast ' + cls);

/* ---------- gifts, abilities, modes: 64 box ---------- */
const S = (w = 3, c = ink) => st(w, c);
const rocket = (a, x, y, col) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 4V30" ${S(5)}/><path d="M0 4V30" ${S(2, '#d9a45c')}/><rect x="-5.500" y="-12" width="11" height="22" fill="${col}" ${S(2.6)}/><path d="M-5.500 -4H5.500M-5.500 3H5.500" ${S(2.2, cream)}/><path d="M-8 -12L0 -25L8 -12Z" fill="${gold}" ${S(2.6)}/></g>`;
const flame = (x, y, k, a, b, c) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 26C-17 26 -23 12 -16 0C-13 5 -9 6 -8 3C-11 -8 -3 -18 6 -27C5 -16 12 -12 17 -2C24 12 15 26 0 26Z" fill="${a}" ${S(3 / k)}/><path d="M0 22C-10 22 -13 13 -8 6C-5 10 -2 8 -1 2C7 6 12 12 9 17C7 21 4 22 0 22Z" fill="${b}"/>${c ? `<circle cx="1" cy="16" r="3" fill="${c}"/>` : ''}</g>`;
const koban = (x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><ellipse rx="11" ry="17" fill="${gold}" ${S(2.8)}/><ellipse rx="7.500" ry="13" fill="none" ${S(1.2, '#a86a10')}/><path d="M-4 -6H4M-4 -2H4M0 -9V8M-4 4H4" ${S(1.8, '#a86a10')}/></g>`;
const cloud = (x, y, k, fill) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-22 10C-30 10 -31 -1 -23 -2C-24 -13 -9 -17 -5 -9C-1 -18 14 -17 14 -6C23 -9 29 2 21 7C20 10 17 10 14 10Z" fill="${fill}" ${S(3 / k)}/><path d="M-20 4C-14 5 -13 -3 -18 -3M-2 3C4 4 5 -5 -1 -6M12 4C16 4 17 -1 13 -1" fill="none" ${S(2 / k)}/></g>`;
const ICON = {
  // gifts
  triple: rocket(-24, 18, 32, water) + rocket(24, 46, 32, sak) + rocket(0, 32, 28, ver),
  turbo: `<path d="M4 24H38C50 24 51 9 41 8C34 8 33 16 39 17" fill="none" ${S(10)}/><path d="M12 36H52C62 36 62 51 53 52C46 52 45 45 50 43" fill="none" ${S(10)}/><path d="M4 48H28C38 48 37 60 30 59" fill="none" ${S(10)}/><path d="M4 24H38C50 24 51 9 41 8C34 8 33 16 39 17" fill="none" ${S(4.6, gold)}/><path d="M12 36H52C62 36 62 51 53 52C46 52 45 45 50 43" fill="none" ${S(4.6, cream)}/><path d="M4 48H28C38 48 37 60 30 59" fill="none" ${S(4.6, ver)}/>`,
  shield: `<circle cx="32" cy="32" r="22" fill="${water}" opacity=".55"/><path d="M38 9.500A23 23 0 1 0 53 24" fill="none" ${S(13)}/><path d="M38 9.500A23 23 0 1 0 53 24" fill="none" ${S(7.5, cream)}/><path d="M20 47A20 20 0 0 1 13 25M50 40A20 20 0 0 1 36 51.500" fill="none" ${S(1.6, water)}/><path d="${starPath(32, 32, 9, 0.52, 4)}" fill="${gold}" ${S(2.4)}/>`,
  mochi: `<path d="M8 50C6 40 16 34 32 34S58 40 56 50C56 55 52 55 52 59C52 62 47 62 47 59C47 56 42 55 38 56C35 57 36 61 32 61S28 57 24 56C20 55 18 57 17 58C15 60 12 58 12 55C12 54 8 54 8 50Z" fill="#fffaf0" ${S(3)}/><path d="M15 32C14 23 22 18 32 18S50 23 49 32C48 39 40 41 32 41S16 39 15 32Z" fill="${sak}" ${S(3)}/><circle cx="32" cy="12" r="7.500" fill="#f08a24" ${S(2.8)}/><path d="M32 6C36 2 41 2 44 4C42 8 37 9 32 6Z" fill="${C.leaf}" ${S(2)}/><path d="M22 25Q26 22 31 22" fill="none" ${S(2.4, '#ffd9e0')}/>`,
  wave: `<path d="M3 58C2 32 16 9 38 7C54 6 62 18 60 28C55 21 47 21 43 26C38 33 44 44 61 45V58Z" fill="${water}" ${S(3)}/><path d="M11 57C11 37 21 20 36 16M21 57C20 44 25 34 33 28M33 57C31 51 31 46 33 41" fill="none" ${S(2.6, cream)}/><path d="M25 12C28 4 39 2 46 5C56 6 62 14 62 23C63 29 58 33 56 29C56 25 53 24 51 27C49 31 44 30 45 26C44 22 40 23 39 26C36 28 33 25 35 21C33 17 27 18 25 12Z" fill="#fffaf0" ${S(2.6)}/><circle cx="53" cy="38" r="2.200" fill="#fffaf0"/><circle cx="59" cy="37" r="1.600" fill="#fffaf0"/>`,
  // abilities
  a_crane: [-46, -23, 0, 23, 46].map((a, i) => `<g transform="translate(32 60) rotate(${a})"><path d="M0 0C-9 -18 -9 -40 0 -55C9 -40 9 -18 0 0Z" fill="${i % 2 ? '#fffaf0' : cream}" ${S(2.4)}/><path d="M-5 -42Q0 -36 5 -42Q3 -50 0 -55Q-3 -50 -5 -42Z" fill="${i === 2 ? ver : ink}"/></g>`).join(''),
  a_fox: flame(32, 36, 1.02, water, cream, ver) + flame(11, 48, 0.42, water, cream) + flame(54, 45, 0.42, water, cream),
  a_koi: `<path d="M4 58Q18 50 32 56T60 54" fill="none" ${S(7)}/><path d="M4 58Q18 50 32 56T60 54" fill="none" ${S(3.4, water)}/><path d="M14 48C10 30 22 12 44 12" fill="none" ${S(8.500)}/><path d="M14 48C10 30 22 12 44 12" fill="none" ${S(4, cream)}/><path d="M40 2L60 12L42 24Z" fill="${ver}" ${S(2.8)}/><path d="M28 48C27 40 31 34 38 32M8 38L4 32M22 34L28 28" fill="none" ${S(3, water)}/><circle cx="46" cy="38" r="3.600" fill="${water}" ${S(2)}/><circle cx="54" cy="45" r="2.600" fill="${water}" ${S(1.8)}/>`,
  a_dragon: `<path d="M4 32C16 28 20 14 40 6C36 14 40 18 60 14C52 20 50 26 62 32C50 36 52 44 60 50C46 48 38 50 40 58C22 52 16 36 4 32Z" fill="${ver}" ${S(3)}/><path d="M14 32C24 30 28 22 38 18C36 24 40 27 48 26C44 30 44 34 49 38C40 37 36 40 37 46C28 42 24 34 14 32Z" fill="${gold}"/><path d="M36 26L26 34H33L29 41L42 31H34Z" fill="${cream}" ${S(1.8)}/>`,
  a_beetle: `<path d="M26 60L27 34C16 31 6 22 4 6C12 14 20 16 26 15C28 18 30 20 32 20S36 18 38 15C44 16 52 14 60 6C58 22 48 31 37 34L38 60C36 63 28 63 26 60Z" fill="${gold}" ${S(3.2)}/><path d="M32 26V56" ${S(2.4, '#a86a10')}/><path d="M12 40L6 46M52 40L58 46M10 52H18M46 52H54" ${S(3.6, ver)}/>`,
  a_tanuki: `<path d="M31 46C12 44 10 24 34 8C52 22 52 42 31 46Z" fill="${C.leaf}" ${S(3)}/><path d="M29 56C30 40 32 28 34 16M32 32L42 26M31 40L21 33" fill="none" ${S(2.4)}/><path d="M8 38C8 50 16 58 26 60M56 26C56 14 50 8 42 5" fill="none" ${S(8)}/><path d="M8 38C8 50 16 58 26 60M56 26C56 14 50 8 42 5" fill="none" ${S(3.6, gold)}/><path d="M2 42L8 32L15 41ZM49 23L57 33L62 22Z" fill="${gold}" ${S(2.2)}/>`,
  // modes
  race: `<path d="M12 60V4M52 60V4" ${S(6)}/><path d="M12 60V4M52 60V4" ${S(2.4, '#d9a45c')}/><path d="M14 6H31V44Q22 38 14 44Z" fill="${ver}" ${S(2.8)}/><path d="M50 6H33V44Q42 38 50 44Z" fill="${cream}" ${S(2.8)}/><circle cx="22.500" cy="22" r="5" fill="${cream}"/><circle cx="41.500" cy="22" r="5" fill="${ver}"/>`,
  trial: `<path d="M14 8H50M14 56H50" ${S(8)}/><path d="M14 8H50M14 56H50" ${S(3.4, gold)}/><path d="M18 12H46C46 26 36 28 36 32S46 38 46 52H18C18 38 28 36 28 32S18 26 18 12Z" fill="${cream}" ${S(3)}/><path d="M22 20H42C40 26 34 28 32 31C30 28 24 26 22 20ZM21 50C22 43 28 42 32 38C36 42 42 43 43 50Z" fill="${ver}"/>`,
  knockout: `<path d="M20 28L26 42M46 28L38 42" ${S(6)}/><path d="M20 28L26 42M46 28L38 42" ${S(2.2, gold)}/>` + wheel(32, 48, 14, { n: 6 }) + cloud(33, 20, 1.02, cream),
  confusion: `<path d="${spiral(32, 32, 25, 2.6, 0.4)}" fill="none" ${S(11)}/><path d="${spiral(32, 32, 25, 2.6, 0.4)}" fill="none" ${S(5.400, cream)}/><path d="M43 57L62 50L56 34Z" fill="${ver}" ${S(2.800)}/>`,
  coins: koban(18, 34, -18) + koban(46, 34, 18) + koban(32, 30, 0, 1.12) + `<path d="M52 8L54 13L59 14L55 17L56 22L52 19L48 22L49 17L45 14L50 13Z" fill="${cream}" ${S(1.8)}/>`,
  // menu
  scroll: `<path d="M12 12H52V50H12Z" fill="${cream}" ${S(3)}/><path d="M20 22H44M20 30H40M20 38H44" ${S(2.4, '#9b8a63')}/><path d="M8 6V56M56 6V56" ${S(8)}/><path d="M8 8V54M56 8V54" ${S(3.6, ver)}/>`,
  net: cloud(32, 18, 0.72, cream) + `<path d="M32 28V40M32 40H12V46M32 40H52V46" fill="none" ${S(3, gold)}/><circle cx="12" cy="52" r="6.500" fill="${ver}" ${S(2.8)}/><circle cx="32" cy="52" r="6.500" fill="${water}" ${S(2.8)}/><circle cx="52" cy="52" r="6.500" fill="${sak}" ${S(2.8)}/><path d="M32 40V46" ${S(3, gold)}/>`,
  fan: `<path d="M32 58L4 26C18 6 46 6 60 26Z" fill="${ver}" ${S(3)}/><path d="M32 58L14 18M32 58L25 12M32 58L39 12M32 58L50 18" ${S(1.8)}/><path d="M4 26C18 6 46 6 60 26L54 33C42 18 22 18 10 33Z" fill="${gold}" ${S(2.600)}/><circle cx="32" cy="57" r="4" fill="${cream}" ${S(2.400)}/>`,
  drum: `<path d="M10 14H54V50H10Z" fill="${ver}" ${S(3)}/><ellipse cx="32" cy="14" rx="22" ry="8" fill="${cream}" ${S(3)}/><path d="M10 50C14 58 50 58 54 50" fill="${ver}" ${S(3)}/><path d="${spiral(32, 36, 8, 1.6)}" fill="none" ${S(3, cream)}/>`,
  star: `<path d="${starPath(32, 34, 29, 0.52)}" fill="var(--fill,${gold})" ${S(4.5)}/><path d="M32 14L36.500 25.500" ${S(3, '#ffe6a4')} opacity="var(--hi,1)"/>`,
  // plain glyph icons in currentColor
  back: `<path d="M30 10C24 20 16 28 6 32C16 36 24 44 30 54C30 46 32 41 34 39C44 38 52 39 60 42C57 36 57 29 60 23C52 26 44 26 34 25C32 22 30 18 30 10Z" fill="currentColor"/>`,
  next: `<path d="M34 10C40 20 48 28 58 32C48 36 40 44 34 54C34 46 32 41 30 39C20 38 12 39 4 42C7 36 7 29 4 23C12 26 20 26 30 25C32 22 34 18 34 10Z" fill="currentColor"/>`,
  map: `<path d="M6 14L22 8L42 16L58 10V50L42 56L22 48L6 54ZM22 8V48M42 16V56" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>`,
  tri: `<path d="M20 8L52 32L20 56C25 42 25 22 20 8Z" fill="currentColor"/>`,
  lock: `<path d="M18 30V20C18 6 46 6 46 20V30" fill="none" stroke="currentColor" stroke-width="7"/><path d="M10 28H54V58H10Z" fill="currentColor"/>`,
  sound: `<path d="M6 24H18L34 10V54L18 40H6Z" fill="currentColor"/><path d="M42 22Q50 32 42 42M49 14Q63 32 49 50" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`,
  picture: `<path d="M6 10H58V54H6Z" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="42" cy="24" r="6" fill="currentColor"/><path d="M10 50L26 26L36 40L42 34L54 50Z" fill="currentColor"/>`,
  hand: `<circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" stroke-width="6"/><circle cx="32" cy="32" r="6" fill="currentColor"/><path d="M8 32H26M38 32H56M32 38V56" stroke="currentColor" stroke-width="6"/>`,
  rider: `<path d="M4 30C18 26 22 10 32 10S46 26 60 30C46 36 18 36 4 30Z" fill="currentColor"/><path d="M18 40H46C54 46 58 52 58 60H6C6 52 10 46 18 40Z" fill="currentColor"/>`,
  check: `<path d="M8 34C16 38 20 44 25 54C32 34 44 18 58 8C42 14 30 26 24 38C20 34 14 32 8 34Z" fill="currentColor"/>`,
  dice: `<path d="M10 10H54V54H10Z" fill="none" stroke="currentColor" stroke-width="6"/><circle cx="22" cy="22" r="5" fill="currentColor"/><circle cx="42" cy="22" r="5" fill="currentColor"/><circle cx="32" cy="32" r="5" fill="currentColor"/><circle cx="22" cy="42" r="5" fill="currentColor"/><circle cx="42" cy="42" r="5" fill="currentColor"/>`,
  del: `<path d="M20 12H60V52H20L4 32Z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M30 24L46 40M46 24L30 40" stroke="currentColor" stroke-width="5"/>`,
  mirror: `<path d="M26 14L4 32L26 50ZM38 14L60 32L38 50Z" fill="currentColor"/><path d="M32 6V58" stroke="currentColor" stroke-width="3" stroke-dasharray="6 5"/>`,
  pause: `<path d="M16 10L26 9L25 55L15 54ZM39 9L49 10L48 54L38 55Z" fill="currentColor"/>`,
};
export const icon = (name, cls = '') => svg('0 0 64 64', ICON[name] || '', 'ico ' + cls);

/* ---------- landscapes and track maps ---------- */
/** A small woodblock landscape in the colours of a PRINTS entry. */
export function landscape(P, w = 320, h = 200, { sunX = 0.68, cls = '', id = '' } = {}) {
  const night = id === 'night' || id === 'aurora', storm = id === 'storm', snow = id === 'winter', s = P.sky.map(hex), H = h * 0.7, Y = (k) => f1(h * k), X = (k) => f1(w * k), gid = 'ls' + ++uid;
  const band = (x, y, l, t) => `<path d="M${X(x)} ${Y(y)}h${X(l)}" stroke="${s[0]}" stroke-width="${f1(h * t)}" stroke-linecap="round" opacity=".9"/>`;
  const fuji = `M${X(-0.02)} ${H}C${X(0.14)} ${Y(0.62)} ${X(0.22)} ${Y(0.42)} ${X(0.29)} ${Y(0.27)}L${X(0.32)} ${Y(0.285)}L${X(0.345)} ${Y(0.265)}L${X(0.375)} ${Y(0.28)}C${X(0.46)} ${Y(0.46)} ${X(0.54)} ${Y(0.63)} ${X(0.72)} ${H}Z`;
  const cap = `M${X(0.29)} ${Y(0.27)}L${X(0.32)} ${Y(0.285)}L${X(0.345)} ${Y(0.265)}L${X(0.375)} ${Y(0.28)}L${X(0.435)} ${Y(0.41)}L${X(0.4)} ${Y(0.385)}L${X(0.385)} ${Y(0.46)}L${X(0.35)} ${Y(0.39)}L${X(0.32)} ${Y(0.5)}L${X(0.295)} ${Y(0.4)}L${X(0.255)} ${Y(0.45)}L${X(0.235)} ${Y(0.41)}Z`;
  let b = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s[4]}"/><stop offset=".22" stop-color="${s[3]}"/><stop offset=".5" stop-color="${s[2]}"/><stop offset=".78" stop-color="${s[1]}"/><stop offset="1" stop-color="${s[0]}"/></linearGradient></defs><rect width="${w}" height="${f1(H + 2)}" fill="url(#${gid})"/>`;
  if (night) b += range(26, (i) => `<circle cx="${X((i * 0.377) % 1)}" cy="${Y(((i * 0.219) % 0.42) + 0.03)}" r="${1 + (i % 3) * 0.5}" fill="${cream}"/>`);
  if (id === 'aurora') b += [['#4dffb0', 0.3], ['#a86cff', 0.19]].map(([c, y]) => `<path d="M0 ${Y(y + 0.1)}C${X(0.25)} ${Y(y - 0.12)} ${X(0.5)} ${Y(y + 0.16)} ${X(0.75)} ${Y(y)}S${X(0.95)} ${Y(y - 0.06)} ${w} ${Y(y - 0.02)}" fill="none" stroke="${c}" stroke-width="${f1(h * 0.07)}" opacity=".6"/>`).join('');
  b += `<circle cx="${X(sunX)}" cy="${Y(night ? 0.27 : 0.4)}" r="${f1(h * Math.min(0.26, P.sunR * 1.25))}" fill="${hex(P.sun)}" stroke="${ink}" stroke-width="2"/>`;
  b += band(0.62, 0.52, 0.34, 0.035) + band(0.05, 0.2, 0.18, 0.03) + band(0.44, 0.16, 0.16, 0.022);
  b += `<path d="${fuji}" fill="${hex(P.fuji[0])}" stroke="${ink}" stroke-width="2.200" stroke-linejoin="round"/><path d="${cap}" fill="#fffaf0" stroke="${ink}" stroke-width="1.600" stroke-linejoin="round"/>` + band(-0.02, 0.6, 0.26, 0.04) + band(0.4, 0.645, 0.3, 0.035);
  b += `<rect y="${f1(H)}" width="${w}" height="${f1(h - H)}" fill="${hex(P.sea[0])}"/><path d="M0 ${f1(H)}H${w}" stroke="${ink}" stroke-width="2"/>`;
  const amp = storm ? 9 : 4;
  b += `<g fill="none" stroke="${storm || night ? s[0] : cream}" stroke-width="2" opacity=".75">` + range(4, (r) => { const y = H + (h - H) * (0.2 + r * 0.22), n = 6 + r, q = w / n; let d = `M${-q / 2 - (r % 2) * q * 0.5} ${f1(y)}`; for (let i = 0; i <= n + 1; i++) d += `q${f1(q / 2)} ${-amp} ${f1(q)} 0`; return `<path d="${d}"/>`; }) + '</g>';
  if (storm) b += `<g transform="translate(${X(0.74)} ${Y(0.42)}) scale(${f1(h / 105)})">${ICON.wave}</g>`;
  if (snow) b += range(34, (i) => `<circle cx="${X((i * 0.293 + 0.04) % 1)}" cy="${Y((i * 0.417 + 0.05) % 1)}" r="${1.4 + (i % 4) * 0.6}" fill="#fffaf0"/>`);
  return svg(`0 0 ${w} ${h}`, b, 'land ' + cls, 'preserveAspectRatio="xMidYMid slice"');
}
const trackCache = {};
export function trackPoints(def, key) { // closed Catmull-Rom through the plan nodes, cheap enough for menus
  if (trackCache[key]) return trackCache[key];
  const n = def.nodes(), N = n.length, out = [];
  for (let i = 0; i < N; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => n[(i + k + N) % N]);
    for (let j = 0; j < 8; j++) { const t = j / 8, t2 = t * t, t3 = t2 * t, q = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); out.push([q('x'), q('z'), q('y')]); }
  }
  return (trackCache[key] = out);
}
/** Mini map svg: inked road with the high parts laid over the low ones. */
export function trackMap(points, w = 200, h = 130, { mirror = false, road = cream, cls = '', width = 7, pad = 14, start = true } = {}) {
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const k = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (z1 - z0)), ox = w / 2 - ((x0 + x1) / 2) * k, oz = h / 2 - ((z0 + z1) / 2) * k;
  const P = points.map((p) => { const x = f1(p[0] * k + ox); return [mirror ? f1(w - x) : x, f1(p[1] * k + oz)]; });
  const line = (a) => 'M' + a.map((p) => p.join(' ')).join('L'), full = line(P) + 'Z';
  let up = ''; const ys = points.map((p) => p[2] ?? 0), mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  if (points[0].length > 2) { let run = []; for (let i = 0; i <= P.length; i++) { const q = i % P.length; if (i < P.length && ys[q] > mid) run.push(P[q]); else if (run.length > 1) { up += line(run); run = []; } else run = []; } }
  const two = (d, cap) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${width + 5}" stroke-linejoin="round" stroke-linecap="${cap}"/><path d="${d}" fill="none" stroke="${road}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="${cap}"/>`;
  const a = P[0], b = P[1], ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  return svg(`0 0 ${w} ${h}`, two(full, 'round') + (up ? two(up, 'butt') : '') + (start ? `<g transform="translate(${a}) rotate(${f1(ang)})"><rect x="-3" y="${-width}" width="6" height="${width * 2}" fill="${ver}" stroke="${ink}" stroke-width="2"/><path d="M8 ${-width * 0.62}L${8 + width} 0L8 ${width * 0.62}Z" fill="${ver}" stroke="${ink}" stroke-width="1.600"/></g>` : ''), 'tmap ' + cls);
}

/** Genji clouds: gold leaf cloud bands, as on folding screens. bars = [[x, y, length, thickness]...] */
export function goldClouds(w, h, bars, cls = '') {
  const p = (inset, col, extra = 0) => bars.map(([x, y, l, t]) => `<path d="M${x} ${y}h${l}" stroke="${col}" stroke-width="${f1(t - inset * 2 + extra)}" stroke-linecap="round"/>`).join('');
  return svg(`0 0 ${w} ${h}`, p(0, ink, 4) + p(0, '#ffcf62') + p(2.4, '#a8690f') + p(3.6, 'url(#cc-leaf)'), 'gold ' + cls, 'preserveAspectRatio="none"');
}

/* ---------- textures, painted once on small canvases ---------- */
const R = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const b = atob(c.toDataURL().split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: 'image/png' })); };
const uri = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
export function textures() {
  const fibres = (g, w, h, r, n, col) => { g.strokeStyle = col; g.lineWidth = 0.7; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, l = 6 + r() * 22; g.globalAlpha = 0.15 + r() * 0.35; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 8 - 4, y + Math.sin(a) * l * 0.5 + r() * 8 - 4, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1; };
  const grain = (g, w, h, r, amt) => { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const n = (r() - 0.5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; } g.putImageData(d, 0, 0); };
  const washi = paint(256, 256, (g, w, h) => { const r = R(7); g.fillStyle = '#fbe9bd'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#fff4d3' : '#f3dca8'; g.globalAlpha = 0.18; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 40, 10 + r() * 22, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; fibres(g, w, h, r, 90, '#b8935a'); fibres(g, w, h, r, 60, '#fffdf2'); grain(g, w, h, r, 16); });
  const lacquer = paint(256, 256, (g, w, h) => { const r = R(11); g.fillStyle = '#15172b'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 1) { g.fillStyle = r() > 0.5 ? '#1b1e36' : '#101122'; g.globalAlpha = 0.18 * r(); g.fillRect(0, y, w, 1); } g.globalAlpha = 1; fibres(g, w, h, r, 34, '#39406a'); grain(g, w, h, r, 9); });
  const indigoT = paint(256, 256, (g, w, h) => { const r = R(5); g.fillStyle = '#232d4e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.fillStyle = i % 2 ? '#2c395f' : '#1b2341'; g.globalAlpha = 0.2; g.beginPath(); g.ellipse(r() * w, r() * h, 26 + r() * 50, 12 + r() * 26, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; fibres(g, w, h, r, 80, '#4b5d92'); grain(g, w, h, r, 13); });
  const vermT = paint(256, 256, (g, w, h) => { const r = R(17); g.fillStyle = '#d42c1e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#e83c28' : '#b72217'; g.globalAlpha = 0.22; g.beginPath(); g.ellipse(r() * w, r() * h, 26 + r() * 50, 8 + r() * 20, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; fibres(g, w, h, r, 40, '#ff8a68'); grain(g, w, h, r, 14); });
  const leafT = paint(192, 192, (g, w, h) => { const r = R(23), q = 48; for (let y = 0; y < h; y += q) for (let x = 0; x < w; x += q) { const v = r(); g.fillStyle = v < 0.33 ? '#f5b83c' : v < 0.66 ? '#ffc44c' : '#eaa92e'; g.fillRect(x, y, q, q); g.fillStyle = '#ffe08a'; g.globalAlpha = 0.5; g.fillRect(x, y, q, 0.8); g.fillRect(x, y, 0.8, q); g.fillStyle = '#b87a16'; g.globalAlpha = 0.3; g.fillRect(x + q - 1, y, 1, q); g.globalAlpha = 1; } for (let i = 0; i < 70; i++) { g.fillStyle = i % 3 ? '#ffd873' : '#cf8f20'; g.globalAlpha = 0.16; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 20, 2 + r() * 7, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; grain(g, w, h, r, 20); });
  const wood = paint(256, 128, (g, w, h) => { const r = R(31); g.fillStyle = '#d9a866'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const y = r() * h; g.strokeStyle = r() > 0.5 ? '#b9834a' : '#ecc68c'; g.globalAlpha = 0.25 + r() * 0.3; g.lineWidth = 0.5 + r() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 8 - 4, w * 0.7, y + r() * 8 - 4, w, y); g.stroke(); } g.globalAlpha = 1; grain(g, w, h, r, 12); });
  // Worn rubber-stamp mask: solid with chewed edges and pinholes.
  const worn = paint(160, 160, (g, w, h) => { const r = R(41); g.fillStyle = '#000'; g.fillRect(2, 2, w - 4, h - 4); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) { const e = i % 4, t = r() * w, q = r() * 3.2, x = e === 0 ? t : e === 1 ? t : e === 2 ? 0 : w, y = e === 0 ? 0 : e === 1 ? h : t; g.beginPath(); g.arc(x, y, 1 + q, 0, 7); g.fill(); } for (let i = 0; i < 80; i++) { g.globalAlpha = 0.35 + r() * 0.6; g.beginPath(); g.arc(r() * w, r() * h, r() * 1.5, 0, 7); g.fill(); } });
  // Dry brush stroke mask, stretched with 100% 100%.
  const brush = paint(480, 80, (g, w, h) => { const r = R(53); for (let i = 0; i < 74; i++) { const y = 5 + (i / 73) * (h - 10), k = Math.sin((i / 73) * Math.PI), x0 = 3 + (1 - k) * 12 + r() * 9, x1 = w - 4 - (1 - k) * 16 - r() * r() * 70; g.strokeStyle = '#000'; g.globalAlpha = 0.86 + r() * 0.14; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo(w * 0.5, y + r() * 2 - 1, x1, y - 1.5); g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 16; i++) { const x = w * (0.62 + r() * 0.3), y = 8 + r() * (h - 16); g.lineWidth = 0.6 + r() * 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + r() * 110, y - 1); g.stroke(); } });
  const s = (w, h, b) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${b}</svg>`);
  const seig = (c, bg = 'none') => { const q = (x, y) => [20, 15, 10, 5].map((r2, i) => `<circle cx="${x}" cy="${y}" r="${r2}" fill="${i ? 'none' : bg}" stroke="${c}" stroke-width="1.400"/>`).join(''); return s(40, 20, q(0, 10) + q(40, 10) + q(20, 20) + q(0, 30) + q(40, 30)); };
  return {
    washi: `url(${washi})`, lacquer: `url(${lacquer})`, indigo: `url(${indigoT})`, verm: `url(${vermT})`, leaf: `url(${leafT})`, wood: `url(${wood})`, worn: `url(${worn})`, brush: `url(${brush})`,
    // traditional patterns: waves, arrows, hemp leaf, linked rings, check
    seigaiha: seig('#fff1c9', '#000'), yagasuri: s(24, 40, `<path d="M0 0L6 10V30L0 20ZM12 0L6 10V30L12 20ZM12 20L18 30V50L12 40ZM24 20L18 30V50L24 40ZM12 -20L18 -10V10L12 0ZM24 -20L18 -10V10L24 0Z" fill="#fff1c9"/>`),
    asanoha: s(40, 69.3, `<g fill="none" stroke="#fff1c9" stroke-width="1.300"><path d="M20 0V69.300M0 11.500L40 57.800M40 11.500L0 57.800M0 34.600H40M0 0L20 11.500L40 0M0 69.300L20 57.800L40 69.300M0 11.500L20 23L40 11.500M0 57.800L20 46.200L40 57.800M20 11.500L0 34.600L20 57.800L40 34.600ZM0 0V69.300M40 0V69.300"/></g>`),
    shippo: s(40, 40, `<g fill="none" stroke="#fff1c9" stroke-width="1.500"><circle cx="0" cy="0" r="20"/><circle cx="40" cy="0" r="20"/><circle cx="0" cy="40" r="20"/><circle cx="40" cy="40" r="20"/><circle cx="20" cy="20" r="20"/></g>`),
    uzu: s(48, 48, `<path d="${spiral(24, 24, 20, 3)}" fill="none" stroke="#fff1c9" stroke-width="1.700"/>`),
    dots: s(6, 6, `<circle cx="3" cy="3" r="1.150" fill="#141528"/>`),
    leafId: leafT,
  };
}

/** Planed wood for name boards and tiles. */
export function woodTexture() {
  const grain = (g, w, h, r, amt) => { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const n = (r() - 0.5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; } g.putImageData(d, 0, 0); };
  return `url(${paint(256, 128, (g, w, h) => { const r = R(31); g.fillStyle = '#d9a866'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const y = r() * h; g.strokeStyle = r() > 0.5 ? '#b9834a' : '#ecc68c'; g.globalAlpha = 0.25 + r() * 0.3; g.lineWidth = 0.5 + r() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 8 - 4, w * 0.7, y + r() * 8 - 4, w, y); g.stroke(); } g.globalAlpha = 1; grain(g, w, h, r, 12); })})`;
}
