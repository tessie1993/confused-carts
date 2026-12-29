// A singer: the library's source and filter voice (band pass formants on a sawtooth). vowel 0..4 = a e i o u.
import("stdfaust.lib");
freq = hslider("freq", 440, 50, 1500, 0.01);
gain = hslider("gain", 0, 0, 1, 0.001) : si.smooth(0.99);
vowel = hslider("vowel", 0, 0, 4, 0.001) : si.smooth(0.999);
type = hslider("type", 0, 0, 4, 1);
air = hslider("air", 0.02, 0, 1, 0.001);
process = pm.SFFormantModelBP(type, vowel, air, freq, gain);
