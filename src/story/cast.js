// People of the story who have no cart in the shop: a name, a sign for the name tag and a small drawn portrait.
const I = '#2a1230', head = (d, more = '', w = 4) => `<g fill="none" stroke="${I}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${d}</g>${more}`;
const dot = (x, y, r = 3.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${I}"/>`;
const brush = '<path d="M70 50 86 24" stroke="#b9772c" stroke-width="6"/><path d="M83 25q0-9 9-15 3 10-3 18z" fill="#2a1230"/>';
const beard = '<path d="M36 68q14 9 28 0 1 17-14 26-15-9-14-26z" fill="#fffaf0"/>';
const oldFace = `<path d="M25 46q0-26 25-26t25 26q0 26-25 30-25-4-25-30z" fill="#f4cfa4"/><path d="M26 38q2-20 24-20t24 20q-24-9-48 0z" fill="#38437f"/><path d="M43 18q7-9 14 0z" fill="#ffce5c"/>`;
const ART = {
  narrator: ['#6f7fd0', head(oldFace + '<path d="M34 50q5-6 10 0M56 50q5-6 10 0M34 42q5-4 9-2M66 42q-5-4-9-2"/><path d="M42 61q8 7 16 0"/>' + beard + brush)],
  // The same hat, the same beard, the same brush.
  thief: ['#4a3f63', head(oldFace + '<path d="M22 42q28-9 56 0 2 18-14 20-10 0-14-7-4 7-14 7-16-2-14-20z" fill="#fff6dc"/><path d="M31 49q6-5 12 1M57 50q6-6 12-1" stroke-width="5"/><path d="M31 57q4 2 8 0M61 57q4 2 8 0" stroke="#e8402c"/>' + beard + brush)],
  // A round road with two ears. Nobody listens to it.
  map: ['#8fb56a', head('<path d="M14 24 38 17 62 24 86 17V77L62 84 38 77 14 84z" fill="#f7e7bd"/><path d="M38 17V77M62 24V84" stroke-width="2" opacity=".45"/><path d="M31 38 32 25 42 31M69 38 68 25 58 31" stroke="#c4752a" stroke-width="6"/><circle cx="50" cy="50" r="21" stroke="#c4752a" stroke-width="7"/><path d="M44 59h12"/>') + dot(43, 48) + dot(57, 48) + '<circle cx="71" cy="51" r="4.500" fill="#e8402c"/>'],
  stork: ['#e58b3a', head('<path d="M34 92q-6-22 4-36-10-34 18-34 20 0 20 21 0 12-10 18-4 14 2 31z" fill="#fffaf0"/><path d="M70 44 97 60 66 57z" fill="#f0662a"/><path d="M33 31q4-19 24-19 14 0 18 13l9 4-51 2z" fill="#3f6fc4"/>') + dot(61, 41) + '<circle cx="55" cy="21" r="4.500" fill="#ffce5c"/>'],
  grandma: ['#b58be0', head('<path d="M50 24V8M50 14q-9 0-12-7M50 14q9 0 12-7" stroke="#5a3f8f" stroke-width="7"/><circle cx="50" cy="55" r="31" fill="#8563c4"/><path d="M24 40q26-28 52 0-26-9-52 0z" fill="#e9e2f2"/><circle cx="38" cy="54" r="10" fill="#fff"/><circle cx="62" cy="54" r="10" fill="#fff"/><path d="M48 54h4M41 72q9 7 18 0"/>') + dot(39, 55) + dot(61, 55)],
  daruma: ['#e9c46a', head('<path d="M50 10q38 0 38 44 0 36-38 36T12 54q0-44 38-44z" fill="#e23a26"/><path d="M22 50q0-24 28-20 28-4 28 20 0 24-28 24T22 50z" fill="#ffe9c4"/><circle cx="37" cy="48" r="9" fill="#fff"/><circle cx="63" cy="48" r="9" fill="#fff"/><path d="M26 38q8-9 19-3M74 38q-8-9-19-3" stroke-width="6"/><path d="M41 63h18"/><path d="M38 80q12 6 24 0" stroke="#ffce5c"/>') + dot(63, 48, 5)],
  namazu: ['#7fb7cc', head('<path d="M6 60q2-34 44-34t44 34q-6 26-44 26T6 60z" fill="#5a7488"/><path d="M12 64q38 14 76 0" /><path d="M20 58Q2 52 4 34M80 58q18-6 16-24M26 70Q12 84 6 78M74 70q14 14 20 8"/><path d="M27 48q7 5 14 0M59 48q7 5 14 0"/>') + '<path d="M72 20h11l-11 11h11M86 6h8l-8 8h8" fill="none" stroke="#fff6dc" stroke-width="3.500"/>'],
  tengu: ['#58a08c', head('<path d="M20 40q30-20 60 0l-4 34q-26 24-52 0z" fill="#d8301e"/><path d="M18 42q-10 10-6 26l12-6M82 42q10 10 6 26l-12-6" fill="#fffaf0"/><path d="M27 42q8-10 19-2M73 42q-8-10-19-2" stroke="#fffaf0" stroke-width="7"/><path d="M46 50q-3 22-14 34 18-2 24-32z" fill="#f0523c"/><path d="M55 74q7 1 10-4"/><path d="M41 28 50 10 59 28z"/><path d="M41 28 50 10 59 28z" fill="#2a1230"/>') + '<circle cx="37" cy="51" r="4.500" fill="#ffce5c"/><circle cx="63" cy="51" r="4.500" fill="#ffce5c"/>' + dot(37, 51, 2) + dot(63, 51, 2)],
};
export const CAST = {
  narrator: { name: 'The narrator', kanji: '語' }, map: { name: 'The map', kanji: '図' }, thief: { name: 'Masked thief', kanji: '面' }, stork: { name: 'The stork', kanji: '鸛' }, grandma: { name: 'Grandmother', kanji: '婆' },
  daruma: { name: 'Dai', kanji: '達' }, namazu: { name: 'The big fish', kanji: '鯰' }, tengu: { name: 'Kuro', kanji: '天' },
};
/** A drawn portrait as an SVG string, '' for anybody who has a model of their own. */
export const emblem = (id) => (ART[id] ? `<svg viewBox="0 0 100 100" aria-hidden="true">${ART[id][1]}</svg>` : '');
export const tone = (id) => ART[id]?.[0] || '#7a6a90';
