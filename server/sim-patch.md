# Patch for src/sim.js (online play)

Part 1 (sim.host, breathe(), local-only hazards and mochi, the `ends` event) is already in src/sim.js.
Part 2 is below. Apply from the project root: `node server/apply-patch.mjs src/sim.js`. Running it twice does no harm.
It only touches moveRemote, so offline races cannot change (test/net-unit.mjs checks that).
Remote carts then follow the real speed along (`net.dv`) and across (`net.xv`) the road, which netplay.js already sends, and stay on the road.

```diff
--- a/src/sim.js
+++ b/src/sim.js
@@ -295,6 +295,6 @@
     n.age += dt;
-    const ahead = Math.min(n.age, 0.35), td = n.d + n.v * Math.cos(n.psi) * ahead;
+    const ahead = Math.min(n.age, 0.35), go = n.age < 0.35 ? n.dv : n.dv * 0.5, td = n.d + n.dv * ahead, lim = this.track.val('w', r.d) - HALF - 0.2;
     const err = td - r.d;
-    if (Math.abs(err) > 60) r.d = td; else r.d += n.v * dt + (td - r.d - 0) * (1 - Math.exp(-7 * dt)) * 0.9;
-    r.x = damp(r.x, n.x + n.v * Math.sin(n.psi) * ahead * 0.5, 9, dt); r.h = damp(r.h, n.h, 14, dt);
+    if (Math.abs(err) > 60) r.d = td; else r.d += go * dt + (td - r.d) * (1 - Math.exp(-7 * dt));
+    r.x = clamp(damp(r.x + (n.age < 0.2 ? n.xv * dt : 0), n.x + n.xv * Math.min(ahead, 0.2), 9, dt), -lim, lim); r.h = damp(r.h, n.h, 14, dt);
     r.v = damp(r.v, n.v, 8, dt); r.psi = damp(r.psi, n.psi, 9, dt); r.slipA = damp(r.slipA, n.slipA, 9, dt); r.steer = damp(r.steer, n.steer, 9, dt);
```
