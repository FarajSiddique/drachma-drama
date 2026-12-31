"""Small things: the path between spaces, dice and banners. Slots: A main color, B gold, C wood."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from sculpt import *

clear()
S = {"bind": "", "relax": 0}
TAU = 2 * np.pi
IVORY = "#fff1d6"

# ---- paving between two spaces, and the stones under each one
b = Kit((-0.58, -0.17, -1.08), (0.58, 0.16, 1.08), 0.03)
for i, (x, w) in enumerate(((-0.02, 0.46), (0.02, 0.44), (-0.01, 0.47))):
    b.add(block((x, 0.0, (i - 1) * 0.68), (w, 0.11, 0.31), (0.02 * (i - 1), 0.03 * (i - 1), 0), 0.04), "A")
b.cut(chunk((0.45, 0.08, 0.35), 0.15, 4), 0.02).cut(chunk((-0.45, 0.08, -0.4), 0.14, 6), 0.02)
keep("slab", b.mesh("s", 420, **S))
b = Kit((-0.95, -0.05, -0.95), (0.95, 1.65, 0.95), 0.055)
for i in range(4):
    b.add(chunk((0.1 * np.sin(i * 2), 0.2 + i * 0.4, 0.1 * np.cos(i * 2.4)), (0.55 + i * 0.09, 0.36, 0.55 + i * 0.09), i + 3, 12, 0.7), "A", 0.02)
keep("pile", b.mesh("s", 300, **S))

# ---- die: 1 up, 2 front, 3 right
b = Kit((-0.47, -0.47, -0.47), (0.47, 0.47, 0.47), 0.0105)
b.add(block((0, 0, 0), (0.4, 0.4, 0.4), None, 0.075), IVORY)
PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (1, 1), (-1, 1), (1, -1), (-1, 0), (1, 0)]}
FACE = {1: ((1, 0, 0), (0, 0, 1), (0, 1, 0)), 6: ((1, 0, 0), (0, 0, 1), (0, -1, 0)), 2: ((1, 0, 0), (0, 1, 0), (0, 0, 1)), 5: ((1, 0, 0), (0, 1, 0), (0, 0, -1)), 3: ((0, 0, 1), (0, 1, 0), (1, 0, 0)), 4: ((0, 0, 1), (0, 1, 0), (-1, 0, 0))}
E = 0.392
for a in range(3):  # gilded edges
    for s in (-1, 1):
        for t in (-1, 1):
            p, q = np.zeros(3), np.zeros(3)
            o = [i for i in range(3) if i != a]
            p[a], q[a] = -E, E
            p[o[0]] = q[o[0]] = s * E
            p[o[1]] = q[o[1]] = t * E
            b.add(limb([p, q], (0.036, 0.036)), "#c9822a")
for n, (u, v, w) in FACE.items():
    u, v, w = (np.array(x, float) for x in (u, v, w))
    for x, y in PIPS[n]:
        r = 0.135 if n == 1 else 0.082
        size = np.abs(u) * r + np.abs(v) * r + np.abs(w) * 0.05
        b.add(ball(w * 0.39 + u * x * 0.2 + v * y * 0.2, size), "#d3203a" if n == 1 else "#1a0a1e")
keep("die", b.mesh("d", 9000, bind="", relax=1, cavity=0.0))

# ---- temple banner. A god color, B gold, C pole
b = Kit((-0.1, -0.03, -0.14), (0.52, 2.12, 0.14), 0.0155)
A = b.add
A(limb([(0, 0, 0), (0, 1.95, 0)], (0.035, 0.03)), "C")
A(limb([(0, 1.95, 0), (0, 2.1, 0)], (0.045, 0.006)), "B")
A(limb([(-0.04, 1.86, 0), (0.44, 1.86, 0)], (0.02, 0.02)), "B")
flag = lambda p: np.maximum((np.abs(p[..., 2] - 0.035 * np.sin(p[..., 0] * 9 + p[..., 1] * 3)) - 0.018) * 0.8, np.maximum(np.maximum(0.045 - p[..., 0], p[..., 0] - 0.42), np.maximum(p[..., 1] - 1.86, 0.92 + 0.5 * np.abs(p[..., 0] - 0.23) - p[..., 1])))
A(custom(flag, (0, 0.85, -0.1), (0.46, 1.9, 0.1)), "A")
A(ball((0.23, 1.5, 0.035), (0.075, 0.075, 0.03)), "B")
keep("banner", b.mesh("s", 620, **S))
save(raw("craft"))
