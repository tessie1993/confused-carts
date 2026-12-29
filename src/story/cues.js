// Which event makes whom say what. One place, so a new event only needs a line here. Returns [racer, situation] or null.
// g: {me, cart(i) -> racer, boss: racer or null, stage, n: my bumps so far}
export function cue(e, g) {
  const { me, cart, boss } = g, mine = e.r === me, by = cart(e.by);
  switch (e.type) {
    case 'go': return boss && g.stage.id !== 'last' ? [boss, 'start'] : [me, 'start'];
    case 'lap': return mine && boss && e.lap === 1 ? [me, 'boss'] : null;
    case 'bumped': return by === me && !mine ? (g.n % 2 ? [me, 'bump'] : [e.r, 'bumped']) : mine && by ? [by, 'bump'] : null;
    case 'ringout': return by === me ? [me, 'off'] : mine && by ? [by, 'off'] : null;
    case 'fall': return mine ? [me, 'fall'] : null;
    case 'parcel': return cart(e.to) === me ? [me, 'parcel'] : cart(e.from) === me ? [me, 'give'] : null;
    case 'parcelbang': return e.r ? [e.r, 'bang'] : null;
    case 'fatepick': return by ? [by, 'fate'] : null;
    case 'conquered': return e.r && by === me ? [e.r, 'joined'] : mine ? [me, 'joined'] : null;
    case 'grandmuddle': return mine ? [me, 'conquer'] : null;
    case 'freed': return mine ? [me, 'free'] : null;
    case 'bossattack': return e.r ? [e.r, 'attack'] : null;
    case 'mask': return e.r ? [e.r, 'hurt'] : null;
    case 'bossbeat': return e.r ? [e.r, 'lose'] : null;
    case 'finish': return mine ? [me, me.place === 1 ? 'win' : 'lose'] : null;
    default: return null;
  }
}
// What a race counts for the goals of the story, next to what game.js counts itself.
export const COUNTS = { bumps: 0, ringouts: 0, parcels: 0, bangs: 0, fates: 0, conquered: 0 };
export function tally(S, e, { me, cart }) {
  const mine = cart(e.by) === me && e.r !== me;
  if (e.type === 'bumped' && mine) S.bumps++;
  else if (e.type === 'ringout' && mine) S.ringouts++;
  else if (e.type === 'parcel' && e.from != null && cart(e.from) === me) S.parcels++;
  else if (e.type === 'parcelbang' && e.r === me) S.bangs++;
  else if (e.type === 'fatepick' && cart(e.by) === me) S.fates++;
  else if (e.type === 'conquered' && mine) S.conquered++;
}
