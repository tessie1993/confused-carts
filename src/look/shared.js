// Shared by all look modules. The core updates wind.time once a frame.
import * as THREE from 'three';
export const wind = { time: { value: 0 }, dir: { value: new THREE.Vector2(0.8, 0.6) }, strength: { value: 1 } };
export const PAL = { ink: 0x141528, indigo: 0x253050, vermilion: 0xdf3022, gold: 0xffba32, cream: 0xfff1c9, sakura: 0xff95ae, water: 0x429bbc };
// Light per print: sun colour and strength, sun direction, sky colours, fog.
export const LIGHT = {
  sunset: { sun: 0xffd4a0, sunK: 4.6, dir: [-0.55, 0.42, -0.72], top: 0x4a6fae, mid: 0xf79a7c, low: 0xffd7a0, ground: 0x7a6a5c, fog: 0xf3b79a, fogK: 0.0016, envK: 0.9 },
  night: { sun: 0xb4c8ff, sunK: 2.2, dir: [0.4, 0.62, -0.6], top: 0x0d1738, mid: 0x25346b, low: 0x5a4d86, ground: 0x1c2036, fog: 0x2b3566, fogK: 0.002, envK: 0.75 },
  winter: { sun: 0xffe2c4, sunK: 3.4, dir: [-0.5, 0.4, -0.7], top: 0x6f93c4, mid: 0xc9d3e6, low: 0xffdcc4, ground: 0xd9dfe8, fog: 0xd5dbe8, fogK: 0.0022, envK: 1.0 },
  storm: { sun: 0xffc897, sunK: 2.6, dir: [-0.6, 0.3, -0.65], top: 0x2f3c55, mid: 0x566178, low: 0xb98d74, ground: 0x3c4048, fog: 0x657086, fogK: 0.0032, envK: 0.8 },
  dawn: { sun: 0xffd0c4, sunK: 3.4, dir: [-0.56, 0.32, -0.72], top: 0x6aa0b4, mid: 0xd4ccd0, low: 0xf8d8d0, ground: 0x84907c, fog: 0xdcd4d2, fogK: 0.0027, envK: 1.0 },
  noon: { sun: 0xfff0d8, sunK: 4.4, dir: [-0.4, 0.75, -0.52], top: 0x3f84d8, mid: 0x94c6f2, low: 0xd8eefa, ground: 0x8a8666, fog: 0xbcdaf0, fogK: 0.0012, envK: 0.95 },
  ember: { sun: 0xffc09a, sunK: 4.2, dir: [-0.58, 0.38, -0.7], top: 0x57486a, mid: 0x9a6068, low: 0xe88a60, ground: 0x46383a, fog: 0x8c4a44, fogK: 0.0018, envK: 1.0 },
  aurora: { sun: 0xa8e8e0, sunK: 2.2, dir: [0.42, 0.6, -0.6], top: 0x0a2434, mid: 0x1e6468, low: 0x4a4c84, ground: 0x14222e, fog: 0x1e4054, fogK: 0.0019, envK: 0.9 },
};
