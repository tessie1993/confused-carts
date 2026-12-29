// Reed pipe (a street vendor's horn): the library's clarinet waveguide with a soft bell.
import("stdfaust.lib");
freq = hslider("freq", 440, 50, 2000, 0.01);
blow = hslider("blow", 0, 0, 1.5, 0.001) : si.smooth(0.99);
breath = hslider("breath", 0.01, 0, 0.5, 0.001);
stiff = hslider("stiff", 0.5, 0, 1, 0.001);
bell = hslider("bell", 0.5, 0, 1, 0.001);
air = no.noise : fi.lowpass(1, 5000) : *(blow*breath);
process = pm.clarinetModel(pm.f2l(freq), blow + air, stiff, bell);
