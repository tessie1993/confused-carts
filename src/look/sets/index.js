// One stage set per road outside the first three: its own landmarks, roadside and moving things. See docs/more.md, 9.
import soup from './soup.js';
import seasons from './seasons.js';
import big from './big.js';
import dark from './dark.js';
import nowhere from './nowhere.js';
import ring from './ring.js';
export const SETS = { ...soup, ...seasons, ...big, ...dark, ...nowhere, ...ring };
