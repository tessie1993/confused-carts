// Every road outside the first three (those live in track.js), one file per cup, and the cups of the road screen.
import soup from './soup.js';
import seasons from './seasons.js';
import big from './big.js';
import dark from './dark.js';
import nowhere from './nowhere.js';
export const ROADS = { ...soup, ...seasons, ...big, ...dark, ...nowhere };
export const CUPS = [
  { id: 'first', name: 'Where We Started', jp: '振り出し', roads: ['eight', 'river', 'spine'] },
  { id: 'soup', name: 'Soup to Start', jp: '前菜', roads: ['noodle', 'bath', 'bamboo', 'kites'] },
  { id: 'seasons', name: 'Wrong Season', jp: '季節外れ', roads: ['glass', 'monkey', 'maple', 'petals'] },
  { id: 'big', name: 'Things Too Big', jp: '大きすぎ', roads: ['teahouse', 'whale', 'drums', 'greatwave'] },
  { id: 'dark', name: 'After Dark', jp: '夜更け', roads: ['lanterns', 'foxwed', 'castle', 'fireworks'] },
  { id: 'nowhere', name: 'Nowhere in Particular', jp: '行方不明', roads: ['volcano', 'moon', 'ghost', 'palace'] },
].map((c) => ({ ...c, roads: c.roads.filter((r) => ['eight', 'river', 'spine'].includes(r) || ROADS[r]) })).filter((c) => c.roads.length);
