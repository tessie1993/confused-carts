// One file, two lives: the page itself, and a worker that draws the loading scene while the page is busy building a world.
if (typeof document !== 'undefined') globalThis.CC_CODE = document.currentScript?.textContent;
if (typeof document === 'undefined') import('./loader3d.js').then((m) => m.start(self)); else import('./main.js');
