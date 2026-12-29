// Two string fiddle: the library's bowed string between its nut and bridge. The body (a small drum of skin) is added by the runner.
import("stdfaust.lib");
freq = hslider("freq", 440, 50, 2000, 0.01);
bow = hslider("bow", 0, 0, 1, 0.001) : si.smooth(0.99);
press = hslider("press", 0.5, 0, 1, 0.001) : si.smooth(0.99);
place = hslider("place", 0.8, 0.02, 0.98, 0.001);
len = max(0.04, pm.f2l(freq) - 12*pm.speedOfSound/ma.SR);
process = pm.endChain(pm.chain(pm.violinNuts : pm.violinBowedString(len, press, bow, place) : pm.violinBridge : pm.out));
