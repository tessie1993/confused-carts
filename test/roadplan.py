"""Draws the plans that test/roads.mjs --plan wrote. python3 test/roadplan.py plan.json out.png [columns]"""
import json, sys
from PIL import Image, ImageDraw
P = json.load(open(sys.argv[1])); cols = int(sys.argv[3]) if len(sys.argv) > 3 else 1; S = 900 if len(P) < 3 else 520
rows = -(-len(P) // cols); im = Image.new('RGB', (S * cols, S * rows), (244, 236, 214)); d = ImageDraw.Draw(im)
for n, (k, t) in enumerate(P.items()):
    ox, oy = n % cols * S, n // cols * S; pts = [p for l in t['lanes'] for p in l]; x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts); z0, z1 = min(p[1] for p in pts), max(p[1] for p in pts); y0, y1 = min(p[2] for p in pts), max(p[2] for p in pts)
    s = (S - 90) / max(x1 - x0, z1 - z0); f = lambda x, z: (ox + S / 2 + (x - (x0 + x1) / 2) * s, oy + S / 2 + 12 + (z - (z0 + z1) / 2) * s)
    segs = sorted(((a, b, i) for i, l in enumerate(t['lanes']) for a, b in zip(l, l[1:])), key=lambda q: q[0][2])
    for a, b, i in segs:
        h = (a[2] - y0) / max(1, y1 - y0); c = (int(40 + 190 * h), int(60 + 60 * h), int(140 - 90 * h)) if i == 0 else (60, 140, 80)
        if a[6]: c = (60, 160, 200)
        if a[7]: c = (150, 210, 240)
        if a[5]: c = (120, 60, 140)
        if a[4]: d.line([f(*a[:2]), f(*b[:2])], fill=c, width=max(2, int(a[3] * 2 * s)))
    for m, x, z in t['marks']: d.text(f(x, z), m, fill=(0, 0, 0))
    for m, x, z in t['things']: q = f(x, z); d.ellipse([q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3], fill=(223, 48, 34)); d.text((q[0] + 4, q[1] - 5), m, fill=(150, 20, 10))
    d.text((ox + 10, oy + 8), f"{k}: {t['name']}  height {y0:.0f} to {y1:.0f}", fill=(0, 0, 0))
im.save(sys.argv[2])
