// Marimba: four two pole resonators at the ratios of a tuned bar, struck by a short burst from outside.
import("stdfaust.lib");
freq = hslider("freq", 440, 30, 3000, 0.01);
t60 = hslider("t60", 1, 0.05, 6, 0.001);
hard = hslider("hard", 0.5, 0, 1, 0.001);
mode(n, d, g) = *(g*sin(w)*(f < 0.45*ma.SR)) : (+ ~ (_ <: *(2*r*cos(w)), *(0-r*r)@1 :> _))
with {
    f = n*freq;
    w = 2*ma.PI*min(f, 0.45*ma.SR)/ma.SR;
    r = pow(0.001, 1/(t60*d*ma.SR));
};
process = _ <: mode(1, 1, 1), mode(3.99, 0.25, 0.1 + 0.8*hard*hard), mode(10.65, 0.1, 0.7*hard*hard), mode(17.6, 0.05, 0.4*hard*hard) :> _;
